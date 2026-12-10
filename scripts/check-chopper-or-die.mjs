import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

function fail(message) {
  console.error(message);
  process.exit(1);
}

function read(rel) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) fail(`Missing ${rel}`);
  return fs.readFileSync(full, "utf8");
}

function numberConst(source, name) {
  const match = source.match(
    new RegExp(`export const ${name} = (\\d+(?:\\.\\d+)?);`),
  );
  if (match == null) fail(`Could not read ${name} from src/chopper-or-die/constants.ts`);
  const value = Number(match[1]);
  if (!Number.isFinite(value)) fail(`${name} is not a finite number`);
  return value;
}

const constants = read("src/chopper-or-die/constants.ts");
const page = read("src/pages/chopper-or-die.astro");

if (page.includes("global.css")) {
  fail("src/pages/chopper-or-die.astro must not import global.css");
}
if (!page.includes("preloadSiteFonts={false}")) {
  fail("src/pages/chopper-or-die.astro must set preloadSiteFonts={false}");
}
if (!page.includes("width={VIEW_W}") || !page.includes("height={VIEW_H}")) {
  fail("The canvas size must come from VIEW_W and VIEW_H");
}
for (const token of [
  "formatScore(INITIAL_SCORE)",
  "formatScore(INITIAL_HI_SCORE)",
  "formatSpeed(INITIAL_SPEED)",
  "formatCombo(INITIAL_COMBO)",
  "INITIAL_ZONE_NAME",
  "healthPipClass(index, INITIAL_HEALTH)",
  "formatFinalScore(INITIAL_SCORE)",
  "formatDistance(INITIAL_DISTANCE)",
]) {
  if (!page.includes(token)) {
    fail(`src/pages/chopper-or-die.astro is missing ${token}`);
  }
}

const initialScore = numberConst(constants, "INITIAL_SCORE");
const initialHi = numberConst(constants, "INITIAL_HI_SCORE");
const initialSpeed = numberConst(constants, "INITIAL_SPEED");
const speedToMph = numberConst(constants, "SPEED_TO_MPH");
const initialCombo = numberConst(constants, "INITIAL_COMBO");
const initialDistance = numberConst(constants, "INITIAL_DISTANCE");
const initialHealth = numberConst(constants, "INITIAL_HEALTH");
const maxHealth = numberConst(constants, "MAX_HEALTH");
const viewW = numberConst(constants, "VIEW_W");
const viewH = numberConst(constants, "VIEW_H");
const zoneName = constants.match(/name:\s*"([^"]+)"/)?.[1];
if (zoneName == null) fail("Could not read the first zone name");

const htmlPath = path.join(root, "dist/chopper-or-die/index.html");
if (!fs.existsSync(htmlPath)) {
  fail("dist/chopper-or-die/index.html is missing. Build the site before checking Chopper or Die.");
}
const html = fs.readFileSync(htmlPath, "utf8");

function textById(id) {
  const match = html.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`));
  if (match == null) fail(`dist/chopper-or-die/index.html is missing #${id}`);
  return match[1].trim();
}

function expectText(id, expected) {
  const actual = textById(id);
  if (actual !== expected) {
    fail(`#${id} is "${actual}", expected "${expected}"`);
  }
}

const formatScore = (score) => String(score).padStart(6, "0");
const formatSpeed = (speed) =>
  `${String(Math.round(speed * speedToMph)).padStart(2, "0")} MPH`;
const formatCombo = (combo) => `x${combo}`;
const formatDistance = (distance) => `${(distance / 1000).toFixed(1)} MI`;

expectText("hudScore", formatScore(initialScore));
expectText("hudHiScore", formatScore(initialHi));
expectText("hudSpeed", formatSpeed(initialSpeed));
expectText("hudCombo", formatCombo(initialCombo));
expectText("hudZone", zoneName);
expectText("goScore", initialScore.toLocaleString());
expectText("goDist", formatDistance(initialDistance));
expectText("goCombo", formatCombo(initialCombo));

const health = html.match(/id="hudHealth"[^>]*>([\s\S]*?)<\/div>/);
if (health == null) fail("dist/chopper-or-die/index.html is missing #hudHealth");
const pips = [
  ...health[1].matchAll(/class="(health-pip(?: empty)?)"/g),
].map((match) => match[1]);
const filled = pips.filter((name) => name === "health-pip").length;
const empty = pips.filter((name) => name === "health-pip empty").length;
if (filled !== initialHealth || empty !== maxHealth - initialHealth || pips.length !== maxHealth) {
  fail(
    `#hudHealth has ${filled} filled and ${empty} empty pips, expected ${initialHealth} filled of ${maxHealth}`,
  );
}

const canvas = html.match(/<canvas\b[^>]*>/);
if (
  canvas == null ||
  !canvas[0].includes('id="gameCanvas"') ||
  !canvas[0].includes(`width="${viewW}"`) ||
  !canvas[0].includes(`height="${viewH}"`)
) {
  fail(`Canvas must be ${viewW} by ${viewH}`);
}

const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
if (title !== "CHOPPER OR DIE — Skate-Punk Arcade | Kurtis Kemple") {
  fail(`Unexpected title: ${title ?? ""}`);
}
if (!html.includes('rel="canonical"') || !html.includes("/chopper-or-die")) {
  fail("Canonical URL must point at /chopper-or-die");
}
if (html.includes('as="font"') || html.includes("open-sans") || html.includes("abril-fatface")) {
  fail("Chopper or Die must not preload the site fonts");
}

const stylesheets = [...html.matchAll(/href="([^"]+\.css)"/g)].map((match) => match[1]);
if (stylesheets.length !== 1 || stylesheets[0]?.includes("chopper-or-die") !== true) {
  fail(
    `Chopper or Die must load only its own stylesheet, found ${stylesheets.join(", ") || "none"}`,
  );
}
const href = stylesheets[0];
const file = href.startsWith("/")
  ? path.join(root, "dist", href)
  : path.join(path.dirname(htmlPath), href);
if (!fs.existsSync(file)) fail(`Missing stylesheet ${href}`);
const css = fs.readFileSync(file, "utf8");
if (
  css.includes("naval-night") ||
  css.includes("--font-open-sans") ||
  css.includes("Abril Fatface") ||
  css.includes("@tailwind")
) {
  fail("Chopper or Die is picking up site-wide styles");
}

console.log("ok");
