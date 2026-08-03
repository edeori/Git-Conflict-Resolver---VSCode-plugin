import * as vscode from "vscode";
import * as path from "node:path";
import { RESULT_SCHEME, ResultContentProvider } from "../editor/ResultContentProvider";

export const resultContentProvider = new ResultContentProvider();

export async function openCompareView(
  relativeFilePath: string,
  absoluteFilePath: string,
  resultText: string
): Promise<void> {
  const resultUri = vscode.Uri.parse(`${RESULT_SCHEME}:/${encodeURIComponent(relativeFilePath)}`);
  resultContentProvider.set(resultUri, resultText);

  await vscode.commands.executeCommand(
    "vscode.diff",
    vscode.Uri.file(absoluteFilePath),
    resultUri,
    `${path.basename(relativeFilePath)}: Working Tree ↔ Result`
  );
}
