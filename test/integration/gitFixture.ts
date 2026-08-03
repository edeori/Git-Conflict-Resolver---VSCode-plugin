import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";

function git(args: string[], cwd: string): string {
  return execFileSync("git", args, { cwd, encoding: "utf8" });
}

/**
 * Creates a real temporary Git repository with a genuine `both modified`
 * conflict: `main` and `feature` each independently edit the same line of
 * `conflict.txt`, and merging `feature` into `main` leaves Git's own
 * conflict markers in the working tree — exactly what the extension is
 * designed to read and resolve.
 */
export function createBothModifiedConflictRepo(): { repoRoot: string; filePath: string; relativeFilePath: string } {
  const repoRoot = mkdtempSync(path.join(tmpdir(), "smart3wm-fixture-"));

  git(["init", "--initial-branch=main"], repoRoot);
  git(["config", "user.email", "test@example.com"], repoRoot);
  git(["config", "user.name", "Test"], repoRoot);

  const relativeFilePath = "conflict.txt";
  const filePath = path.join(repoRoot, relativeFilePath);

  writeFileSync(filePath, "line1\nline2\nline3\n", "utf8");
  git(["add", "."], repoRoot);
  git(["commit", "-m", "base"], repoRoot);

  git(["checkout", "-b", "feature"], repoRoot);
  writeFileSync(filePath, "line1\nFEATURE-CHANGE\nline3\n", "utf8");
  git(["commit", "-am", "feature change"], repoRoot);

  git(["checkout", "main"], repoRoot);
  writeFileSync(filePath, "line1\nMAIN-CHANGE\nline3\n", "utf8");
  git(["commit", "-am", "main change"], repoRoot);

  try {
    git(["merge", "feature"], repoRoot);
  } catch {
    // Expected: `git merge` exits non-zero when it leaves conflicts behind.
  }

  return { repoRoot, filePath, relativeFilePath };
}

export function createResolvedRepo(): { repoRoot: string; filePath: string; relativeFilePath: string } {
  const repoRoot = mkdtempSync(path.join(tmpdir(), "smart3wm-fixture-"));

  git(["init", "--initial-branch=main"], repoRoot);
  git(["config", "user.email", "test@example.com"], repoRoot);
  git(["config", "user.name", "Test"], repoRoot);

  const relativeFilePath = "clean.txt";
  const filePath = path.join(repoRoot, relativeFilePath);
  writeFileSync(filePath, "hello\n", "utf8");
  git(["add", "."], repoRoot);
  git(["commit", "-m", "initial"], repoRoot);

  return { repoRoot, filePath, relativeFilePath };
}

export function gitRaw(args: string[], cwd: string): string {
  return git(args, cwd);
}
