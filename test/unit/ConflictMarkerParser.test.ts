import { describe, expect, it } from "vitest";
import { hasUnresolvedMarkers, parseConflictMarkers } from "../../src/merge/ConflictMarkerParser";
import { MergeError } from "../../src/common/errors";

describe("parseConflictMarkers", () => {
  it("parses plain text around a single 2-way marker block", () => {
    const lines = [
      "line1",
      "<<<<<<< HEAD",
      "ours-a",
      "ours-b",
      "=======",
      "theirs-a",
      ">>>>>>> feature-branch",
      "line2"
    ];

    const blocks = parseConflictMarkers(lines);

    expect(blocks).toHaveLength(3);
    expect(blocks[0]).toEqual({ kind: "plain", lines: ["line1"] });
    expect(blocks[1]).toMatchObject({
      kind: "marker",
      oursHeader: "<<<<<<< HEAD",
      oursLines: ["ours-a", "ours-b"],
      theirsLines: ["theirs-a"],
      theirsHeader: ">>>>>>> feature-branch"
    });
    expect(blocks[2]).toEqual({ kind: "plain", lines: ["line2"] });
  });

  it("parses diff3-style markers with a base section", () => {
    const lines = [
      "<<<<<<< HEAD",
      "ours",
      "||||||| merged common ancestors",
      "base",
      "=======",
      "theirs",
      ">>>>>>> branch"
    ];

    const blocks = parseConflictMarkers(lines);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({ kind: "marker", baseLines: ["base"] });
  });

  it("supports multiple marker blocks in one file", () => {
    const lines = [
      "<<<<<<< HEAD",
      "a1",
      "=======",
      "a2",
      ">>>>>>> b",
      "middle",
      "<<<<<<< HEAD",
      "c1",
      "=======",
      "c2",
      ">>>>>>> b"
    ];

    const blocks = parseConflictMarkers(lines);
    expect(blocks.filter((b) => b.kind === "marker")).toHaveLength(2);
    expect(blocks.filter((b) => b.kind === "plain")).toHaveLength(1);
  });

  it("throws on a missing ======= separator", () => {
    const lines = ["<<<<<<< HEAD", "ours", ">>>>>>> branch"];
    expect(() => parseConflictMarkers(lines)).toThrow(MergeError);
  });

  it("throws on a missing closing marker", () => {
    const lines = ["<<<<<<< HEAD", "ours", "=======", "theirs"];
    expect(() => parseConflictMarkers(lines)).toThrow(MergeError);
  });
});

describe("hasUnresolvedMarkers", () => {
  it("detects leftover marker lines", () => {
    expect(hasUnresolvedMarkers(["a", "<<<<<<< HEAD", "b"])).toBe(true);
    expect(hasUnresolvedMarkers(["a", "b", "c"])).toBe(false);
  });
});
