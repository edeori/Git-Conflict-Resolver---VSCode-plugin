// Build script for the extension host bundle and the webview bundle.
// Run with `node esbuild.js` or `node esbuild.js --watch`.
const esbuild = require("esbuild");
const fs = require("fs");
const path = require("path");

const isWatch = process.argv.includes("--watch");
const isProduction = process.argv.includes("--production");

const distDir = path.join(__dirname, "dist");

function copyFile(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

async function buildAll() {
  const extensionCtx = await esbuild.context({
    entryPoints: ["src/extension.ts"],
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node18",
    outfile: "dist/extension.js",
    external: ["vscode"],
    sourcemap: !isProduction,
    minify: isProduction,
    logLevel: "info"
  });

  const webviewCtx = await esbuild.context({
    entryPoints: ["webview/src/main.ts"],
    bundle: true,
    platform: "browser",
    format: "iife",
    target: "es2022",
    outfile: "dist/webview.js",
    loader: { ".ttf": "dataurl" },
    sourcemap: !isProduction,
    minify: isProduction,
    logLevel: "info"
  });

  const workerCtx = await esbuild.context({
    entryPoints: [
      "node_modules/monaco-editor/esm/vs/editor/editor.worker.js"
    ],
    bundle: true,
    platform: "browser",
    format: "iife",
    target: "es2022",
    outfile: "dist/workers/editor.worker.js",
    sourcemap: !isProduction,
    minify: isProduction,
    logLevel: "info"
  });

  function copyStaticAssets() {
    copyFile(
      path.join(__dirname, "webview/styles/main.css"),
      path.join(distDir, "app.css")
    );
  }

  if (isWatch) {
    await Promise.all([
      extensionCtx.watch(),
      webviewCtx.watch(),
      workerCtx.watch()
    ]);
    copyStaticAssets();
    console.log("Watching for changes...");
  } else {
    await Promise.all([
      extensionCtx.rebuild(),
      webviewCtx.rebuild(),
      workerCtx.rebuild()
    ]);
    copyStaticAssets();
    await Promise.all([
      extensionCtx.dispose(),
      webviewCtx.dispose(),
      workerCtx.dispose()
    ]);
  }
}

buildAll().catch((error) => {
  console.error(error);
  process.exit(1);
});
