import { MergeStore } from "../state/mergeStore";

export interface DividerElements {
  panelsContainer: HTMLElement;
  oursPaneRoot: HTMLElement;
  resultPaneBody: HTMLElement;
  theirsPaneRoot: HTMLElement;
}

interface ArrowEntry {
  /** Sits on the Ours | Result divider, arrow pointing right into Result. */
  leftButton: HTMLButtonElement;
  /** Sits on the Result | Theirs divider, arrow pointing left into Result. */
  rightButton: HTMLButtonElement;
  /** Stacked just below leftButton; restores Git's original conflict markers for this region. */
  resetButton: HTMLButtonElement;
}

const RESET_OFFSET_PX = 22;

let entries: ArrowEntry[] = [];
let leftLayer: HTMLDivElement | null = null;
let rightLayer: HTMLDivElement | null = null;
let resizeListener: (() => void) | null = null;
const scrollDisposables: { dispose(): void }[] = [];

function arrowButton(label: string, title: string, onClick: () => void): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.textContent = label;
  btn.title = title;
  btn.className = "s3wm-divider-button";
  // Content lives outside Monaco's own DOM, but stopPropagation still avoids
  // the click bleeding through to whatever sits underneath the overlay.
  btn.addEventListener("mousedown", (e) => e.stopPropagation());
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    onClick();
  });
  return btn;
}

/**
 * One click, right on the divider between Ours/Result or Result/Theirs, to
 * pull that side's conflicting text into Result — no "Take Both" here by
 * design, that case is meant to be resolved by hand-editing the Result text.
 */
export function createInlineConflictActions(
  store: MergeStore,
  elements: DividerElements,
  callbacks: {
    onTake: (regionId: string, kind: "take-ours" | "take-theirs") => void;
    onDiscard: (regionId: string) => void;
  }
): void {
  disposeInlineConflictActions();

  elements.panelsContainer.style.position = "relative";

  leftLayer = document.createElement("div");
  leftLayer.className = "s3wm-divider-layer s3wm-divider-layer-left";
  rightLayer = document.createElement("div");
  rightLayer.className = "s3wm-divider-layer s3wm-divider-layer-right";
  elements.panelsContainer.append(leftLayer, rightLayer);

  entries = store.conflictOrder.map((regionId) => {
    const leftButton = arrowButton("→", "Take Ours into Result", () => callbacks.onTake(regionId, "take-ours"));
    const rightButton = arrowButton("←", "Take Theirs into Result", () => callbacks.onTake(regionId, "take-theirs"));
    const resetButton = arrowButton("↺", "Discard and restore the original conflict here", () =>
      callbacks.onDiscard(regionId)
    );
    resetButton.classList.add("s3wm-divider-button-reset");
    leftLayer!.appendChild(leftButton);
    rightLayer!.appendChild(rightButton);
    leftLayer!.appendChild(resetButton);
    return { leftButton, rightButton, resetButton };
  });

  const reposition = () => repositionAll(store, elements);
  scrollDisposables.push(store.resultEditor.onDidScrollChange(reposition));
  scrollDisposables.push(store.resultEditor.onDidLayoutChange(reposition));

  resizeListener = reposition;
  window.addEventListener("resize", resizeListener);

  reposition();
  // Monaco's own first layout pass (and the webview's initial CSS layout)
  // can still be settling in this same tick, which would make the very
  // first getScrolledVisiblePosition() call return null (line "not yet
  // visible") and leave the arrows hidden with nothing left to ever
  // re-trigger a reposition. A couple of follow-up frames fixes that.
  requestAnimationFrame(() => {
    reposition();
    requestAnimationFrame(reposition);
  });
}

function setVisible(entry: ArrowEntry, top: number | null, showReset: boolean): void {
  const display = top === null ? "none" : "";
  entry.leftButton.style.display = display;
  entry.rightButton.style.display = display;
  entry.resetButton.style.display = top === null || !showReset ? "none" : "";
  if (top !== null) {
    entry.leftButton.style.top = `${top}px`;
    entry.rightButton.style.top = `${top}px`;
    entry.resetButton.style.top = `${top + RESET_OFFSET_PX}px`;
  }
}

function repositionAll(store: MergeStore, elements: DividerElements): void {
  if (!leftLayer || !rightLayer) {
    return;
  }

  const panelsRect = elements.panelsContainer.getBoundingClientRect();
  const oursRect = elements.oursPaneRoot.getBoundingClientRect();
  const resultBodyRect = elements.resultPaneBody.getBoundingClientRect();
  const theirsRect = elements.theirsPaneRoot.getBoundingClientRect();

  leftLayer.style.left = `${oursRect.right - panelsRect.left}px`;
  rightLayer.style.left = `${theirsRect.left - panelsRect.left}px`;

  const verticalOffset = resultBodyRect.top - panelsRect.top;

  store.conflictOrder.forEach((regionId, index) => {
    const entry = entries[index];
    if (!entry) {
      return;
    }
    const region = store.regions.get(regionId);
    const showReset = region?.resolution !== "unresolved";
    const range = store.resultDecorations.getRanges()[index];
    if (!range) {
      setVisible(entry, null, showReset);
      return;
    }
    const visible = store.resultEditor.getScrolledVisiblePosition({ lineNumber: range.startLineNumber, column: 1 });
    if (!visible) {
      setVisible(entry, null, showReset);
      return;
    }
    setVisible(entry, verticalOffset + visible.top + visible.height / 2, showReset);
  });
}

/** Repositions every arrow and highlights whichever side (if any) was already picked for each conflict. */
export function refreshInlineConflictActions(store: MergeStore, elements: DividerElements): void {
  repositionAll(store, elements);

  store.conflictOrder.forEach((regionId, index) => {
    const entry = entries[index];
    const region = store.regions.get(regionId);
    if (!entry || !region) {
      return;
    }
    entry.leftButton.classList.toggle("s3wm-divider-button-active", region.resolution === "ours");
    entry.rightButton.classList.toggle("s3wm-divider-button-active", region.resolution === "theirs");
  });
}

export function disposeInlineConflictActions(): void {
  for (const d of scrollDisposables) {
    d.dispose();
  }
  scrollDisposables.length = 0;

  if (resizeListener) {
    window.removeEventListener("resize", resizeListener);
    resizeListener = null;
  }

  leftLayer?.remove();
  rightLayer?.remove();
  leftLayer = null;
  rightLayer = null;
  entries = [];
}
