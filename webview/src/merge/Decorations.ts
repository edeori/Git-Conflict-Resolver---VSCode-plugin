import * as monaco from "monaco-editor";
import { MergeRegionDto } from "../state/messageProtocol";
import { MergeRegionResolution } from "../../../src/merge/MergeRegion";

function wholeLineDecoration(startLine: number, endLineExclusive: number, className: string): monaco.editor.IModelDeltaDecoration {
  const endLine = Math.max(startLine, endLineExclusive - 1);
  return {
    range: new monaco.Range(startLine, 1, endLine, 1),
    options: { isWholeLine: true, className }
  };
}

/** 1-based Monaco line number from a 0-based half-open [start, end) range. */
function toMonacoStart(zeroBasedStart: number): number {
  return zeroBasedStart + 1;
}

export function buildOursDecorations(regions: readonly MergeRegionDto[]): monaco.editor.IModelDeltaDecoration[] {
  return regions
    .filter((r) => r.type !== "unchanged" && r.oursLineCount > 0)
    .map((r) =>
      wholeLineDecoration(
        toMonacoStart(r.oursLineStart),
        toMonacoStart(r.oursLineStart) + r.oursLineCount,
        r.type === "conflict" ? "s3wm-conflict" : "s3wm-ours-changed"
      )
    );
}

export function buildTheirsDecorations(regions: readonly MergeRegionDto[]): monaco.editor.IModelDeltaDecoration[] {
  return regions
    .filter((r) => r.type !== "unchanged" && r.theirsLineCount > 0)
    .map((r) =>
      wholeLineDecoration(
        toMonacoStart(r.theirsLineStart),
        toMonacoStart(r.theirsLineStart) + r.theirsLineCount,
        r.type === "conflict" ? "s3wm-conflict" : "s3wm-theirs-changed"
      )
    );
}

const RESOLUTION_CLASS: Record<MergeRegionResolution, string> = {
  "not-required": "",
  unresolved: "s3wm-result-unresolved",
  ours: "s3wm-result-resolved-ours",
  theirs: "s3wm-result-resolved-theirs",
  both: "s3wm-result-resolved-both",
  manual: "s3wm-result-resolved-manual"
};

export function resultDecorationClassName(resolution: MergeRegionResolution): string {
  return RESOLUTION_CLASS[resolution];
}
