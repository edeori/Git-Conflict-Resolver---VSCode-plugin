import * as vscode from "vscode";
import { MergeCustomDocument } from "../editor/MergeDocumentProvider";
import { WebviewMessageRouter } from "../editor/WebviewMessageRouter";
import { runApplyMerge } from "./applyMerge";
import { GitCli } from "../git/GitCli";
import { GitConflictReader } from "../git/GitConflictReader";
import { MergeError } from "../common/errors";
import { hasUnresolvedMarkers } from "../merge/ConflictMarkerParser";
import { currentResultLines, SessionStatus } from "../merge/MergeSession";

const cli = new GitCli();
const conflictReader = new GitConflictReader(cli);

/**
 * Mark as Resolved never trusts a single signal: it requires every conflict
 * region's tracked resolution to be non-"unresolved" AND (belt-and-suspenders)
 * that no literal conflict-marker strings remain in the text actually
 * written to disk.
 */
export async function runMarkResolved(
  document: MergeCustomDocument,
  router: WebviewMessageRouter,
  outputChannel: vscode.OutputChannel
): Promise<void> {
  const session = document.session;

  const resolutionFor = (regionId: string) =>
    document.latestRegionResolutions.get(regionId) ?? session.regions.find((r) => r.id === regionId)?.resolution;

  const stillUnresolved = session.regions.filter((r) => r.type === "conflict" && resolutionFor(r.id) === "unresolved");
  if (stillUnresolved.length > 0) {
    throw new MergeError("unresolved-regions-remaining");
  }

  if (session.status === "active" || session.status === "dirty") {
    await runApplyMerge(document, router, outputChannel);
    const statusAfterApply: SessionStatus = document.session.status;
    if (statusAfterApply !== "applied") {
      // Apply was cancelled, or the user chose Reload/Compare on an external
      // change — abort Mark as Resolved rather than continuing blindly.
      return;
    }
  }

  const fullText = document.latestResultText ?? currentResultLines(session).join(session.workingTreeFormat.eol);
  if (hasUnresolvedMarkers(fullText.split(/\r\n|\n/))) {
    throw new MergeError("unresolved-regions-remaining", undefined, "conflict markers still present in Result");
  }

  await cli.run(["add", "--", session.relativeFilePath], session.repositoryRoot);

  const stillUnmerged = await conflictReader.isUnmerged(session.repositoryRoot, session.relativeFilePath);
  if (stillUnmerged) {
    throw new MergeError("mark-resolved-failed");
  }

  session.status = "resolved";
  outputChannel.appendLine(`[Mark as Resolved] git add -- ${session.relativeFilePath}`);
  router.post({ type: "resolve/success", payload: { status: session.status } });

  const closeAfterResolve = vscode.workspace.getConfiguration("smartThreeWayMerge").get<boolean>("closeAfterResolve");
  if (closeAfterResolve) {
    document.webviewPanel?.dispose();
  }
}
