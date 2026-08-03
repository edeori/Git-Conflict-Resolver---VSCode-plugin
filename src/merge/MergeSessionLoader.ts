import { promises as fs } from "node:fs";
import { GitCli } from "../git/GitCli";
import { GitRepositoryResolver } from "../git/GitRepositoryResolver";
import { GitConflictReader } from "../git/GitConflictReader";
import { isBothModifiedConflict } from "../git/GitConflictTypes";
import { MergeError } from "../common/errors";
import { snapshotFile } from "./WorkingTreeSnapshot";
import { createMergeSession, MergeSession } from "./MergeSession";

const cli = new GitCli();
const repositoryResolver = new GitRepositoryResolver(cli);
const conflictReader = new GitConflictReader(cli);

export async function loadMergeSessionForFile(absoluteFilePath: string): Promise<MergeSession> {
  const { repositoryRoot, relativeFilePath } = await repositoryResolver.resolve(absoluteFilePath);

  const stages = await conflictReader.getUnmergedStages(repositoryRoot, relativeFilePath);
  if (!stages.base && !stages.ours && !stages.theirs) {
    throw new MergeError("file-not-conflicted");
  }
  if (!isBothModifiedConflict(stages)) {
    throw new MergeError("unsupported-conflict-type");
  }

  const [baseBuffer, oursBuffer, theirsBuffer, workingTreeBuffer, workingTreeSnapshot] = await Promise.all([
    conflictReader.readStageContent(repositoryRoot, relativeFilePath, 1),
    conflictReader.readStageContent(repositoryRoot, relativeFilePath, 2),
    conflictReader.readStageContent(repositoryRoot, relativeFilePath, 3),
    fs.readFile(absoluteFilePath),
    snapshotFile(absoluteFilePath)
  ]);

  return createMergeSession({
    repositoryRoot,
    absoluteFilePath,
    relativeFilePath,
    baseBuffer,
    oursBuffer,
    theirsBuffer,
    workingTreeBuffer,
    workingTreeSnapshot
  });
}

export async function isSupportedConflict(absoluteFilePath: string): Promise<boolean> {
  try {
    const { repositoryRoot, relativeFilePath } = await repositoryResolver.resolve(absoluteFilePath);
    const stages = await conflictReader.getUnmergedStages(repositoryRoot, relativeFilePath);
    return isBothModifiedConflict(stages);
  } catch {
    return false;
  }
}
