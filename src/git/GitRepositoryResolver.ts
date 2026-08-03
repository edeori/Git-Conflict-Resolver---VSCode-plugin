import * as path from "node:path";
import { promises as fs } from "node:fs";
import { GitCli } from "./GitCli";
import { MergeError } from "../common/errors";

export class GitRepositoryResolver {
  constructor(private readonly cli: GitCli) {}

  /**
   * Resolves the repository root for the directory containing `absoluteFilePath`,
   * and returns the file path relative to that root.
   */
  async resolve(
    absoluteFilePath: string
  ): Promise<{ repositoryRoot: string; relativeFilePath: string }> {
    const fileDirectory = path.dirname(absoluteFilePath);

    let stdout: string;
    try {
      ({ stdout } = await this.cli.run(["rev-parse", "--show-toplevel"], fileDirectory));
    } catch (error) {
      throw new MergeError("not-a-git-repository", error);
    }

    const repositoryRoot = stdout.trim();
    if (!repositoryRoot) {
      throw new MergeError("not-a-git-repository");
    }

    // `git rev-parse --show-toplevel` always prints a canonical (symlink-
    // resolved) path. Resolve the file the same way before computing the
    // relative path, otherwise repos reached through a symlinked ancestor
    // directory (common for OS temp dirs, e.g. macOS's /var -> /private/var)
    // would incorrectly look like they're outside the repository.
    const realAbsoluteFilePath = await fs.realpath(absoluteFilePath).catch(() => absoluteFilePath);

    const relativeFilePath = path.relative(repositoryRoot, realAbsoluteFilePath).split(path.sep).join("/");
    if (relativeFilePath.startsWith("..")) {
      throw new MergeError("not-a-git-repository");
    }

    return { repositoryRoot, relativeFilePath };
  }
}
