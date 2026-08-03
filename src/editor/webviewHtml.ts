import * as vscode from "vscode";
import { randomBytes } from "node:crypto";

export interface WebviewAssetUris {
  scriptUri: vscode.Uri;
  appStyleUri: vscode.Uri;
  monacoStyleUri: vscode.Uri;
  workerUri: vscode.Uri;
  monacoBaseUri: vscode.Uri;
}

export function resolveWebviewAssetUris(webview: vscode.Webview, extensionUri: vscode.Uri): WebviewAssetUris {
  const dist = (...segments: string[]) => vscode.Uri.joinPath(extensionUri, "dist", ...segments);
  return {
    scriptUri: webview.asWebviewUri(dist("webview.js")),
    appStyleUri: webview.asWebviewUri(dist("app.css")),
    // Emitted automatically by esbuild from monaco-editor's own `import "*.css"` statements.
    monacoStyleUri: webview.asWebviewUri(dist("webview.css")),
    workerUri: webview.asWebviewUri(dist("workers", "editor.worker.js")),
    monacoBaseUri: webview.asWebviewUri(dist())
  };
}

export function createNonce(): string {
  return randomBytes(16).toString("base64");
}

export function buildWebviewHtml(webview: vscode.Webview, assets: WebviewAssetUris, nonce: string): string {
  const csp = [
    "default-src 'none'",
    `img-src ${webview.cspSource} data:`,
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `font-src ${webview.cspSource} data:`,
    `script-src 'nonce-${nonce}'`,
    `worker-src ${webview.cspSource} blob: data:`,
    `connect-src ${webview.cspSource}`
  ].join("; ");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="${assets.monacoStyleUri}" />
  <link rel="stylesheet" href="${assets.appStyleUri}" />
  <title>Smart Three-Way Merge</title>
</head>
<body>
  <div id="app-root"></div>
  <script nonce="${nonce}">
    window.__smartThreeWayMerge = {
      workerUri: ${JSON.stringify(assets.workerUri.toString())},
      monacoBaseUri: ${JSON.stringify(assets.monacoBaseUri.toString())}
    };
  </script>
  <script nonce="${nonce}" src="${assets.scriptUri}"></script>
</body>
</html>`;
}
