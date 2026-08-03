import { MergeError } from "../common/errors";

export type Eol = "\n" | "\r\n";

export interface ImmutableTextDocument {
  readonly content: string;
  readonly lines: readonly string[];
  readonly eol: Eol;
  readonly hasFinalNewline: boolean;
  readonly hasBom: boolean;
}

const UTF8_BOM = Buffer.from([0xef, 0xbb, 0xbf]);

function stripBom(buffer: Buffer): { text: Buffer; hasBom: boolean } {
  if (buffer.length >= 3 && buffer.subarray(0, 3).equals(UTF8_BOM)) {
    return { text: buffer.subarray(3), hasBom: true };
  }
  return { text: buffer, hasBom: false };
}

function assertNotBinary(buffer: Buffer): void {
  if (buffer.includes(0)) {
    throw new MergeError("binary-file-not-supported");
  }
}

function detectEol(content: string): Eol {
  const firstLf = content.indexOf("\n");
  if (firstLf === -1) {
    return "\n";
  }
  return content[firstLf - 1] === "\r" ? "\r\n" : "\n";
}

/** Parses raw file bytes into an immutable, line-oriented document, rejecting binary content. */
export function parseTextDocument(buffer: Buffer): ImmutableTextDocument {
  assertNotBinary(buffer);

  const { text, hasBom } = stripBom(buffer);
  const content = text.toString("utf8");
  const eol = detectEol(content);
  const hasFinalNewline = content.length > 0 && content.endsWith(eol);

  const normalized = hasFinalNewline ? content.slice(0, -eol.length) : content;
  const lines = normalized.length === 0 && content.length === 0 ? [] : normalized.split(eol);

  return { content, lines, eol, hasFinalNewline, hasBom };
}

/** Renders a line array back to text, honoring the original EOL/final-newline/BOM. */
export function renderTextDocument(
  lines: readonly string[],
  format: Pick<ImmutableTextDocument, "eol" | "hasFinalNewline" | "hasBom">
): Buffer {
  let text = lines.join(format.eol);
  if (format.hasFinalNewline && lines.length > 0) {
    text += format.eol;
  }
  const body = Buffer.from(text, "utf8");
  return format.hasBom ? Buffer.concat([UTF8_BOM, body]) : body;
}
