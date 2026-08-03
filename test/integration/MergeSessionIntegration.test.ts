import { describe, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import * as path from "node:path";
import { loadMergeSessionForFile, isSupportedConflict } from "../../src/merge/MergeSessionLoader";
import { applyTakeTransfer } from "../../src/merge/MergeOperation";
import { currentResultLines, unresolvedRegionCount } from "../../src/merge/MergeSession";
import { renderTextDocument } from "../../src/merge/TextDocument";
import { snapshotFile, snapshotsMatch } from "../../src/merge/WorkingTreeSnapshot";
import { GitCli } from "../../src/git/GitCli";
import { GitConflictReader } from "../../src/git/GitConflictReader";
import { MergeError } from "../../src/common/errors";
import { createBothModifiedConflictRepo, createResolvedRepo, gitRaw } from "./gitFixture";

const cli = new GitCli();
const conflictReader = new GitConflictReader(cli);

describe("real Git repository: both-modified conflict", () => {
  it("recognizes the both-modified conflict and reads stages 1/2/3", async () => {
    const { filePath } = createBothModifiedConflictRepo();

    expect(await isSupportedConflict(filePath)).toBe(true);

    const session = await loadMergeSessionForFile(filePath);
    expect(session.status).toBe("active");
    expect(unresolvedRegionCount(session)).toBe(1);

    const conflictRegion = session.regions.find((r) => r.type === "conflict");
    expect(conflictRegion).toBeDefined();
  });

  it("takes ours, applies to the working tree, and resolves cleanly", async () => {
    const { repoRoot, filePath, relativeFilePath } = createBothModifiedConflictRepo();
    const session = await loadMergeSessionForFile(filePath);

    const conflictRegion = session.regions.find((r) => r.type === "conflict")!;
    const result = applyTakeTransfer(session.regions, session.resultSegments, session.ours.lines, session.theirs.lines, {
      regionId: conflictRegion.id,
      kind: "take-ours"
    });
    session.regions = result.regions;
    session.resultSegments = result.segments;

    expect(unresolvedRegionCount(session)).toBe(0);

    const finalLines = session.resultSegments.flatMap((s) => s.lines);
    expect(finalLines).toEqual(["line1", "MAIN-CHANGE", "line3"]);

    const buffer = renderTextDocument(currentResultLines(session), session.workingTreeFormat);
    await fs.writeFile(filePath, buffer);

    // Apply must not stage the file.
    let stages = await conflictReader.getUnmergedStages(repoRoot, relativeFilePath);
    expect(stages.base).toBeDefined();

    await cli.run(["add", "--", relativeFilePath], repoRoot);

    const stillUnmerged = await conflictReader.isUnmerged(repoRoot, relativeFilePath);
    expect(stillUnmerged).toBe(false);
  });

  it("detects an external working-tree modification via snapshot mismatch", async () => {
    const { filePath } = createBothModifiedConflictRepo();
    const session = await loadMergeSessionForFile(filePath);

    await fs.appendFile(filePath, "external edit\n");
    const currentSnapshot = await snapshotFile(filePath);

    expect(snapshotsMatch(currentSnapshot, session.workingTreeSnapshot)).toBe(false);
  });

  it("invalidates after the merge is aborted (stages disappear)", async () => {
    const { repoRoot, filePath, relativeFilePath } = createBothModifiedConflictRepo();
    await loadMergeSessionForFile(filePath); // sanity: loads fine before abort

    gitRaw(["merge", "--abort"], repoRoot);

    const stages = await conflictReader.getUnmergedStages(repoRoot, relativeFilePath);
    expect(stages.base).toBeUndefined();
    expect(stages.ours).toBeUndefined();
    expect(stages.theirs).toBeUndefined();
  });

  it("rejects a file that isn't conflicted at all", async () => {
    const { filePath } = createResolvedRepo();
    await expect(loadMergeSessionForFile(filePath)).rejects.toThrow(MergeError);
    await expect(isSupportedConflict(filePath)).resolves.toBe(false);
  });

  it("resolves the repository root and relative path for a nested file", async () => {
    const { repoRoot, relativeFilePath } = createBothModifiedConflictRepo();
    const absolute = path.join(repoRoot, relativeFilePath);
    const session = await loadMergeSessionForFile(absolute);
    expect(session.repositoryRoot).toBe(await fs.realpath(repoRoot));
    expect(session.relativeFilePath).toBe(relativeFilePath);
  });
});
