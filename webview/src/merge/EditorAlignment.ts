import * as monaco from "monaco-editor";
import { MergeStore } from "../state/mergeStore";

interface AlignmentRow {
  oursStart: number; // 1-based
  theirsStart: number;
  resultStart: number;
  oursCount: number;
  theirsCount: number;
  resultCount: number;
}

let activeZoneIds: { editor: monaco.editor.IStandaloneCodeEditor; ids: string[] }[] = [];

function clearZones(): void {
  for (const entry of activeZoneIds) {
    entry.editor.changeViewZones((accessor) => {
      for (const id of entry.ids) {
        accessor.removeZone(id);
      }
    });
  }
  activeZoneIds = [];
}

function addSpacer(editor: monaco.editor.IStandaloneCodeEditor, afterLineNumber: number, heightInLines: number, ids: string[]): void {
  if (heightInLines <= 0) {
    return;
  }
  editor.changeViewZones((accessor) => {
    const id = accessor.addZone({
      afterLineNumber,
      heightInLines,
      domNode: document.createElement("div")
    });
    ids.push(id);
  });
}

/**
 * Keeps the three panels visually aligned using view zones (spacers), never
 * by inserting fake blank lines into the immutable documents. Only
 * `conflict` regions are re-aligned live as the Result changes, since they
 * are the only ones with a Monaco decoration tracking their current
 * position; the other region types are aligned once, right after session
 * init, from their known static positions.
 */
export function recomputeAlignment(store: MergeStore, staticRows: readonly AlignmentRow[]): void {
  clearZones();

  const oursIds: string[] = [];
  const theirsIds: string[] = [];
  const resultIds: string[] = [];

  const rows: AlignmentRow[] = [...staticRows];

  for (const regionId of store.conflictOrder) {
    const region = store.regions.get(regionId);
    const idx = store.conflictOrder.indexOf(regionId);
    const range = store.resultDecorations.getRanges()[idx];
    if (!region || !range) {
      continue;
    }
    rows.push({
      oursStart: region.oursLineStart + 1,
      theirsStart: region.theirsLineStart + 1,
      resultStart: range.startLineNumber,
      oursCount: region.oursLineCount,
      theirsCount: region.theirsLineCount,
      resultCount: range.endLineNumber - range.startLineNumber + 1
    });
  }

  for (const row of rows) {
    const max = Math.max(row.oursCount, row.theirsCount, row.resultCount, 1);
    addSpacer(store.oursEditor, Math.max(row.oursStart - 1, 0), max - row.oursCount, oursIds);
    addSpacer(store.theirsEditor, Math.max(row.theirsStart - 1, 0), max - row.theirsCount, theirsIds);
    addSpacer(store.resultEditor, Math.max(row.resultStart - 1, 0), max - row.resultCount, resultIds);
  }

  activeZoneIds = [
    { editor: store.oursEditor, ids: oursIds },
    { editor: store.theirsEditor, ids: theirsIds },
    { editor: store.resultEditor, ids: resultIds }
  ];
}

export type { AlignmentRow };
