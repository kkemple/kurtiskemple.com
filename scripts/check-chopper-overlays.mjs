import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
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

function extractOverlayMarkup(page, id, nextId) {
  const idAt = page.indexOf(`id="${id}"`);
  if (idAt < 0) fail(`Missing ${id}`);
  const start = page.lastIndexOf("<div", idAt);
  const nextAt = page.indexOf(`id="${nextId}"`, idAt + 1);
  if (nextAt < 0) fail(`Missing next overlay ${nextId}`);
  const end = page.lastIndexOf("<div", nextAt);
  const block = page.slice(start, end);
  return block
    .replace('class="overlay hidden"', 'class="overlay"')
    .replace(/\n\s+/g, "\n");
}

const page = read("src/pages/chopper-or-die.astro");
const css = read("src/styles/chopper-or-die.css");
const clearMarkup = extractOverlayMarkup(page, "stageClearOverlay", "stageFailedOverlay");
const failedMarkup = extractOverlayMarkup(page, "stageFailedOverlay", "outOfGasOverlay");
const oogMarkup = extractOverlayMarkup(page, "outOfGasOverlay", "finaleOverlay");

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
.overlay { display: none; }
.overlay.show { display: flex; }
</style>
</head>
<body>
<div class="arcade-wrap">
  <div class="hud-box"></div>
  <div class="screen-frame">
    <canvas width="960" height="540" style="width:100%;height:100%;display:block;background:#38bdf8"></canvas>
${clearMarkup}
${failedMarkup}
${oogMarkup}
  </div>
</div>
<script>
function fillGoals(host, done) {
  host.replaceChildren();
  for (const label of ["GOAL ONE 3/3", "GOAL TWO 2/2", "GOAL THREE 4/4", "BONUS 1/1 BONUS"]) {
    const row = document.createElement("li");
    row.className = done ? "goal-row done" : "goal-row";
    row.textContent = (done ? "✓ " : "• ") + label;
    host.appendChild(row);
  }
}
fillGoals(document.getElementById("clearGoals"), true);
fillGoals(document.getElementById("failedGoals"), false);
document.getElementById("clearScore").textContent = "6,032";
document.getElementById("clearBonus").textContent = "5,000";
document.getElementById("clearRides").textContent = "1";
document.getElementById("clearFuel").textContent = "5.0 GAL";
document.getElementById("clearMiles").textContent = "30 MI";
document.getElementById("clearSubtitle").textContent = "WELCOME TO SAN FRANCISCO.";
document.getElementById("failedTitle").textContent = "NOT YET, RENO.";
document.getElementById("failedRide").textContent = "RIDE 2. COMPLETED GOALS ARE KEPT.";
document.getElementById("oogLine").textContent = "PUSHED BACK TO: GAS STATION, NEVADA, STAGE 3.";
document.getElementById("oogScore").textContent = "SCORE -10%: 9,412.";
window.__showOverlay = (id) => {
  for (const node of document.querySelectorAll(".overlay")) node.classList.remove("show");
  const overlay = document.getElementById(id);
  overlay.classList.add("show");
  overlay.classList.remove("hidden");
};
</script>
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
  fail("Chrome/Chromium binary not found for overlay layout checks");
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
    const payload = JSON.stringify(message);
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(payload);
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

const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "844x390", width: 844, height: 390 },
  { name: "932x430", width: 932, height: 430 },
  { name: "1440x900", width: 1440, height: 900 },
];

const OVERLAYS = [
  { id: "stageClearOverlay", button: "nextStageBtn" },
  { id: "stageFailedOverlay", button: "rerideBtn" },
  { id: "outOfGasOverlay", button: "oogBtn" },
];

const server = http.createServer((_req, res) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(fixtureHtml);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const pageUrl = `http://127.0.0.1:${port}/`;

const chromePath = findChrome();
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "chopper-overlay-"));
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

await sessionSend("Page.enable");
await sessionSend("Runtime.enable");
await sessionSend("Page.navigate", { url: pageUrl });
await sleep(300);

const measurements = [];

for (const viewport of VIEWPORTS) {
  await sessionSend("Emulation.setDeviceMetricsOverride", {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: 1,
    mobile: viewport.width <= 932,
  });
  await sleep(50);
  for (const overlay of OVERLAYS) {
    const result = await sessionSend("Runtime.evaluate", {
      expression: `(() => {
        window.__showOverlay(${JSON.stringify(overlay.id)});
        const button = document.getElementById(${JSON.stringify(overlay.button)});
        const rect = button.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const top = document.elementFromPoint(cx, cy);
        return {
          viewport: ${JSON.stringify(viewport.name)},
          overlay: ${JSON.stringify(overlay.id)},
          button: ${JSON.stringify(overlay.button)},
          top: rect.top,
          bottom: rect.bottom,
          left: rect.left,
          right: rect.right,
          width: rect.width,
          height: rect.height,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          topmost: !!(top && (top === button || button.contains(top))),
          topTag: top ? top.id || top.tagName : null,
        };
      })()`,
      returnByValue: true,
      awaitPromise: false,
    });
    if (result.exceptionDetails) {
      fail(result.exceptionDetails.text || "Overlay evaluate failed");
    }
    measurements.push(result.result.value);
  }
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

let failed = false;
for (const row of measurements) {
  const box = `${row.left.toFixed(1)},${row.top.toFixed(1)} ${row.width.toFixed(1)}x${row.height.toFixed(1)}`;
  const inside =
    row.top >= -0.5 &&
    row.left >= -0.5 &&
    row.bottom <= row.viewportHeight + 0.5 &&
    row.right <= row.viewportWidth + 0.5;
  const tallEnough = row.height + 0.5 >= 44;
  const ok = inside && tallEnough && row.topmost;
  console.log(
    `${row.viewport} ${row.overlay} #${row.button} box=${box} h=${row.height.toFixed(1)} inside=${inside} topmost=${row.topmost} ${ok ? "ok" : "FAIL"}`,
  );
  if (!ok) failed = true;
  if (!inside) {
    console.error(
      `Button out of view at ${row.viewport}: top=${row.top.toFixed(1)} bottom=${row.bottom.toFixed(1)} vh=${row.viewportHeight}`,
    );
  }
  if (!tallEnough) {
    console.error(`Button shorter than 44px at ${row.viewport}: ${row.height.toFixed(1)}`);
  }
  if (!row.topmost) {
    console.error(`Button not topmost at ${row.viewport}: hit ${row.topTag}`);
  }
}

if (failed) fail("Chopper overlay layout check failed");
console.log("overlay layout ok");
