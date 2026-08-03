import * as vscode from "vscode";

export type ExternalChangeChoice = "reload" | "compare" | "overwrite" | "cancel";

export async function confirmExternalChange(relativeFilePath: string): Promise<ExternalChangeChoice> {
  const choice = await vscode.window.showWarningMessage(
    `The working-tree file "${relativeFilePath}" changed outside this merge session.`,
    { modal: true },
    "Reload",
    "Compare",
    "Overwrite"
  );

  if (choice === "Reload") {
    return "reload";
  }
  if (choice === "Compare") {
    return "compare";
  }
  if (choice === "Overwrite") {
    return "overwrite";
  }
  return "cancel";
}
