import * as vscode from "vscode";
import { MergeDocumentProvider } from "./editor/MergeDocumentProvider";
import { MergeCustomEditorProvider } from "./editor/MergeCustomEditorProvider";
import { registerOpenCommand } from "./commands/openMergeEditor";
import { ConflictFileDetector } from "./scm/ConflictFileDetector";
import { ScmIntegration } from "./scm/ScmIntegration";
import { RESULT_SCHEME } from "./editor/ResultContentProvider";
import { resultContentProvider } from "./commands/compareView";
import { MergeError } from "./common/errors";

export function activate(context: vscode.ExtensionContext): void {
  const outputChannel = vscode.window.createOutputChannel("Smart Three-Way Merge");
  context.subscriptions.push(outputChannel);

  const documents = new MergeDocumentProvider();

  context.subscriptions.push(MergeCustomEditorProvider.register(context, documents, outputChannel));
  context.subscriptions.push(registerOpenCommand(documents, outputChannel));
  context.subscriptions.push(new ConflictFileDetector());
  context.subscriptions.push(new ScmIntegration(documents));
  context.subscriptions.push(
    vscode.workspace.registerTextDocumentContentProvider(RESULT_SCHEME, resultContentProvider)
  );

  const withActiveDocument = (
    fn: (controller: NonNullable<ReturnType<MergeDocumentProvider["getActiveDocument"]>>["controller"]) => void
  ) => {
    const controller = documents.getActiveDocument()?.controller;
    if (!controller) {
      return;
    }
    fn(controller);
  };

  const reportIfFails = async (fn: () => Promise<void> | void) => {
    try {
      await fn();
    } catch (error) {
      const mergeError = error instanceof MergeError ? error : new MergeError("apply-failed", error);
      outputChannel.appendLine(String(error instanceof Error ? error.stack ?? error.message : error));
      void vscode.window.showErrorMessage(`Smart Three-Way Merge: ${mergeError.userMessage}`);
    }
  };

  context.subscriptions.push(
    vscode.commands.registerCommand("smartThreeWayMerge.apply", () =>
      reportIfFails(() => withActiveDocument((c) => void c?.apply()))
    ),
    vscode.commands.registerCommand("smartThreeWayMerge.markResolved", () =>
      reportIfFails(() => withActiveDocument((c) => void c?.markResolved()))
    ),
    vscode.commands.registerCommand("smartThreeWayMerge.reload", () =>
      reportIfFails(() => withActiveDocument((c) => void c?.reload()))
    ),
    vscode.commands.registerCommand("smartThreeWayMerge.nextConflict", () =>
      withActiveDocument((c) => c?.navigateNext())
    ),
    vscode.commands.registerCommand("smartThreeWayMerge.previousConflict", () =>
      withActiveDocument((c) => c?.navigatePrevious())
    )
  );
}

export function deactivate(): void {
  // No global resources are held outside of context.subscriptions.
}
