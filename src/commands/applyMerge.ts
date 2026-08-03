import * as vscode from "vscode";
import { promises as fs } from "node:fs";
import { MergeCustomDocument } from "../editor/MergeDocumentProvider";
import { WebviewMessageRouter } from "../editor/WebviewMessageRouter";
import { snapshotFile, snapshotsMatch } from "../merge/WorkingTreeSnapshot";
import { renderTextDocument } from "../merge/TextDocument";
import { currentResultLines } from "../merge/MergeSession";
import { GitCli } from "../git/GitCli";
import { GitConflictReader } from "../git/GitConflictReader";
import { MergeError } from "../common/errors";
import { confirmExternalChange } from "./externalChangeGuard";
import { openCompareView } from "./compareView";

const cli = new GitCli();
const conflictReader = new GitConflictReader(cli);

function currentResultText(document: MergeCustomDocument): string {
  if (document.latestResultText != null) {
    return document.latestResultText;
  }
  const { eol } = document.session.workingTreeFormat;
  return currentResultLines(document.session).join(eol);
}

/**
 * Writes the Result to the working tree file. Never runs `git add` — that is
 * exclusively Mark as Resolved's responsibility.
 */
export async function runApplyMerge(
  document: MergeCustomDocument,
  router: WebviewMessageRouter,
  outputChannel: vscode.OutputChannel,
  options: { skipExternalChangeCheck?: boolean } = {}
): Promise<void> {
  const session = document.session;

  if (!options.skipExternalChangeCheck) {
    const currentSnapshot = await snapshotFile(session.absoluteFilePath).catch(() => undefined);
    if (!currentSnapshot || !snapshotsMatch(currentSnapshot, session.workingTreeSnapshot)) {
      router.post({ type: "external-change/detected", payload: { message: "Working tree changed externally" } });
      const choice = await confirmExternalChange(session.relativeFilePath);

      if (choice === "cancel") {
        return;
      }
      if (choice === "reload") {
        await document.controller?.reload();
        return;
      }
      if (choice === "compare") {
        await openCompareView(session.relativeFilePath, session.absoluteFilePath, currentResultText(document));
        return;
      }
      // "overwrite": explicit, conscious choice — fall through and proceed.
    }
  }

  const stages = await conflictReader.getUnmergedStages(session.repositoryRoot, session.relativeFilePath);
  if (!stages.base || !stages.ours || !stages.theirs) {
    throw new MergeError("repository-state-changed", undefined, "Git stages are no longer all present");
  }

  const eol = session.workingTreeFormat.eol;
  const fullText = currentResultText(document);
  const lines = fullText.length === 0 ? [] : fullText.split(eol);
  const buffer = renderTextDocument(lines, session.workingTreeFormat);

  try {
    await fs.writeFile(session.absoluteFilePath, buffer);
  } catch (error) {
    throw new MergeError("apply-failed", error);
  }

  session.workingTreeSnapshot = await snapshotFile(session.absoluteFilePath);
  session.status = "applied";

  outputChannel.appendLine(`[Apply] Wrote Result to ${session.absoluteFilePath}`);
  router.post({ type: "apply/success", payload: { status: session.status } });
}
