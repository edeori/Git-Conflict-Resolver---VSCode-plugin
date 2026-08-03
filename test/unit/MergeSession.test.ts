import { describe, expect, it } from "vitest";
import { createMergeSession, currentResultLines, unresolvedRegionCount } from "../../src/merge/MergeSession";

function buf(text: string): Buffer {
  return Buffer.from(text, "utf8");
}

describe("createMergeSession", () => {
  it("builds a session whose Result reproduces the working tree's git-merged output verbatim", () => {
    const base = "a\nb\nc\n";
    const ours = "a\nOURS\nc\n";
    const theirs = "a\nTHEIRS\nc\n";
    // What Git itself would have written to the working tree for this conflict.
    const workingTree = "a\n<<<<<<< HEAD\nOURS\n=======\nTHEIRS\n>>>>>>> branch\nc\n";

    const session = createMergeSession({
      repositoryRoot: "/repo",
      absoluteFilePath: "/repo/file.txt",
      relativeFilePath: "file.txt",
      baseBuffer: buf(base),
      oursBuffer: buf(ours),
      theirsBuffer: buf(theirs),
      workingTreeBuffer: buf(workingTree),
      workingTreeSnapshot: { contentHash: "x", mtimeMs: 0, size: workingTree.length }
    });

    expect(session.status).toBe("active");
    expect(unresolvedRegionCount(session)).toBe(1);

    const resultLines = currentResultLines(session);
    expect(resultLines).toEqual([
      "a",
      "<<<<<<< HEAD",
      "OURS",
      "=======",
      "THEIRS",
      ">>>>>>> branch",
      "c"
    ]);

    const conflictRegion = session.regions.find((r) => r.type === "conflict");
    expect(conflictRegion).toBeDefined();
    expect(conflictRegion?.resultSegmentId).not.toBe("");
  });

  it("produces zero unresolved regions when Git already auto-merged everything", () => {
    const base = "a\nb\nc\n";
    const ours = "a\nB\nc\n";
    const theirs = "a\nB\nc\n"; // same edit on both sides => compatible-change, git auto-merges
    const workingTree = "a\nB\nc\n";

    const session = createMergeSession({
      repositoryRoot: "/repo",
      absoluteFilePath: "/repo/file.txt",
      relativeFilePath: "file.txt",
      baseBuffer: buf(base),
      oursBuffer: buf(ours),
      theirsBuffer: buf(theirs),
      workingTreeBuffer: buf(workingTree),
      workingTreeSnapshot: { contentHash: "x", mtimeMs: 0, size: workingTree.length }
    });

    expect(unresolvedRegionCount(session)).toBe(0);
    expect(currentResultLines(session)).toEqual(["a", "B", "c"]);
  });
});
