/** Half-open line range [start, end) in a document's line array. */
export interface LineRange {
  start: number;
  end: number;
}

export function lineRangeLength(range: LineRange): number {
  return range.end - range.start;
}

export function isEmptyRange(range: LineRange): boolean {
  return range.end <= range.start;
}
