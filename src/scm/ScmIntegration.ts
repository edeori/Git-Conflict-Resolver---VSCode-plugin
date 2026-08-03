import * as vscode from "vscode";
import { isSupportedConflict } from "../merge/MergeSessionLoader";
import { MERGE_EDITOR_VIEW_TYPE } from "../editor/MergeCustomEditorProvider";
import { MergeDocumentProvider } from "../editor/MergeDocumentProvider";
import { loadMergeSessionForFile } from "../merge/MergeSessionLoader";

/**
 * Implements `smartThreeWayMerge.openConflictsAutomatically`: when a
 * supported conflicted file is opened in the plain text editor, transparently
 * reopen it in the Smart Three-Way Merge editor instead — mirroring VS Code's
 * own default merge-tool resolver behavior, without touching any
 * undocumented Git extension API.
 */
export class ScmIntegration implements vscode.Disposable {
  private readonly disposables: vscode.Disposable[] = [];
  private readonly recentlyAutoOpened = new Set<string>();

  constructor(private readonly documents: MergeDocumentProvider) {
    this.disposables.push(vscode.window.onDidChangeVisibleTextEditors((editors) => void this.handleVisibleEditors(editors)));
  }

  private isAutomaticOpenEnabled(): boolean {
    return vscode.workspace.getConfiguration("smartThreeWayMerge").get<boolean>("openConflictsAutomatically", false);
  }

  private async handleVisibleEditors(editors: readonly vscode.TextEditor[]): Promise<void> {
    if (!this.isAutomaticOpenEnabled()) {
      return;
    }

    for (const editor of editors) {
      const uri = editor.document.uri;
      if (uri.scheme !== "file") {
        continue;
      }
      const key = uri.toString();
      if (this.recentlyAutoOpened.has(key) || this.isAlreadyOpenInMergeEditor(uri)) {
        continue;
      }

      if (await isSupportedConflict(uri.fsPath)) {
        this.recentlyAutoOpened.add(key);
        setTimeout(() => this.recentlyAutoOpened.delete(key), 5000);

        try {
          const session = await loadMergeSessionForFile(uri.fsPath);
          this.documents.stashPendingSession(uri, session);
          await vscode.commands.executeCommand("vscode.openWith", uri, MERGE_EDITOR_VIEW_TYPE);
        } catch {
          // If loading fails here, leave the file in the plain editor —
          // the user can still invoke "Open in Smart Three-Way Merge"
          // manually and get a proper error message.
        }
      }
    }
  }

  private isAlreadyOpenInMergeEditor(uri: vscode.Uri): boolean {
    for (const group of vscode.window.tabGroups.all) {
      for (const tab of group.tabs) {
        if (
          tab.input instanceof vscode.TabInputCustom &&
          tab.input.viewType === MERGE_EDITOR_VIEW_TYPE &&
          tab.input.uri.toString() === uri.toString()
        ) {
          return true;
        }
      }
    }
    return false;
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
