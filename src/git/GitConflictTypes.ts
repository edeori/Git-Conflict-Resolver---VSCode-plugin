export type GitStageNumber = 1 | 2 | 3;

export interface UnmergedStageEntry {
  mode: string;
  sha: string;
  stage: GitStageNumber;
  relativeFilePath: string;
}

export interface UnmergedFileStages {
  relativeFilePath: string;
  base?: UnmergedStageEntry;
  ours?: UnmergedStageEntry;
  theirs?: UnmergedStageEntry;
}

export function isBothModifiedConflict(entry: UnmergedFileStages): boolean {
  return Boolean(entry.base && entry.ours && entry.theirs);
}
