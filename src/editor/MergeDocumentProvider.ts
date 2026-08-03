import * as vscode from "vscode";
import { MergeSession } from "../merge/MergeSession";
import { MergeRegionResolution } from "../merge/MergeRegion";

export interface MergeSessionController {
  apply(): Promise<void>;
  markResolved(): Promise<void>;
  reload(): Promise<void>;
  navigateNext(): void;
  navigatePrevious(): void;
}

export class MergeCustomDocument implements vscode.CustomDocument {
  session: MergeSession;
  webviewPanel?: vscode.WebviewPanel;
  controller?: MergeSessionController;
  latestResultText: string | null = null;
  latestRegionResolutions = new Map<string, MergeRegionResolution>();

  constructor(public readonly uri: vscode.Uri, session: MergeSession) {
    this.session = session;
  }

  dispose(): void {
    // Nothing to release: no file handles or native resources are held
    // directly by the document itself.
  }
}

/**
 * Tracks every open Merge Session and which one is currently active, so
 * Command Palette commands (which have no direct reference to a webview)
 * can find the right session. Also holds a short-lived cache of sessions
 * pre-loaded by the `smartThreeWayMerge.open` command so the subsequent
 * `openCustomDocument` call doesn't need to hit Git a second time.
 */
export class MergeDocumentProvider {
  private readonly documents = new Map<string, MergeCustomDocument>();
  private readonly pendingSessions = new Map<string, MergeSession>();
  private activeUriKey: string | undefined;

  registerDocument(document: MergeCustomDocument): void {
    this.documents.set(document.uri.toString(), document);
  }

  unregisterDocument(uri: vscode.Uri): void {
    const key = uri.toString();
    this.documents.delete(key);
    if (this.activeUriKey === key) {
      this.activeUriKey = undefined;
    }
  }

  setActive(uri: vscode.Uri): void {
    this.activeUriKey = uri.toString();
  }

  clearActiveIfMatches(uri: vscode.Uri): void {
    if (this.activeUriKey === uri.toString()) {
      this.activeUriKey = undefined;
    }
  }

  getActiveDocument(): MergeCustomDocument | undefined {
    return this.activeUriKey ? this.documents.get(this.activeUriKey) : undefined;
  }

  stashPendingSession(uri: vscode.Uri, session: MergeSession): void {
    this.pendingSessions.set(uri.toString(), session);
  }

  takePendingSession(uri: vscode.Uri): MergeSession | undefined {
    const key = uri.toString();
    const session = this.pendingSessions.get(key);
    this.pendingSessions.delete(key);
    return session;
  }
}
