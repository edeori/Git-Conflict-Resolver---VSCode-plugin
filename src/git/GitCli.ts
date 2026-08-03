import { execFile, ExecFileException } from "node:child_process";
import { MergeError } from "../common/errors";

const MAX_BUFFER_BYTES = 64 * 1024 * 1024;

export interface GitCommandResult {
  stdout: string;
  stderr: string;
}

/**
 * Thin wrapper around the `git` CLI. Every invocation uses argv-array process
 * spawning (execFile) — never shell string interpolation — so paths and
 * refs containing spaces or shell metacharacters are always safe.
 */
export class GitCli {
  async run(args: readonly string[], cwd: string): Promise<GitCommandResult> {
    return new Promise((resolve, reject) => {
      execFile(
        "git",
        args as string[],
        { cwd, maxBuffer: MAX_BUFFER_BYTES, encoding: "utf8" },
        (error, stdout, stderr) => {
          if (error) {
            reject(this.toMergeError(error, stderr));
            return;
          }
          resolve({ stdout, stderr });
        }
      );
    });
  }

  /** Same as {@link run} but returns raw bytes, for content that may be binary. */
  async runBuffer(args: readonly string[], cwd: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      execFile(
        "git",
        args as string[],
        { cwd, maxBuffer: MAX_BUFFER_BYTES, encoding: "buffer" },
        (error, stdout, stderr) => {
          if (error) {
            reject(this.toMergeError(error, stderr?.toString("utf8")));
            return;
          }
          resolve(stdout as unknown as Buffer);
        }
      );
    });
  }

  private toMergeError(error: ExecFileException, stderr?: string): MergeError {
    if (error.code === "ENOENT") {
      return new MergeError("git-executable-not-found", error);
    }
    return new MergeError("repository-state-changed", error, stderr?.trim() || error.message);
  }
}
