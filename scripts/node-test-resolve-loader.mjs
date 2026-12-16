import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";

const EXTENSIONS = [".ts", ".tsx", ".js", ".jsx"];

export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context, nextResolve);
  } catch (error) {
    if (error?.code !== "ERR_MODULE_NOT_FOUND") throw error;

    for (const extension of EXTENSIONS) {
      try {
        return await nextResolve(`${specifier}${extension}`, context, nextResolve);
      } catch (candidateError) {
        if (candidateError?.code !== "ERR_MODULE_NOT_FOUND") throw candidateError;
      }
    }

    throw error;
  }
}

export async function load(url, context, nextLoad) {
  if (url.endsWith(".ts") || url.endsWith(".tsx")) {
    const filename = fileURLToPath(url);
    const source = await readFile(filename, "utf8");
    const transformed = await transform(source, {
      loader: url.endsWith(".tsx") ? "tsx" : "ts",
      format: "esm",
      sourcefile: filename,
      sourcemap: "inline",
    });
    return { format: "module", source: transformed.code, shortCircuit: true };
  }

  return nextLoad(url, context, nextLoad);
}
