import { MergeError } from "../common/errors";
import { ParsedBlock } from "./ConflictMarkerParser";
import { MergeRegion } from "./MergeRegion";

export interface PlainTextSegment {
  id: string;
  kind: "plain";
  lines: string[];
}

export interface MergeRegionSegment {
  id: string;
  kind: "region";
  regionId: string;
  lines: string[];
}

export type MergeSegment = PlainTextSegment | MergeRegionSegment;

export function flattenSegments(segments: readonly MergeSegment[]): string[] {
  const lines: string[] = [];
  for (const segment of segments) {
    lines.push(...segment.lines);
  }
  return lines;
}

/**
 * Reconciles the working-tree file's parsed blocks (plain runs + conflict
 * marker blocks — Git's own merge output) with the base/ours/theirs diff
 * regions, producing the Result document's initial segment layout.
 *
 * Every `conflict` region must correspond, in order, to one marker block in
 * the working tree; anything else (unchanged/ours-only/theirs-only/
 * compatible-change) is represented as plain text taken directly from the
 * working tree, since Git already auto-merged those parts.
 */
export function buildInitialSegments(
  blocks: readonly ParsedBlock[],
  regions: readonly MergeRegion[],
  makeSegmentId: () => string
): MergeSegment[] {
  const conflictRegions = regions.filter((r) => r.type === "conflict");
  let conflictIndex = 0;
  const segments: MergeSegment[] = [];

  for (const block of blocks) {
    if (block.kind === "plain") {
      if (block.lines.length > 0) {
        segments.push({ id: makeSegmentId(), kind: "plain", lines: block.lines });
      }
      continue;
    }

    const region = conflictRegions[conflictIndex];
    if (!region) {
      throw new MergeError(
        "invalid-marker-structure",
        undefined,
        "found more conflict marker blocks than computed conflict regions"
      );
    }
    conflictIndex++;

    const rawBlockLines = [
      block.oursHeader,
      ...block.oursLines,
      ...(block.baseLines ? ["|||||||", ...block.baseLines] : []),
      "=======",
      ...block.theirsLines,
      block.theirsHeader
    ];

    segments.push({ id: makeSegmentId(), kind: "region", regionId: region.id, lines: rawBlockLines });
  }

  if (conflictIndex !== conflictRegions.length) {
    throw new MergeError(
      "invalid-marker-structure",
      undefined,
      "found more computed conflict regions than conflict marker blocks"
    );
  }

  return segments;
}
