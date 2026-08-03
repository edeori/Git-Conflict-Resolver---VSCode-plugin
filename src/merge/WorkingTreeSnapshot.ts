import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";

export interface WorkingTreeSnapshot {
  contentHash: string;
  mtimeMs: number;
  size: number;
}

export function hashContent(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

export async function snapshotFile(absoluteFilePath: string): Promise<WorkingTreeSnapshot> {
  const [buffer, stat] = await Promise.all([fs.readFile(absoluteFilePath), fs.stat(absoluteFilePath)]);
  return {
    contentHash: hashContent(buffer),
    mtimeMs: stat.mtimeMs,
    size: stat.size
  };
}

export function snapshotsMatch(a: WorkingTreeSnapshot, b: WorkingTreeSnapshot): boolean {
  return a.contentHash === b.contentHash && a.size === b.size;
}
