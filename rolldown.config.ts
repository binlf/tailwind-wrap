import { defineConfig } from "rolldown";

export default defineConfig({
  input: "src/extension.ts",
  output: {
    dir: "dist",
    format: "cjs",
    sourcemap: true,
    entryFileNames: "[name].js",
  },
  external: ["vscode"],
  platform: "node",
});
