import fs from "node:fs";
import path from "node:path";

const TEST_FILE_PATTERN = /\.test\.(?:ts|tsx)$/;

function collectTestFiles(directory, files) {
  if (!fs.existsSync(directory)) return;

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules" && entry.name !== ".next") collectTestFiles(entryPath, files);
    } else if (entry.isFile() && TEST_FILE_PATTERN.test(entry.name)) {
      files.push(entryPath);
    }
  }
}

function hasNativeNodeTest(source) {
  return /\bnode:test\b/.test(source);
}

function hasVitest(source) {
  return /\bvitest\b/.test(source);
}

/**
 * Discovers every repository test and assigns it to exactly one runner.
 * A new or ambiguous test must fail discovery instead of being silently skipped.
 */
export function discoverTestFiles(root = process.cwd()) {
  const files = [];
  for (const directory of ["packages", "apps"]) collectTestFiles(path.join(root, directory), files);

  const nodeTestFiles = [];
  const vitestFiles = [];
  const unclassifiedFiles = [];
  const conflictingFiles = [];

  for (const file of files.sort()) {
    const source = fs.readFileSync(file, "utf8");
    const native = hasNativeNodeTest(source);
    const vitest = hasVitest(source);
    if (native && vitest) conflictingFiles.push(file);
    else if (native) nodeTestFiles.push(file);
    else if (vitest) vitestFiles.push(file);
    else unclassifiedFiles.push(file);
  }

  if (unclassifiedFiles.length > 0 || conflictingFiles.length > 0) {
    const details = [
      ...unclassifiedFiles.map((file) => `Unclassified test: ${file}`),
      ...conflictingFiles.map((file) => `Conflicting test runners: ${file}`),
    ];
    throw new Error(details.join("\n"));
  }

  return { allFiles: files, nodeTestFiles, vitestFiles };
}
