import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

function fail(message) {
  console.error(message);
  process.exit(1);
}

function formatTime(sec) {
  const seconds = Math.max(0, Math.floor(sec));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder < 10 ? "0" : ""}${remainder}`;
}

const storyboardPath = path.join(root, "src/toast/storyboard.ts");
const storyboard = fs.readFileSync(storyboardPath, "utf8");
const scriptStart = storyboard.indexOf("const SCRIPT");
const scriptEnd = storyboard.indexOf("];", scriptStart);
if (scriptStart < 0 || scriptEnd < 0) {
  fail(
    "Could not find the SCRIPT beat list in src/toast/storyboard.ts.",
  );
}

const durations = [
  ...storyboard.slice(scriptStart, scriptEnd).matchAll(/dur:\s*([0-9]+(?:\.[0-9]+)?)/g),
].map((match) => Number(match[1]));
if (durations.length === 0) {
  fail("Could not read beat durations from src/toast/storyboard.ts.");
}
if (durations.some((dur) => !Number.isFinite(dur))) {
  fail("A beat duration in src/toast/storyboard.ts is not a finite number.");
}

const total = durations.reduce((sum, dur) => sum + dur, 0);
const expected = formatTime(total);
const oldHtmlPath = path.join(root, "dist/toast/index.html");
if (fs.existsSync(oldHtmlPath)) {
  fail("dist/toast/index.html must not exist.");
}
if (fs.existsSync(path.join(root, "dist/toast"))) {
  fail("dist/toast must not exist.");
}

const htmlPath = path.join(root, "dist/toaster/index.html");
if (!fs.existsSync(htmlPath)) {
  fail("dist/toaster/index.html is missing. Build the site before checking the toast timeline.");
}

const html = fs.readFileSync(htmlPath, "utf8");
const rendered = html.match(/id="time-total"[^>]*>([^<]*)</);
if (rendered == null) {
  fail("dist/toaster/index.html is missing #time-total.");
}

const actual = rendered[1].trim();
if (actual !== expected) {
  fail(
    `#time-total is "${actual}", but the ${durations.length} beat durations sum to ${total}s (${expected}).`,
  );
}

const imagePath = "/images/og/toaster.png";
const ogImage = html.match(/<meta property="og:image" content="([^"]*)"/);
const twitterImage = html.match(/<meta name="twitter:image" content="([^"]*)"/);
if (ogImage == null || !ogImage[1].includes(imagePath)) {
  fail(`og:image must include ${imagePath}`);
}
if (twitterImage == null || !twitterImage[1].includes(imagePath)) {
  fail(`twitter:image must include ${imagePath}`);
}
if (!fs.existsSync(path.join(root, "dist/images/og/toaster.png"))) {
  fail("dist/images/og/toaster.png is missing.");
}
if (fs.existsSync(path.join(root, "dist/images/og/toast.png"))) {
  fail("dist/images/og/toast.png must not exist.");
}
if (html.includes("/images/og/toast.png")) {
  fail("dist/toaster/index.html still references /images/og/toast.png.");
}

console.log("ok");
