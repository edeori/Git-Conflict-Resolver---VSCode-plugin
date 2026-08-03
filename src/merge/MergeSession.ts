import { randomUUID } from "node:crypto";
import { JsDiffEngine } from "../diff/DiffEngine";
import { DiffRegionBuilder } from "../diff/DiffRegionBuilder";
import { computeInitialAlignment, AlignmentRow } from "../diff/LineAlignment";
import { ImmutableTextDocument, parseTextDocument } from "./TextDocument";
import { parseConflictMarkers } from "./ConflictMarkerParser";
import { MergeRegion, initialResolutionFor } from "./MergeRegion";
import { MergeSegment, buildInitialSegments, flattenSegments } from "./MergeDocument";
import { WorkingTreeSnapshot } from "./WorkingTreeSnapshot";
import { MergeError } from "../common/errors";

export type SessionStatus =
  | "loading"
  | "active"
  | "dirty"
  | "applied"
  | "resolved"
  | "invalidated"
  | "error";

export interface MergeSession {
  id: string;
  repositoryRoot: string;
  absoluteFilePath: string;
  relativeFilePath: string;

  base: ImmutableTextDocument;
  ours: ImmutableTextDocument;
  theirs: ImmutableTextDocument;

  resultSegments: MergeSegment[];
  regions: MergeRegion[];
  alignment: AlignmentRow[];

  /** EOL/final-newline/BOM of the working tree file at session load, preserved on Apply. */
  workingTreeFormat: Pick<ImmutableTextDocument, "eol" | "hasFinalNewline" | "hasBom">;
  workingTreeSnapshot: WorkingTreeSnapshot;
  status: SessionStatus;
}

export interface CreateMergeSessionInput {
  repositoryRoot: string;
  absoluteFilePath: string;
  relativeFilePath: string;
  baseBuffer: Buffer;
  oursBuffer: Buffer;
  theirsBuffer: Buffer;
  workingTreeBuffer: Buffer;
  workingTreeSnapshot: WorkingTreeSnapshot;
}

const diffRegionBuilder = new DiffRegionBuilder(new JsDiffEngine());

export function createMergeSession(input: CreateMergeSessionInput): MergeSession {
  const base = parseTextDocument(input.baseBuffer);
  const ours = parseTextDocument(input.oursBuffer);
  const theirs = parseTextDocument(input.theirsBuffer);
  const workingTree = parseTextDocument(input.workingTreeBuffer);

  const rawRegions = diffRegionBuilder.build(base.lines, ours.lines, theirs.lines);

  const regions: MergeRegion[] = rawRegions.map((raw) => ({
    id: randomUUID(),
    type: raw.type,
    baseRange: raw.baseRange,
    oursRange: raw.oursRange,
    theirsRange: raw.theirsRange,
    resultSegmentId: "",
    resolution: initialResolutionFor(raw.type)
  }));

  const blocks = parseConflictMarkers(workingTree.lines);

  let segments: MergeSegment[];
  try {
    segments = buildInitialSegments(blocks, regions, () => randomUUID());
  } catch (error) {
    throw error instanceof MergeError ? error : new MergeError("invalid-marker-structure", error);
  }

  for (const segment of segments) {
    if (segment.kind === "region") {
      const region = regions.find((r) => r.id === segment.regionId);
      if (region) {
        region.resultSegmentId = segment.id;
      }
    }
  }

  const alignment = computeInitialAlignment(regions.map((region) => ({ id: region.id, region })));

  return {
    id: randomUUID(),
    repositoryRoot: input.repositoryRoot,
    absoluteFilePath: input.absoluteFilePath,
    relativeFilePath: input.relativeFilePath,
    base,
    ours,
    theirs,
    resultSegments: segments,
    regions,
    alignment,
    workingTreeFormat: { eol: workingTree.eol, hasFinalNewline: workingTree.hasFinalNewline, hasBom: workingTree.hasBom },
    workingTreeSnapshot: input.workingTreeSnapshot,
    status: "active"
  };
}

export function currentResultLines(session: MergeSession): string[] {
  return flattenSegments(session.resultSegments);
}

export function unresolvedRegionCount(session: MergeSession): number {
  return session.regions.filter((r) => r.resolution === "unresolved").length;
}

export function conflictRegionCount(session: MergeSession): number {
  return session.regions.filter((r) => r.type === "conflict").length;
}
