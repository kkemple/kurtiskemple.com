import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = path.join(root, "dist");

function fail(message) {
  console.error(message);
  process.exit(1);
}

function findChrome() {
  const names = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"];
  for (const name of names) {
    const found = spawnSync("which", [name], { encoding: "utf8" });
    if (found.status === 0 && found.stdout.trim()) return found.stdout.trim();
  }
  const paths = ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  for (const candidate of paths) {
    if (fs.existsSync(candidate)) return candidate;
  }
  fail("Google Chrome or Chromium was not found on PATH.");
}

function contentType(file) {
  if (file.endsWith(".html")) return "text/html; charset=utf-8";
  if (file.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (file.endsWith(".css")) return "text/css; charset=utf-8";
  if (file.endsWith(".svg")) return "image/svg+xml";
  if (file.endsWith(".woff2")) return "font/woff2";
  if (file.endsWith(".png")) return "image/png";
  return "application/octet-stream";
}

function startServer() {
  const server = http.createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith("/")) pathname += "index.html";
    const file = path.normalize(path.join(dist, pathname));
    if (!file.startsWith(dist)) {
      response.writeHead(403);
      response.end();
      return;
    }
    fs.readFile(file, (error, data) => {
      if (error) {
        response.writeHead(404);
        response.end();
        return;
      }
      response.writeHead(200, { "content-type": contentType(file) });
      response.end(data);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({ server, port: typeof address === "object" && address ? address.port : 0 });
    });
  });
}

function readFrame(buffer) {
  if (buffer.length < 2) return null;
  const first = buffer[0];
  const second = buffer[1];
  const opcode = first & 0x0f;
  const fin = (first & 0x80) !== 0;
  let length = second & 0x7f;
  let offset = 2;
  if (length === 126) {
    if (buffer.length < 4) return null;
    length = buffer.readUInt16BE(2);
    offset = 4;
  } else if (length === 127) {
    if (buffer.length < 10) return null;
    length = Number(buffer.readBigUInt64BE(2));
    offset = 10;
  }
  const masked = (second & 0x80) !== 0;
  const maskOffset = offset;
  if (masked) offset += 4;
  if (buffer.length < offset + length) return null;
  let payload = buffer.subarray(offset, offset + length);
  if (masked) {
    const mask = buffer.subarray(maskOffset, maskOffset + 4);
    const decoded = Buffer.alloc(payload.length);
    for (let index = 0; index < payload.length; index += 1) decoded[index] = payload[index] ^ mask[index % 4];
    payload = decoded;
  }
  return { opcode, fin, payload, bytes: offset + length };
}

function encodeFrame(payload, opcode = 1) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  const mask = crypto.randomBytes(4);
  const masked = Buffer.alloc(data.length);
  for (let index = 0; index < data.length; index += 1) masked[index] = data[index] ^ mask[index % 4];
  let header;
  if (data.length < 126) header = Buffer.from([0x80 | opcode, 0x80 | data.length]);
  else if (data.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(data.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(data.length), 2);
  }
  return Buffer.concat([header, mask, masked]);
}

function connectWebSocket(wsUrl) {
  const url = new URL(wsUrl);
  return new Promise((resolve, reject) => {
    const socket = net.connect(Number(url.port), url.hostname);
    const key = crypto.randomBytes(16).toString("base64");
    let buffer = Buffer.alloc(0);
    let open = false;
    let fragments = [];
    let fragmentOpcode = 0;
    const listeners = [];
    const ready = [];
    const emitText = (payload) => {
      const text = payload.toString();
      for (const listener of listeners) listener(text);
    };
    const consume = () => {
      while (open) {
        const frame = readFrame(buffer);
        if (!frame) break;
        buffer = buffer.subarray(frame.bytes);
        if (frame.opcode === 0) {
          fragments.push(frame.payload);
          if (frame.fin) {
            emitText(Buffer.concat(fragments));
            fragments = [];
          }
        } else if (frame.opcode === 1 || frame.opcode === 2) {
          if (!frame.fin) {
            fragments = [frame.payload];
            fragmentOpcode = frame.opcode;
          } else emitText(frame.payload);
        } else if (frame.opcode === 8) socket.end();
        else if (frame.opcode === 9) socket.write(encodeFrame(frame.payload, 0x0a));
        if (fragmentOpcode) fragmentOpcode = 0;
      }
    };
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      if (!open) {
        const end = buffer.indexOf("\r\n\r\n");
        if (end < 0) return;
        const head = buffer.subarray(0, end).toString();
        buffer = buffer.subarray(end + 4);
        if (!head.includes("101")) {
          reject(new Error(head));
          return;
        }
        open = true;
        for (const done of ready) done();
        ready.length = 0;
      }
      consume();
    });
    socket.on("error", reject);
    socket.on("connect", () => {
      const requestPath = `${url.pathname}${url.search}`;
      socket.write(
        `GET ${requestPath} HTTP/1.1\r\nHost: ${url.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`,
      );
    });
    const waitOpen = () => new Promise((done) => {
      if (open) done();
      else ready.push(done);
    });
    waitOpen().then(() => {
      resolve({
        send(text) {
          socket.write(encodeFrame(text));
        },
        onMessage(listener) {
          listeners.push(listener);
        },
        close() {
          socket.end();
        },
      });
    }, reject);
  });
}

function createClient(socket) {
  let nextId = 1;
  const waiters = new Map();
  const events = [];
  socket.onMessage((text) => {
    const message = JSON.parse(text);
    if (message.id && waiters.has(message.id)) {
      const waiter = waiters.get(message.id);
      waiters.delete(message.id);
      if (message.error) waiter.reject(new Error(JSON.stringify(message.error)));
      else waiter.resolve(message.result);
      return;
    }
    for (const event of events) event(message);
  });
  return {
    send(method, params = {}, sessionId) {
      const id = nextId;
      nextId += 1;
      const message = { id, method, params };
      if (sessionId) message.sessionId = sessionId;
      socket.send(JSON.stringify(message));
      return new Promise((resolve, reject) => {
        waiters.set(id, { resolve, reject });
      });
    },
    onEvent(listener) {
      events.push(listener);
    },
  };
}

function waitForLoad(client, sessionId) {
  return new Promise((resolve) => {
    const listener = (message) => {
      if (message.method === "Page.loadEventFired" && message.sessionId === sessionId) {
        resolve();
      }
    };
    client.onEvent(listener);
  });
}

const measureExpression = `(() => {
  const diagrams = new Set(["block-diagram", "toaster-thermo", "feedback-loop", "pipeline-stages", "three-node-loop", "scale-chart", "delivery-breaks", "both-sides", "detect", "spec-card", "verify-half", "flood", "bolt-on", "half-cicd", "thesis"]);
  const canvas = document.querySelector("#beat-canvas");
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const visible = (element) => {
    if (!(element instanceof Element)) return false;
    if (element.classList.contains("sr-only")) return false;
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || Number.parseFloat(style.opacity) <= 0) return false;
    if (typeof element.checkVisibility === "function") {
      if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    }
    const rect = element.getBoundingClientRect();
    return rect.width >= 1 && rect.height >= 1;
  };
  const shells = new Set(["scene", "scene-art", "board", "finale-wrap", "diagram-frame", "loop-square", "chart-frame", "thermo-board"]);
  const paintedOf = () => {
    const found = [];
    for (const element of canvas.querySelectorAll("*")) {
      if (!visible(element)) continue;
      if ([...element.classList].some((name) => shells.has(name))) continue;
      const tag = element.tagName.toLowerCase();
      const shape = ["path", "line", "polyline", "polygon", "rect", "circle", "ellipse"].includes(tag);
      const style = getComputedStyle(element);
      const border = ["Top", "Right", "Bottom", "Left"].some((side) => Number.parseFloat(style["border" + side + "Width"]) >= 1);
      const bg = style.backgroundColor;
      const filled = Boolean(bg) && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent";
      const text = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim().length > 0);
      if (shape || border || filled) {
        found.push({ element, rect: element.getBoundingClientRect() });
        continue;
      }
      if (!text) continue;
      const range = document.createRange();
      range.selectNodeContents(element);
      const rect = range.getBoundingClientRect();
      if (rect.width >= 1 && rect.height >= 1) found.push({ element, rect });
    }
    return found;
  };
  const leavesOf = () => {
    const leaves = [];
    for (const element of canvas.querySelectorAll("*")) {
      if (!visible(element)) continue;
      if ([...element.children].some((child) => visible(child))) continue;
      leaves.push(element);
    }
    return leaves;
  };
  return (async () => {
    const rows = [];
    for (let id = 1; id <= 44; id += 1) {
      location.hash = "beat=" + id;
      await sleep(360);
      const box = canvas.getBoundingClientRect();
      const scene = canvas.querySelector(".scene");
      const floor = diagrams.has(scene?.dataset.scene || "") ? 0.55 : 0.35;
      const leaves = leavesOf();
      const painted = paintedOf();
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      const clips = [];
      for (const item of painted) {
        const rect = item.rect;
        minX = Math.min(minX, rect.left);
        minY = Math.min(minY, rect.top);
        maxX = Math.max(maxX, rect.right);
        maxY = Math.max(maxY, rect.bottom);
        if (rect.left < box.left - 1 || rect.top < box.top - 1 || rect.right > box.right + 1 || rect.bottom > box.bottom + 1) {
          clips.push((item.element.getAttribute("data-el") || item.element.className || item.element.tagName) + "");
        }
      }
      const rects = leaves.map((element) => ({ element, rect: element.getBoundingClientRect() }));
      const union = painted.length ? Math.max(0, maxX - minX) * Math.max(0, maxY - minY) : 0;
      const cover = box.width * box.height ? union / (box.width * box.height) : 0;
      const overlaps = [];
      const smallType = [];
      for (const element of canvas.querySelectorAll("*")) {
        if (!visible(element)) continue;
        const hasText = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim().length > 0);
        if (!hasText) continue;
        const size = Number.parseFloat(getComputedStyle(element).fontSize);
        if (size < 12) smallType.push((element.getAttribute("data-el") || element.className || element.tagName) + " " + size);
      }
      const directText = (element) => [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim().length > 0);
      const shape = (element) => ["path", "line", "polyline", "polygon", "rect", "circle"].includes(element.tagName.toLowerCase());
      const nameOf = (element) => element.getAttribute("data-el") || (typeof element.className === "string" ? element.className : element.tagName);
      for (let left = 0; left < rects.length; left += 1) {
        for (let right = left + 1; right < rects.length; right += 1) {
          const a = rects[left];
          const b = rects[right];
          if (a.element.contains(b.element) || b.element.contains(a.element)) continue;
          if (a.element.classList.contains("emphasis") || b.element.classList.contains("emphasis")) continue;
          if (shape(a.element) || shape(b.element)) continue;
          const sameSvg = a.element.closest("svg") && a.element.closest("svg") === b.element.closest("svg");
          if (sameSvg) continue;
          const sameHeat = a.element.closest("[data-el='heat']") && a.element.closest("[data-el='heat']") === b.element.closest("[data-el='heat']");
          if (sameHeat) continue;
          if (!directText(a.element) && !directText(b.element)) continue;
          const width = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
          const height = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
          if (width > 2 && height > 2) overlaps.push(nameOf(a.element) + " x " + nameOf(b.element));
        }
      }
      rows.push({
        id,
        scene: scene?.dataset.scene || "",
        cover: Math.round(cover * 1000) / 1000,
        floor,
        clips: clips.slice(0, 4),
        overlaps: overlaps.slice(0, 6),
        smallType: smallType.slice(0, 4),
      });
    }
    return rows;
  })();
})()`;

async function evaluate(client, sessionId, expression) {
  const result = await client.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  }, sessionId);
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result?.value;
}

async function main() {
  if (!fs.existsSync(path.join(dist, "toaster", "index.html"))) {
    fail("dist/toaster/index.html is missing. Build the site before the runtime check.");
  }
  const chrome = findChrome();
  const { server, port } = await startServer();
  const profile = fs.mkdtempSync(path.join("/tmp", "toaster-cdp-"));
  const chromeProcess = spawn(chrome, [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    `--remote-debugging-port=0`,
    `--user-data-dir=${profile}`,
    "about:blank",
  ], { stdio: ["ignore", "pipe", "pipe"] });
  let browserUrl = "";
  const chromeLog = [];
  const watch = (stream) => {
    stream.on("data", (chunk) => {
      const text = chunk.toString();
      chromeLog.push(text);
      const match = text.match(/DevTools listening on (ws:\/\/\S+)/);
      if (match) browserUrl = match[1];
    });
  };
  watch(chromeProcess.stdout);
  watch(chromeProcess.stderr);
  const started = Date.now();
  while (!browserUrl) {
    if (Date.now() - started > 15000) fail(`Chrome did not open a debugging port.\\n${chromeLog.join("")}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const socket = await connectWebSocket(browserUrl);
  const client = createClient(socket);
  const created = await client.send("Target.createTarget", { url: "about:blank" });
  const attached = await client.send("Target.attachToTarget", { targetId: created.targetId, flatten: true });
  const sessionId = attached.sessionId;
  await client.send("Page.enable", {}, sessionId);
  await client.send("Runtime.enable", {}, sessionId);
  const problems = [];
  const summaries = [];
  for (const motion of ["no-preference", "reduce"]) {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      await client.send("Emulation.setDeviceMetricsOverride", {
        width: viewport.width,
        height: viewport.height,
        deviceScaleFactor: 1,
        mobile: viewport.width < 500,
      }, sessionId);
      await client.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: motion }],
      }, sessionId);
      const loaded = waitForLoad(client, sessionId);
      await client.send("Page.navigate", { url: `http://127.0.0.1:${port}/toaster/` }, sessionId);
      await loaded;
      await new Promise((resolve) => setTimeout(resolve, 400));
      const rows = await evaluate(client, sessionId, measureExpression);
      if (!Array.isArray(rows) || rows.length !== 44) fail(`Viewport ${viewport.width} ${motion} did not measure 44 beats.`);
      let minCover = 1;
      let minId = 0;
      let overlapCount = 0;
      let clipCount = 0;
      let smallCount = 0;
      for (const row of rows) {
        if (row.cover < minCover) {
          minCover = row.cover;
          minId = row.id;
        }
        overlapCount += row.overlaps.length;
        clipCount += row.clips.length;
        smallCount += row.smallType?.length || 0;
        if (row.cover < row.floor) problems.push(`${viewport.width} ${motion} beat ${row.id} coverage ${row.cover} < ${row.floor} (${row.scene})`);
        if (row.clips.length) problems.push(`${viewport.width} ${motion} beat ${row.id} clips ${row.clips.join(", ")}`);
        if (row.overlaps.length) problems.push(`${viewport.width} ${motion} beat ${row.id} overlap ${row.overlaps.join(", ")}`);
        if (row.smallType?.length) problems.push(`${viewport.width} ${motion} beat ${row.id} font ${row.smallType.join(", ")}`);
      }
      summaries.push(`${viewport.width}x${viewport.height} ${motion} beats 44 min ${minCover} at beat ${minId} overlaps ${overlapCount} clips ${clipCount} smallType ${smallCount}`);
    }
  }
  await client.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "no-preference" }],
  }, sessionId);
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  }, sessionId);
  const reloaded = waitForLoad(client, sessionId);
  await client.send("Page.navigate", { url: `http://127.0.0.1:${port}/toaster/` }, sessionId);
  await reloaded;
  await new Promise((resolve) => setTimeout(resolve, 300));
  await evaluate(client, sessionId, `document.querySelector("#btn-defs").click()`);
  await new Promise((resolve) => setTimeout(resolve, 150));
  const point = await evaluate(client, sessionId, `(() => {
    const modal = document.querySelector("#defs-modal").getBoundingClientRect();
    const panel = document.querySelector("#defs-panel").getBoundingClientRect();
    const x = modal.left + 12;
    const y = modal.top + 12;
    const inside = x >= panel.left && x <= panel.right && y >= panel.top && y <= panel.bottom;
    return { x, y, inside, open: !document.querySelector("#defs-modal").hidden };
  })()`);
  if (!point?.open) problems.push("Trick Book did not open before the backdrop click.");
  if (point?.inside) problems.push("Backdrop click point falls inside #defs-panel.");
  await client.send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: point.x,
    y: point.y,
    button: "left",
    clickCount: 1,
  }, sessionId);
  await client.send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: point.x,
    y: point.y,
    button: "left",
    clickCount: 1,
  }, sessionId);
  await new Promise((resolve) => setTimeout(resolve, 100));
  const focus = await evaluate(client, sessionId, `({
    id: document.activeElement && document.activeElement.id,
    hidden: document.querySelector("#defs-modal").hidden
  })`);
  if (!focus?.hidden || (focus.id !== "btn-defs" && focus.id !== "btn-play")) {
    problems.push(`Backdrop click focus is ${focus?.id || "none"} (dialog hidden: ${focus?.hidden})`);
  }
  socket.close();
  chromeProcess.kill();
  server.close();
  summaries.push(`backdrop ${point.x},${point.y} insidePanel ${Boolean(point.inside)} focus ${focus?.id || "none"} dialogHidden ${Boolean(focus?.hidden)}`);
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(summaries.join("\n"));
  console.log("ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
