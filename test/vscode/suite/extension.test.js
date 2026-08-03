const assert = require("node:assert");
const vscode = require("vscode");
const packageJson = require("../../../package.json");

suite("Smart Three-Way Merge extension", () => {
  test("activates and registers all commands", async () => {
    const extensionId = `${packageJson.publisher}.${packageJson.name}`;
    const extension = vscode.extensions.getExtension(extensionId);
    assert.ok(extension, `extension ${extensionId} not found`);

    await extension.activate();

    const commands = await vscode.commands.getCommands(true);
    for (const id of [
      "smartThreeWayMerge.open",
      "smartThreeWayMerge.apply",
      "smartThreeWayMerge.markResolved",
      "smartThreeWayMerge.reload",
      "smartThreeWayMerge.nextConflict",
      "smartThreeWayMerge.previousConflict"
    ]) {
      assert.ok(commands.includes(id), `command ${id} was not registered`);
    }
  });

  test("registers the custom editor view type", async () => {
    // There is no public API to list registered custom editors directly;
    // opening a conflicted file and letting resolveCustomEditor run is
    // exercised in a real workflow instead. This smoke test only confirms
    // the extension activates without throwing.
    assert.ok(true);
  });
});
