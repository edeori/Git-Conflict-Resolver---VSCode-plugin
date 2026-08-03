import type * as monaco from "monaco-editor";
import { MergeSessionDto, MergeRegionDto } from "./messageProtocol";
import { MergeRegionResolution } from "../../../src/merge/MergeRegion";

export interface ConflictTracking {
  regionId: string;
  /** Index into resultDecorations, kept in the same order for the collection's ranges. */
  decorationIndex: number;
}

/**
 * Client-side mirror of the merge session. Only `conflict`-type regions are
 * tracked with a live Monaco decoration (their Result line range moves as
 * the user edits); every other region type is already resolved into plain
 * Result text by Git and needs no further identity tracking.
 */
export class MergeStore {
  readonly dto: MergeSessionDto;
  readonly regions: Map<string, MergeRegionDto & { resolution: MergeRegionResolution }>;
  readonly conflictOrder: string[];
  /** The raw `<<<<<<<`/`=======`/`>>>>>>>` marker block Git originally wrote for each conflict region, for Discard. */
  readonly originalRegionLines: Map<string, string[]>;

  oursEditor!: monaco.editor.IStandaloneCodeEditor;
  theirsEditor!: monaco.editor.IStandaloneCodeEditor;
  resultEditor!: monaco.editor.IStandaloneCodeEditor;

  resultDecorations!: monaco.editor.IEditorDecorationsCollection;
  currentConflictIndex = 0;
  isSyncingScroll = false;

  constructor(dto: MergeSessionDto) {
    this.dto = dto;
    this.regions = new Map(dto.regions.map((r) => [r.id, { ...r }]));
    this.conflictOrder = dto.regions.filter((r) => r.type === "conflict").map((r) => r.id);
    this.originalRegionLines = new Map(
      dto.resultSegments
        .filter((s): s is typeof s & { kind: "region"; regionId: string } => s.kind === "region" && s.regionId !== undefined)
        .map((s) => [s.regionId, s.lines])
    );
  }

  get unresolvedCount(): number {
    let count = 0;
    for (const id of this.conflictOrder) {
      if (this.regions.get(id)?.resolution === "unresolved") {
        count++;
      }
    }
    return count;
  }

  currentConflictRegionId(): string | undefined {
    return this.conflictOrder[this.currentConflictIndex];
  }

  setResolution(regionId: string, resolution: MergeRegionResolution): void {
    const region = this.regions.get(regionId);
    if (region) {
      region.resolution = resolution;
    }
  }
}
