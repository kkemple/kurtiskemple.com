import fs from "node:fs";

const root = new URL("..", import.meta.url);

function read(path) {
  return fs.readFileSync(new URL(path, root), "utf8");
}

const index = read("src/pages/index.astro");
const start = index.indexOf("const homepageSections");
const end = index.indexOf("] as const", start);
const block = start >= 0 && end > start ? index.slice(start, end) : "";
const titles = [...block.matchAll(/title:\s*"([^"]+)"/g)].map((match) => match[1]);

if (titles.length === 0) {
  console.error(
    "Could not read homepage section titles from src/pages/index.astro (const homepageSections). Keep the titles in that array.",
  );
  process.exit(1);
}

const llmsLines = read("public/llms.txt").split("\n");
const homepageIndex = llmsLines.findIndex((line) => line.includes("**Homepage**"));
if (homepageIndex < 0) {
  console.error(
    `public/llms.txt has no **Homepage** line. Name each homepage section from src/pages/index.astro on that line: ${titles.join("; ")}.`,
  );
  process.exit(1);
}

const homepageLine = llmsLines[homepageIndex];
const missing = titles.filter((title) => !homepageLine.includes(title));
if (missing.length > 0) {
  console.error(
    `public/llms.txt:${homepageIndex + 1} must name each homepage section from src/pages/index.astro. Missing ${missing.map((title) => `"${title}"`).join(", ")}. Replace the theme list on that line.`,
  );
  process.exit(1);
}

console.log("ok");
