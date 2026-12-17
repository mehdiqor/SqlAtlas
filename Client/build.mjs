import { build } from "esbuild";
import { cp, copyFile, mkdir, rm } from "node:fs/promises";
const dist = "apps/desktop-mobile/dist";
const outdir = dist + "/vendor";
await rm(dist, { recursive: true, force: true });
await cp("apps/desktop-mobile/ui", dist, { recursive: true });
await mkdir(outdir, { recursive: true });
await Promise.all(["curriculum.js", "english.js", "offline.js"].map((file) => copyFile("content/" + file, dist + "/" + file)));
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