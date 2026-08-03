import { LineRange } from "../diff/LineRange";
import { RawRegionType } from "../diff/DiffRegionBuilder";

export type MergeRegionType = RawRegionType;

export type MergeRegionResolution =
  | "not-required"
  | "unresolved"
  | "ours"
  | "theirs"
  | "both"
  | "manual";

export interface MergeRegion {
  id: string;
  type: MergeRegionType;
  baseRange: LineRange;
  oursRange: LineRange;
  theirsRange: LineRange;
  resultSegmentId: string;
  resolution: MergeRegionResolution;
}

export function initialResolutionFor(type: MergeRegionType): MergeRegionResolution {
  switch (type) {
    case "unchanged":
      return "not-required";
    case "ours-only-change":
      return "ours";
    case "theirs-only-change":
      return "theirs";
    case "compatible-change":
      return "both";
    case "conflict":
      return "unresolved";
  }
}

export function isConflictRegion(region: MergeRegion): boolean {
  return region.type === "conflict";
}
