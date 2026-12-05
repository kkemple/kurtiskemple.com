import fs from "node:fs";

const root = new URL("..", import.meta.url);

function read(path) {
  return fs.readFileSync(new URL(path, root), "utf8");
}

const bioSource = read("src/data/bio.ts");
const synopsis = bioSource.match(/synopsis:\s*"([^"]*)"/)?.[1];
const bio = bioSource.match(/bio:\s*`([\s\S]*?)`,/)?.[1];
const bookHref = read("src/components/Banner.astro").match(
  /ctaHref = "([^"]+)"/,
)?.[1];

if (!synopsis || !bio || !bookHref) {
  console.error(
    "Could not read the book availability source. Keep the synopsis and bio strings in src/data/bio.ts and the default ctaHref in src/components/Banner.astro.",
  );
  process.exit(1);
}

const clause = synopsis.match(
  /\*Effective DevRel\*, (.+?) through Apress/,
)?.[1];
if (!clause) {
  console.error(
    'src/data/bio.ts synopsis must state Effective DevRel availability as "*Effective DevRel*, <clause> through Apress" so README.md and public/llms.txt can match it.',
  );
  process.exit(1);
}

const fragment = `${clause} through Apress`;
const failures = [];
const llms = read("public/llms.txt");
const readme = read("README.md");

if (!llms.includes(synopsis)) {
  failures.push(
    "public/llms.txt section 2.0 must include the synopsis from src/data/bio.ts verbatim. Replace that paragraph with bio.synopsis.",
  );
}
if (!llms.includes(bio)) {
  failures.push(
    "public/llms.txt section 2.1 must include the bio from src/data/bio.ts verbatim. Replace those paragraphs with bio.bio.",
  );
}

const linked = readme.match(/\[Effective DevRel\]\(([^)]+)\)/)?.[1];
if (linked !== bookHref) {
  failures.push(
    `README.md must link Effective DevRel to the default ctaHref in src/components/Banner.astro (${bookHref}). Found ${linked ?? "no link"}.`,
  );
}

function statusLines(file, text) {
  text.split("\n").forEach((line, index) => {
    if (
      line.includes("Effective DevRel") &&
      line.includes("Apress") &&
      !line.includes(fragment)
    ) {
      failures.push(
        `${file}:${index + 1} states a different Effective DevRel availability than src/data/bio.ts ("${fragment}"). Use that clause.`,
      );
    }
  });
}

statusLines("README.md", readme);
statusLines("public/llms.txt", llms);

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("ok");
