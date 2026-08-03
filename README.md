# Smart Three-Way Merge

SmartGit-style three-way (Ours | Result | Theirs) merge editor for VS Code, for resolving Git `both modified` text conflicts without leaving the editor.

Full technical spec: [docs/smart-three-way-merge-vscode-implementation-directives.md](docs/smart-three-way-merge-vscode-implementation-directives.md)

- [Installation](docs/installation.md)
- [Publishing to the Marketplace](docs/publishing.md)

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