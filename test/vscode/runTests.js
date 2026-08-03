// Launches a real VS Code instance and runs the tests in ./suite against it.
// Requires network access the first time (to download that VS Code build).
const path = require("node:path");
const { runTests } = require("@vscode/test-electron");

async function main() {
  try {
    const extensionDevelopmentPath = path.resolve(__dirname, "../../");
    const extensionTestsPath = path.resolve(__dirname, "./suite/index.js");
    await runTests({ extensionDevelopmentPath, extensionTestsPath });
  } catch (err) {
    console.error("Failed to run VS Code extension tests:", err);
    process.exit(1);
  }
}

main();
