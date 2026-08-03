import * as vscode from "vscode";
import { MergeCustomDocument, MergeDocumentProvider } from "./MergeDocumentProvider";
import { WebviewMessageRouter } from "./WebviewMessageRouter";
import { buildWebviewHtml, createNonce, resolveWebviewAssetUris } from "./webviewHtml";
import { toSessionDto } from "./sessionDto";
import { loadMergeSessionForFile } from "../merge/MergeSessionLoader";
import { applyTakeTransfer } from "../merge/MergeOperation";
import { MergeError } from "../common/errors";
import { runApplyMerge } from "../commands/applyMerge";
import { runMarkResolved } from "../commands/markResolved";
import { warnIfLargeFile } from "../commands/largeFileWarning";

export const MERGE_EDITOR_VIEW_TYPE = "smartThreeWayMerge.mergeEditor";

export class MergeCustomEditorProvider implements vscode.CustomReadonlyEditorProvider<MergeCustomDocument> {
  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly documents: MergeDocumentProvider,
    private readonly outputChannel: vscode.OutputChannel
  ) {}

  static register(
    context: vscode.ExtensionContext,
    documents: MergeDocumentProvider,
    outputChannel: vscode.OutputChannel
  ): vscode.Disposable {
    const provider = new MergeCustomEditorProvider(context.extensionUri, documents, outputChannel);
    return vscode.window.registerCustomEditorProvider(MERGE_EDITOR_VIEW_TYPE, provider, {
      webviewOptions: { retainContextWhenHidden: true },
      supportsMultipleEditorsPerDocument: false
    });
  }

  async openCustomDocument(uri: vscode.Uri): Promise<MergeCustomDocument> {
    const pending = this.documents.takePendingSession(uri);
    const session = pending ?? (await loadMergeSessionForFile(uri.fsPath));
    const document = new MergeCustomDocument(uri, session);
    this.documents.registerDocument(document);
    warnIfLargeFile(session);
    return document;
  }

  async resolveCustomEditor(document: MergeCustomDocument, webviewPanel: vscode.WebviewPanel): Promise<void> {
    document.webviewPanel = webviewPanel;

    webviewPanel.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, "dist")]
    };

    const assets = resolveWebviewAssetUris(webviewPanel.webview, this.extensionUri);
    const nonce = createNonce();
    webviewPanel.webview.html = buildWebviewHtml(webviewPanel.webview, assets, nonce);

    const router = new WebviewMessageRouter(webviewPanel.webview);

    document.controller = {
      apply: () => runApplyMerge(document, router, this.outputChannel),
      markResolved: () => runMarkResolved(document, router, this.outputChannel),
      reload: () => this.reload(document, router),
      navigateNext: () => router.post({ type: "command/navigate-next" }),
      navigatePrevious: () => router.post({ type: "command/navigate-previous" })
    };

    webviewPanel.onDidChangeViewState((e) => {
      if (e.webviewPanel.active) {
        this.documents.setActive(document.uri);
        void vscode.commands.executeCommand("setContext", "smartThreeWayMerge.sessionActive", true);
      }
    });

    webviewPanel.onDidDispose(() => {
      this.documents.unregisterDocument(document.uri);
      void vscode.commands.executeCommand("setContext", "smartThreeWayMerge.sessionActive", false);
    });

    router.onMessage(async (message) => {
      try {
        switch (message.type) {
          case "webview/ready": {
            const dto = toSessionDto(document.session, {
              workerUri: assets.workerUri.toString(),
              monacoBaseUri: assets.monacoBaseUri.toString(),
              cspNonce: nonce
            });
            router.post({ type: "session/init", payload: dto });
            break;
          }

          case "result/changed": {
            document.latestResultText = message.payload.fullText;
            for (const entry of message.payload.regionResolutions) {
              document.latestRegionResolutions.set(entry.regionId, entry.resolution as never);
            }
            if (document.session.status === "active" || document.session.status === "applied") {
              document.session.status = "dirty";
            }
            router.post({ type: "session/status", payload: document.session.status });
            break;
          }

          case "transfer/apply": {
            if (
              message.payload.kind === "take-ours" ||
              message.payload.kind === "take-theirs" ||
              message.payload.kind === "take-both"
            ) {
              const result = applyTakeTransfer(
                document.session.regions,
                document.session.resultSegments,
                document.session.ours.lines,
                document.session.theirs.lines,
                { regionId: message.payload.regionId, kind: message.payload.kind }
              );
              document.session.regions = result.regions;
              document.session.resultSegments = result.segments;
            }
            break;
          }

          case "command/apply":
            await runApplyMerge(document, router, this.outputChannel);
            break;

          case "command/mark-resolved":
            await runMarkResolved(document, router, this.outputChannel);
            break;

          case "command/reload":
            await this.reload(document, router);
            break;
        }
      } catch (error) {
        this.outputChannel.appendLine(String(error instanceof Error ? error.stack ?? error.message : error));
        const mergeError = error instanceof MergeError ? error : new MergeError("apply-failed", error);
        router.post({ type: "apply/error", payload: { code: mergeError.code, message: mergeError.userMessage } });
      }
    });
  }

  private async reload(document: MergeCustomDocument, router: WebviewMessageRouter): Promise<void> {
    const session = await loadMergeSessionForFile(document.uri.fsPath);
    document.session = session;
    document.latestResultText = null;
    document.latestRegionResolutions.clear();

    const assets = resolveWebviewAssetUris(document.webviewPanel!.webview, this.extensionUri);
    const dto = toSessionDto(session, {
      workerUri: assets.workerUri.toString(),
      monacoBaseUri: assets.monacoBaseUri.toString(),
      cspNonce: createNonce()
    });
    router.post({ type: "session/init", payload: dto });
  }
}
