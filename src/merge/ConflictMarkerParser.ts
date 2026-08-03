import { MergeError } from "../common/errors";

export interface PlainBlock {
  kind: "plain";
  lines: string[];
}

export interface ConflictMarkerBlock {
  kind: "marker";
  oursHeader: string;
  oursLines: string[];
  /** Present only when Git was configured with `merge.conflictStyle = diff3`. */
  baseLines?: string[];
  theirsLines: string[];
  theirsHeader: string;
}

export type ParsedBlock = PlainBlock | ConflictMarkerBlock;

const OURS_START = "<<<<<<< ";
const BASE_START = "||||||| ";
const SEPARATOR = "=======";
const THEIRS_END = ">>>>>>> ";

/**
 * Splits working-tree lines into plain text runs and conflict-marker blocks.
 * Supports both the default 2-way marker style and the optional diff3 style
 * (which adds a `|||||||` base section).
 */
export function parseConflictMarkers(lines: readonly string[]): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  let plain: string[] = [];
  let i = 0;

  const flushPlain = () => {
    if (plain.length > 0) {
      blocks.push({ kind: "plain", lines: plain });
      plain = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (!line.startsWith(OURS_START)) {
      plain.push(line);
      i++;
      continue;
    }

    flushPlain();
    const oursHeader = line;
    i++;

    const oursLines: string[] = [];
    while (i < lines.length && !(lines[i] ?? "").startsWith(BASE_START) && (lines[i] ?? "") !== SEPARATOR) {
      oursLines.push(lines[i] ?? "");
      i++;
    }

    let baseLines: string[] | undefined;
    if (i < lines.length && (lines[i] ?? "").startsWith(BASE_START)) {
      i++;
      baseLines = [];
      while (i < lines.length && (lines[i] ?? "") !== SEPARATOR) {
        baseLines.push(lines[i] ?? "");
        i++;
      }
    }

    if (i >= lines.length || (lines[i] ?? "") !== SEPARATOR) {
      throw new MergeError("invalid-marker-structure", undefined, "missing =======");
    }
    i++;

    const theirsLines: string[] = [];
    while (i < lines.length && !(lines[i] ?? "").startsWith(THEIRS_END)) {
      theirsLines.push(lines[i] ?? "");
      i++;
    }

    if (i >= lines.length) {
      throw new MergeError("invalid-marker-structure", undefined, "missing >>>>>>>");
    }
    const theirsHeader = lines[i] ?? "";
    i++;

    blocks.push({ kind: "marker", oursHeader, oursLines, baseLines, theirsLines, theirsHeader });
  }

  flushPlain();
  return blocks;
}

export function hasUnresolvedMarkers(lines: readonly string[]): boolean {
  return lines.some(
    (line) =>
      line.startsWith(OURS_START) ||
      line === SEPARATOR ||
      line.startsWith(THEIRS_END) ||
      line.startsWith(BASE_START)
  );
}
