import fs from "node:fs";

const root = new URL("..", import.meta.url);

function read(path) {
  return fs.readFileSync(new URL(path, root), "utf8");
}

const bioSource = read("src/data/bio.ts");
const bio = bioSource.match(/export const bio = `([\s\S]*?)`;/)?.[1];
const role = bioSource.match(/export const role =\s*\n?\s*"([^"]*)"/)?.[1];
const bookHref = read("src/components/Banner.astro").match(
  /ctaHref = "([^"]+)"/,
)?.[1];

if (!bio || !role || !bookHref) {
  console.error(
    "Could not read the bio source. Keep export const bio and export const role in src/data/bio.ts and the default ctaHref in src/components/Banner.astro.",
  );
  process.exit(1);
}

const phrase = "Effective DevRel from Apress";
if (!bio.includes(phrase)) {
  console.error(`src/data/bio.ts must include "${phrase}".`);
  process.exit(1);
}

const failures = [];
const readme = read("README.md");

if (!readme.includes(role)) {
  failures.push(
    `README.md must include the role line from src/data/bio.ts ("${role}").`,
  );
}
if (!readme.includes(bio)) {
  failures.push("README.md must include the bio from src/data/bio.ts verbatim.");
}

const linked = readme.match(/\[Effective DevRel\]\(([^)]+)\)/)?.[1];
if (linked !== undefined && linked !== bookHref) {
  failures.push(
    `README.md must link Effective DevRel to the default ctaHref in src/components/Banner.astro (${bookHref}). Found ${linked}.`,
  );
}

const stale = [
  "Sr. Director of Developer Relations",
  "leads developer strategy for the Slack Platform",
  "leads developer strategy for Slack Platform",
  "two more books",
  "Architecting AI Platforms",
  "available now through Apress",
  "releasing through Apress",
];

for (const stalePhrase of stale) {
  if (readme.includes(stalePhrase)) {
    failures.push(`README.md still contains "${stalePhrase}".`);
  }
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("ok");
