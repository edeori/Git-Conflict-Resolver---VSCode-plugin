import type * as monaco from "monaco-editor";
import { MergeStore } from "../state/mergeStore";
import { copyChangeBlock, copySelectedLines } from "../merge/TransferController";

/** Registers Ours/Theirs editor context-menu + command-palette actions for line-based transfer into Result. */
export function registerConflictActions(store: MergeStore): void {
  const wire = (editor: monaco.editor.IStandaloneCodeEditor, side: "ours" | "theirs") => {
    editor.addAction({
      id: `smart3wm.copySelectedLines.${side}`,
      label: "Copy Selected Lines to Result",
      contextMenuGroupId: "9_smart3wm",
      run: () => copySelectedLines(store, side)
    });
    editor.addAction({
      id: `smart3wm.copyChangeBlock.${side}`,
      label: "Copy Change Block to Result",
      contextMenuGroupId: "9_smart3wm",
      run: () => copyChangeBlock(store, side)
    });
  };

  wire(store.oursEditor, "ours");
  wire(store.theirsEditor, "theirs");
}
