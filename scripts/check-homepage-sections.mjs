import fs from "node:fs";

const root = new URL("..", import.meta.url);

function read(path) {
  return fs.readFileSync(new URL(path, root), "utf8");
}

const data = read("src/data/homepage.ts");
const start = data.indexOf("homepageSections");
const end = data.indexOf("] as const", start);
const block = start >= 0 && end > start ? data.slice(start, end) : "";
const titles = [...block.matchAll(/title:\s*"([^"]+)"/g)].map((match) => match[1]);

if (titles.length === 0) {
  console.error(
    "Could not read homepage section titles from src/data/homepage.ts (homepageSections).",
  );
  process.exit(1);
}

const failures = [];
const index = read("src/pages/index.astro");
const llmsPage = read("src/pages/llms.txt.ts");

if (!index.includes("homepageSections")) {
  failures.push(
    "src/pages/index.astro must render homepageSections from src/data/homepage.ts.",
  );
}
if (!llmsPage.includes("homepageSections")) {
  failures.push(
    "src/pages/llms.txt.ts must pass homepageSections into the llms.txt renderer.",
  );
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("ok");
