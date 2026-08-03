export interface StatusBarHandle {
  element: HTMLElement;
  setConflictText(text: string): void;
  setStateText(text: string): void;
}

export function createStatusBar(): StatusBarHandle {
  const el = document.createElement("div");
  el.className = "s3wm-statusbar";

  const conflictText = document.createElement("span");
  conflictText.className = "s3wm-statusbar-conflicts";

  const stateText = document.createElement("span");
  stateText.className = "s3wm-statusbar-state";

  el.append(conflictText, stateText);

  return {
    element: el,
    setConflictText(text: string) {
      conflictText.textContent = text;
    },
    setStateText(text: string) {
      stateText.textContent = text;
    }
  };
}
