import { GitCli } from "./GitCli";
import { GitStageNumber, UnmergedFileStages, UnmergedStageEntry } from "./GitConflictTypes";
import { MergeError } from "../common/errors";

/**
 * Parses the tab-separated output of `git ls-files -u -- <path>` into the
 * base/ours/theirs stage entries for a single file. Pure function, kept
 * separate from process invocation so it can be unit tested directly.
 */
export function parseLsFilesUnmergedOutput(
  stdout: string,
  relativeFilePath: string
): UnmergedFileStages {
  const result: UnmergedFileStages = { relativeFilePath };

  for (const line of stdout.split("\n")) {
    if (!line.trim()) {
      continue;
    }
    const tabIndex = line.indexOf("\t");
    if (tabIndex === -1) {
      continue;
    }
    const meta = line.slice(0, tabIndex).trim().split(/\s+/);
    const path = line.slice(tabIndex + 1);
    const [mode, sha, stageRaw] = meta;
    if (!mode || !sha || !stageRaw) {
      continue;
    }
    const stage = Number(stageRaw) as GitStageNumber;
    const entry: UnmergedStageEntry = { mode, sha, stage, relativeFilePath: path };

    if (stage === 1) {
      result.base = entry;
    } else if (stage === 2) {
      result.ours = entry;
    } else if (stage === 3) {
      result.theirs = entry;
    }
  }

  return result;
}

/**
 * Reads Git's unmerged index state (`ls-files -u`) and object content
 * (`show :N:path`) for a single file, using stages:
 *   :1 = base, :2 = ours, :3 = theirs
 */
export class GitConflictReader {
  constructor(private readonly cli: GitCli) {}

  async getUnmergedStages(repoRoot: string, relativeFilePath: string): Promise<UnmergedFileStages> {
    const { stdout } = await this.cli.run(
      ["ls-files", "-u", "--", relativeFilePath],
      repoRoot
    );

    return parseLsFilesUnmergedOutput(stdout, relativeFilePath);
  }

  async isUnmerged(repoRoot: string, relativeFilePath: string): Promise<boolean> {
    const stages = await this.getUnmergedStages(repoRoot, relativeFilePath);
    return Boolean(stages.base || stages.ours || stages.theirs);
  }

  async readStageContent(
    repoRoot: string,
    relativeFilePath: string,
    stage: GitStageNumber
  ): Promise<Buffer> {
    try {
      return await this.cli.runBuffer(["show", `:${stage}:${relativeFilePath}`], repoRoot);
    } catch (error) {
      throw new MergeError("missing-git-stage", error, `stage ${stage}`);
    }
  }
}
