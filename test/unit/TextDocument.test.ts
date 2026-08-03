import { describe, expect, it } from "vitest";
import { parseTextDocument, renderTextDocument } from "../../src/merge/TextDocument";
import { MergeError } from "../../src/common/errors";

describe("parseTextDocument / renderTextDocument", () => {
  it("round-trips LF content with a final newline", () => {
    const buffer = Buffer.from("a\nb\nc\n", "utf8");
    const doc = parseTextDocument(buffer);

    expect(doc.lines).toEqual(["a", "b", "c"]);
    expect(doc.eol).toBe("\n");
    expect(doc.hasFinalNewline).toBe(true);

    const rendered = renderTextDocument(doc.lines, doc);
    expect(rendered.toString("utf8")).toBe("a\nb\nc\n");
  });

  it("round-trips CRLF content without a final newline", () => {
    const buffer = Buffer.from("a\r\nb\r\nc", "utf8");
    const doc = parseTextDocument(buffer);

    expect(doc.lines).toEqual(["a", "b", "c"]);
    expect(doc.eol).toBe("\r\n");
    expect(doc.hasFinalNewline).toBe(false);

    const rendered = renderTextDocument(doc.lines, doc);
    expect(rendered.toString("utf8")).toBe("a\r\nb\r\nc");
  });

  it("detects and strips a UTF-8 BOM, restoring it on render", () => {
    const buffer = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from("a\nb\n", "utf8")]);
    const doc = parseTextDocument(buffer);

    expect(doc.hasBom).toBe(true);
    expect(doc.lines).toEqual(["a", "b"]);

    const rendered = renderTextDocument(doc.lines, doc);
    expect(rendered.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  });

  it("rejects binary content containing a null byte", () => {
    const buffer = Buffer.from([0x61, 0x00, 0x62]);
    expect(() => parseTextDocument(buffer)).toThrow(MergeError);
  });
});
