import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { toasterThresholds } from "../src/toast/thresholds.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = path.join(root, "dist");

function fail(message) {
  console.error(message);
  process.exit(1);
}

function assertNamedPixelThresholds(source) {
  const lines = source.split("\n");
  const start = lines.findIndex((line) => line.startsWith("const measureExpression = `"));
  const end = lines.findIndex((line, index) => index > start && line.startsWith("})()`;"));
  if (start < 0 || end < 0) fail("measureExpression missing");
  const bodyLines = lines.slice(start, end + 1);
  const bad = [];
  for (let index = 0; index < bodyLines.length; index += 1) {
    const line = bodyLines[index];
    if (line.trim().startsWith("for (")) continue;
    if (line.includes("pixel[")) continue;
    const stripped = line.replace(/"(?:\\.|[^"])*"|'(?:\\.|[^'])*'/g, "\"\"");
    const compares = [
      ...stripped.matchAll(/(?:<=|>=|<|>)\s*(-?\d+(?:\.\d+)?)(?![\w.])/g),
      ...stripped.matchAll(/(?<![\w.])(-?\d+(?:\.\d+)?)\s*(?:<=|>=|<|>)/g),
    ];
    for (const match of compares) {
      const value = Math.abs(Number(match[1]));
      if (value >= 1) bad.push(`${index + 1}: ${line.trim()}`);
    }
    for (const match of stripped.matchAll(/\.(?:left|right|top|bottom|width|height)\s*[+-]\s*(\d+(?:\.\d+)?)/g)) {
      if (Number(match[1]) >= 1) bad.push(`${index + 1}: ${line.trim()}`);
    }
  }
  if (bad.length > 0) fail(`bare pixel literal in a toaster runtime assert:\n${[...new Set(bad)].join("\n")}`);
}

assertNamedPixelThresholds(fs.readFileSync(fileURLToPath(import.meta.url), "utf8"));

function wrapProblems(css) {
  const problems = [];
  const banned = [
    ["overflow-wrap:\\s*anywhere", "overflow-wrap: anywhere"],
    ["overflow-wrap:\\s*break-word", "overflow-wrap: break-word"],
    ["word-break:\\s*break-all", "word-break: break-all"],
    ["word-break:\\s*break-word", "word-break: break-word"],
    ["word-wrap:\\s*break-word", "word-wrap: break-word"],
  ];
  for (const [pattern, label] of banned) {
    const found = css.match(new RegExp(pattern));
    if (found) problems.push(`toast.css ${label}`);
  }
  return problems;
}

function displayCapProblems(css) {
  const problems = [];
  for (const block of css.split("}")) {
    const selector = (block.split("{")[0] || "").trim();
    if (!selector.includes(".t-display") && !selector.includes(".scale-word")) continue;
    const size = block.match(/font-size:\s*([^;]+)/);
    if (!size) continue;
    const value = size[1].trim();
    const clampMax = value.match(/clamp\(\s*[\d.]+px\s*,\s*[^,]+,\s*([\d.]+)px\s*\)/);
    if (clampMax && Number(clampMax[1]) > toasterThresholds.typeCap) problems.push(`${selector} display cap ${clampMax[1]}px`);
    const fixed = value.match(/^([\d.]+)px$/);
    if (fixed && Number(fixed[1]) > toasterThresholds.typeCap) problems.push(`${selector} display size ${fixed[1]}px`);
  }
  return problems;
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

function readLoopArrows(text) {
  const rows = [];
  const pattern = /\["(p-(?:forward|return)-[abc])", "([^"]*)", "(node-(?:spec|pipe|prod|ver))", "(left|right|top|bottom)"\]/g;
  for (const match of text.matchAll(pattern)) rows.push({ id: match[1], route: match[2], target: match[3], edge: match[4] });
  return rows;
}

const sourceArrows = readLoopArrows(fs.readFileSync(path.join(root, "src/toast/render.ts"), "utf8"));
const expectedArrowTarget = {
  "p-forward-a": "node-pipe",
  "p-forward-b": "node-prod",
  "p-return-a": "node-ver",
  "p-return-b": "node-spec",
  "p-return-c": "node-pipe",
};
if (sourceArrows.length !== 10) fail(`loop definitions ${sourceArrows.length}`);
for (const row of sourceArrows) {
  if (row.target !== expectedArrowTarget[row.id]) fail(`${row.id} target ${row.target}`);
  if (!row.route.startsWith("M ")) fail(`${row.id} route ${row.route}`);
}

const limits = toasterThresholds;
for (const [name, value] of Object.entries(limits)) {
  if (!Number.isFinite(value) || value <= 0) fail(`threshold ${name}`);
}

const measureExpression = `(() => {
  const sourceArrows = ${JSON.stringify(sourceArrows)};
  const expectedArrowTarget = ${JSON.stringify(expectedArrowTarget)};
  const limits = ${JSON.stringify(limits)};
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
    return rect.width >= limits.edge && rect.height >= limits.edge;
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
      const border = ["Top", "Right", "Bottom", "Left"].some((side) => Number.parseFloat(style["border" + side + "Width"]) >= limits.edge);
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
      if (rect.width >= limits.edge && rect.height >= limits.edge) found.push({ element, rect });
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
  const durs = [4, 11, 7.5, 6.5, 8.5, 6.5, 4.5, 10.5, 9.5, 7, 4, 9.5, 5.5, 9, 9, 4.5, 4.5, 8, 8, 7, 9, 7, 11, 6.5, 9, 12, 5, 11, 6, 4, 4.5, 13, 7, 8, 7, 7.5, 6, 8, 9.5, 8, 8, 12.5, 6, 6];
  const total = durs.reduce((sum, dur) => sum + dur, 0);
  const slider = document.querySelector("#timeline-bar");
  const seek = (id, t) => {
    const previous = slider.getAttribute("style");
    slider.style.position = "fixed";
    slider.style.left = "0px";
    slider.style.top = "0px";
    slider.style.width = "8400px";
    let start = 0;
    for (let index = 0; index < id - 1; index += 1) start += durs[index];
    const dur = durs[id - 1];
    const local = t >= 0.999 ? dur - 0.1 : dur * t;
    const time = start + local;
    const rect = slider.getBoundingClientRect();
    const x = rect.left + (time / total) * rect.width;
    const y = rect.top + rect.height / 2;
    const capture = slider.setPointerCapture.bind(slider);
    slider.setPointerCapture = () => {};
    slider.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    slider.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    slider.setPointerCapture = capture;
    if (previous == null) slider.removeAttribute("style");
    else slider.setAttribute("style", previous);
  };
  const opacityOf = (name) => {
    const element = canvas.querySelector("[data-el='" + name + "']");
    if (!element) return -1;
    return Number.parseFloat(getComputedStyle(element).opacity);
  };
  const rasterLoop = async (svg) => {
    if (!svg) return null;
    const box = svg.getBoundingClientRect();
    const w = Math.max(1, Math.ceil(box.width));
    const h = Math.max(1, Math.ceil(box.height));
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(w));
    clone.setAttribute("height", String(h));
    clone.querySelectorAll("circle").forEach((node) => node.remove());
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" }));
    const img = new Image();
    try {
      await new Promise((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("svg"));
        img.src = url;
      });
    } catch {
      URL.revokeObjectURL(url);
      return null;
    }
    const canvasEl = document.createElement("canvas");
    canvasEl.width = w;
    canvasEl.height = h;
    const ctx = canvasEl.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    return { ctx, box, w, h };
  };
  const tealAt = (shot, x, y) => {
    const px = Math.round(x - shot.box.left);
    const py = Math.round(y - shot.box.top);
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        const sx = px + dx;
        const sy = py + dy;
        if (sx < 0 || sy < 0 || sx >= shot.w || sy >= shot.h) continue;
        const pixel = shot.ctx.getImageData(sx, sy, 1, 1).data;
        if (pixel[0] < 90 && pixel[1] > 160 && pixel[2] > 140 && pixel[3] > 128) return true;
      }
    }
    return false;
  };
  return (async () => {
    const rows = [];
    const cues = [];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (let id = 1; id <= 44; id += 1) {
      seek(id, 1);
      await sleep(280);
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
        if (rect.left < box.left - limits.edge || rect.top < box.top - limits.edge || rect.right > box.right + limits.edge || rect.bottom > box.bottom + limits.edge) {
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
        if (size < limits.typeFloor || size > limits.typeCapSlack) smallType.push((element.getAttribute("data-el") || element.className || element.tagName) + " " + size);
      }
      const spills = [];
      for (const element of canvas.querySelectorAll("*")) {
        if (!visible(element)) continue;
        const hasText = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim().length > 0);
        if (!hasText) continue;
        const label = element.getAttribute("data-el") || (typeof element.className === "string" ? element.className : element.tagName);
        if (element.scrollWidth > element.clientWidth + limits.clearance || element.scrollHeight > element.clientHeight + limits.clearance) spills.push(label + " scroll");
        const range = document.createRange();
        range.selectNodeContents(element);
        const text = range.getBoundingClientRect();
        const bounds = element.getBoundingClientRect();
        if (text.width > limits.segmentInset && (text.left < bounds.left - limits.clearance || text.right > bounds.right + limits.clearance || text.top < bounds.top - limits.clearance || text.bottom > bounds.bottom + limits.clearance)) {
          spills.push(label + " bbox");
        }
      }
      const spec = [];
      let parkReport = null;
      const variant = scene?.dataset.variant || "";
      if (variant === "tall" && (id === 14 || id === 15 || id === 16)) {
        const timer = canvas.querySelector("[data-el='timer']");
        const timerSize = timer ? Number.parseFloat(getComputedStyle(timer).fontSize) : 0;
        if (timerSize < limits.timerFloor) spec.push("timer " + timerSize);
      }
      if (variant === "tall" && id === 15) {
        const error = canvas.querySelector("[data-el='error']");
        const steps = canvas.querySelector(".step-row");
        const holding = canvas.querySelector("[data-el='holding']");
        if (!error || getComputedStyle(error).display === "none" || error.getBoundingClientRect().height < limits.edge) spec.push("error hidden");
        if (!steps || getComputedStyle(steps).display === "none" || steps.getBoundingClientRect().height < limits.edge) spec.push("step-row hidden");
        if (!holding || getComputedStyle(holding).display === "none" || holding.getBoundingClientRect().height < limits.edge) spec.push("holding hidden");
      }
      if ((variant === "tall" || variant === "wide") && (id === 19 || id === 36)) {
        const svg = canvas.querySelector(".diagram-frame svg");
        const viewBox = svg ? svg.getAttribute("viewBox") : "";
        const tall = variant === "tall";
        if (viewBox !== (tall ? "0 0 370 380" : "0 0 1128 558")) spec.push("viewBox " + viewBox);
        const fit = canvas.querySelector(".loop-fit");
        const fitBox = fit ? fit.getBoundingClientRect() : null;
        const places = tall
          ? [
              ["node-spec", 100 / 370, 40 / 380],
              ["node-pipe", 100 / 370, 150 / 380],
              ["node-prod", 100 / 370, 260 / 380],
              ["node-ver", 275 / 370, 340 / 380],
            ]
          : [
              ["node-spec", 180 / 1128, 80 / 558],
              ["node-pipe", 564 / 1128, 80 / 558],
              ["node-prod", 948 / 1128, 80 / 558],
              ["node-ver", 564 / 1128, 470 / 558],
            ];
        if (!fitBox || fitBox.width < limits.edge) spec.push("loop-fit missing");
        else {
          for (const [name, expectX, expectY] of places) {
            const node = canvas.querySelector("[data-el='" + name + "']");
            const rect = node ? node.getBoundingClientRect() : null;
            if (!rect) {
              spec.push(name + " missing");
              continue;
            }
            const centerX = (rect.left + rect.width / 2 - fitBox.left) / fitBox.width;
            const centerY = (rect.top + rect.height / 2 - fitBox.top) / fitBox.height;
            const driftX = Math.abs(centerX - expectX) * fitBox.width;
            const driftY = Math.abs(centerY - expectY) * fitBox.height;
            if (driftX > limits.nodeDrift || driftY > limits.nodeDrift) {
              spec.push(name + " at " + centerX.toFixed(3) + "," + centerY.toFixed(3));
            }
          }
        }
        const arrows = [
          ["p-forward-a", "node-pipe"],
          ["p-forward-b", "node-prod"],
          ["p-return-a", "node-ver"],
          ["p-return-b", "node-spec"],
          ["p-return-c", "node-pipe"],
        ];
        const screenOf = (path, x, y) => new DOMPoint(x, y).matrixTransform(path.getScreenCTM());
        const boundary = (point, box) => {
          const inside = point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom;
          if (inside) {
            return { inside: true, distance: Math.min(point.x - box.left, box.right - point.x, point.y - box.top, box.bottom - point.y) };
          }
          const dx = point.x < box.left ? box.left - point.x : point.x > box.right ? point.x - box.right : 0;
          const dy = point.y < box.top ? box.top - point.y : point.y > box.bottom ? point.y - box.bottom : 0;
          return { inside: false, distance: Math.hypot(dx, dy) };
        };
        const shot = await rasterLoop(canvas.querySelector(".diagram-frame svg"));
        const arrowLabel = { "node-pipe": "PIPELINE", "node-prod": "PRODUCTION", "node-ver": "VERIFICATION", "node-spec": "SPECIFICATIONS" };
        const routeEnd = (route) => {
          const tokens = [];
          let buf = "";
          for (const ch of route) {
            if (ch === " " || ch === "M" || ch === "H" || ch === "V") {
              if (buf) tokens.push(buf);
              buf = "";
              if (ch !== " ") tokens.push(ch);
            } else buf += ch;
          }
          if (buf) tokens.push(buf);
          let x = 0;
          let y = 0;
          let seen = false;
          let index = 0;
          while (index < tokens.length) {
            const cmd = tokens[index];
            index += 1;
            if (cmd === "M") {
              x = Number(tokens[index]);
              y = Number(tokens[index + 1]);
              index += 2;
              seen = true;
            } else if (cmd === "H") {
              x = Number(tokens[index]);
              index += 1;
              seen = true;
            } else if (cmd === "V") {
              y = Number(tokens[index]);
              index += 1;
              seen = true;
            }
          }
          return seen ? { x, y } : null;
        };
        const segmentCrosses = (a, b, rect) => {
          const horizontal = Math.abs(a.y - b.y) <= Math.abs(a.x - b.x);
          if (horizontal) {
            if (a.y <= rect.top + limits.segmentInset || a.y >= rect.bottom - limits.segmentInset) return false;
            const overlap = Math.min(Math.max(a.x, b.x), rect.right) - Math.max(Math.min(a.x, b.x), rect.left);
            return overlap > limits.edge;
          }
          if (a.x <= rect.left + limits.segmentInset || a.x >= rect.right - limits.segmentInset) return false;
          const overlap = Math.min(Math.max(a.y, b.y), rect.bottom) - Math.max(Math.min(a.y, b.y), rect.top);
          return overlap > limits.edge;
        };
        const drawn = [];
        for (const [pathId, target] of arrows) {
          const path = canvas.querySelector("#" + pathId);
          const node = canvas.querySelector("[data-el='" + target + "']");
          const length = path && typeof path.getTotalLength === "function" ? path.getTotalLength() : 0;
          const ctm = path && path.getScreenCTM ? path.getScreenCTM() : null;
          const box = node ? node.getBoundingClientRect() : null;
          if (!path || !box || !ctm) {
            spec.push(pathId + " missing");
            continue;
          }
          const routeAttr = path.getAttribute("data-route") || "";
          const targetAttr = path.getAttribute("data-target") || "";
          const edgeAttr = path.getAttribute("data-edge") || "";
          const row = sourceArrows.find((item) => item.id === pathId && item.route === routeAttr && item.edge === edgeAttr);
          if (!row) spec.push(pathId + " definition");
          if (arrowLabel[targetAttr] !== arrowLabel[target] || (row && row.target !== expectedArrowTarget[pathId])) spec.push(pathId + " target " + (arrowLabel[targetAttr] || targetAttr));
          const waypoint = routeEnd(row ? row.route : routeAttr);
          const at = waypoint ? screenOf(path, waypoint.x, waypoint.y) : null;
          const edge = row ? row.edge : edgeAttr;
          if (!at) spec.push(pathId + " off-axis");
          else if (edge === "left" || edge === "right") {
            if (at.y < box.top - limits.edge || at.y > box.bottom + limits.edge || (edge === "left" && at.x > box.left + limits.edge) || (edge === "right" && at.x < box.right - limits.edge)) spec.push(pathId + " off-axis");
          } else if (edge === "top" || edge === "bottom") {
            if (at.x < box.left - limits.edge || at.x > box.right + limits.edge || (edge === "top" && at.y > box.top + limits.edge) || (edge === "bottom" && at.y < box.bottom - limits.edge)) spec.push(pathId + " off-axis");
          } else spec.push(pathId + " off-axis");
          const live = (path.getAttribute("d") || "").trim();
          const route = row ? row.route : "";
          const extra = route && live.startsWith(route) ? live.slice(route.length).trim() : "";
          const bits = extra.split(" ").filter((part) => part.length > 0);
          const command = edge === "left" || edge === "right" ? "H" : edge === "top" || edge === "bottom" ? "V" : "";
          const finalValue = bits.length === 2 ? Number(bits[1]) : NaN;
          if (!row || !waypoint || bits.length !== 2 || bits[0] !== command || !Number.isFinite(finalValue)) spec.push(pathId + " final segment");
          else {
            const x2 = command === "H" ? finalValue : waypoint.x;
            const y2 = command === "V" ? finalValue : waypoint.y;
            const start = screenOf(path, waypoint.x, waypoint.y);
            const tip = screenOf(path, x2, y2);
            if (Math.abs(start.x - tip.x) > limits.diagonal && Math.abs(start.y - tip.y) > limits.diagonal) spec.push(pathId + " diagonal");
            for (const element of canvas.querySelectorAll(".html-node, .float-chip")) {
              if (!visible(element)) continue;
              const name = element.getAttribute("data-el") || "";
              if (name === target) continue;
              if (segmentCrosses(start, tip, element.getBoundingClientRect())) spec.push(pathId + " crosses " + name);
            }
          }
          if (length < limits.edge) continue;
          const end = path.getPointAtLength(length);
          const before = path.getPointAtLength(Math.max(0, length - 1));
          const point = screenOf(path, end.x, end.y);
          const prior = screenOf(path, before.x, before.y);
          const where = boundary(point, box);
          if (where.inside && where.distance > limits.edge) spec.push(pathId + " ends inside " + target);
          if (!where.inside && where.distance > limits.edge) spec.push(pathId + " ends " + where.distance.toFixed(1) + "px off " + target);
          const dirX = point.x - prior.x;
          const dirY = point.y - prior.y;
          const intoX = box.left + box.width / 2 - point.x;
          const intoY = box.top + box.height / 2 - point.y;
          if (dirX * intoX + dirY * intoY <= 0) spec.push(pathId + " points away from " + target);
          const span = Math.hypot(end.x - before.x, end.y - before.y) || 1;
          const unitX = (end.x - before.x) / span;
          const unitY = (end.y - before.y) / span;
          const markerRef = path.getAttribute("marker-end") || "";
          const hashAt = markerRef.indexOf("#");
          const closeAt = markerRef.indexOf(")", hashAt + 1);
          const markerId = hashAt >= 0 && closeAt > hashAt ? markerRef.slice(hashAt + 1, closeAt) : "";
          const markerNode = markerId && path.ownerSVGElement ? [...path.ownerSVGElement.querySelectorAll("marker")].find((node) => node.getAttribute("id") === markerId) : null;
          if (!markerNode) spec.push(pathId + " marker missing");
          else {
            const refX = Number(markerNode.getAttribute("refX"));
            const refY = Number(markerNode.getAttribute("refY"));
            const markerWidth = Number(markerNode.getAttribute("markerWidth"));
            const markerHeight = Number(markerNode.getAttribute("markerHeight"));
            const view = (markerNode.getAttribute("viewBox") || "0 0 10 10").split(/[\s,]+/).map(Number);
            const vbWidth = view[2] || 10;
            const vbHeight = view[3] || 10;
            const pillBoxes = [...canvas.querySelectorAll(".html-node, .float-chip")].filter((element) => visible(element)).map((element) => element.getBoundingClientRect());
            const insetOf = (px, py) => {
              let deepest = 0;
              for (const rect of pillBoxes) {
                if (px <= rect.left || px >= rect.right || py <= rect.top || py >= rect.bottom) continue;
                deepest = Math.max(deepest, Math.min(px - rect.left, rect.right - px, py - rect.top, rect.bottom - py));
              }
              return deepest;
            };
            let markerCovered = 0;
            for (const vx of [0, vbWidth / 2, vbWidth]) {
              for (const vy of [1.5, refY, 8.5]) {
                const along = ((vx - refX) / vbWidth) * markerWidth;
                const across = ((vy - refY) / vbHeight) * markerHeight;
                const sample = screenOf(path, end.x + unitX * along - unitY * across, end.y + unitY * along + unitX * across);
                markerCovered = Math.max(markerCovered, insetOf(sample.x, sample.y));
              }
            }
            if (markerCovered > limits.markerCovered) spec.push(pathId + " marker covered");
            const along = ((4 - refX) / vbWidth) * markerWidth;
            const across = ((3.2 - refY) / vbHeight) * markerHeight;
            const wing = screenOf(path, end.x + unitX * along - unitY * across, end.y + unitY * along + unitX * across);
            const painted = shot ? tealAt(shot, wing.x, wing.y) : false;
            if (!painted) spec.push(pathId + " marker invisible");
          }
          if (pathId.indexOf("p-return") === 0) drawn.push(path);
        }
        const spanOverlap = (a1, a2, b1, b2) => Math.min(Math.max(a1, a2), Math.max(b1, b2)) - Math.max(Math.min(a1, a2), Math.min(b1, b2));
        const axisSegments = (path) => {
          const raw = path.getAttribute("d") || "";
          const tokens = [];
          let buf = "";
          for (const ch of raw) {
            if (ch === " " || ch === "M" || ch === "H" || ch === "V") {
              if (buf) tokens.push(buf);
              buf = "";
              if (ch !== " ") tokens.push(ch);
            } else buf += ch;
          }
          if (buf) tokens.push(buf);
          const ctm = path.getScreenCTM();
          const to = (ux, uy) => new DOMPoint(ux, uy).matrixTransform(ctm);
          const segments = [];
          let x = 0;
          let y = 0;
          let index = 0;
          while (index < tokens.length) {
            const cmd = tokens[index];
            index += 1;
            if (cmd === "M") {
              x = Number(tokens[index]);
              y = Number(tokens[index + 1]);
              index += 2;
            } else if (cmd === "H") {
              const next = Number(tokens[index]);
              index += 1;
              segments.push({ horizontal: true, a: to(x, y), b: to(next, y) });
              x = next;
            } else if (cmd === "V") {
              const next = Number(tokens[index]);
              index += 1;
              segments.push({ horizontal: false, a: to(x, y), b: to(x, next) });
              y = next;
            }
          }
          return segments;
        };
        const noted = new Set();
        for (let left = 0; left < drawn.length; left += 1) {
          for (let right = left + 1; right < drawn.length; right += 1) {
            for (const first of axisSegments(drawn[left])) {
              for (const second of axisSegments(drawn[right])) {
                if (first.horizontal !== second.horizontal) continue;
                const overlap = first.horizontal
                  ? spanOverlap(first.a.x, first.b.x, second.a.x, second.b.x)
                  : spanOverlap(first.a.y, first.b.y, second.a.y, second.b.y);
                const apart = first.horizontal ? Math.abs(first.a.y - second.a.y) : Math.abs(first.a.x - second.a.x);
                const label = drawn[left].id + " near " + drawn[right].id;
                if (overlap > 0 && apart < limits.parallel && !noted.has(label)) {
                  noted.add(label);
                  spec.push(label + " " + apart.toFixed(1));
                }
              }
            }
          }
        }
        const textBoxes = [];
        for (const element of canvas.querySelectorAll(".float-chip")) {
          if (!visible(element)) continue;
          textBoxes.push([element.getAttribute("data-el") || "chip", element.getBoundingClientRect()]);
        }
        for (const element of canvas.querySelectorAll(".rm-row span")) {
          if (!visible(element)) continue;
          const range = document.createRange();
          range.selectNodeContents(element);
          const rect = range.getBoundingClientRect();
          if (rect.width < limits.edge || rect.height < limits.edge) continue;
          textBoxes.push(["rm-row", rect]);
        }
        const crossed = new Set();
        for (const idName of ["p-forward-a", "p-forward-b", "p-return-a", "p-return-b", "p-return-c"]) {
          const path = canvas.querySelector("#" + idName);
          const ctm = path ? path.getScreenCTM() : null;
          if (!path || !ctm || !path.getTotalLength()) continue;
          const scale = Math.hypot(ctm.a, ctm.b) || 1;
          const halfStroke = 1.5 * scale;
          for (const [name, rect] of textBoxes) {
            let nearest = Infinity;
            for (const segment of axisSegments(path)) {
              const horizontal = segment.horizontal;
              const x1 = Math.min(segment.a.x, segment.b.x);
              const x2 = Math.max(segment.a.x, segment.b.x);
              const y1 = Math.min(segment.a.y, segment.b.y);
              const y2 = Math.max(segment.a.y, segment.b.y);
              const gapX = horizontal
                ? (x2 < rect.left ? rect.left - x2 : x1 > rect.right ? x1 - rect.right : 0)
                : (segment.a.x < rect.left ? rect.left - segment.a.x : segment.a.x > rect.right ? segment.a.x - rect.right : 0);
              const gapY = horizontal
                ? (segment.a.y < rect.top ? rect.top - segment.a.y : segment.a.y > rect.bottom ? segment.a.y - rect.bottom : 0)
                : (y2 < rect.top ? rect.top - y2 : y1 > rect.bottom ? y1 - rect.bottom : 0);
              nearest = Math.min(nearest, Math.hypot(gapX, gapY));
            }
            const clearance = nearest - halfStroke;
            if (clearance < limits.clearance && !crossed.has(idName + " " + name)) {
              crossed.add(idName + " " + name);
              spec.push(idName + " clearance " + clearance.toFixed(1) + " " + name);
            }
          }
        }
        const owners = [
          ["badge-tighten", "node-spec"],
          ["chip-tighten", "node-spec"],
          ["badge-harden", "node-pipe"],
          ["chip-harden", "node-pipe"],
          ["chip-trigger", "node-prod"],
        ];
        const nodeBoxes = ["node-spec", "node-pipe", "node-prod", "node-ver"].map((name) => {
          const element = canvas.querySelector("[data-el='" + name + "']");
          return [name, element ? element.getBoundingClientRect() : null];
        });
        const mid = (rect) => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
        const edgeGap = (a, b) => {
          const dx = Math.max(a.left - b.right, b.left - a.right, 0);
          const dy = Math.max(a.top - b.bottom, b.top - a.bottom, 0);
          return Math.hypot(dx, dy);
        };
        for (const [chipName, owner] of owners) {
          const chip = canvas.querySelector("[data-el='" + chipName + "']");
          if (!chip || !visible(chip)) continue;
          const chipBox = chip.getBoundingClientRect();
          const chipMid = mid(chipBox);
          let nearest = "";
          let nearestDist = Infinity;
          let ownerGap = Infinity;
          for (const [name, box] of nodeBoxes) {
            if (!box) continue;
            const nodeMid = mid(box);
            const dist = Math.hypot(chipMid.x - nodeMid.x, chipMid.y - nodeMid.y);
            if (dist < nearestDist) {
              nearestDist = dist;
              nearest = name;
            }
            if (name === owner) ownerGap = edgeGap(chipBox, box);
          }
          if (nearest !== owner) spec.push(chipName + " nearest " + nearest);
          if (ownerGap > limits.chipGap) spec.push(chipName + " gap " + Math.round(ownerGap));
        }
        for (const node of canvas.querySelectorAll(".html-node")) {
          const rect = node.getBoundingClientRect();
          if (rect.width < limits.pillMinWidth || rect.height < limits.pillMinHeight) spec.push((node.getAttribute("data-el") || "pill") + " size " + Math.round(rect.width) + "x" + Math.round(rect.height));
          const pad = Number.parseFloat(getComputedStyle(node).paddingTop);
          if (pad < limits.padMin) spec.push((node.getAttribute("data-el") || "pill") + " pad " + pad);
          const holder = node.querySelector("[data-el='prod-label']") || node;
          const saved = holder.textContent;
          holder.textContent = "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX";
          const grown = node.getBoundingClientRect().width;
          holder.textContent = saved;
          if (grown < rect.width + limits.clearance) spec.push((node.getAttribute("data-el") || "pill") + " fixed width");
        }
        const pills = [...canvas.querySelectorAll(".html-node, .float-chip")].filter((element) => visible(element));
        for (let left = 0; left < pills.length; left += 1) {
          for (let right = left + 1; right < pills.length; right += 1) {
            const a = pills[left].getBoundingClientRect();
            const b = pills[right].getBoundingClientRect();
            const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (width > 0 && height > 0) {
              const an = pills[left].getAttribute("data-el") || "pill";
              const bn = pills[right].getAttribute("data-el") || "pill";
              const pair = an + " x " + bn;
              if (!overlaps.includes(pair)) overlaps.push(pair);
            }
          }
        }
        const gapTo = (cx, cy, radius, rect) => {
          const dx = cx < rect.left ? rect.left - cx : cx > rect.right ? cx - rect.right : 0;
          const dy = cy < rect.top ? rect.top - cy : cy > rect.bottom ? cy - rect.bottom : 0;
          if (dx === 0 && dy === 0) {
            const inset = Math.min(cx - rect.left, rect.right - cx, cy - rect.top, rect.bottom - cy);
            return -(inset + radius);
          }
          return Math.hypot(dx, dy) - radius;
        };
        const headRect = (path) => {
          const length = path.getTotalLength();
          const ctm = path.getScreenCTM();
          const marker = path.ownerSVGElement ? path.ownerSVGElement.querySelector("marker") : null;
          if (!ctm || !marker || length < limits.edge) return null;
          const markerWidth = Number(marker.getAttribute("markerWidth"));
          const markerHeight = Number(marker.getAttribute("markerHeight"));
          const end = path.getPointAtLength(length);
          const before = path.getPointAtLength(Math.max(0, length - 1));
          const span = Math.hypot(end.x - before.x, end.y - before.y) || 1;
          const unitX = (end.x - before.x) / span;
          const unitY = (end.y - before.y) / span;
          let minX = Infinity;
          let minY = Infinity;
          let maxX = -Infinity;
          let maxY = -Infinity;
          for (const [along, across] of [[0, 0], [-markerWidth, markerHeight / 2], [-markerWidth, -markerHeight / 2]]) {
            const point = screenOf(path, end.x + unitX * along - unitY * across, end.y + unitY * along + unitX * across);
            minX = Math.min(minX, point.x);
            minY = Math.min(minY, point.y);
            maxX = Math.max(maxX, point.x);
            maxY = Math.max(maxY, point.y);
          }
          return { left: minX, right: maxX, top: minY, bottom: maxY };
        };
        const park = { chip: Infinity, head: Infinity, pill: Infinity };
        for (const name of ["pulse", "pulse-c"]) {
          const dot = canvas.querySelector("[data-el='" + name + "']");
          if (!dot || !visible(dot) || !dot.getScreenCTM()) continue;
          const center = new DOMPoint(Number(dot.getAttribute("cx")), Number(dot.getAttribute("cy"))).matrixTransform(dot.getScreenCTM());
          const cx = center.x;
          const cy = center.y;
          const radius = Number(dot.getAttribute("r")) * (Math.hypot(dot.getScreenCTM().a, dot.getScreenCTM().b) || 1);
          for (const pill of canvas.querySelectorAll(".html-node")) {
            if (!visible(pill)) continue;
            const gap = gapTo(cx, cy, radius, pill.getBoundingClientRect());
            park.pill = Math.min(park.pill, gap);
            if (gap < limits.clearance) spec.push(name + " pill " + (pill.getAttribute("data-el") || "node") + " " + gap.toFixed(1));
          }
          for (const chip of canvas.querySelectorAll(".float-chip")) {
            if (!visible(chip)) continue;
            const gap = gapTo(cx, cy, radius, chip.getBoundingClientRect());
            park.chip = Math.min(park.chip, gap);
            if (gap < limits.clearance) spec.push(name + " chip " + (chip.getAttribute("data-el") || "chip") + " " + gap.toFixed(1));
          }
          for (const path of canvas.querySelectorAll("path[data-route]")) {
            const head = headRect(path);
            if (!head) continue;
            const gap = gapTo(cx, cy, radius, head);
            park.head = Math.min(park.head, gap);
            if (gap < limits.clearance) spec.push(name + " head " + path.id + " " + gap.toFixed(1));
          }
        }
        if (park.pill < Infinity) {
          parkReport = {
            chip: Math.round(park.chip * 10) / 10,
            head: Math.round(park.head * 10) / 10,
            pill: Math.round(park.pill * 10) / 10,
          };
        }
      }
      const wordCards = [...canvas.querySelectorAll(".word-card, .bracket-card")].filter((element) => visible(element));
      if ((id === 29 || id === 43) && wordCards.length === 0) spec.push("word-card missing");
      for (const card of wordCards) {
        const style = getComputedStyle(card);
        const bounds = card.getBoundingClientRect();
        const canvasShift = Math.abs(bounds.top + bounds.height / 2 - (box.top + box.height / 2));
        if (canvasShift > limits.centering) spec.push("word-card canvas " + canvasShift.toFixed(1));
        if (card.classList.contains("word-card") && (style.flexDirection !== "column" || style.justifyContent !== "center")) {
          spec.push("word-card " + style.flexDirection + " " + style.justifyContent);
        }
        let top = Infinity;
        let bottom = -Infinity;
        for (const child of card.children) {
          if (!visible(child)) continue;
          const rect = child.getBoundingClientRect();
          if (rect.height < limits.edge) continue;
          top = Math.min(top, rect.top);
          bottom = Math.max(bottom, rect.bottom);
        }
        if (top < Infinity) {
          const shift = Math.abs((top + bottom) / 2 - (bounds.top + bounds.bottom) / 2);
          if (shift > limits.centering) spec.push("word-card shift " + Math.round(shift));
        }
      }
      const caption = document.querySelector("#vo-text");
      if (caption) {
        const voice = caption.getBoundingClientRect();
        const crosses = voice.width > limits.edge && voice.height > limits.edge && voice.left < box.right - limits.edge && voice.right > box.left + limits.edge && voice.top < box.bottom - limits.edge && voice.bottom > box.top + limits.edge;
        if (crosses) spec.push("vo intersects canvas");
      }
      if (id === 16) {
        const ring = canvas.querySelector(".emphasis");
        const style = ring ? getComputedStyle(ring) : null;
        const shown = Boolean(ring) && style && style.display !== "none" && ring.getBoundingClientRect().width > limits.edge && ring.getBoundingClientRect().height > limits.edge;
        if (!shown) spec.push("emphasis hidden");
        const animation = style ? style.animationName : "missing";
        if (!reduced && animation === "none") spec.push("emphasis static");
        if (reduced && animation !== "none") spec.push("emphasis animated " + animation);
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
          if (width > limits.overlap && height > limits.overlap) overlaps.push(nameOf(a.element) + " x " + nameOf(b.element));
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
        spills: spills.slice(0, 6),
        spec,
        park: parkReport,
        canvas: { w: Math.round(box.width), h: Math.round(box.height) },
        union: {
          w: Math.round(painted.length ? maxX - minX : 0),
          h: Math.round(painted.length ? maxY - minY : 0),
        },
      });
    }
    if (!reduced) {
      seek(19, 0.02);
      const tokenPoint = () => {
        const token = canvas.querySelector("[data-el='token']");
        const path = canvas.querySelector("#p-forward-a");
        if (!token || !path || !path.getScreenCTM()) return null;
        return new DOMPoint(Number(token.getAttribute("cx")), Number(token.getAttribute("cy"))).matrixTransform(path.getScreenCTM());
      };
      const pathEnd = (id) => {
        const path = canvas.querySelector("#" + id);
        if (!path || !path.getScreenCTM() || !path.getTotalLength()) return null;
        const end = path.getPointAtLength(path.getTotalLength());
        return new DOMPoint(end.x, end.y).matrixTransform(path.getScreenCTM());
      };
      const apart = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 999);
      const forwardA = canvas.querySelector("#p-forward-a");
      const forwardB = canvas.querySelector("#p-forward-b");
      if (!forwardA || !forwardB) cues.push("beat 19 forward missing");
      else {
        const lenA = forwardA.getTotalLength();
        const lenB = forwardB.getTotalLength();
        const span = lenA + lenB;
        const fraction = span > 0 ? lenA / span : NaN;
        if (!Number.isFinite(fraction)) {
          cues.push("beat 19 token missed forward-a");
          cues.push("beat 19 token missed forward-b");
        } else {
          const endA = pathEnd("p-forward-a");
          const endB = pathEnd("p-forward-b");
          seek(19, 0.25 * fraction * 0.99);
          const early = tokenPoint();
          if (apart(early, endA) > limits.tokenReach) cues.push("beat 19 token missed forward-a " + apart(early, endA).toFixed(1));
          seek(19, 0.248);
          const late = tokenPoint();
          if (apart(late, endB) > limits.tokenReach) cues.push("beat 19 token missed forward-b " + apart(late, endB).toFixed(1));
          if (apart(early, endA) > apart(late, endA) && apart(late, endB) > apart(early, endB)) cues.push("beat 19 token order");
        }
      }
      seek(6, 0.15);
      if (opacityOf("row-1") > 0.05) cues.push("beat 6 t=0.15 row-1 opacity " + opacityOf("row-1"));
      seek(6, 0.5);
      if (opacityOf("row-1") < 0.9) cues.push("beat 6 t=0.50 row-1 opacity " + opacityOf("row-1"));
      seek(7, 0.05);
      if (opacityOf("row-1") < 0.9) cues.push("beat 7 t=0.05 row-1 opacity " + opacityOf("row-1"));
      if (opacityOf("row-2") > 0.05) cues.push("beat 7 t=0.05 row-2 opacity " + opacityOf("row-2"));
      seek(7, 0.25);
      const dimmed = opacityOf("row-1");
      if (dimmed < 0.4 || dimmed > 0.5) cues.push("beat 7 t=0.25 row-1 opacity " + dimmed);
      if (opacityOf("row-2") < 0.9) cues.push("beat 7 t=0.25 row-2 opacity " + opacityOf("row-2"));
      seek(42, 0.05);
      for (const name of ["card-humans", "card-pipes", "card-verify"]) {
        if (opacityOf(name) > 0.05) cues.push("beat 42 t=0.05 " + name + " opacity " + opacityOf(name));
      }
      seek(42, 0.35);
      if (opacityOf("card-humans") < 0.9) cues.push("beat 42 t=0.35 humans " + opacityOf("card-humans"));
      if (opacityOf("card-pipes") > 0.05) cues.push("beat 42 t=0.35 pipes " + opacityOf("card-pipes"));
      if (opacityOf("card-verify") > 0.05) cues.push("beat 42 t=0.35 verify " + opacityOf("card-verify"));
      seek(42, 0.6);
      if (opacityOf("card-humans") < 0.9 || opacityOf("card-pipes") < 0.9) cues.push("beat 42 t=0.60 missing card");
      if (opacityOf("card-verify") > 0.05) cues.push("beat 42 t=0.60 verify " + opacityOf("card-verify"));
      seek(42, 0.85);
      for (const name of ["card-humans", "card-pipes", "card-verify"]) {
        if (opacityOf(name) < 0.9) cues.push("beat 42 t=0.85 " + name + " opacity " + opacityOf(name));
      }
    }
    return { rows, cues };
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
  const toastCss = fs.readFileSync(path.join(root, "src/styles/toast.css"), "utf8");
  const capProblems = displayCapProblems(toastCss);
  if (capProblems.length) fail(capProblems.join("\n"));
  const bannedWraps = wrapProblems(toastCss);
  if (bannedWraps.length) fail(bannedWraps.join("\n"));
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
  const viewports = [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1440 },
  ];
  for (const motion of ["no-preference", "reduce"]) {
    for (const viewport of viewports) {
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
      const measured = await evaluate(client, sessionId, measureExpression);
      const rows = measured?.rows;
      if (!Array.isArray(rows) || rows.length !== 44) fail(`Viewport ${viewport.width} ${motion} did not measure 44 beats.`);
      for (const cue of measured.cues || []) problems.push(`${viewport.width} ${motion} ${cue}`);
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
        if (row.cover < row.floor) problems.push(`${viewport.width} ${motion} beat ${row.id} coverage ${row.cover} < ${row.floor} (${row.scene}) canvas ${row.canvas.w}x${row.canvas.h} union ${row.union.w}x${row.union.h}`);
        if (row.clips.length) problems.push(`${viewport.width} ${motion} beat ${row.id} clips ${row.clips.join(", ")}`);
        if (row.overlaps.length) problems.push(`${viewport.width} ${motion} beat ${row.id} overlap ${row.overlaps.join(", ")}`);
        if (row.smallType?.length) problems.push(`${viewport.width} ${motion} beat ${row.id} font ${row.smallType.join(", ")}`);
        if (row.spills?.length) problems.push(`${viewport.width} ${motion} beat ${row.id} spill ${row.spills.join(", ")}`);
        if (row.spec?.length) problems.push(`${viewport.width} ${motion} beat ${row.id} spec ${row.spec.join(", ")}`);
        if (row.park) summaries.push(`${viewport.width} ${motion} beat ${row.id} park chip ${row.park.chip} head ${row.park.head} pill ${row.park.pill}`);
      }
      summaries.push(`${viewport.width}x${viewport.height} ${motion} beats 44 min ${minCover} at beat ${minId} overlaps ${overlapCount} clips ${clipCount} smallType ${smallCount}`);
      if (viewport.width === 1440 || viewport.width === 390) {
        summaries.push(`${viewport.width} ${motion} covers ${rows.map((row) => `${row.id}:${row.cover}`).join(" ")}`);
      }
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
  if (!focus?.hidden || focus.id !== "btn-defs") {
    problems.push(`Backdrop click focus is ${focus?.id || "none"} (dialog hidden: ${focus?.hidden})`);
  }
  socket.close();
  chromeProcess.kill();
  server.close();
  summaries.push(`backdrop ${point.x},${point.y} insidePanel ${Boolean(point.inside)} focus ${focus?.id || "none"} dialogHidden ${Boolean(focus?.hidden)}`);
  console.log(summaries.join("\n"));
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log("ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
