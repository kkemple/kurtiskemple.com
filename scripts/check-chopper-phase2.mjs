import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const SEAM_THRESHOLD = 0.018;
const PERIOD_THRESHOLD = 0.002;
const DISSOLVE_FRAME_THRESHOLD = 0.5;
const DISSOLVE_START_END_MIN = 0.08;
const DISSOLVE_LAYER_WEIGHT_STEP_MAX = 0.05;
const RENO_YELLOW_MIN = 0.8;
const GG_PROP_OVERLAP_MAX = 0.025;
const PLACED_PROPS_EXCLUDE_OVERLAP_MAX = 0;
const OUTLINE_PIXEL_DELTA_MIN = 8;
const ROAD_OUTLINE_MIN_RATIO = 3;
const SHAKE_FULL_FRAME_DELTA_MAX = 0;
const FAR_PARALLAX_DELTA_MAX = 0.002;
const RM_DISSOLVE_DURATION_EPS = 0.12;
const RM_LINEAR_BLEND_MIN = 0.35;
const RM_DITHER_NOISE_MAX = 0.65;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function approxEqual(actual, expected, eps, label) {
  if (!(Math.abs(actual - expected) <= eps)) {
    fail(`${label}: got ${actual}, expected ${expected} ± ${eps}`);
  }
}

function read(rel) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) fail(`Missing ${rel}`);
  return fs.readFileSync(full, "utf8");
}

const css = read("src/styles/chopper-or-die.css");
const entryPath = path.join(root, "scripts/chopper-phase2-harness.ts");
if (!fs.existsSync(entryPath)) fail("Missing scripts/chopper-phase2-harness.ts");

function resolveTsModule(fromFile, specifier) {
  if (!specifier.startsWith(".")) return null;
  const base = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [base, `${base}.ts`, path.join(base, "index.ts")];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function collectTypeScriptGraph(entry) {
  const seen = new Set();
  const pending = [entry];
  const importPattern = /\bfrom\s+["']([^"']+)["']/g;
  const sideImportPattern = /\bimport\s+["']([^"']+)["']/g;
  while (pending.length > 0) {
    const file = pending.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const source = fs.readFileSync(file, "utf8");
    for (const pattern of [importPattern, sideImportPattern]) {
      pattern.lastIndex = 0;
      let match = pattern.exec(source);
      while (match !== null) {
        const resolved = resolveTsModule(file, match[1]);
        if (resolved) pending.push(resolved);
        match = pattern.exec(source);
      }
    }
  }
  return [...seen];
}

function rewriteModuleSpecifiers(code) {
  return code.replace(/(from\s+["'])(\.\.?\/[^"']+)(["'])/g, (_full, pre, spec, post) => {
    const stripped = spec.replace(/\.tsx?$/, "");
    const withJs = stripped.endsWith(".js") ? stripped : `${stripped}.js`;
    return `${pre}${withJs}${post}`;
  });
}

function transpilePhase2Bundle(entry, outRoot) {
  const files = collectTypeScriptGraph(entry);
  let entryOut = null;
  for (const file of files) {
    const rel = path.relative(root, file);
    const outRel = rel.replace(/\.tsx?$/, ".js");
    const outPath = path.join(outRoot, rel.replace(/\.tsx?$/, ".js"));
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    const source = fs.readFileSync(file, "utf8");
    const output = ts.transpileModule(source, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        strict: true,
      },
      fileName: file,
    });
    fs.writeFileSync(outPath, rewriteModuleSpecifiers(output.outputText), "utf8");
    if (file === entry) entryOut = outRel;
  }
  if (entryOut == null) fail("Phase 2 transpile did not emit harness entry");
  return entryOut;
}

const bundleDir = fs.mkdtempSync(path.join(os.tmpdir(), "chopper-phase2-bundle-"));
const harnessBundleRel = transpilePhase2Bundle(entryPath, bundleDir);
const harnessScriptUrl = `/${harnessBundleRel.split(path.sep).join("/")}`;

const fixtureHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
${css}
html, body {
  margin: 0;
  width: 100%;
  min-height: 100%;
  background: #20b4e8;
  font-family: "Courier New", Courier, monospace;
}
body {
  padding: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.arcade-wrap {
  width: 100%;
  max-width: 980px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hud-box {
  width: 100%;
  min-height: 120px;
  background: var(--yellow);
  border: 4px solid var(--ink);
}
.hud-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 6px;
  gap: 8px;
}
.hud-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.screen-frame {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #38bdf8;
  border: 4px solid var(--ink);
  overflow: hidden;
}
canvas#game {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
}
</style>
</head>
<body>
<div class="arcade-wrap">
  <div class="hud-box">
    <div class="hud-grid">
      <div class="hud-cell">
        <span class="hud-label">STAGE</span>
        <span class="hud-val" id="hudZone">1/12</span>
      </div>
    </div>
  </div>
  <div class="screen-frame">
    <canvas id="game" width="960" height="540"></canvas>
  </div>
</div>
<script type="module" src="${harnessScriptUrl}"></script>
</body>
</html>`;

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
  fail("Chrome/Chromium binary not found for phase2 checks");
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

async function openCdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", reject);
  });
  return new Cdp(ws);
}

const server = http.createServer((req, res) => {
  if (req.url === "/" || req.url === "/index.html") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(fixtureHtml);
    return;
  }
  const rel = decodeURIComponent(req.url.slice(1));
  if (rel.includes("..")) {
    res.writeHead(403);
    res.end();
    return;
  }
  const filePath = path.join(bundleDir, rel);
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404);
    res.end();
    return;
  }
  const ext = path.extname(filePath);
  const type = ext === ".js" ? "application/javascript; charset=utf-8" : "application/octet-stream";
  res.writeHead(200, { "content-type": type });
  res.end(fs.readFileSync(filePath));
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const pageUrl = `http://127.0.0.1:${port}/`;

const chromePath = findChrome();
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "chopper-phase2-chrome-"));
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
const browser = await openCdp(version.webSocketDebuggerUrl);
const target = await browser.send("Target.createTarget", { url: "about:blank" });
const attached = await browser.send("Target.attachToTarget", {
  targetId: target.targetId,
  flatten: true,
});
const sessionId = attached.sessionId;

async function sessionSend(method, params = {}) {
  return browser.send(method, params, sessionId);
}

async function evaluate(expression) {
  const result = await sessionSend("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) {
    const detail =
      result.exceptionDetails.exception?.description ||
      result.exceptionDetails.text ||
      JSON.stringify(result.exceptionDetails);
    fail(detail);
  }
  return result.result.value;
}

async function setViewport(width, height) {
  await sessionSend("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width <= 932,
  });
  await sleep(50);
}

async function setReducedMotion(reduce) {
  await sessionSend("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: reduce ? "reduce" : "no-preference" }],
  });
  await sleep(50);
}

await sessionSend("Page.enable");
await sessionSend("Runtime.enable");
await sessionSend("Page.navigate", { url: pageUrl });
await sleep(400);

await evaluate(`import("${harnessScriptUrl}").then(() => window.__phase2)`);
await setViewport(390, 844);

const palette = await evaluate("window.__phase2.runPaletteStatic()");
const d1 = await evaluate("window.__phase2.runD1()");
await setReducedMotion(false);
const d2 = await evaluate("window.__phase2.runD2()");
const d3 = await evaluate("window.__phase2.runD3()");
const d4 = await evaluate("window.__phase2.runD4()");
const outlines = await evaluate("window.__phase2.runOutlinesGasBillboard()");
const renoGg = await evaluate("window.__phase2.runRenoGg()");

await setReducedMotion(true);
const d5rm = await evaluate("window.__phase2.runD5()");
await setReducedMotion(false);
const d5normal = await evaluate("window.__phase2.runD5()");

await new Promise((resolve) => {
  if (chrome.exitCode != null || chrome.signalCode != null) {
    resolve();
    return;
  }
  chrome.once("exit", () => resolve());
  chrome.kill("SIGKILL");
});
server.close();
await fs.promises.rm(bundleDir, { recursive: true, force: true });
await fs.promises.rm(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });

if (palette.blinkHzMeasured > 3) {
  fail(`blinkOn measures ${palette.blinkHzMeasured} Hz, must be ≤ 3`);
}
approxEqual(palette.blinkHzMeasured, palette.BLINK_HZ, 0.01, "blinkOn Hz");
approxEqual(palette.ggMeasuredFrac, palette.ggFullyVisibleFrac, 0.001, "GG fully visible fraction");
approxEqual(palette.tealMeasured, palette.tealOnWhite, 0.02, "teal on white");
approxEqual(palette.snowMeasured, palette.snowOnGranite, 0.02, "snow on granite");
if (palette.stateCrossingS2 !== 0.94) fail(`STATE_CROSSING_S2 ${palette.stateCrossingS2}`);
if (palette.stageStateCrossingS2 !== 0.94) fail(`STAGE_STATE_CROSSINGS[2] must be 0.94`);
if (palette.outlineRatioS1 < palette.stage1OutlineFloor - 0.01) {
  fail(`Stage 1 road outline ${palette.outlineRatioS1} below floor`);
}
if (palette.outlineRatioS2 < palette.stage2OutlineFloor - 0.01) {
  fail(`Stage 2 road outline ${palette.outlineRatioS2} below floor`);
}
if (!palette.outlineMeets1 || !palette.outlineMeets2) fail("outlineMeetsRoadRule failed");

if (!d1.labelBbox || d1.labelCount < 40) fail("Landmark label INK pixels missing");
if (!d1.insideCanvas) fail("Landmark label ink bbox not fully inside canvas");
if (d1.labelInkCssHeight + 0.05 < d1.hudInkCssHeight) {
  fail(
    `Landmark label ink CSS height ${d1.labelInkCssHeight} < HUD bar ${d1.hudInkCssHeight}`,
  );
}
if (d1.minAlpha < 250) fail(`Landmark label ink alpha min ${d1.minAlpha} < 250`);
if (d1.hudOverlap) fail("Landmark label overlaps HUD box in layout");

approxEqual(d2.blinkWarningHz, 3, 0.15, "Traffic warning blink Hz");
if (d2.blinkWarningHz > 3.05) fail(`Traffic warning blink ${d2.blinkWarningHz} Hz > 3`);
approxEqual(d2.blinkInvulnHz, 3, 0.15, "Invuln blink Hz");
if (d2.blinkInvulnHz > 3.05) fail(`Invuln blink ${d2.blinkInvulnHz} Hz > 3`);

if (d3.dissolveMaxFrameDelta > DISSOLVE_FRAME_THRESHOLD) {
  fail(`Dissolve frame delta ${d3.dissolveMaxFrameDelta} > ${DISSOLVE_FRAME_THRESHOLD}`);
}
if (d3.dissolveMaxLayerWeightStep > DISSOLVE_LAYER_WEIGHT_STEP_MAX) {
  fail(
    `Dissolve layer weight step ${d3.dissolveMaxLayerWeightStep} > ${DISSOLVE_LAYER_WEIGHT_STEP_MAX}`,
  );
}
if (d3.boundaryStageToDissolve > DISSOLVE_FRAME_THRESHOLD) {
  fail(`Stage-clear to dissolve boundary delta ${d3.boundaryStageToDissolve}`);
}
if (d3.boundaryDissolveToNext > DISSOLVE_FRAME_THRESHOLD) {
  fail(`Dissolve to next-stage boundary delta ${d3.boundaryDissolveToNext}`);
}
if (d3.dissolveStartEnd < DISSOLVE_START_END_MIN) {
  fail(`Dissolve start/end nearly identical (${d3.dissolveStartEnd})`);
}
const stage1Label = "GOLDEN GATE BRIDGE";
const stage2Label = "DONNER SUMMIT";
if (d3.labelAtStart !== stage1Label) {
  fail(`Dissolve frame 0 label ${d3.labelAtStart}, expected ${stage1Label}`);
}
if (d3.labelAtMid !== stage2Label) {
  fail(`Dissolve midpoint label ${d3.labelAtMid}, expected ${stage2Label}`);
}
if (d3.finalDissolveTime + 0.05 < d3.expectedDuration) {
  fail(`Dissolve ended early at ${d3.finalDissolveTime}s (expected ${d3.expectedDuration})`);
}

if (d4.wrapSeamS1 > SEAM_THRESHOLD) fail(`Stage 1 wrap seam ${d4.wrapSeamS1} > ${SEAM_THRESHOLD}`);
if (d4.wrapSeamS2 > SEAM_THRESHOLD) fail(`Stage 2 wrap seam ${d4.wrapSeamS2} > ${SEAM_THRESHOLD}`);
if (d4.wrapPeriodS1 > PERIOD_THRESHOLD) {
  fail(`Stage 1 wrap period ${d4.wrapPeriodS1} > ${PERIOD_THRESHOLD}`);
}
if (d4.wrapPeriodS2 > PERIOD_THRESHOLD) {
  fail(`Stage 2 wrap period ${d4.wrapPeriodS2} > ${PERIOD_THRESHOLD}`);
}
if (d4.propsOutS1 > 0) fail(`Stage 1 props out of wrap range frac ${d4.propsOutS1}`);
if (d4.propsOutS2 > 0) fail(`Stage 2 props out of wrap range frac ${d4.propsOutS2}`);

if (!d5rm.reducedMotion) fail("prefers-reduced-motion emulation not active");
if (d5rm.dissolveDurationS !== 2) {
  fail(`reduced-motion dissolveDurationS ${d5rm.dissolveDurationS}, expected 2`);
}
if (Math.abs(d5rm.measuredDissolveDuration - 2) > RM_DISSOLVE_DURATION_EPS) {
  fail(
    `Reduced-motion dissolve measured ${d5rm.measuredDissolveDuration}s, expected ~2s`,
  );
}
if (d5rm.shakeFullFrameDelta > SHAKE_FULL_FRAME_DELTA_MAX) {
  fail(`Screen shake frame delta ${d5rm.shakeFullFrameDelta} under reduced motion`);
}
if (!d5rm.blinkSteady) fail("Traffic warning still blinks under reduced motion");
if (!d5rm.invulnSteady) fail("Invulnerability still blinks under reduced motion");
if (d5rm.linearBlendFrac < RM_LINEAR_BLEND_MIN) {
  fail(`Dissolve under RM not linear-smooth (${d5rm.linearBlendFrac})`);
}
if (d5rm.ditherNoiseFrac > RM_DITHER_NOISE_MAX) {
  fail(`Dissolve dither noise under RM ${d5rm.ditherNoiseFrac}`);
}
if (d5rm.farParallaxDelta > FAR_PARALLAX_DELTA_MAX) {
  fail(`Far parallax still scrolls under RM (${d5rm.farParallaxDelta})`);
}
if (d5normal.farParallaxDelta <= d5rm.farParallaxDelta + 0.0005) {
  fail(
    `Normal motion far parallax should exceed RM (${d5normal.farParallaxDelta} vs ${d5rm.farParallaxDelta})`,
  );
}
const midParallaxRmRatio =
  d5normal.midParallaxDelta > 1e-6
    ? d5rm.midParallaxDelta / d5normal.midParallaxDelta
    : 0;
if (midParallaxRmRatio < 0.35 || midParallaxRmRatio > 0.72) {
  fail(`RM mid parallax ratio ${midParallaxRmRatio}, expected ~0.5`);
}
if (d5normal.linearBlendFrac >= d5rm.linearBlendFrac - 0.05) {
  fail(
    `Normal motion dissolve should dither (linear ${d5normal.linearBlendFrac} vs RM ${d5rm.linearBlendFrac})`,
  );
}

if (outlines.stage1StationCount > 0) fail("Stage 1 must not draw gas station pads");
if (outlines.padPixels < 20) fail(`Gas station pad outline pixels ${outlines.padPixels} < 20`);
if (!outlines.postsOk) fail("GAS sign post column not continuous");
if (outlines.bbYellow < 80) fail(`billboard() yellow ${outlines.bbYellow} < 80`);
if (outlines.bbPink < 10) fail(`billboard() pink ${outlines.bbPink} < 10`);
if (outlines.billboardS1.pink < 20 || outlines.billboardS1.yellow < 200) {
  fail(`Stage 1 scenery billboard weak: ${JSON.stringify(outlines.billboardS1)}`);
}
if (outlines.billboardS2.pink < 20 || outlines.billboardS2.yellow < 200) {
  fail(`Stage 2 scenery billboard weak: ${JSON.stringify(outlines.billboardS2)}`);
}
if (!outlines.framePropsOk) fail("FRAME_PROPS billboard coverage failed");

const entityTypes = [
  "ramp",
  "pothole",
  "oil",
  "trash",
  "pick",
  "gas",
  "soda",
  "wrench",
  "sheep",
  "deer",
  "rival",
  "slugger",
];
for (const type of entityTypes) {
  const o1 = outlines.outlineMins.stage1[type];
  const o2 = outlines.outlineMins.stage2[type];
  const d1 = outlines.outlineDeltas?.stage1?.[type];
  const d2 = outlines.outlineDeltas?.stage2?.[type];
  if (d1 != null && d1 < OUTLINE_PIXEL_DELTA_MIN) {
    fail(`Stage 1 ${type} outline pixels delta ${d1} < ${OUTLINE_PIXEL_DELTA_MIN}`);
  }
  if (d2 != null && d2 < OUTLINE_PIXEL_DELTA_MIN) {
    fail(`Stage 2 ${type} outline pixels delta ${d2} < ${OUTLINE_PIXEL_DELTA_MIN}`);
  }
  if (o1 == null || o1 < ROAD_OUTLINE_MIN_RATIO - 0.05) {
    fail(`Stage 1 ${type} measured outline ${o1} < ${ROAD_OUTLINE_MIN_RATIO}`);
  }
  if (o2 == null || o2 < ROAD_OUTLINE_MIN_RATIO - 0.05) {
    fail(`Stage 2 ${type} measured outline ${o2} < ${ROAD_OUTLINE_MIN_RATIO}`);
  }
}
if (outlines.padRatio < palette.padS2 - 0.02) {
  fail(`Stage 2 pad outline ${outlines.padRatio} < floor ${palette.padS2}`);
}

if (renoGg.renoYellowMin < RENO_YELLOW_MIN) {
  fail(`RENO yellow visibility min ${renoGg.renoYellowMin} < ${RENO_YELLOW_MIN}`);
}
if (renoGg.ggPropOverlapMax > GG_PROP_OVERLAP_MAX) {
  fail(`Golden Gate prop overlap ${renoGg.ggPropOverlapMax} > ${GG_PROP_OVERLAP_MAX}`);
}
if (renoGg.placedPropsExcludeOverlapMax > PLACED_PROPS_EXCLUDE_OVERLAP_MAX) {
  fail(
    `Placed props intersect exclusion boxes (${renoGg.placedPropsExcludeOverlapMax})`,
  );
}

const summary = {
  blinkHz: Number(palette.blinkHzMeasured.toFixed(2)),
  blinkWarningHz: d2.blinkWarningHz,
  blinkInvulnHz: d2.blinkInvulnHz,
  roadOutlineS1: Number(palette.outlineRatioS1.toFixed(2)),
  roadOutlineS2: Number(palette.outlineRatioS2.toFixed(2)),
  labelInkCssHeight: d1.labelInkCssHeight,
  hudInkCssHeight: d1.hudInkCssHeight,
  ggFullyVisibleFrac: palette.ggFullyVisibleFrac,
  stateCrossingS2: palette.stateCrossingS2,
  tealOnWhite: palette.tealOnWhite,
  snowOnGranite: palette.snowOnGranite,
  outlineMins: outlines.outlineMins,
  padOutlineS1: "none (stage 1 has no gas stations)",
  padOutlineS2: Number(palette.padS2.toFixed(2)),
  dissolveMaxFrameDelta: Number(d3.dissolveMaxFrameDelta.toFixed(4)),
  dissolveMaxLayerWeightStep: Number(d3.dissolveMaxLayerWeightStep.toFixed(5)),
  boundaryStageToDissolve: Number(d3.boundaryStageToDissolve.toFixed(4)),
  boundaryDissolveToNext: Number(d3.boundaryDissolveToNext.toFixed(4)),
  wrapSeamS1: Number(d4.wrapSeamS1.toFixed(4)),
  wrapSeamS2: Number(d4.wrapSeamS2.toFixed(4)),
  wrapPeriodS1: Number(d4.wrapPeriodS1.toFixed(5)),
  wrapPeriodS2: Number(d4.wrapPeriodS2.toFixed(5)),
  propsOutS1: d4.propsOutS1,
  propsOutS2: d4.propsOutS2,
  billboardS1: outlines.billboardS1,
  billboardS2: outlines.billboardS2,
  renoYellowMin: Number(renoGg.renoYellowMin.toFixed(3)),
  ggPropOverlapMax: Number(renoGg.ggPropOverlapMax.toFixed(4)),
  placedPropsExcludeOverlapMax: renoGg.placedPropsExcludeOverlapMax,
  reducedMotionDissolveS: d5rm.dissolveDurationS,
  measuredDissolveDurationRm: Number(d5rm.measuredDissolveDuration.toFixed(3)),
  shakeFullFrameDeltaRm: Number(d5rm.shakeFullFrameDelta.toFixed(5)),
  linearBlendFracRm: Number(d5rm.linearBlendFrac.toFixed(4)),
  ditherNoiseFracRm: Number(d5rm.ditherNoiseFrac.toFixed(4)),
  linearBlendFracNormal: Number(d5normal.linearBlendFrac.toFixed(4)),
  farParallaxDeltaRm: Number(d5rm.farParallaxDelta.toFixed(5)),
  midParallaxDeltaRm: Number(d5rm.midParallaxDelta.toFixed(5)),
  midParallaxDeltaNormal: Number(d5normal.midParallaxDelta.toFixed(5)),
  midParallaxRmRatio: Number(midParallaxRmRatio.toFixed(3)),
  thresholds: {
    SEAM_THRESHOLD,
    PERIOD_THRESHOLD,
    DISSOLVE_FRAME_THRESHOLD,
    DISSOLVE_START_END_MIN,
    DISSOLVE_LAYER_WEIGHT_STEP_MAX,
    RENO_YELLOW_MIN,
    GG_PROP_OVERLAP_MAX,
    PLACED_PROPS_EXCLUDE_OVERLAP_MAX,
    SHAKE_FULL_FRAME_DELTA_MAX,
    FAR_PARALLAX_DELTA_MAX,
    RM_DISSOLVE_DURATION_EPS,
    RM_LINEAR_BLEND_MIN,
    RM_DITHER_NOISE_MAX,
  },
  root,
};

console.log(JSON.stringify(summary, null, 2));
console.log("check-chopper-phase2: ok");