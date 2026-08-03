import * as monaco from "monaco-editor";
import { MergeStore } from "../state/mergeStore";
import { TakeTransferKind } from "../../../src/merge/MergeOperation";
import { resultDecorationClassName } from "./Decorations";

function refreshResultDecorationStyle(store: MergeStore): void {
  const decorations: monaco.editor.IModelDeltaDecoration[] = store.conflictOrder.map((regionId) => {
    const region = store.regions.get(regionId)!;
    const range = store.resultDecorations.getRanges()[store.conflictOrder.indexOf(regionId)];
    const className = resultDecorationClassName(region.resolution);
    return {
      range: range ?? new monaco.Range(1, 1, 1, 1),
      options: { isWholeLine: true, className: className || undefined }
    };
  });
  store.resultDecorations.set(decorations);
}

/** Applies Take Ours / Take Theirs / Take Both to the currently focused conflict region. */
export function applyTakeTransfer(store: MergeStore, kind: TakeTransferKind): void {
  const regionId = store.currentConflictRegionId();
  if (!regionId) {
    return;
  }
  const region = store.regions.get(regionId);
  const idx = store.conflictOrder.indexOf(regionId);
  const currentRange = store.resultDecorations.getRanges()[idx];
  if (!region || !currentRange) {
    return;
  }

  const oursModel = store.oursEditor.getModel()!;
  const theirsModel = store.theirsEditor.getModel()!;
  const oursLines = oursModel.getLinesContent().slice(region.oursLineStart, region.oursLineStart + region.oursLineCount);
  const theirsLines = theirsModel
    .getLinesContent()
    .slice(region.theirsLineStart, region.theirsLineStart + region.theirsLineCount);

  const newLines =
    kind === "take-ours" ? oursLines : kind === "take-theirs" ? theirsLines : [...oursLines, ...theirsLines];
  const resolution = kind === "take-ours" ? "ours" : kind === "take-theirs" ? "theirs" : "both";

  const model = store.resultEditor.getModel()!;
  const editRange = new monaco.Range(
    currentRange.startLineNumber,
    1,
    currentRange.endLineNumber,
    model.getLineMaxColumn(currentRange.endLineNumber)
  );

  store.resultEditor.executeEdits("smart3wm-transfer", [{ range: editRange, text: newLines.join("\n") }]);
  store.setResolution(regionId, resolution);
  refreshResultDecorationStyle(store);
}

/** Copies whatever is currently selected in the Ours or Theirs panel, rounded to whole lines, at the Result cursor. */
export function copySelectedLines(store: MergeStore, from: "ours" | "theirs"): void {
  const sourceEditor = from === "ours" ? store.oursEditor : store.theirsEditor;
  const selection = sourceEditor.getSelection();
  const model = sourceEditor.getModel();
  if (!selection || !model) {
    return;
  }

  const startLine = selection.startLineNumber;
  const endLine = selection.isEmpty() ? selection.startLineNumber : selection.endLineNumber;
  const lines: string[] = [];
  for (let line = startLine; line <= endLine; line++) {
    lines.push(model.getLineContent(line));
  }

  insertAtResultCursor(store, lines);
}

/** Copies the whole diff change block (relative to Base) that the Ours/Theirs cursor is currently inside. */
export function copyChangeBlock(store: MergeStore, from: "ours" | "theirs"): void {
  const sourceEditor = from === "ours" ? store.oursEditor : store.theirsEditor;
  const position = sourceEditor.getPosition();
  if (!position) {
    return;
  }
  const zeroBasedLine = position.lineNumber - 1;

  const region = [...store.regions.values()].find((r) => {
    const range = from === "ours" ? [r.oursLineStart, r.oursLineStart + r.oursLineCount] : [r.theirsLineStart, r.theirsLineStart + r.theirsLineCount];
    return r.type !== "unchanged" && zeroBasedLine >= range[0]! && zeroBasedLine < range[1]!;
  });
  if (!region) {
    return;
  }

  const model = sourceEditor.getModel()!;
  const start = from === "ours" ? region.oursLineStart : region.theirsLineStart;
  const count = from === "ours" ? region.oursLineCount : region.theirsLineCount;
  const lines = model.getLinesContent().slice(start, start + count);

  insertAtResultCursor(store, lines);
}

function insertAtResultCursor(store: MergeStore, lines: string[]): void {
  const position = store.resultEditor.getPosition();
  if (!position) {
    return;
  }
  const range = new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column);
  store.resultEditor.executeEdits("smart3wm-copy", [{ range, text: lines.join("\n") }]);
}
