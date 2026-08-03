import * as monaco from "monaco-editor";

export function createReadOnlyEditor(container: HTMLElement, text: string, fileName: string): monaco.editor.IStandaloneCodeEditor {
  const model = monaco.editor.createModel(text, undefined, monaco.Uri.parse(`inmemory://smart3wm/readonly-${Math.random()}/${fileName}`));
  return monaco.editor.create(container, {
    model,
    readOnly: true,
    automaticLayout: true,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    renderLineHighlight: "none",
    wordWrap: "off"
  });
}

export function createResultEditor(container: HTMLElement, text: string, fileName: string): monaco.editor.IStandaloneCodeEditor {
  const model = monaco.editor.createModel(text, undefined, monaco.Uri.parse(`inmemory://smart3wm/result-${Math.random()}/${fileName}`));
  return monaco.editor.create(container, {
    model,
    readOnly: false,
    automaticLayout: true,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    wordWrap: "off"
  });
}
