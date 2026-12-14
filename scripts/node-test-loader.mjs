import { register } from "node:module";

register(new URL("./node-test-resolve-loader.mjs", import.meta.url).href, import.meta.url);
