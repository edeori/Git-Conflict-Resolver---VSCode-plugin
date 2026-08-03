import * as monaco from "monaco-editor";
import { configureMonacoEnvironment } from "./monacoSetup";
import { createReadOnlyEditor, createResultEditor } from "./editors/createEditor";
import { MergeStore } from "./state/mergeStore";
import { ExtensionToWebviewMessage, MergeSessionDto, WebviewToExtensionMessage } from "./state/messageProtocol";
import { buildOursDecorations, buildTheirsDecorations, resultDecorationClassName } from "./merge/Decorations";
import { applyTakeTransfer, discardTransfer } from "./merge/TransferController";
import { goToNextConflict, goToPreviousConflict, conflictStatusText } from "./merge/ConflictNavigator";
import { recomputeAlignment, AlignmentRow } from "./merge/EditorAlignment";
import { createInlineConflictActions, refreshInlineConflictActions } from "./merge/InlineConflictActions";
import { registerConflictActions } from "./ui/ConflictActions";
import { createToolbar } from "./ui/Toolbar";
import { createStatusBar } from "./ui/StatusBar";

interface VsCodeApi {
  postMessage(message: WebviewToExtensionMessage): void;
}
declare function acquireVsCodeApi(): VsCodeApi;

const vscode = acquireVsCodeApi();

function post(message: WebviewToExtensionMessage): void {
  vscode.postMessage(message);
}

function computeStaticAlignmentRows(dto: MergeSessionDto): AlignmentRow[] {
  const rows: AlignmentRow[] = [];
  let resultLine = 0;

  for (const segment of dto.resultSegments) {
    if (segment.kind === "region") {
      const region = dto.regions.find((r) => r.id === segment.regionId);
      if (region && region.type !== "conflict") {
        rows.push({
          oursStart: region.oursLineStart + 1,
          theirsStart: region.theirsLineStart + 1,
          resultStart: resultLine + 1,
          oursCount: region.oursLineCount,
          theirsCount: region.theirsLineCount,
          resultCount: segment.lines.length
        });
      }
    }
    resultLine += segment.lines.length;
  }

  return rows;
}

export function bootstrap(root: HTMLElement): void {
  configureMonacoEnvironment();

  const layout = document.createElement("div");
  layout.className = "s3wm-layout";
  root.appendChild(layout);

  const loading = document.createElement("div");
  loading.className = "s3wm-loading";
  loading.textContent = "Loading merge session…";
  layout.appendChild(loading);

  window.addEventListener("message", (event: MessageEvent<ExtensionToWebviewMessage>) => {
    const message = event.data;
    if (message.type === "session/init") {
      layout.innerHTML = "";
      initSession(layout, message.payload);
    }
  });

  post({ type: "webview/ready" });
}

function initSession(layout: HTMLElement, dto: MergeSessionDto): void {
  const staticAlignmentRows = computeStaticAlignmentRows(dto);
  const store = new MergeStore(dto);

  const toolbar = createToolbar({
    onPrevious: () => {
      goToNextConflictSafe(() => goToPreviousConflict(store));
    },
    onNext: () => {
      goToNextConflictSafe(() => goToNextConflict(store));
    },
    onTakeOurs: () => {
      const regionId = store.currentConflictRegionId();
      if (regionId) {
        applyTakeTransfer(store, regionId, "take-ours");
        afterResultChanged();
      }
    },
    onTakeTheirs: () => {
      const regionId = store.currentConflictRegionId();
      if (regionId) {
        applyTakeTransfer(store, regionId, "take-theirs");
        afterResultChanged();
      }
    },
    onApply: () => post({ type: "command/apply" }),
    onMarkResolved: () => post({ type: "command/mark-resolved" })
  });

  const statusBar = createStatusBar();

  const panels = document.createElement("div");
  panels.className = "s3wm-panels";

  const oursPane = buildPane("OURS");
  const resultPane = buildPane("RESULT");
  const theirsPane = buildPane("THEIRS");
  panels.append(oursPane.root, resultPane.root, theirsPane.root);

  layout.append(toolbar.element, panels, statusBar.element);

  store.oursEditor = createReadOnlyEditor(oursPane.body, dto.oursText, dto.fileName);
  store.theirsEditor = createReadOnlyEditor(theirsPane.body, dto.theirsText, dto.fileName);

  const initialResultText = dto.resultSegments.flatMap((s) => s.lines).join(dto.eol);
  store.resultEditor = createResultEditor(resultPane.body, initialResultText, dto.fileName);

  store.oursEditor.deltaDecorations([], buildOursDecorations(dto.regions));
  store.theirsEditor.deltaDecorations([], buildTheirsDecorations(dto.regions));

  const initialConflictDecorations = dto.regions
    .filter((r) => r.type === "conflict")
    .map((region) => {
      const startLine = computeInitialResultLineForRegion(dto, region.id);
      const lineCount = dto.resultSegments.find((s) => s.kind === "region" && s.regionId === region.id)?.lines.length ?? 1;
      return {
        range: new monaco.Range(startLine, 1, startLine + lineCount - 1, 1),
        options: {
          isWholeLine: true,
          className: resultDecorationClassName(region.resolution) || undefined,
          stickiness: monaco.editor.TrackedRangeStickiness.AlwaysGrowsWhenTypingAtEdges
        }
      };
    });
  store.resultDecorations = store.resultEditor.createDecorationsCollection(initialConflictDecorations);

  const dividerElements = {
    panelsContainer: panels,
    oursPaneRoot: oursPane.root,
    resultPaneBody: resultPane.body,
    theirsPaneRoot: theirsPane.root
  };

  createInlineConflictActions(store, dividerElements, {
    onTake: (regionId, kind) => {
      applyTakeTransfer(store, regionId, kind);
      afterResultChanged();
    },
    onDiscard: (regionId) => {
      discardTransfer(store, regionId);
      afterResultChanged();
    }
  });

  registerConflictActions(store);

  function refreshStatus(): void {
    statusBar.setConflictText(conflictStatusText(store));
    statusBar.setStateText(dto.status);
    toolbar.setMarkResolvedEnabled(store.unresolvedCount === 0);
  }

  function goToNextConflictSafe(fn: () => void): void {
    fn();
    refreshStatus();
  }

  let changeDebounce: ReturnType<typeof setTimeout> | undefined;
  function afterResultChanged(): void {
    recomputeAlignment(store, staticAlignmentRows);
    refreshInlineConflictActions(store, dividerElements);
    refreshStatus();
    scheduleResultChangedMessage();
  }

  function scheduleResultChangedMessage(): void {
    if (changeDebounce) {
      clearTimeout(changeDebounce);
    }
    changeDebounce = setTimeout(() => {
      const fullText = store.resultEditor.getModel()!.getValue();
      post({
        type: "result/changed",
        payload: {
          fullText,
          regionResolutions: [...store.regions.values()].map((r) => ({ regionId: r.id, resolution: r.resolution }))
        }
      });
    }, 250);
  }

  store.resultEditor.onDidChangeModelContent(() => {
    toolbar.setApplyEnabled(true);
    afterResultChanged();
  });

  wireScrollSync(store);

  window.addEventListener("message", (event: MessageEvent<ExtensionToWebviewMessage>) => {
    const message = event.data;
    switch (message.type) {
      case "command/navigate-next":
        goToNextConflictSafe(() => goToNextConflict(store));
        break;
      case "command/navigate-previous":
        goToNextConflictSafe(() => goToPreviousConflict(store));
        break;
      case "session/status":
        statusBar.setStateText(message.payload);
        break;
      case "apply/success":
        toolbar.setApplyEnabled(false);
        statusBar.setStateText(message.payload.status);
        break;
      case "apply/error":
        statusBar.setStateText(`Apply failed: ${message.payload.message}`);
        break;
      case "resolve/success":
        statusBar.setStateText(message.payload.status);
        break;
      case "resolve/error":
        statusBar.setStateText(`Mark as Resolved failed: ${message.payload.message}`);
        break;
      case "external-change/detected":
        statusBar.setStateText("Externally modified");
        break;
    }
  });

  recomputeAlignment(store, staticAlignmentRows);
  refreshInlineConflictActions(store, dividerElements);
  toolbar.setApplyEnabled(false);
  refreshStatus();
}

function computeInitialResultLineForRegion(dto: MergeSessionDto, regionId: string): number {
  let line = 1;
  for (const segment of dto.resultSegments) {
    if (segment.kind === "region" && segment.regionId === regionId) {
      return line;
    }
    line += segment.lines.length;
  }
  return line;
}

function buildPane(title: string): { root: HTMLElement; body: HTMLElement } {
  const root = document.createElement("div");
  root.className = "s3wm-pane";

  const header = document.createElement("div");
  header.className = "s3wm-pane-header";
  header.textContent = title;

  const body = document.createElement("div");
  body.className = "s3wm-pane-body";

  root.append(header, body);
  return { root, body };
}

// Raw scrollTop mirroring is only accurate because EditorAlignment's view
// zones keep the three panels' total per-region heights equal; without that
// alignment step this would drift immediately.
function wireScrollSync(store: MergeStore): void {
  const editors = [store.oursEditor, store.resultEditor, store.theirsEditor];

  for (const editor of editors) {
    editor.onDidScrollChange((e) => {
      if (store.isSyncingScroll || !e.scrollTopChanged) {
        return;
      }
      store.isSyncingScroll = true;
      for (const other of editors) {
        if (other !== editor) {
          other.setScrollTop(e.scrollTop);
        }
      }
      store.isSyncingScroll = false;
    });
  }
}
