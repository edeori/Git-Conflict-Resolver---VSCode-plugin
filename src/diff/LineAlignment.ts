import { RawMergeRegion } from "./DiffRegionBuilder";
import { lineRangeLength } from "./LineRange";

export interface AlignmentRow {
  regionId: string;
  oursLineCount: number;
  theirsLineCount: number;
}

/**
 * Initial per-region line counts for the Ours/Theirs panels, sent to the
 * webview so it can insert view-zone spacers to keep the two read-only
 * panels visually aligned. The Result panel's own alignment is maintained
 * live in the webview (EditorAlignment.ts) as the user edits.
 */
export function computeInitialAlignment(
  regionsWithIds: readonly { id: string; region: RawMergeRegion }[]
): AlignmentRow[] {
  return regionsWithIds.map(({ id, region }) => ({
    regionId: id,
    oursLineCount: lineRangeLength(region.oursRange),
    theirsLineCount: lineRangeLength(region.theirsRange)
  }));
}
