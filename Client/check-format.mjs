import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

function check(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory() && entry.name !== "gen" && entry.name !== "dist") {
      check(path);
    } else if (entry.isFile() && entry.name.endsWith(".rs")) {
      const source = readFileSync(path, "utf8");
      const formatted = spawnSync("rustfmt", ["--edition", "2024", "--config", "skip_children=true"], {
        input: source,
        encoding: "utf8",
      });
      if (formatted.status !== 0 || source.trimEnd() !== formatted.stdout?.trimEnd()) {
        console.error(path, formatted.error || formatted.stderr || "needs rustfmt");
        process.exitCode = 1;
      }
    }
  }
}

check("crates");
check("apps/desktop-mobile/src-tauri");