import { MergeStore } from "../state/mergeStore";

function revealCurrent(store: MergeStore): void {
  const regionId = store.currentConflictRegionId();
  if (!regionId) {
    return;
  }
  const idx = store.conflictOrder.indexOf(regionId);
  const range = store.resultDecorations.getRanges()[idx];
  if (!range) {
    return;
  }
  store.resultEditor.revealLineInCenter(range.startLineNumber);
  store.resultEditor.setSelection(range);
  store.resultEditor.focus();
}

export function goToNextConflict(store: MergeStore): void {
  if (store.conflictOrder.length === 0) {
    return;
  }
  store.currentConflictIndex = (store.currentConflictIndex + 1) % store.conflictOrder.length;
  revealCurrent(store);
}

export function goToPreviousConflict(store: MergeStore): void {
  if (store.conflictOrder.length === 0) {
    return;
  }
  store.currentConflictIndex =
    (store.currentConflictIndex - 1 + store.conflictOrder.length) % store.conflictOrder.length;
  revealCurrent(store);
}

export function conflictStatusText(store: MergeStore): string {
  if (store.conflictOrder.length === 0) {
    return "No conflicts";
  }
  return `Conflict ${store.currentConflictIndex + 1} of ${store.conflictOrder.length} · ${store.unresolvedCount} unresolved`;
}
