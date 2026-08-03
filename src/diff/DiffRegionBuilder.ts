import { DiffEngine, SideSegment, mapUnchangedBasePosition } from "./DiffEngine";
import { LineRange } from "./LineRange";

export type RawRegionType =
  | "unchanged"
  | "ours-only-change"
  | "theirs-only-change"
  | "compatible-change"
  | "conflict";

export interface RawMergeRegion {
  type: RawRegionType;
  baseRange: LineRange;
  oursRange: LineRange;
  theirsRange: LineRange;
}

interface ChangedInterval {
  baseStart: number;
  baseEnd: number;
  otherStart: number;
  otherEnd: number;
  side: "ours" | "theirs";
}

function extractChangedIntervals(segments: SideSegment[], side: "ours" | "theirs"): ChangedInterval[] {
  return segments
    .filter((s) => s.changed)
    .map((s) => ({ baseStart: s.baseStart, baseEnd: s.baseEnd, otherStart: s.otherStart, otherEnd: s.otherEnd, side }));
}

function intervalsTouch(a: { baseStart: number; baseEnd: number }, b: { baseStart: number; baseEnd: number }): boolean {
  const aZero = a.baseStart === a.baseEnd;
  const bZero = b.baseStart === b.baseEnd;

  if (!aZero && !bZero) {
    // Two real (non-empty) base ranges: merge only on a genuine overlap.
    // Adjacent-but-touching ranges (e.g. [1,2) and [2,4)) are independent
    // edits and should stay as separate ours-only/theirs-only regions,
    // matching how Git itself auto-merges non-overlapping hunks.
    return a.baseStart < b.baseEnd && b.baseStart < a.baseEnd;
  }

  if (aZero && bZero) {
    // Two pure insertions: only a genuine conflict if at the exact same point.
    return a.baseStart === b.baseStart;
  }

  // One side is a pure insertion at a base position: it merges with the
  // other range only if that position falls inside (or right at the edge
  // of) the other range, per diff3-style hunk bridging.
  const zero = aZero ? a : b;
  const nonZero = aZero ? b : a;
  return zero.baseStart >= nonZero.baseStart && zero.baseStart <= nonZero.baseEnd;
}

interface MergedGroup {
  baseStart: number;
  baseEnd: number;
  ours: ChangedInterval[];
  theirs: ChangedInterval[];
}

function mergeChangedIntervals(intervals: ChangedInterval[]): MergedGroup[] {
  const sorted = [...intervals].sort((a, b) => a.baseStart - b.baseStart || a.baseEnd - b.baseEnd);
  const groups: MergedGroup[] = [];

  for (const interval of sorted) {
    const last = groups[groups.length - 1];
    if (last && intervalsTouch(last, interval)) {
      last.baseStart = Math.min(last.baseStart, interval.baseStart);
      last.baseEnd = Math.max(last.baseEnd, interval.baseEnd);
      last[interval.side].push(interval);
    } else {
      const group: MergedGroup = { baseStart: interval.baseStart, baseEnd: interval.baseEnd, ours: [], theirs: [] };
      group[interval.side].push(interval);
      groups.push(group);
    }
  }

  // A single merge pass can leave newly-overlapping groups behind it once
  // ranges are widened by later members; repeat until stable (bounded by
  // interval count, so this terminates quickly for realistic file sizes).
  let stable = false;
  let current = groups;
  while (!stable) {
    stable = true;
    const next: MergedGroup[] = [];
    for (const group of current) {
      const last = next[next.length - 1];
      if (last && intervalsTouch(last, group)) {
        last.baseStart = Math.min(last.baseStart, group.baseStart);
        last.baseEnd = Math.max(last.baseEnd, group.baseEnd);
        last.ours.push(...group.ours);
        last.theirs.push(...group.theirs);
        stable = false;
      } else {
        next.push(group);
      }
    }
    current = next;
  }

  return current;
}

function otherRangeFromMembers(members: ChangedInterval[]): LineRange {
  const start = Math.min(...members.map((m) => m.otherStart));
  const end = Math.max(...members.map((m) => m.otherEnd));
  return { start, end };
}

export class DiffRegionBuilder {
  constructor(private readonly diffEngine: DiffEngine) {}

  build(baseLines: readonly string[], oursLines: readonly string[], theirsLines: readonly string[]): RawMergeRegion[] {
    const oursSegments = this.diffEngine.buildSideSegments(baseLines, oursLines);
    const theirsSegments = this.diffEngine.buildSideSegments(baseLines, theirsLines);

    const changedIntervals = [
      ...extractChangedIntervals(oursSegments, "ours"),
      ...extractChangedIntervals(theirsSegments, "theirs")
    ];
    const groups = mergeChangedIntervals(changedIntervals).sort((a, b) => a.baseStart - b.baseStart);

    const regions: RawMergeRegion[] = [];
    let cursor = 0;

    const pushUnchangedGap = (from: number, to: number) => {
      if (to <= from) {
        return;
      }
      regions.push({
        type: "unchanged",
        baseRange: { start: from, end: to },
        oursRange: {
          start: mapUnchangedBasePosition(oursSegments, from),
          end: mapUnchangedBasePosition(oursSegments, to)
        },
        theirsRange: {
          start: mapUnchangedBasePosition(theirsSegments, from),
          end: mapUnchangedBasePosition(theirsSegments, to)
        }
      });
    };

    for (const group of groups) {
      pushUnchangedGap(cursor, group.baseStart);

      const oursRange = group.ours.length > 0
        ? otherRangeFromMembers(group.ours)
        : { start: mapUnchangedBasePosition(oursSegments, group.baseStart), end: mapUnchangedBasePosition(oursSegments, group.baseEnd) };
      const theirsRange = group.theirs.length > 0
        ? otherRangeFromMembers(group.theirs)
        : { start: mapUnchangedBasePosition(theirsSegments, group.baseStart), end: mapUnchangedBasePosition(theirsSegments, group.baseEnd) };

      let type: RawRegionType;
      if (group.ours.length > 0 && group.theirs.length === 0) {
        type = "ours-only-change";
      } else if (group.theirs.length > 0 && group.ours.length === 0) {
        type = "theirs-only-change";
      } else {
        const oursText = oursLines.slice(oursRange.start, oursRange.end).join("\n");
        const theirsText = theirsLines.slice(theirsRange.start, theirsRange.end).join("\n");
        type = oursText === theirsText ? "compatible-change" : "conflict";
      }

      regions.push({
        type,
        baseRange: { start: group.baseStart, end: group.baseEnd },
        oursRange,
        theirsRange
      });

      cursor = group.baseEnd;
    }

    pushUnchangedGap(cursor, baseLines.length);

    return regions;
  }
}
