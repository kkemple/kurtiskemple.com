import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { register } from "node:module";
import { fileURLToPath } from "node:url";

const chopperResolveLoader = `
export async function resolve(specifier, context, nextResolve) {
  if (
    (specifier.startsWith(".") || specifier.startsWith("/")) &&
    !/\\.[cm]?[jt]sx?$/.test(specifier)
  ) {
    try {
      return await nextResolve(specifier + ".ts", context);
    } catch {
      return nextResolve(specifier, context);
    }
  }
  return nextResolve(specifier, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(chopperResolveLoader)}`);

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

function approxEqual(actual, expected, eps, label) {
  if (!(Math.abs(actual - expected) <= eps)) {
    fail(`${label}: got ${actual}, expected ${expected} ± ${eps}`);
  }
}

const paletteSource = read("src/chopper-or-die/palette.ts");
const renderSource = read("src/chopper-or-die/render.ts");
const backgroundSource = read("src/chopper-or-die/background.ts");
const routeSource = read("src/chopper-or-die/route.ts");
const cssSource = read("src/styles/chopper-or-die.css");

if (renderSource.includes("time * 16") || backgroundSource.includes("time * 16")) {
  fail("Blink must not use time * 16 (8 Hz)");
}
if (!paletteSource.includes("export const BLINK_HZ = 3")) {
  fail("BLINK_HZ must be 3");
}
if (!paletteSource.includes("export const BLINK_RATE = BLINK_HZ * 2")) {
  fail("BLINK_RATE must be BLINK_HZ * 2");
}
if (!renderSource.includes("blinkOn(")) {
  fail("render.ts must use blinkOn()");
}
if (!renderSource.includes("LANDMARK_LABEL_FONT_PX")) {
  fail("render.ts must use LANDMARK_LABEL_FONT_PX");
}
if (!renderSource.includes("roadOutlineColor(")) {
  fail("render.ts must outline road objects via roadOutlineColor()");
}
if (!renderSource.includes("drawStageBackground(")) {
  fail("render.ts must call drawStageBackground");
}
if (!backgroundSource.includes("goldenGate") && !backgroundSource.includes("goldenGateCached")) {
  fail("background.ts must draw the Golden Gate");
}
if (!backgroundSource.includes("donnerSummit") && !backgroundSource.includes("donnerCached")) {
  fail("background.ts must draw Donner Summit");
}
if (!backgroundSource.includes("STATE_CROSSING_S2") && !routeSource.includes("0.94")) {
  fail("Stage 2 strip / Nevada crossing must end at 0.94");
}
if (!paletteSource.includes("STATE_CROSSING_S2 = 0.94")) {
  fail("STATE_CROSSING_S2 must be 0.94");
}
if (!paletteSource.includes("GG_FULLY_VISIBLE_FRAC = 0.364")) {
  fail("GG_FULLY_VISIBLE_FRAC must be 0.364");
}
if (!paletteSource.includes("GG_FULLY_VISIBLE_MI = 10.9")) {
  fail("GG_FULLY_VISIBLE_MI must be 10.9");
}
if (!paletteSource.includes("TEAL_ON_WHITE_RATIO = 2.2")) {
  fail("TEAL_ON_WHITE_RATIO must be 2.2");
}
if (!paletteSource.includes("SNOW_ON_GRANITE_RATIO = 2.3")) {
  fail("SNOW_ON_GRANITE_RATIO must be 2.3");
}
if (paletteSource.includes("12-color") || renderSource.includes("maxColors") || backgroundSource.includes("MAX_BG_COLORS = 12")) {
  fail("Phase 2 must not enforce a 12-color background cap");
}
if (routeSource.includes("ZONES") || renderSource.includes("ZONES")) {
  fail("Zones must stay retired");
}
if (routeSource.match(/Hotel|Motel|Inn\b|20\d\d-\d\d-\d\d/)) {
  fail("Route must use city names only (no hotel names or dates)");
}
const propsSource = read("src/chopper-or-die/scenery-props.ts");
if (
  !propsSource.includes("CHOPPER") &&
  !renderSource.includes("CHOPPER")
) {
  fail("CHOPPER OR DIE!! billboard must remain");
}
if (!cssSource.includes(".goal-row.done") || cssSource.match(/\.goal-row\.done\s*\{[^}]*color:\s*var\(--teal\)/)) {
  fail("Done goals must not use teal text on white");
}

const {
  BLINK_HZ,
  BLINK_RATE,
  LANDMARK_LABEL_FONT_PX,
  LANDMARK_LABEL_MIN_CSS_CAP_PX,
  MOBILE_CANVAS_CSS_W,
  GG_FULLY_VISIBLE_FRAC,
  GG_FULLY_VISIBLE_MI,
  STATE_CROSSING_S2,
  TEAL_ON_WHITE_RATIO,
  SNOW_ON_GRANITE_RATIO,
  ROAD_OUTLINE_MIN_RATIO,
  ROAD_OBJECT_CONTRAST,
  outlineMeetsRoadRule,
  contrastRatio,
  fullyVisibleFraction,
  INK,
  LIGHT_OUTLINE,
  S1,
  S2,
  TEAL,
  WHITE,
} = await import("../src/chopper-or-die/palette.ts");
const { VIEW_W } = await import("../src/chopper-or-die/constants.ts");
const { STAGE_STATE_CROSSINGS } = await import("../src/chopper-or-die/route.ts");

if (BLINK_HZ > 3) fail(`BLINK_HZ ${BLINK_HZ} exceeds 3`);
if (BLINK_RATE !== BLINK_HZ * 2) fail(`BLINK_RATE ${BLINK_RATE} != ${BLINK_HZ * 2}`);
approxEqual(GG_FULLY_VISIBLE_FRAC, fullyVisibleFraction(360), 0.001, "GG fully visible fraction");
approxEqual(GG_FULLY_VISIBLE_MI, 30 * GG_FULLY_VISIBLE_FRAC, 0.05, "GG fully visible miles");
approxEqual(TEAL_ON_WHITE_RATIO, contrastRatio(TEAL, WHITE), 0.02, "teal on white");
approxEqual(SNOW_ON_GRANITE_RATIO, contrastRatio(S2.snow, S2.granite), 0.02, "snow on granite");
if (STATE_CROSSING_S2 !== 0.94) fail(`STATE_CROSSING_S2 ${STATE_CROSSING_S2}`);
if (STAGE_STATE_CROSSINGS[2] !== 0.94) fail(`STAGE_STATE_CROSSINGS[2] must be 0.94`);

if (!outlineMeetsRoadRule(1)) {
  fail(`Stage 1 road outline contrast ${ROAD_OBJECT_CONTRAST.stage1Outline} < ${ROAD_OUTLINE_MIN_RATIO}`);
}
if (!outlineMeetsRoadRule(2)) {
  fail(`Stage 2 road outline contrast ${ROAD_OBJECT_CONTRAST.stage2Outline} < ${ROAD_OUTLINE_MIN_RATIO}`);
}
approxEqual(ROAD_OBJECT_CONTRAST.stage1Outline, contrastRatio(INK, S1.road), 0.01, "s1 outline");
approxEqual(ROAD_OBJECT_CONTRAST.stage2Outline, contrastRatio(LIGHT_OUTLINE, S2.road), 0.01, "s2 outline");

const cssScale = MOBILE_CANVAS_CSS_W / VIEW_W;
if (LANDMARK_LABEL_FONT_PX < 1) fail("LANDMARK_LABEL_FONT_PX missing");

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.GOOGLE_CHROME_BIN,
    "/usr/bin/google-chrome-stable",
    "/usr/bin/google-chrome",
    "/usr/local/bin/google-chrome",
    "/usr/bin/chromium-browser",
    "/usr/bin/chromium",
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  fail("Chrome/Chromium binary not found for landmark label measurement");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(url, attempts = 50) {
  for (let index = 0; index < attempts; index += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch {
    }
    await sleep(100);
  }
  fail(`Timed out waiting for ${url}`);
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id == null) return;
      const entry = this.pending.get(message.id);
      if (!entry) return;
      this.pending.delete(message.id);
      if (message.error) entry.reject(new Error(message.error.message));
      else entry.resolve(message.result);
    });
  }

  send(method, params = {}, sessionId) {
    const id = this.nextId;
    this.nextId += 1;
    const message = { id, method, params };
    if (sessionId) message.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(message));
    });
  }
}

const fixtureHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
html, body { margin: 0; padding: 8px; background: #20b4e8; font-family: "Courier New", Courier, monospace; }
.arcade-wrap { width: 100%; max-width: 980px; }
.screen-frame { width: 100%; aspect-ratio: 16 / 9; border: 4px solid #121212; box-sizing: border-box; }
canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
</style>
</head>
<body>
<div class="arcade-wrap"><div class="screen-frame">
<canvas id="c" width="960" height="540"></canvas>
</div></div>
<script>
const FONT_PX = ${LANDMARK_LABEL_FONT_PX};
const canvas = document.getElementById("c");
const ctx = canvas.getContext("2d");
const baseline = 12 + Math.round(FONT_PX * 0.8);
try {
  ctx.font = "900 " + FONT_PX + "px Courier New, monospace";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#121212";
  ctx.fillText("GOLDEN GATE BRIDGE", 18, baseline);
  const metrics = ctx.measureText("GOLDEN GATE BRIDGE");
  const cap = metrics.actualBoundingBoxAscent;
  const top = baseline - cap;
  const cssW = canvas.getBoundingClientRect().width;
  const scale = cssW / 960;
  window.__label = {
    fontPx: FONT_PX,
    canvasCap: cap,
    cssCap: cap * scale,
    canvasWidth: cssW,
    scale,
    textWidth: metrics.width,
    top,
    baseline,
    fits: top >= 2 && 18 + metrics.width <= 960 && baseline + metrics.actualBoundingBoxDescent <= 264,
  };
} catch (error) {
  window.__labelErr = String(error && error.stack ? error.stack : error);
}
</script>
</body>
</html>`;

const server = http.createServer((_req, res) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(fixtureHtml);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const pageUrl = `http://127.0.0.1:${port}/`;

const chromePath = findChrome();
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "chopper-phase2-"));
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    `--user-data-dir=${userDataDir}`,
    "--remote-debugging-port=0",
    "--remote-debugging-address=127.0.0.1",
    "about:blank",
  ],
  { stdio: ["ignore", "pipe", "pipe"] },
);

let debugPort = null;
chrome.stderr.setEncoding("utf8");
chrome.stderr.on("data", (chunk) => {
  const match = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//.exec(chunk);
  if (match) debugPort = Number(match[1]);
});
for (let index = 0; index < 50 && debugPort == null; index += 1) {
  await sleep(100);
}
if (debugPort == null) {
  chrome.kill("SIGKILL");
  fail("Could not discover Chrome remote debugging port");
}

const version = await (await waitFor(`http://127.0.0.1:${debugPort}/json/version`)).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve);
  ws.addEventListener("error", reject);
});
const browser = new Cdp(ws);
const target = await browser.send("Target.createTarget", { url: "about:blank" });
const attached = await browser.send("Target.attachToTarget", {
  targetId: target.targetId,
  flatten: true,
});
const sessionId = attached.sessionId;
const sessionSend = (method, params = {}) => browser.send(method, params, sessionId);

await sessionSend("Page.enable");
await sessionSend("Runtime.enable");
await sessionSend("Emulation.setDeviceMetricsOverride", {
  width: 390,
  height: 844,
  deviceScaleFactor: 1,
  mobile: true,
});
await sessionSend("Page.navigate", { url: pageUrl });
await sleep(800);

const evaluated = await sessionSend("Runtime.evaluate", {
  expression:
    "(() => { try { return { label: window.__label, inner: window.innerWidth, err: window.__labelErr || null }; } catch (e) { return { boom: String(e) }; } })()",
  returnByValue: true,
});
if (evaluated.exceptionDetails) {
  fail(evaluated.exceptionDetails.text || "Label measure failed");
}
const payload = evaluated.result?.value;
if (!payload?.label) {
  fail(`Landmark label measurement missing: ${JSON.stringify(payload ?? evaluated)}`);
}
const label = payload.label;
if (!label.fits) fail("Landmark label clips the canvas");
if (label.cssCap + 0.05 < LANDMARK_LABEL_MIN_CSS_CAP_PX) {
  fail(
    `Landmark label CSS cap height ${label.cssCap.toFixed(2)} < ${LANDMARK_LABEL_MIN_CSS_CAP_PX} at 390 (canvasCap=${label.canvasCap.toFixed(2)}, scale=${label.scale.toFixed(4)}, cssW=${label.canvasWidth.toFixed(1)})`,
  );
}
if (label.canvasWidth < 300 || label.canvasWidth > 380) {
  fail(`Unexpected mobile canvas CSS width ${label.canvasWidth}`);
}

await new Promise((resolve) => {
  if (chrome.exitCode != null || chrome.signalCode != null) {
    resolve();
    return;
  }
  chrome.once("exit", () => resolve());
  chrome.kill("SIGKILL");
});
server.close();
await fs.promises.rm(userDataDir, {
  recursive: true,
  force: true,
  maxRetries: 10,
  retryDelay: 100,
});

console.log(
  JSON.stringify(
    {
      blinkHz: BLINK_HZ,
      roadOutlineS1: Number(ROAD_OBJECT_CONTRAST.stage1Outline.toFixed(2)),
      roadOutlineS2: Number(ROAD_OBJECT_CONTRAST.stage2Outline.toFixed(2)),
      labelCssCapAt390: Number(label.cssCap.toFixed(2)),
      ggFullyVisibleFrac: GG_FULLY_VISIBLE_FRAC,
      stateCrossingS2: STATE_CROSSING_S2,
      tealOnWhite: TEAL_ON_WHITE_RATIO,
      snowOnGranite: SNOW_ON_GRANITE_RATIO,
      cssScale,
    },
    null,
    2,
  ),
);
console.log("check-chopper-phase2: ok");
