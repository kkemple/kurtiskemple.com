import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const config = fs.readFileSync(path.join(root, "astro.config.mjs"), "utf8");
const origin = config.match(/site:\s*"([^"]+)"/)?.[1];

if (!origin) {
  console.error(
    "astro.config.mjs must set site to a string origin. The rest of src/ reads it through requireSite().",
  );
  process.exit(1);
}

const extensions = new Set([".astro", ".ts", ".mjs", ".js"]);
const hits = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "content") continue;
      walk(full);
      continue;
    }
    if (!extensions.has(path.extname(entry.name))) continue;
    const lines = fs.readFileSync(full, "utf8").split("\n");
    lines.forEach((line, index) => {
      if (line.includes(origin)) {
        hits.push(`${path.relative(root, full)}:${index + 1}`);
      }
    });
  }
}

walk(path.join(root, "src"));

if (hits.length > 0) {
  console.error(
    `The site origin lives in astro.config.mjs (${origin}). Do not hardcode it under src/. Use requireSite() from src/site.ts.\n${hits.join("\n")}`,
  );
  process.exit(1);
}

console.log("ok");
