import { defineConfig } from "vitest/config";
import path from "node:path";
import { discoverTestFiles } from "./scripts/test-discovery.mjs";

const { nodeTestFiles } = discoverTestFiles(process.cwd());
const nativeNodeTestExclusions = nodeTestFiles.map((file) => path.relative(process.cwd(), file).replaceAll(path.sep, "/"));

export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    include: [
      "packages/**/src/**/*.test.ts",
      "packages/**/src/**/*.test.tsx",
      "apps/**/src/**/*.test.ts",
      "apps/**/src/**/*.test.tsx",
    ],
    exclude: [
      "**/node_modules/**",
      "**/.git/**",
      "**/.next/**",
      ...nativeNodeTestExclusions,
    ],
    globals: false,
  },
  resolve: {
    alias: {
      "@/routing/route-ownership": path.resolve(
        __dirname,
        "apps/shell/src/routing/route-ownership.ts",
      ),
      "@ihp/shared": path.resolve(__dirname, "packages/shared/src"),
      "@ihp/auth": path.resolve(__dirname, "packages/auth/src"),
      "node:test": path.resolve(__dirname, "vitest.node-test-shim.ts"),
    },
  },
});
