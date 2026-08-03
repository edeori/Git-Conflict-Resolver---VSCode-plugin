import type * as monaco from "monaco-editor";

declare global {
  interface Window {
    __smartThreeWayMerge: { workerUri: string; monacoBaseUri: string };
  }
}

/**
 * Must run before any `monaco.editor.create(...)` call. Monaco normally
 * fetches its worker scripts by URL, which the webview's CSP/origin
 * sandboxing blocks; wrapping the real worker URL in a tiny `importScripts`
 * data-URI shim is the standard workaround for running Monaco inside a
 * VS Code webview.
 */
export function configureMonacoEnvironment(): void {
  const { workerUri } = window.__smartThreeWayMerge;

  (self as unknown as { MonacoEnvironment: monaco.Environment }).MonacoEnvironment = {
    getWorkerUrl(_moduleId: string, _label: string) {
      const shim = `self.MonacoEnvironment = { baseUrl: '' };\nimportScripts(${JSON.stringify(workerUri)});`;
      return `data:text/javascript;charset=utf-8,${encodeURIComponent(shim)}`;
    }
  };
}
