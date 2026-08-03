import * as path from "node:path";
import { MergeSession, conflictRegionCount, unresolvedRegionCount } from "../merge/MergeSession";
import { MergeSessionDto, MergeRegionDto, MergeSegmentDto, SessionStatusDto } from "../../webview/src/state/messageProtocol";

export function toSessionDto(
  session: MergeSession,
  extras: { workerUri: string; monacoBaseUri: string; cspNonce: string }
): MergeSessionDto {
  const regions: MergeRegionDto[] = session.regions.map((r) => ({
    id: r.id,
    type: r.type,
    resolution: r.resolution,
    baseLineCount: r.baseRange.end - r.baseRange.start,
    oursLineStart: r.oursRange.start,
    oursLineCount: r.oursRange.end - r.oursRange.start,
    theirsLineStart: r.theirsRange.start,
    theirsLineCount: r.theirsRange.end - r.theirsRange.start
  }));

  const resultSegments: MergeSegmentDto[] = session.resultSegments.map((s) => ({
    id: s.id,
    kind: s.kind,
    regionId: s.kind === "region" ? s.regionId : undefined,
    lines: s.lines
  }));

  return {
    version: 1,
    sessionId: session.id,
    relativeFilePath: session.relativeFilePath,
    fileName: path.basename(session.relativeFilePath),
    eol: session.workingTreeFormat.eol,
    oursText: session.ours.content,
    theirsText: session.theirs.content,
    resultSegments,
    regions,
    status: session.status as SessionStatusDto,
    conflictCount: conflictRegionCount(session),
    unresolvedCount: unresolvedRegionCount(session),
    workerUri: extras.workerUri,
    monacoBaseUri: extras.monacoBaseUri,
    cspNonce: extras.cspNonce
  };
}
