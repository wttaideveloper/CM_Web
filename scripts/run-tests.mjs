import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

import { discoverTestFiles } from "./test-discovery.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { allFiles, nodeTestFiles, vitestFiles } = discoverTestFiles(root);
const args = process.argv.slice(2);
const nodeOnly = args.includes("--node-only");
const vitestOnly = args.includes("--vitest-only");
const forwardedVitestArgs = args.filter((arg) => arg !== "--node-only" && arg !== "--vitest-only");
const TEST_ONLY_UPSTREAMS = Object.freeze({
  CHAT_API_BASE_URL: "https://chat.test.invalid/api/v1",
  AUTH_API_BASE_URL: "https://auth.test.invalid/api/v1",
});

function run(command, commandArgs) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, commandArgs, {
      cwd: root,
      stdio: "inherit",
      shell: false,
      // These non-routable origins are test-process configuration only. Explicit
      // caller configuration wins, while application configuration remains strict.
      env: { ...TEST_ONLY_UPSTREAMS, ...process.env },
    });
    child.once("error", reject);
    child.once("exit", (code, signal) => resolve(signal ? 1 : code ?? 1));
  });
}

function nodeCommand() {
  return process.execPath;
}

function relativeTestPaths(files) {
  return files.map((file) => {
    const relative = path.relative(root, file).split(path.sep).join("/");
    return relative.startsWith(".") ? relative : `./${relative}`;
  });
}

console.log(`Discovered ${allFiles.length} tests: ${vitestFiles.length} Vitest, ${nodeTestFiles.length} Node.js.`);

let exitCode = 0;
if (!nodeOnly) {
  const vitestExitCode = await run(process.execPath, [
    path.join(root, "node_modules", "vitest", "vitest.mjs"),
    "run",
    ...forwardedVitestArgs,
  ]);
  exitCode ||= vitestExitCode;
}

if (!vitestOnly) {
  const nodeExitCode = await run(nodeCommand(), [
    "--import",
    pathToFileURL(path.join(root, "scripts", "node-test-loader.mjs")).href,
    "--test",
    ...relativeTestPaths(nodeTestFiles),
  ]);
  exitCode ||= nodeExitCode;
}

process.exitCode = exitCode;
