import * as vscode from "vscode";
import { MergeDocumentProvider } from "../editor/MergeDocumentProvider";
import { MERGE_EDITOR_VIEW_TYPE } from "../editor/MergeCustomEditorProvider";
import { loadMergeSessionForFile } from "../merge/MergeSessionLoader";
import { MergeError } from "../common/errors";

function resolveUriArg(arg: unknown): vscode.Uri | undefined {
  if (arg instanceof vscode.Uri) {
    return arg;
  }
  if (arg && typeof arg === "object" && "resourceUri" in arg) {
    const resourceUri = (arg as { resourceUri: unknown }).resourceUri;
    if (resourceUri instanceof vscode.Uri) {
      return resourceUri;
    }
  }
  return undefined;
}

export function registerOpenCommand(
  documents: MergeDocumentProvider,
  outputChannel: vscode.OutputChannel
): vscode.Disposable {
  return vscode.commands.registerCommand("smartThreeWayMerge.open", async (arg?: unknown) => {
    const uri = resolveUriArg(arg) ?? vscode.window.activeTextEditor?.document.uri;
    if (!uri) {
      void vscode.window.showErrorMessage("Smart Three-Way Merge: no file selected.");
      return;
    }

    try {
      const session = await loadMergeSessionForFile(uri.fsPath);
      documents.stashPendingSession(uri, session);
      await vscode.commands.executeCommand("vscode.openWith", uri, MERGE_EDITOR_VIEW_TYPE);
    } catch (error) {
      const mergeError = error instanceof MergeError ? error : new MergeError("apply-failed", error);
      outputChannel.appendLine(String(error instanceof Error ? error.stack ?? error.message : error));
      void vscode.window.showErrorMessage(`Smart Three-Way Merge: ${mergeError.userMessage}`);
    }
  });
}
