import { MergeRegion, MergeRegionResolution } from "./MergeRegion";
import { MergeSegment } from "./MergeDocument";

export type TransferKind = "take-ours" | "take-theirs" | "take-both" | "copy-change-block" | "copy-selected-lines";

export interface TransferOperation {
  regionId: string;
  kind: TransferKind;
}

export type TakeTransferKind = "take-ours" | "take-theirs" | "take-both";

export interface TakeTransferOperation {
  regionId: string;
  kind: TakeTransferKind;
}

const RESOLUTION_FOR_KIND: Record<Extract<TransferKind, "take-ours" | "take-theirs" | "take-both">, MergeRegionResolution> = {
  "take-ours": "ours",
  "take-theirs": "theirs",
  "take-both": "both"
};

/** Computes the replacement lines for a region's Result segment, given a Take Ours/Theirs/Both transfer. */
export function resolveTransferLines(
  region: MergeRegion,
  kind: TakeTransferKind,
  oursLines: readonly string[],
  theirsLines: readonly string[]
): string[] {
  const ours = oursLines.slice(region.oursRange.start, region.oursRange.end);
  const theirs = theirsLines.slice(region.theirsRange.start, region.theirsRange.end);

  switch (kind) {
    case "take-ours":
      return ours;
    case "take-theirs":
      return theirs;
    case "take-both":
      return [...ours, ...theirs];
  }
}

/**
 * Applies a Take Ours/Theirs/Both transfer to a session's regions and result
 * segments, returning updated copies. Pure and platform-agnostic so the same
 * logic can run in the extension host (to keep its mirrored session state in
 * sync) and be reused conceptually by the webview's TransferController.
 */
export function applyTakeTransfer(
  regions: readonly MergeRegion[],
  segments: readonly MergeSegment[],
  oursLines: readonly string[],
  theirsLines: readonly string[],
  operation: TakeTransferOperation
): { regions: MergeRegion[]; segments: MergeSegment[] } {
  const region = regions.find((r) => r.id === operation.regionId);
  if (!region) {
    return { regions: [...regions], segments: [...segments] };
  }

  const newLines = resolveTransferLines(region, operation.kind, oursLines, theirsLines);
  const resolution = RESOLUTION_FOR_KIND[operation.kind];

  const nextRegions = regions.map((r) => (r.id === region.id ? { ...r, resolution } : r));
  const nextSegments = segments.map((s) =>
    s.kind === "region" && s.regionId === region.id ? { ...s, lines: newLines } : s
  );

  return { regions: nextRegions, segments: nextSegments };
}
