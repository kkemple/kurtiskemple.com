import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { toasterThresholds } from "../src/toast/thresholds.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

function fail(message) {
  console.error(message);
  process.exit(1);
}

for (const [name, row] of Object.entries(toasterThresholds)) {
  if (!Number.isFinite(row.px) || row.px <= 0) fail(`threshold ${name}`);
}

function formatTime(sec) {
  const seconds = Math.max(0, Math.floor(sec));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder < 10 ? "0" : ""}${remainder}`;
}

function extractArray(source, marker, assigned) {
  const start = source.indexOf(marker);
  if (start < 0) fail(`Missing ${marker}`);
  const bracket = assigned ? source.indexOf("[", source.indexOf("=", start)) : source.indexOf("[", start);
  let depth = 0;
  let quote = "";
  let escaped = false;
  for (let index = bracket; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === "[") depth += 1;
    else if (char === "]") {
      depth -= 1;
      if (depth === 0) return source.slice(bracket, index + 1);
    }
  }
  fail(`Unclosed array after ${marker}`);
}

function topLevelObjects(arrayText) {
  const inner = arrayText.slice(1, -1);
  const objects = [];
  let depth = 0;
  let start = -1;
  let quote = "";
  let escaped = false;
  for (let index = 0; index < inner.length; index += 1) {
    const char = inner[index];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === "{") {
      if (depth === 0) start = index;
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        objects.push(inner.slice(start, index + 1));
        start = -1;
      }
    }
  }
  return objects;
}

function readString(objectText, field) {
  const token = `${field}:`;
  const at = objectText.indexOf(token);
  if (at < 0) return undefined;
  let index = at + token.length;
  while (objectText[index] === " " || objectText[index] === "\n") index += 1;
  if (objectText.startsWith("null", index)) return null;
  const quote = objectText[index];
  if (quote !== '"' && quote !== "'") fail(`Field ${field} is not a string`);
  let value = "";
  let escaped = false;
  for (let cursor = index + 1; cursor < objectText.length; cursor += 1) {
    const char = objectText[cursor];
    if (escaped) {
      value += char === "n" ? "\n" : char;
      escaped = false;
      continue;
    }
    if (char === "\\") {
      escaped = true;
      continue;
    }
    if (char === quote) return value;
    value += char;
  }
  fail(`Unclosed string for ${field}`);
}

function readNumber(objectText, field) {
  const match = new RegExp(`${field}:\\s*(-?[0-9]+(?:\\.[0-9]+)?)`).exec(objectText);
  if (!match) fail(`Missing numeric ${field}`);
  return Number(match[1]);
}

function normalize(value) {
  return value
    .replaceAll("\u2019", "'")
    .replaceAll("\u201c", '"')
    .replaceAll("\u201d", '"')
    .replace(/\s+/g, " ")
    .trim();
}

const storyboardPath = path.join(root, "src/toast/storyboard.ts");
const storyboard = fs.readFileSync(storyboardPath, "utf8");
const scriptStart = storyboard.indexOf("const SCRIPT");
const scriptArray = extractArray(storyboard, "const SCRIPT", true);
const scriptEnd = storyboard.indexOf(scriptArray, scriptStart) + scriptArray.length;
const scriptSlice = storyboard.slice(scriptStart, scriptEnd);
if (scriptSlice.slice(0, -2).includes("];")) {
  fail("SCRIPT contains ]; before its closing.");
}
const durationMatches = [...scriptSlice.matchAll(/dur:\s*([0-9]+(?:\.[0-9]+)?)/g)];
if (durationMatches.length !== 44) {
  fail(`SCRIPT dur: count is ${durationMatches.length}, expected 44.`);
}

const beats = topLevelObjects(scriptArray).map((objectText) => {
  const pills = [];
  const pillsStart = objectText.indexOf("pills:");
  if (pillsStart >= 0) {
    const pillsArray = extractArray(objectText, "pills:", false);
    for (const pillText of topLevelObjects(pillsArray)) {
      pills.push({
        term: readString(pillText, "term"),
        match: readString(pillText, "match"),
      });
    }
  }
  return {
    id: readNumber(objectText, "id"),
    ch: readNumber(objectText, "ch"),
    dur: readNumber(objectText, "dur"),
    slug: readString(objectText, "slug"),
    vo: readString(objectText, "vo"),
    pills,
  };
});

if (beats.length !== 44) fail(`Beat count is ${beats.length}, expected 44.`);
beats.forEach((beat, index) => {
  if (beat.id !== index + 1) fail(`Beat ids must be contiguous. Saw ${beat.id} at index ${index}.`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(beat.slug)) fail(`Slug ${beat.slug} is not kebab-case.`);
  if (index > 0 && beat.ch < beats[index - 1].ch) fail(`Chapter went backwards at beat ${beat.id}.`);
});
const slugs = new Set(beats.map((beat) => beat.slug));
if (slugs.size !== beats.length) fail("Beat slugs must be unique.");

const chapters = topLevelObjects(extractArray(storyboard, "export const CHAPTERS", true)).map((objectText) => ({
  id: readNumber(objectText, "id"),
  startBeat: readNumber(objectText, "startBeat"),
}));
if (chapters.length !== 10) fail(`CHAPTERS length is ${chapters.length}, expected 10.`);
chapters.forEach((chapter, index) => {
  const first = beats.findIndex((beat) => beat.ch === index);
  if (chapter.startBeat !== first) {
    fail(`CHAPTERS[${index}].startBeat is ${chapter.startBeat}, expected ${first}.`);
  }
});

const essayPath = path.join(root, "src/content/blog/your-delivery-pipeline-is-a-toaster.mdx");
const essayRaw = fs.readFileSync(essayPath, "utf8");
const frontmatterEnd = essayRaw.indexOf("---", essayRaw.indexOf("---") + 3);
const withoutFrontmatter = essayRaw.slice(frontmatterEnd + 3);
const definitionsAt = withoutFrontmatter.indexOf("\n## Definitions");
if (definitionsAt < 0) fail("Essay is missing ## Definitions.");
const essayBody = normalize(withoutFrontmatter.slice(0, definitionsAt));
const definitions = withoutFrontmatter.slice(definitionsAt);
for (const beat of beats) {
  if (beat.vo == null) continue;
  if (!essayBody.includes(normalize(beat.vo))) {
    fail(`Beat ${beat.id} caption is not verbatim essay text: ${beat.vo}`);
  }
}
const captionBlob = normalize(
  beats
    .map((beat) => beat.vo)
    .filter((vo) => typeof vo === "string" && vo.length > 0)
    .join(" "),
);
if (captionBlob !== essayBody) {
  fail("Joined captions do not cover the essay body.");
}
const sentences = essayBody.split(/(?<=[.!?])\s+/).filter(Boolean);
for (const sentence of sentences) {
  if (!captionBlob.includes(sentence)) fail(`Essay sentence missing from captions: ${sentence}`);
}

const proseFiles = [
  "src/toast/storyboard.ts",
  "src/toast/render.ts",
  "src/pages/toaster.astro",
  "src/toast/terms.ts",
];
for (const relative of proseFiles) {
  const text = fs.readFileSync(path.join(root, relative), "utf8");
  if (text.includes("\u2014")) fail(`${relative} contains an em dash.`);
  if (text.includes("**") || text.includes("__")) fail(`${relative} contains bold or italic markers.`);
}

const termsText = fs.readFileSync(path.join(root, "src/toast/terms.ts"), "utf8");
const termObjects = topLevelObjects(extractArray(termsText, "export const TERMS", true));
if (termObjects.length !== 7) fail(`TERMS length is ${termObjects.length}, expected 7.`);
const seenTerms = new Set();
for (const termText of termObjects) {
  const quote = readString(termText, "quote");
  const id = readString(termText, "id");
  if (!definitions.includes(quote)) fail(`Term ${id} quote is missing from the essay Definitions section.`);
  seenTerms.add(id);
}
const pillOwners = new Map();
for (const beat of beats) {
  if (beat.pills.length > 3) fail(`Beat ${beat.id} has more than 3 pills.`);
  for (const pill of beat.pills) {
    if (beat.vo == null || !beat.vo.includes(pill.match)) {
      fail(`Beat ${beat.id} pill match is not in the caption: ${pill.match}`);
    }
    if (!seenTerms.has(pill.term)) fail(`Beat ${beat.id} pill term ${pill.term} is missing from TERMS.`);
    if (pillOwners.has(pill.term)) fail(`Term ${pill.term} appears in more than one beat.`);
    pillOwners.set(pill.term, beat.id);
  }
}
if (pillOwners.size !== seenTerms.size) fail("Each Trick Book term must appear in exactly one beat.");

const skimMatch = storyboard.match(/SKIM_BEAT_IDS = \[([^\]]+)\]/);
if (!skimMatch) fail("Missing SKIM_BEAT_IDS.");
const skim = skimMatch[1]
  .split(",")
  .map((part) => Number(part.trim()))
  .filter((value) => Number.isFinite(value));
if (skim.length !== 10) fail(`Skim length is ${skim.length}, expected 10.`);
if (skim[0] !== 1 || skim[skim.length - 1] !== beats.length) fail("Skim must include the first and last beats.");
for (let index = 1; index < skim.length; index += 1) {
  if (skim[index] <= skim[index - 1]) fail("Skim ids must be strictly ascending.");
}
let skimTotal = 0;
for (const id of skim) {
  const beat = beats.find((item) => item.id === id);
  if (!beat) fail(`Skim id ${id} is missing.`);
  if (beat.vo != null && !/[.?]$/.test(beat.vo)) fail(`Skim beat ${id} caption is not a full sentence.`);
  skimTotal += beat.dur;
}
if (Math.abs(skimTotal - 82.5) > 0.001) fail(`Skim total is ${skimTotal}, expected 82.5.`);

const tinyType = /text-\[(7|8|9|10|11)px\]/;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (tinyType.test(fs.readFileSync(full, "utf8"))) fail(`${full} uses a sub-12px text size class.`);
  }
}
walk(path.join(root, "src/toast"));
const page = fs.readFileSync(path.join(root, "src/pages/toaster.astro"), "utf8");
if (tinyType.test(page)) fail("src/pages/toaster.astro uses a sub-12px text size class.");

const durations = beats.map((beat) => beat.dur);
if (durations.some((dur) => !Number.isFinite(dur))) fail("A beat duration is not finite.");
const total = durations.reduce((sum, dur) => sum + dur, 0);
const expected = formatTime(total);
const oldHtmlPath = path.join(root, "dist/toast/index.html");
if (fs.existsSync(oldHtmlPath)) fail("dist/toast/index.html must not exist.");
if (fs.existsSync(path.join(root, "dist/toast"))) fail("dist/toast must not exist.");

const htmlPath = path.join(root, "dist/toaster/index.html");
if (!fs.existsSync(htmlPath)) {
  fail("dist/toaster/index.html is missing. Build the site before checking the toast timeline.");
}
const html = fs.readFileSync(htmlPath, "utf8");
const rendered = html.match(/id="time-total"[^>]*>([^<]*)</);
if (rendered == null) fail("dist/toaster/index.html is missing #time-total.");
const actual = rendered[1].trim();
if (actual !== expected) {
  fail(`#time-total is "${actual}", but the ${durations.length} beat durations sum to ${total}s (${expected}).`);
}
const imagePath = "/images/og/toaster.png";
const ogImage = html.match(/<meta property="og:image" content="([^"]*)"/);
const twitterImage = html.match(/<meta name="twitter:image" content="([^"]*)"/);
if (ogImage == null || !ogImage[1].includes(imagePath)) fail(`og:image must include ${imagePath}`);
if (twitterImage == null || !twitterImage[1].includes(imagePath)) fail(`twitter:image must include ${imagePath}`);
if (!fs.existsSync(path.join(root, "dist/images/og/toaster.png"))) fail("dist/images/og/toaster.png is missing.");
if (fs.existsSync(path.join(root, "dist/images/og/toast.png"))) fail("dist/images/og/toast.png must not exist.");
if (html.includes("/images/og/toast.png")) fail("dist/toaster/index.html still references /images/og/toast.png.");
const required = [
  'href="/blog/your-delivery-pipeline-is-a-toaster/"',
  'id="link-home"',
  'role="slider"',
  'id="settings-popover"',
  "<main",
  '<link rel="canonical" href="https://kurtiskemple.com/toaster/"',
];
for (const needle of required) {
  if (!html.includes(needle)) fail(`dist/toaster/index.html is missing ${needle}`);
}

console.log("ok");
