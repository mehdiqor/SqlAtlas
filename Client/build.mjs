import { build } from "esbuild";
import { copyFile } from "node:fs/promises";
const outdir = "Src/wwwroot/vendor";
await build({
  entryPoints: {
    studio: "Client/editor.js",
    worker: "node_modules/monaco-editor/esm/vs/editor/editor.worker.js",
  },
  bundle: true,
  minify: true,
  loader: { ".ttf": "file" },
  outdir,
  legalComments: "eof",
});
await Promise.all(
  ["monaco-editor", "sql-formatter"].map(
    async (name) => await copyFile("node_modules/" + name + "/LICENSE", outdir + "/" + name + ".txt"),
  ),
);