# Smart Three-Way Merge

[![Release](https://github.com/edeori/Git-Conflict-Resolver-VSCode-plugin/actions/workflows/release.yml/badge.svg)](https://github.com/edeori/Git-Conflict-Resolver-VSCode-plugin/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![VS Code](https://img.shields.io/badge/VS%20Code-%5E1.85.0-007ACC?logo=visualstudiocode)](https://code.visualstudio.com/)
[![Issues](https://img.shields.io/github/issues/edeori/Git-Conflict-Resolver-VSCode-plugin)](https://github.com/edeori/Git-Conflict-Resolver-VSCode-plugin/issues)

SmartGit-style three-way (**Ours | Result | Theirs**) merge editor for VS Code — resolve Git `both modified` text conflicts with one-click divider arrows, without leaving the editor and without any undocumented Git internals.

Full technical spec: [docs/smart-three-way-merge-vscode-implementation-directives.md](docs/smart-three-way-merge-vscode-implementation-directives.md)

- [Installation](docs/installation.md)
- [Publishing to the Marketplace](docs/publishing.md)
- Grab the latest dev build from [Releases](https://github.com/edeori/Git-Conflict-Resolver-VSCode-plugin/releases/tag/latest)

## Usage

Once the extension is installed, opening it works out of the box — no configuration required. For any file that is a real Git `both modified` conflict, **Open in Smart Three-Way Merge** shows up automatically in three places:

- the **Source Control** panel, as an inline icon next to the conflicted file (in the "Merge Changes" group);
- the active editor's **title bar**, when that file is open;
- the **Command Palette**.

These are static `package.json` menu contributions gated on the file's actual Git conflict state, so they appear without the extension needing to activate first.

In the merge editor:

- **Ours | Result | Theirs** panels, with Ours/Theirs read-only.
- Small **arrow buttons on the divider lines** (`→` on the Ours/Result border, `←` on the Result/Theirs border) let you resolve a conflict with one click; a **↺** button appears next to a resolved conflict to discard that choice and restore Git's original markers.
- Toolbar: Previous/Next Conflict, Take Ours/Theirs, Apply, Mark as Resolved.
- **Apply** only writes the Result to the working tree; **Mark as Resolved** additionally runs `git add`. Neither runs automatically as you type — nothing is written to disk until you explicitly Apply.

Optional settings (`Settings` → search "Smart Three-Way Merge"):

- `smartThreeWayMerge.openConflictsAutomatically` — reopen supported conflicted files in this editor automatically instead of the plain text editor (default off).
- `smartThreeWayMerge.closeAfterResolve` — close the merge editor automatically after Mark as Resolved (default off).
- `smartThreeWayMerge.syncScrolling`, `smartThreeWayMerge.confirmOverwriteExternalChanges`, `smartThreeWayMerge.largeFileWarningBytes` — see their descriptions in Settings.

## Development

```bash
npm install
npm run build   # or: npm run watch
```

Press `F5` in VS Code to launch an Extension Development Host, then open a file with a `both modified` Git conflict and run **Smart Three-Way Merge: Open in Smart Three-Way Merge** from the Command Palette.

```bash
npm run typecheck
npm run test:unit
```