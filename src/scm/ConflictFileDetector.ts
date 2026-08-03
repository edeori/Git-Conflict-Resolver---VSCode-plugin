import * as vscode from "vscode";
import { isSupportedConflict } from "../merge/MergeSessionLoader";

/**
 * Keeps the `smartThreeWayMerge.activeFileIsSupportedConflict` context key in
 * sync with the active editor, so the editor/title and Command Palette
 * "Open in Smart Three-Way Merge" entries only show up when relevant.
 */
export class ConflictFileDetector implements vscode.Disposable {
  private readonly disposables: vscode.Disposable[] = [];

  constructor() {
    this.disposables.push(
      vscode.window.onDidChangeActiveTextEditor(() => void this.refresh()),
      vscode.workspace.onDidSaveTextDocument(() => void this.refresh())
    );
    void this.refresh();
  }

  private async refresh(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const isSupported = editor && editor.document.uri.scheme === "file" ? await isSupportedConflict(editor.document.uri.fsPath) : false;
    await vscode.commands.executeCommand("setContext", "smartThreeWayMerge.activeFileIsSupportedConflict", isSupported);
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
