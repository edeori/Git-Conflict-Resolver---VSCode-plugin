import * as vscode from "vscode";
import { MergeSession } from "../merge/MergeSession";

const LARGE_FILE_LINE_THRESHOLD = 20000;

/** Non-blocking heads-up for very large or line-heavy conflicted files (section 14 of the spec). */
export function warnIfLargeFile(session: MergeSession): void {
  const thresholdBytes = vscode.workspace
    .getConfiguration("smartThreeWayMerge")
    .get<number>("largeFileWarningBytes", 5 * 1024 * 1024);

  const approxBytes = session.workingTreeSnapshot.size;
  const lineCount = Math.max(session.ours.lines.length, session.theirs.lines.length, session.base.lines.length);

  if (approxBytes >= thresholdBytes || lineCount >= LARGE_FILE_LINE_THRESHOLD) {
    void vscode.window.showWarningMessage(
      `Smart Three-Way Merge: "${session.relativeFilePath}" is large (${lineCount} lines). Editing may be slower than usual.`
    );
  }
}
