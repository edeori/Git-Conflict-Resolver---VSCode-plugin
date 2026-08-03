export interface ToolbarCallbacks {
  onPrevious(): void;
  onNext(): void;
  onTakeOurs(): void;
  onTakeTheirs(): void;
  onTakeBoth(): void;
  onApply(): void;
  onMarkResolved(): void;
}

export interface ToolbarHandle {
  element: HTMLElement;
  setApplyEnabled(enabled: boolean): void;
  setMarkResolvedEnabled(enabled: boolean): void;
  setBusy(busy: boolean): void;
}

function button(label: string, title: string, onClick: () => void): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.textContent = label;
  btn.title = title;
  btn.className = "s3wm-toolbar-button";
  btn.addEventListener("click", onClick);
  return btn;
}

export function createToolbar(callbacks: ToolbarCallbacks): ToolbarHandle {
  const el = document.createElement("div");
  el.className = "s3wm-toolbar";

  const previous = button("◀ Previous", "Previous Conflict", callbacks.onPrevious);
  const next = button("Next ▶", "Next Conflict", callbacks.onNext);
  const takeOurs = button("Take Ours", "Take Ours for the current conflict", callbacks.onTakeOurs);
  const takeTheirs = button("Take Theirs", "Take Theirs for the current conflict", callbacks.onTakeTheirs);
  const takeBoth = button("Take Both", "Take Ours then Theirs for the current conflict", callbacks.onTakeBoth);
  const apply = button("Apply", "Write the Result to the working tree", callbacks.onApply);
  const markResolved = button("Mark as Resolved", "Apply if needed, then git add", callbacks.onMarkResolved);
  markResolved.classList.add("s3wm-toolbar-button-primary");

  el.append(previous, next, takeOurs, takeTheirs, takeBoth, apply, markResolved);

  return {
    element: el,
    setApplyEnabled(enabled: boolean) {
      apply.disabled = !enabled;
    },
    setMarkResolvedEnabled(enabled: boolean) {
      markResolved.disabled = !enabled;
    },
    setBusy(busy: boolean) {
      apply.disabled = busy || apply.disabled;
      markResolved.disabled = busy || markResolved.disabled;
      el.classList.toggle("s3wm-toolbar-busy", busy);
    }
  };
}
