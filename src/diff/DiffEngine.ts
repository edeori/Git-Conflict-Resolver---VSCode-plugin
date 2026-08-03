import { diffArrays } from "diff";

/**
 * A base-anchored line segment produced by diffing `base` against `other`.
 * Segments fully partition the base line domain [0, baseLines.length]:
 * `changed: false` segments are 1:1 equal runs, `changed: true` segments are
 * replace/insert/delete hunks (a zero-width base range means a pure insertion
 * at that base position).
 */
export interface SideSegment {
  baseStart: number;
  baseEnd: number;
  otherStart: number;
  otherEnd: number;
  changed: boolean;
}

/**
 * Adapter over the diff library in use (currently jsdiff's `diffArrays`).
 * Kept behind this interface so the underlying implementation is swappable
 * without touching the region-building logic.
 */
export interface DiffEngine {
  buildSideSegments(baseLines: readonly string[], otherLines: readonly string[]): SideSegment[];
}

export class JsDiffEngine implements DiffEngine {
  buildSideSegments(baseLines: readonly string[], otherLines: readonly string[]): SideSegment[] {
    const changes = diffArrays(baseLines as string[], otherLines as string[]);
    const segments: SideSegment[] = [];

    let baseIndex = 0;
    let otherIndex = 0;
    let i = 0;

    while (i < changes.length) {
      const change = changes[i];
      if (!change) {
        i++;
        continue;
      }

      if (!change.added && !change.removed) {
        const count = change.value.length;
        segments.push({
          baseStart: baseIndex,
          baseEnd: baseIndex + count,
          otherStart: otherIndex,
          otherEnd: otherIndex + count,
          changed: false
        });
        baseIndex += count;
        otherIndex += count;
        i++;
        continue;
      }

      // jsdiff emits at most one "removed" chunk directly followed by at
      // most one "added" chunk to represent a replace; either can appear
      // alone for a pure delete or pure insert.
      let removedCount = 0;
      let addedCount = 0;

      if (change.removed) {
        removedCount = change.value.length;
        i++;
      }

      const next = changes[i];
      if (next && next.added) {
        addedCount = next.value.length;
        i++;
      }

      segments.push({
        baseStart: baseIndex,
        baseEnd: baseIndex + removedCount,
        otherStart: otherIndex,
        otherEnd: otherIndex + addedCount,
        changed: true
      });
      baseIndex += removedCount;
      otherIndex += addedCount;
    }

    return segments;
  }
}

/** Maps a base position that is known to fall inside an unchanged run to the corresponding "other" position. */
export function mapUnchangedBasePosition(segments: readonly SideSegment[], basePosition: number): number {
  for (const segment of segments) {
    if (segment.changed) {
      continue;
    }
    if (basePosition >= segment.baseStart && basePosition <= segment.baseEnd) {
      return segment.otherStart + (basePosition - segment.baseStart);
    }
  }
  return basePosition;
}
