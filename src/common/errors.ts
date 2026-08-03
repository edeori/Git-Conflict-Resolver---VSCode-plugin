export type MergeErrorCode =
  | "not-a-git-repository"
  | "file-not-conflicted"
  | "unsupported-conflict-type"
  | "missing-git-stage"
  | "binary-file-not-supported"
  | "working-tree-changed-externally"
  | "conflict-already-resolved"
  | "git-executable-not-found"
  | "repository-state-changed"
  | "apply-failed"
  | "mark-resolved-failed"
  | "invalid-marker-structure"
  | "unresolved-regions-remaining";

const USER_MESSAGES: Record<MergeErrorCode, string> = {
  "not-a-git-repository": "This file is not part of a Git repository.",
  "file-not-conflicted": "This file is not currently conflicted.",
  "unsupported-conflict-type":
    "This conflict type is not supported yet. Only text file, both-modified conflicts are supported.",
  "missing-git-stage": "Could not read all three Git stages (base/ours/theirs) for this file.",
  "binary-file-not-supported": "Binary files are not supported.",
  "working-tree-changed-externally": "The working tree file changed outside this merge session.",
  "conflict-already-resolved": "This conflict was already resolved.",
  "git-executable-not-found": "The Git executable was not found. Make sure Git is installed and on PATH.",
  "repository-state-changed": "The repository state changed since this merge session was opened.",
  "apply-failed": "Applying the merge result to the working tree failed.",
  "mark-resolved-failed": "Marking the conflict as resolved failed.",
  "invalid-marker-structure": "The conflict markers in this file could not be parsed.",
  "unresolved-regions-remaining": "There are still unresolved conflict regions."
};

export class MergeError extends Error {
  readonly code: MergeErrorCode;
  override readonly cause?: unknown;

  constructor(code: MergeErrorCode, cause?: unknown, detail?: string) {
    super(detail ? `${USER_MESSAGES[code]} (${detail})` : USER_MESSAGES[code]);
    this.name = "MergeError";
    this.code = code;
    this.cause = cause;
  }

  get userMessage(): string {
    return USER_MESSAGES[this.code];
  }
}

export function toMergeError(code: MergeErrorCode, cause?: unknown, detail?: string): MergeError {
  if (cause instanceof MergeError) {
    return cause;
  }
  return new MergeError(code, cause, detail);
}
