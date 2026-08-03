import { MergeRegionType, MergeRegionResolution } from "../../../src/merge/MergeRegion";
import { TakeTransferKind } from "../../../src/merge/MergeOperation";

export const PROTOCOL_VERSION = 1;

export interface MergeRegionDto {
  id: string;
  type: MergeRegionType;
  resolution: MergeRegionResolution;
  baseLineCount: number;
  oursLineStart: number;
  oursLineCount: number;
  theirsLineStart: number;
  theirsLineCount: number;
}

export interface MergeSegmentDto {
  id: string;
  kind: "plain" | "region";
  regionId?: string;
  lines: string[];
}

export type SessionStatusDto =
  | "loading"
  | "active"
  | "dirty"
  | "applied"
  | "resolved"
  | "invalidated"
  | "error";

export interface MergeSessionDto {
  version: number;
  sessionId: string;
  relativeFilePath: string;
  fileName: string;
  eol: "\n" | "\r\n";
  oursText: string;
  theirsText: string;
  resultSegments: MergeSegmentDto[];
  regions: MergeRegionDto[];
  status: SessionStatusDto;
  conflictCount: number;
  unresolvedCount: number;
  workerUri: string;
  monacoBaseUri: string;
  cspNonce: string;
}

export interface SerializedError {
  code: string;
  message: string;
}

export interface ApplyResultDto {
  status: SessionStatusDto;
}

export interface ResolveResultDto {
  status: SessionStatusDto;
}

export interface ExternalChangeDto {
  message: string;
}

export interface ResultChangeDto {
  fullText: string;
  regionResolutions: { regionId: string; resolution: MergeRegionResolution }[];
}

export interface TransferOperationDto {
  regionId: string;
  kind: TakeTransferKind | "copy-change-block" | "copy-selected-lines";
}

export type ExtensionToWebviewMessage =
  | { type: "session/init"; payload: MergeSessionDto }
  | { type: "session/status"; payload: SessionStatusDto }
  | { type: "apply/success"; payload: ApplyResultDto }
  | { type: "apply/error"; payload: SerializedError }
  | { type: "resolve/success"; payload: ResolveResultDto }
  | { type: "resolve/error"; payload: SerializedError }
  | { type: "external-change/detected"; payload: ExternalChangeDto }
  | { type: "command/navigate-next" }
  | { type: "command/navigate-previous" };

export type WebviewToExtensionMessage =
  | { type: "webview/ready" }
  | { type: "result/changed"; payload: ResultChangeDto }
  | { type: "transfer/apply"; payload: TransferOperationDto }
  | { type: "command/apply" }
  | { type: "command/mark-resolved" }
  | { type: "command/reload" };
