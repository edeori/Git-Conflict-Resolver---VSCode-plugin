import { describe, expect, it } from "vitest";
import { parseLsFilesUnmergedOutput } from "../../src/git/GitConflictReader";
import { isBothModifiedConflict } from "../../src/git/GitConflictTypes";

describe("parseLsFilesUnmergedOutput", () => {
  it("parses all three stages for a both-modified conflict", () => {
    const stdout = [
      "100644 aaaa1111111111111111111111111111111111 1\tfile.txt",
      "100644 bbbb2222222222222222222222222222222222 2\tfile.txt",
      "100644 cccc3333333333333333333333333333333333 3\tfile.txt",
      ""
    ].join("\n");

    const result = parseLsFilesUnmergedOutput(stdout, "file.txt");

    expect(result.base?.sha).toBe("aaaa1111111111111111111111111111111111");
    expect(result.ours?.sha).toBe("bbbb2222222222222222222222222222222222");
    expect(result.theirs?.sha).toBe("cccc3333333333333333333333333333333333");
    expect(isBothModifiedConflict(result)).toBe(true);
  });

  it("returns no stages for a resolved (empty) ls-files output", () => {
    const result = parseLsFilesUnmergedOutput("", "file.txt");
    expect(isBothModifiedConflict(result)).toBe(false);
  });

  it("handles paths containing spaces", () => {
    const stdout = [
      "100644 aaaa1111111111111111111111111111111111 1\tdir with space/file name.txt",
      "100644 bbbb2222222222222222222222222222222222 2\tdir with space/file name.txt",
      "100644 cccc3333333333333333333333333333333333 3\tdir with space/file name.txt"
    ].join("\n");

    const result = parseLsFilesUnmergedOutput(stdout, "dir with space/file name.txt");
    expect(isBothModifiedConflict(result)).toBe(true);
    expect(result.ours?.relativeFilePath).toBe("dir with space/file name.txt");
  });

  it("does not report both-modified when only two stages are present (e.g. add/add)", () => {
    const stdout = [
      "100644 bbbb2222222222222222222222222222222222 2\tfile.txt",
      "100644 cccc3333333333333333333333333333333333 3\tfile.txt"
    ].join("\n");

    const result = parseLsFilesUnmergedOutput(stdout, "file.txt");
    expect(isBothModifiedConflict(result)).toBe(false);
  });
});
