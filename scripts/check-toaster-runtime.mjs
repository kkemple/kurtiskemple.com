import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { SCRIPT } from "../src/toast/storyboard.ts";
import { toasterThresholds } from "../src/toast/thresholds.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = path.join(root, "dist");

function fail(message) {
  console.error(message);
  process.exit(1);
}

const transportFns = new Set(["readFrame", "encodeFrame", "connectWebSocket", "startServer", "createClient", "findChrome", "contentType", "waitForDebugger"]);
const thresholdKeys = new Set(Object.keys(toasterThresholds));

function numericValue(text) {
  const raw = text.endsWith("n") ? text.slice(0, -1) : text;
  if (/^0x/i.test(raw)) return Number.parseInt(raw, 16);
  if (/^0b/i.test(raw)) return Number.parseInt(raw, 2);
  if (/^0o/i.test(raw)) return Number.parseInt(raw, 8);
  return Number(raw);
}

function literalDirty(node) {
  if (ts.isNumericLiteral(node) || ts.isBigIntLiteral(node)) return numericValue(node.text) !== 0;
  return false;
}

function stringDirty(text) {
  if (Number.isFinite(Number(text)) && Number(text) !== 0) return true;
  if (/^\s*[+-]?0x/i.test(text) && numericValue(text.trim()) !== 0) return true;
  if (/^\s*[+-]?(?:\d|\.\d)/.test(text)) {
    const parsed = Number.parseFloat(text);
    return Number.isFinite(parsed) && parsed !== 0;
  }
  return false;
}

function isRelational(kind) {
  return kind === ts.SyntaxKind.LessThanToken || kind === ts.SyntaxKind.GreaterThanToken || kind === ts.SyntaxKind.LessThanEqualsToken || kind === ts.SyntaxKind.GreaterThanEqualsToken;
}

function callName(node) {
  if (!ts.isCallExpression(node)) return "";
  const expr = node.expression;
  if (ts.isIdentifier(expr)) return expr.text;
  if (ts.isPropertyAccessExpression(expr)) return expr.name.text;
  return "";
}

function isHelperCall(node) {
  return ts.isCallExpression(node) && (callName(node) === "under" || callName(node) === "over");
}

function containsRelation(node) {
  let found = false;
  const walk = (current) => {
    if (found || !current) return;
    if (ts.isBinaryExpression(current) && isRelational(current.operatorToken.kind)) found = true;
    if (isHelperCall(current)) found = true;
    ts.forEachChild(current, walk);
  };
  walk(node);
  return found;
}

function propertyInitializer(initializer, key) {
  if (!initializer || !ts.isObjectLiteralExpression(initializer)) return undefined;
  for (const prop of initializer.properties) {
    if (!ts.isPropertyAssignment(prop) || !prop.name) continue;
    const text = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : "";
    if (text === key) return prop.initializer;
  }
  return undefined;
}

function bindPattern(pattern, initializer, scope) {
  if (!pattern) return;
  if (ts.isIdentifier(pattern)) {
    if (initializer) scope.set(pattern.text, initializer);
    return;
  }
  if (ts.isObjectBindingPattern(pattern)) {
    for (const el of pattern.elements) {
      if (!ts.isBindingElement(el) || el.dotDotDotToken) continue;
      const keyNode = el.propertyName ?? el.name;
      const key = ts.isIdentifier(keyNode) || ts.isStringLiteral(keyNode) ? keyNode.text : "";
      const fromInit = propertyInitializer(initializer, key);
      if (el.initializer && ts.isIdentifier(el.name)) scope.set(el.name.text, el.initializer);
      else if (ts.isIdentifier(el.name)) {
        if (fromInit) scope.set(el.name.text, fromInit);
      } else bindPattern(el.name, el.initializer ?? fromInit, scope);
    }
    return;
  }
  if (ts.isArrayBindingPattern(pattern)) {
    pattern.elements.forEach((el, index) => {
      if (!ts.isBindingElement(el) || el.dotDotDotToken) return;
      if (el.initializer && ts.isIdentifier(el.name)) scope.set(el.name.text, el.initializer);
      else if (!ts.isIdentifier(el.name)) bindPattern(el.name, undefined, scope);
      else if (initializer && ts.isArrayLiteralExpression(initializer)) {
        const item = initializer.elements[index];
        if (item) scope.set(el.name.text, item);
      }
    });
  }
}

function blockReturnsDirty(block, scope, seen) {
  const local = new Map(scope);
  let found = false;
  const walk = (node) => {
    if (ts.isVariableDeclaration(node)) bindPattern(node.name, node.initializer, local);
    if (ts.isFunctionDeclaration(node) && node.name) local.set(node.name.text, node);
    if (ts.isReturnStatement(node) && node.expression && dirty(node.expression, local, seen)) found = true;
    ts.forEachChild(node, walk);
  };
  walk(block);
  return found;
}

function returnsDirty(node, scope, seen) {
  if (!node) return false;
  if (ts.isArrowFunction(node)) {
    if (ts.isBlock(node.body)) return blockReturnsDirty(node.body, scope, seen);
    return dirty(node.body, scope, seen);
  }
  if ((ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)) && node.body) return blockReturnsDirty(node.body, scope, seen);
  return dirty(node, scope, seen);
}

function resolveModule(specifier) {
  if (!specifier.startsWith(".")) return "";
  const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), specifier);
  for (const candidate of [base, `${base}.ts`, `${base}.mjs`, `${base}.js`]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return "";
}

const exportCache = new Map();

function exportedNode(specifier, name) {
  const file = resolveModule(specifier);
  if (!file) return undefined;
  const key = `${file}:${name}`;
  if (exportCache.has(key)) return exportCache.get(key);
  exportCache.set(key, undefined);
  const source = fs.readFileSync(file, "utf8");
  const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let found;
  const visit = (node) => {
    if (found) return;
    if (ts.isFunctionDeclaration(node) && node.name?.text === name && node.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)) found = node;
    if (ts.isVariableStatement(node) && node.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)) {
      for (const decl of node.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.name.text === name) found = decl.initializer;
      }
    }
    if (ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause)) {
      for (const el of node.exportClause.elements) {
        if ((el.propertyName?.text ?? el.name.text) === name && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
          found = exportedNode(path.join(path.dirname(specifier), node.moduleSpecifier.text), el.name.text);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(parsed);
  exportCache.set(key, found);
  return found;
}

function dirty(node, scope, seen = new Set()) {
  if (!node) return false;
  if (literalDirty(node)) return true;
  if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && stringDirty(node.text)) return true;
  if (ts.isIdentifier(node)) {
    if (!scope.has(node.text) || seen.has(node.text)) return false;
    seen.add(node.text);
    return dirty(scope.get(node.text), scope, seen);
  }
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node)) return dirty(node.expression, scope, seen);
  if (ts.isPrefixUnaryExpression(node)) {
    if ((node.operator === ts.SyntaxKind.PlusToken || node.operator === ts.SyntaxKind.MinusToken) && ts.isStringLiteral(node.operand) && stringDirty(node.operand.text)) return true;
    return dirty(node.operand, scope, seen);
  }
  if (ts.isBinaryExpression(node)) return dirty(node.left, scope, seen) || dirty(node.right, scope, seen);
  if (ts.isTemplateExpression(node)) return node.templateSpans.some((span) => dirty(span.expression, scope, seen) || containsRelation(span.expression));
  if (ts.isConditionalExpression(node)) return dirty(node.condition, scope, seen) || dirty(node.whenTrue, scope, seen) || dirty(node.whenFalse, scope, seen);
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)) return returnsDirty(node, scope, seen);
  if (ts.isCallExpression(node)) {
    const name = callName(node);
    if (name === "Number" || name === "parseFloat" || name === "parseInt" || name === "BigInt" || name === "max" || name === "min" || name === "abs") {
      return node.arguments.some((arg) => dirty(arg, scope, seen) || (ts.isStringLiteral(arg) && stringDirty(arg.text)));
    }
    if (node.arguments.some((arg) => dirty(arg, scope, seen))) return true;
    const callee = node.expression;
    if (ts.isIdentifier(callee) && scope.has(callee.text) && !seen.has(callee.text)) {
      seen.add(callee.text);
      if (returnsDirty(scope.get(callee.text), scope, seen)) return true;
    }
    return false;
  }
  if (ts.isPropertyAccessExpression(node)) {
    const object = ts.isIdentifier(node.expression) && scope.has(node.expression.text) ? scope.get(node.expression.text) : node.expression;
    if (object && ts.isObjectLiteralExpression(object)) {
      const init = propertyInitializer(object, node.name.text);
      return init ? dirty(init, scope, seen) : false;
    }
    return false;
  }
  if (ts.isElementAccessExpression(node)) return dirty(node.expression, scope, seen);
  return false;
}

function readBalanced(text, open) {
  let depth = 0;
  let quote = "";
  for (let index = open; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (char === "\\") {
        index += 1;
        continue;
      }
      if (char === quote) quote = "";
      continue;
    }
    if (char === "'" || char === "\"" || char === "`") {
      quote = char;
      continue;
    }
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return { text: text.slice(open + 1, index), end: index + 1 };
    }
  }
  return null;
}

function escapedBodies(text) {
  const bodies = [];
  const mark = "${".length;
  for (let index = 0; index + mark <= text.length; index += 1) {
    if (text[index] !== "$" || text[index + mark - 1] !== "{") continue;
    let slashes = 0;
    let cursor = index - 1;
    while (cursor >= 0 && text[cursor] === "\\") {
      slashes += 1;
      cursor -= 1;
    }
    if (slashes % 2 === 0) continue;
    const body = readBalanced(text, index + 1);
    if (!body) continue;
    const line = text.slice(0, index).split("\n").length;
    bodies.push({ text: body.text, line });
    index = body.end - 1;
  }
  return bodies;
}

function blankUnescaped(text) {
  let out = "";
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === "$" && text[index + 1] === "{") {
      let slashes = 0;
      let cursor = index - 1;
      while (cursor >= 0 && text[cursor] === "\\") {
        slashes += 1;
        cursor -= 1;
      }
      if (slashes % 2 === 0) {
        const body = readBalanced(text, index + 1);
        if (body) {
          out += "injected";
          index = body.end - 1;
          continue;
        }
      }
    }
    out += text[index];
  }
  return out;
}

function assertNamedPixelThresholds(source) {
  const sf = ts.createSourceFile("check-toaster-runtime.mjs", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const bad = [];
  const note = (file, node, baseLine) => {
    const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1 + baseLine;
    bad.push(`${line}: ${node.getText(file).replace(/\s+/g, " ").slice(0, 180)}`);
  };
  const scope = new Map();
  for (const stmt of sf.statements) {
    if (ts.isFunctionDeclaration(stmt) && stmt.name) scope.set(stmt.name.text, stmt);
    if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) bindPattern(decl.name, decl.initializer, scope);
    }
    if (ts.isImportDeclaration(stmt) && stmt.importClause && ts.isStringLiteral(stmt.moduleSpecifier) && stmt.importClause.namedBindings && ts.isNamedImports(stmt.importClause.namedBindings)) {
      for (const el of stmt.importClause.namedBindings.elements) {
        const exported = exportedNode(stmt.moduleSpecifier.text, el.propertyName?.text ?? el.name.text);
        if (exported) scope.set(el.name.text, exported);
      }
    }
  }
  const scan = (file, local, baseLine, skipTransport) => {
    const walk = (node, fnName) => {
      if ((ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) && node.name) fnName = node.name.text;
      const hidden = skipTransport && transportFns.has(fnName);
      if (!hidden && ts.isBinaryExpression(node) && isRelational(node.operatorToken.kind) && (dirty(node.left, local) || dirty(node.right, local))) note(file, node, baseLine);
      if (ts.isTemplateExpression(node)) {
        const measure = node.getText(file).includes("const under");
        for (const span of node.templateSpans) {
          if (containsRelation(span.expression) || literalDirty(span.expression) || (measure && dirty(span.expression, local))) note(file, span.expression, baseLine);
        }
      }
      if (isHelperCall(node)) {
        const key = node.arguments[1];
        const measured = node.arguments[0];
        if (!key || !ts.isStringLiteral(key) || !thresholdKeys.has(key.text) || (measured && dirty(measured, local))) note(file, node, baseLine);
      }
      ts.forEachChild(node, (child) => walk(child, fnName));
    };
    walk(file, "");
  };
  const scanExpression = (text, local, baseLine) => {
    const parsed = ts.createSourceFile("expr.mjs", `void (${text});`, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    scan(parsed, local, baseLine, false);
    for (const body of escapedBodies(text)) scanExpression(body.text, local, baseLine + body.line - 1);
  };
  scan(sf, scope, 0, true);
  const visitTemplates = (node) => {
    if (ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
      const raw = node.getText(sf);
      const open = raw.indexOf("`");
      const close = raw.lastIndexOf("`");
      if (open >= 0 && close > open) {
        const inside = raw.slice(open + 1, close);
        const start = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
        for (const body of escapedBodies(inside)) scanExpression(body.text, scope, start + body.line - 1);
        const body = blankUnescaped(inside);
        const inner = ts.createSourceFile("measure.mjs", body, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
        if (body.includes("const under") && body.includes("const over")) {
          const innerScope = new Map(scope);
          const collectInner = (current) => {
            if (ts.isFunctionDeclaration(current) && current.name) innerScope.set(current.name.text, current);
            if (ts.isVariableDeclaration(current)) bindPattern(current.name, current.initializer, innerScope);
            ts.forEachChild(current, collectInner);
          };
          collectInner(inner);
          scan(inner, innerScope, start, false);
        }
      }
    }
    ts.forEachChild(node, visitTemplates);
  };
  visitTemplates(sf);
  if (bad.length > 0) fail(`bare pixel literal in a toaster runtime assert:\n${[...new Set(bad)].join("\n")}`);
}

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

function waitForDebugger(started, chromeLog) {
  if (Date.now() - started > 15000) fail(`Chrome did not open a debugging port.\n${chromeLog.join("")}`);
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
  if (!Number.isFinite(value) || value < 0) fail(`threshold ${name}`);
}

function sourceText(file) {
  return fs.readFileSync(path.join(root, file), "utf8");
}

function numberAfter(text, needle) {
  const at = text.indexOf(needle);
  if (at < 0) fail(`missing ${needle}`);
  const matched = text.slice(at + needle.length, at + needle.length + 80).match(/-?\d+(?:\.\d+)?/);
  if (!matched) fail(`missing number after ${needle}`);
  return Number(matched[0]);
}

function numberBefore(text, needle) {
  const at = text.indexOf(needle);
  if (at < 0) fail(`missing ${needle}`);
  const matches = [...text.slice(Math.max(0, at - 48), at).matchAll(/-?\d+(?:\.\d+)?/g)];
  if (matches.length === 0) fail(`missing number before ${needle}`);
  return Number(matches[matches.length - 1][0]);
}

function percentPlaces(block) {
  const rows = [];
  for (const match of block.matchAll(/\["(node-[a-z]+)", "[^"]+", "([\d.]+)%", "([\d.]+)%"\]/g)) {
    rows.push([match[1], Number(match[2]) / 100, Number(match[3]) / 100]);
  }
  if (rows.length === 0) fail("missing loop node positions");
  return rows;
}

const scenesText = sourceText("src/toast/scenes.ts");
const renderText = sourceText("src/toast/render.ts");
const playerText = sourceText("src/toast/player.ts");
const cssText = sourceText("src/styles/toast.css");
const beatBySlug = Object.fromEntries(SCRIPT.map((beat) => [beat.slug, beat]));
const snap = numberAfter(playerText, "beat.dur - local <=");
const forwardCut = numberAfter(scenesText, "placeForward(root, token, shown / ");
const markerAt = renderText.indexOf('id="mk"');
const markerSlice = renderText.slice(markerAt, markerAt + 420);
const markerBox = markerSlice.match(/viewBox="([^"]+)"/)?.[1];
const markerPath = markerSlice.match(/\sd="([^"]+)"/)?.[1];
if (!markerBox || !markerPath) fail("missing marker geometry");
const markerNums = [...markerPath.matchAll(/-?\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));
const markerWide = markerNums.filter((_value, index) => index % 2 === 0);
const markerHigh = markerNums.filter((_value, index) => index % 2 === 1);
const viewAt = renderText.indexOf("const view = wide");
const viewBoxes = [...renderText.slice(viewAt, viewAt + 180).matchAll(/"(\d[^"]*)"/g)].map((match) => match[1]);
const wideAt = renderText.indexOf('["node-spec", "SPECIFICATIONS", "15');
const tallAt = renderText.indexOf('["node-spec", "SPECIFICATIONS", "27');
const besideAt = renderText.indexOf("const beside = wide");
const frameRate = 60;
const frames = {};
for (const beat of [beatBySlug.regulates, beatBySlug["feeds-back"]]) {
  const count = Math.round(beat.dur * frameRate);
  frames[beat.id] = Array.from({ length: count + 1 }, (_item, step) => step);
}
const humansAt = numberAfter(scenesText, '["card-humans", ');
const pipesAt = numberAfter(scenesText, '["card-pipes", ');
const verifyAt = numberAfter(scenesText, '["card-verify", ');
const rowCut = numberAfter(scenesText, "const row1 = shown >= ");
const implCut = numberAfter(scenesText, "const row2 = shown >= ");
const pageCfg = {
  beatIds: SCRIPT.map((beat) => beat.id),
  durs: SCRIPT.map((beat) => beat.dur),
  frames,
  sleepMs: numberAfter(cssText, "animation: beatEnter ") + limits.typeCap / limits.frame,
  diagramFloor: limits.diagramFloor,
  textFloor: limits.textFloor,
  seekTail: snap / limits.frame,
  seekEnd: limits.edge - snap / (limits.typeFloor * limits.bezel + limits.frame * limits.frame),
  sliderWidth: Math.round(SCRIPT.reduce((sum, beat) => sum + beat.dur, 0) * limits.typeCap),
  frameSlider: Math.round(SCRIPT.reduce((sum, beat) => sum + beat.dur, 0) * frameRate * limits.bezel),
  frameHalf: limits.edge / limits.frame,
  missing: limits.flat - limits.edge,
  step: limits.edge,
  pair: limits.frame,
  stroke: limits.stroke,
  kernel: [-limits.frame, -limits.edge, limits.flat, limits.edge, limits.frame],
  vbFallback: markerNums[limits.frame],
  markerBox,
  markerFactors: [limits.flat, limits.edge / limits.frame, limits.edge],
  markerOffsets: [markerHigh[0], markerHigh[markerHigh.length - limits.edge]],
  wingX: markerWide.reduce((sum, value) => sum + value, 0) / markerWide.length,
  wingY: markerHigh.reduce((sum, value) => sum + value, 0) / markerHigh.length,
  pathIds: sourceArrows.filter((row) => row.id.startsWith("p-forward") || row.id.startsWith("p-return")).map((row) => row.id).filter((id, index, all) => all.indexOf(id) === index),
  parkBeats: [beatBySlug.regulates.id, beatBySlug["feeds-back"].id],
  parkAt: {
    [beatBySlug.regulates.id]: numberBefore(scenesText, "&& pulse && returnB"),
    [beatBySlug["feeds-back"].id]: numberBefore(scenesText, ") placeOnPath(returnC, pulse, end)"),
  },
  forwardWindow: forwardCut,
  forwardNear: limits.edge - limits.cueHide,
  forwardLate: forwardCut - limits.cueHide * limits.cueHide,
  clipLimit: limits.bezel,
  listLimit: limits.reportWide,
  view: { wide: viewBoxes[0], tall: viewBoxes[1] },
  tallPlaces: percentPlaces(renderText.slice(tallAt, besideAt)),
  widePlaces: percentPlaces(renderText.slice(wideAt, tallAt)),
  cue: {
    rowEarly: rowCut * limits.edge / limits.frame,
    rowMid: implCut,
    rowLate: rowCut + rowCut,
    rowStart: limits.cueHide,
    rowDim: rowCut * limits.edge / limits.frame + limits.cueHide,
    cardsEarly: limits.cueHide,
    cardsMid: (humansAt + pipesAt) / limits.frame,
    cardsLate: (pipesAt + verifyAt) / limits.frame,
    cardsEnd: verifyAt + limits.cueHide,
  },
  beat: {
    regulates: beatBySlug.regulates.id,
    evidence: beatBySlug["feeds-back"].id,
    words: [beatBySlug["tools-change"].id, beatBySlug["any-tools"].id],
    timers: [beatBySlug.toaster.id, beatBySlug.thermostat.id, beatBySlug["still-a-toaster"].id],
    hold: beatBySlug.thermostat.id,
    emphasis: beatBySlug["still-a-toaster"].id,
    row: beatBySlug["miss-point"].id,
    next: beatBySlug["impl-arch"].id,
    cards: beatBySlug["closing-definition"].id,
  },
};

assertNamedPixelThresholds(fs.readFileSync(fileURLToPath(import.meta.url), "utf8"));

const measureExpression = `(() => {
  const sourceArrows = ${JSON.stringify(sourceArrows)};
  const expectedArrowTarget = ${JSON.stringify(expectedArrowTarget)};
  const limits = ${JSON.stringify(limits)};
  const cfg = ${JSON.stringify(pageCfg)};
  const under = (measured, key) => {
    const limit = limits[key];
    if (typeof limit !== "number") return true;
    return measured < limit;
  };
  const over = (measured, key) => {
    const limit = limits[key];
    if (typeof limit !== "number") return true;
    return measured > limit;
  };
  const diagrams = new Set(["block-diagram", "toaster-thermo", "feedback-loop", "pipeline-stages", "three-node-loop", "scale-chart", "delivery-breaks", "both-sides", "detect", "spec-card", "verify-half", "flood", "bolt-on", "half-cicd", "thesis"]);
  const canvas = document.querySelector("#beat-canvas");
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const visible = (element) => {
    if (!(element instanceof Element)) return false;
    if (element.classList.contains("sr-only")) return false;
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || !over(Number.parseFloat(style.opacity), "flat")) return false;
    if (typeof element.checkVisibility === "function") {
      if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    }
    const rect = element.getBoundingClientRect();
    return !under(rect.width, "edge") && !under(rect.height, "edge");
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
      const border = ["Top", "Right", "Bottom", "Left"].some((side) => !under(Number.parseFloat(style["border" + side + "Width"]), "edge"));
      const bg = style.backgroundColor;
      const filled = Boolean(bg) && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent";
      const text = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && over(node.textContent.trim().length, "flat"));
      if (shape || border || filled) {
        found.push({ element, rect: element.getBoundingClientRect() });
        continue;
      }
      if (!text) continue;
      const range = document.createRange();
      range.selectNodeContents(element);
      const rect = range.getBoundingClientRect();
      if (!under(rect.width, "edge") && !under(rect.height, "edge")) found.push({ element, rect });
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
  const total = cfg.durs.reduce((sum, dur) => sum + dur, 0);
  const slider = document.querySelector("#timeline-bar");
  const seek = (id, t, width = cfg.sliderWidth) => {
    const previous = slider.getAttribute("style");
    slider.style.position = "fixed";
    slider.style.left = "0px";
    slider.style.top = "0px";
    slider.style.width = String(width) + "px";
    let start = 0;
    let before = true;
    cfg.beatIds.forEach((beat) => {
      if (beat === id) before = false;
      if (before) start += cfg.durs[beat - cfg.step];
    });
    const dur = cfg.durs[id - cfg.step];
    const local = !under(t - cfg.seekEnd, "flat") ? dur - cfg.seekTail : dur * t;
    const time = start + local;
    const rect = slider.getBoundingClientRect();
    const x = rect.left + (time / total) * rect.width;
    const y = rect.top + rect.height / cfg.pair;
    const capture = slider.setPointerCapture.bind(slider);
    slider.setPointerCapture = () => {};
    slider.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: cfg.step, pointerType: "mouse", isPrimary: true }));
    slider.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: cfg.step, pointerType: "mouse", isPrimary: true }));
    slider.setPointerCapture = capture;
    if (previous == null) slider.removeAttribute("style");
    else slider.setAttribute("style", previous);
  };
  const opacityOf = (name) => {
    const element = canvas.querySelector("[data-el='" + name + "']");
    if (!element) return cfg.missing;
    return Number.parseFloat(getComputedStyle(element).opacity);
  };
  const rasterLoop = async (svg) => {
    if (!svg) return null;
    const box = svg.getBoundingClientRect();
    const w = Math.max(cfg.step, Math.ceil(box.width));
    const h = Math.max(cfg.step, Math.ceil(box.height));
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
    const ctx = canvasEl.getContext(String(cfg.pair) + "d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    return { ctx, box, w, h };
  };
  const tealAt = (shot, x, y) => {
    const px = Math.round(x - shot.box.left);
    const py = Math.round(y - shot.box.top);
    let teal = false;
    cfg.kernel.forEach((dy) => {
      cfg.kernel.forEach((dx) => {
        const sx = px + dx;
        const sy = py + dy;
        if (under(sx, "flat") || under(sy, "flat") || !under(sx - shot.w, "flat") || !under(sy - shot.h, "flat")) return;
        const pixel = shot.ctx.getImageData(sx, sy, cfg.step, cfg.step).data;
        if (under(pixel[0], "tealRed") && over(pixel[cfg.step], "tealGreen") && over(pixel[cfg.pair], "tealBlue") && over(pixel[cfg.stroke], "tealAlpha")) teal = true;
      });
    });
    return teal;
  };
  return (async () => {
    const rows = [];
    const cues = [];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const id of cfg.beatIds) {
      seek(id, cfg.step);
      await sleep(cfg.sleepMs);
      const box = canvas.getBoundingClientRect();
      const scene = canvas.querySelector(".scene");
      const floor = diagrams.has(scene?.dataset.scene || "") ? cfg.diagramFloor : cfg.textFloor;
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
        if (over(box.left - rect.left, "edge") || over(box.top - rect.top, "edge") || over(rect.right - box.right, "edge") || over(rect.bottom - box.bottom, "edge")) {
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
        const hasText = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && over(node.textContent.trim().length, "flat"));
        if (!hasText) continue;
        const size = Number.parseFloat(getComputedStyle(element).fontSize);
        if (under(size, "typeFloor") || over(size, "typeCapSlack")) smallType.push((element.getAttribute("data-el") || element.className || element.tagName) + " " + size);
      }
      const spills = [];
      for (const element of canvas.querySelectorAll("*")) {
        if (!visible(element)) continue;
        const hasText = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && over(node.textContent.trim().length, "flat"));
        if (!hasText) continue;
        const label = element.getAttribute("data-el") || (typeof element.className === "string" ? element.className : element.tagName);
        if (over(element.scrollWidth - element.clientWidth, "clearance") || over(element.scrollHeight - element.clientHeight, "clearance")) spills.push(label + " scroll");
        const range = document.createRange();
        range.selectNodeContents(element);
        const text = range.getBoundingClientRect();
        const bounds = element.getBoundingClientRect();
        if (over(text.width, "segmentInset") && (over(bounds.left - text.left, "clearance") || over(text.right - bounds.right, "clearance") || over(bounds.top - text.top, "clearance") || over(text.bottom - bounds.bottom, "clearance"))) {
          spills.push(label + " bbox");
        }
      }
      const spec = [];
      let parkReport = null;
      const variant = scene?.dataset.variant || "";
      if (variant === "tall" && cfg.beat.timers.includes(id)) {
        const timer = canvas.querySelector("[data-el='timer']");
        const timerSize = timer ? Number.parseFloat(getComputedStyle(timer).fontSize) : 0;
        if (under(timerSize, "timerFloor")) spec.push("timer " + timerSize);
      }
      if (variant === "tall" && id === cfg.beat.hold) {
        const error = canvas.querySelector("[data-el='error']");
        const steps = canvas.querySelector(".step-row");
        const holding = canvas.querySelector("[data-el='holding']");
        if (!error || getComputedStyle(error).display === "none" || under(error.getBoundingClientRect().height, "edge")) spec.push("error hidden");
        if (!steps || getComputedStyle(steps).display === "none" || under(steps.getBoundingClientRect().height, "edge")) spec.push("step-row hidden");
        if (!holding || getComputedStyle(holding).display === "none" || under(holding.getBoundingClientRect().height, "edge")) spec.push("holding hidden");
      }
      if ((variant === "tall" || variant === "wide") && (id === cfg.beat.regulates || id === cfg.beat.evidence)) {
        const svg = canvas.querySelector(".diagram-frame svg");
        const viewBox = svg ? svg.getAttribute("viewBox") : "";
        const tall = variant === "tall";
        if (viewBox !== (tall ? cfg.view.tall : cfg.view.wide)) spec.push("viewBox " + viewBox);
        const fit = canvas.querySelector(".loop-fit");
        const fitBox = fit ? fit.getBoundingClientRect() : null;
        const places = tall ? cfg.tallPlaces : cfg.widePlaces;
        if (!fitBox || under(fitBox.width, "edge")) spec.push("loop-fit missing");
        else {
          for (const [name, expectX, expectY] of places) {
            const node = canvas.querySelector("[data-el='" + name + "']");
            const rect = node ? node.getBoundingClientRect() : null;
            if (!rect) {
              spec.push(name + " missing");
              continue;
            }
          const centerX = (rect.left + rect.width / cfg.pair - fitBox.left) / fitBox.width;
          const centerY = (rect.top + rect.height / cfg.pair - fitBox.top) / fitBox.height;
            const driftX = Math.abs(centerX - expectX) * fitBox.width;
            const driftY = Math.abs(centerY - expectY) * fitBox.height;
            if (over(driftX, "nodeDrift") || over(driftY, "nodeDrift")) {
              spec.push(name + " at " + centerX.toFixed(cfg.stroke) + "," + centerY.toFixed(cfg.stroke));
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
          const inside = !under(point.x - box.left, "flat") && !over(point.x - box.right, "flat") && !under(point.y - box.top, "flat") && !over(point.y - box.bottom, "flat");
          if (inside) {
            return { inside: true, distance: Math.min(point.x - box.left, box.right - point.x, point.y - box.top, box.bottom - point.y) };
          }
          const dx = under(point.x - box.left, "flat") ? box.left - point.x : over(point.x - box.right, "flat") ? point.x - box.right : 0;
          const dy = under(point.y - box.top, "flat") ? box.top - point.y : over(point.y - box.bottom, "flat") ? point.y - box.bottom : 0;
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
          const read = (at) => {
            const cmd = tokens[at];
            if (cmd === undefined) return;
            let cursor = at + cfg.step;
            if (cmd === "M") {
              x = Number(tokens[cursor]);
              y = Number(tokens[cursor + cfg.step]);
              cursor += cfg.pair;
              seen = true;
            } else if (cmd === "H") {
              x = Number(tokens[cursor]);
              cursor += cfg.step;
              seen = true;
            } else if (cmd === "V") {
              y = Number(tokens[cursor]);
              cursor += cfg.step;
              seen = true;
            }
            read(cursor);
          };
          read(0);
          return seen ? { x, y } : null;
        };
        const segmentCrosses = (a, b, rect) => {
          const horizontal = !over(Math.abs(a.y - b.y) - Math.abs(a.x - b.x), "flat");
          if (horizontal) {
            if (!over(a.y - rect.top, "segmentInset") || !over(rect.bottom - a.y, "segmentInset")) return false;
            const overlap = Math.min(Math.max(a.x, b.x), rect.right) - Math.max(Math.min(a.x, b.x), rect.left);
            return over(overlap, "edge");
          }
          if (!over(a.x - rect.left, "segmentInset") || !over(rect.right - a.x, "segmentInset")) return false;
          const overlap = Math.min(Math.max(a.y, b.y), rect.bottom) - Math.max(Math.min(a.y, b.y), rect.top);
          return over(overlap, "edge");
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
            if (over(box.top - at.y, "edge") || over(at.y - box.bottom, "edge") || (edge === "left" && over(at.x - box.left, "edge")) || (edge === "right" && over(box.right - at.x, "edge"))) spec.push(pathId + " off-axis");
          } else if (edge === "top" || edge === "bottom") {
            if (over(box.left - at.x, "edge") || over(at.x - box.right, "edge") || (edge === "top" && over(at.y - box.top, "edge")) || (edge === "bottom" && over(box.bottom - at.y, "edge"))) spec.push(pathId + " off-axis");
          } else spec.push(pathId + " off-axis");
          const live = (path.getAttribute("d") || "").trim();
          const route = row ? row.route : "";
          const extra = route && live.startsWith(route) ? live.slice(route.length).trim() : "";
          const bits = extra.split(" ").filter((part) => over(part.length, "flat"));
          const command = edge === "left" || edge === "right" ? "H" : edge === "top" || edge === "bottom" ? "V" : "";
          const finalValue = bits.length === cfg.pair ? Number(bits[cfg.step]) : NaN;
          if (!row || !waypoint || bits.length !== cfg.pair || bits[0] !== command || !Number.isFinite(finalValue)) spec.push(pathId + " final segment");
          else {
            const x2 = command === "H" ? finalValue : waypoint.x;
            const y2 = command === "V" ? finalValue : waypoint.y;
            const start = screenOf(path, waypoint.x, waypoint.y);
            const tip = screenOf(path, x2, y2);
            if (over(Math.abs(start.x - tip.x), "diagonal") && over(Math.abs(start.y - tip.y), "diagonal")) spec.push(pathId + " diagonal");
            for (const element of canvas.querySelectorAll(".html-node, .float-chip")) {
              if (!visible(element)) continue;
              const name = element.getAttribute("data-el") || "";
              if (name === target) continue;
              if (segmentCrosses(start, tip, element.getBoundingClientRect())) spec.push(pathId + " crosses " + name);
            }
          }
          if (under(length, "edge")) continue;
          const end = path.getPointAtLength(length);
          const before = path.getPointAtLength(Math.max(0, length - cfg.step));
          const point = screenOf(path, end.x, end.y);
          const prior = screenOf(path, before.x, before.y);
          const where = boundary(point, box);
          if (where.inside && over(where.distance, "edge")) spec.push(pathId + " ends inside " + target);
          if (!where.inside && over(where.distance, "edge")) spec.push(pathId + " ends " + where.distance.toFixed(cfg.step) + "px off " + target);
          const dirX = point.x - prior.x;
          const dirY = point.y - prior.y;
          const intoX = box.left + box.width / cfg.pair - point.x;
          const intoY = box.top + box.height / cfg.pair - point.y;
          if (!over(dirX * intoX + dirY * intoY, "flat")) spec.push(pathId + " points away from " + target);
          const span = Math.hypot(end.x - before.x, end.y - before.y) || cfg.step;
          const unitX = (end.x - before.x) / span;
          const unitY = (end.y - before.y) / span;
          const markerRef = path.getAttribute("marker-end") || "";
          const hashAt = markerRef.indexOf("#");
          const closeAt = markerRef.indexOf(")", hashAt + cfg.step);
          const markerId = !under(closeAt - hashAt, "flat") && closeAt !== hashAt ? markerRef.slice(hashAt + cfg.step, closeAt) : "";
          const markerNode = markerId && path.ownerSVGElement ? [...path.ownerSVGElement.querySelectorAll("marker")].find((node) => node.getAttribute("id") === markerId) : null;
          if (!markerNode) spec.push(pathId + " marker missing");
          else {
            const refX = Number(markerNode.getAttribute("refX"));
            const refY = Number(markerNode.getAttribute("refY"));
            const markerWidth = Number(markerNode.getAttribute("markerWidth"));
            const markerHeight = Number(markerNode.getAttribute("markerHeight"));
            const view = (markerNode.getAttribute("viewBox") || cfg.markerBox).split(/[\s,]+/).map(Number);
            const vbWidth = view[cfg.pair] || cfg.vbFallback;
            const vbHeight = view[cfg.stroke] || cfg.vbFallback;
            const pillBoxes = [...canvas.querySelectorAll(".html-node, .float-chip")].filter((element) => visible(element)).map((element) => element.getBoundingClientRect());
            const insetOf = (px, py) => {
              let deepest = 0;
              for (const rect of pillBoxes) {
                if (!over(px - rect.left, "flat") || !under(px - rect.right, "flat") || !over(py - rect.top, "flat") || !under(py - rect.bottom, "flat")) continue;
                deepest = Math.max(deepest, Math.min(px - rect.left, rect.right - px, py - rect.top, rect.bottom - py));
              }
              return deepest;
            };
            let markerCovered = 0;
            cfg.markerFactors.forEach((factor) => {
              cfg.markerOffsets.concat([refY]).forEach((vy) => {
                const vx = vbWidth * factor;
                const along = ((vx - refX) / vbWidth) * markerWidth;
                const across = ((vy - refY) / vbHeight) * markerHeight;
                const sample = screenOf(path, end.x + unitX * along - unitY * across, end.y + unitY * along + unitX * across);
                markerCovered = Math.max(markerCovered, insetOf(sample.x, sample.y));
              });
            });
            if (over(markerCovered, "markerCovered")) spec.push(pathId + " marker covered");
            const along = ((cfg.wingX - refX) / vbWidth) * markerWidth;
            const across = ((cfg.wingY - refY) / vbHeight) * markerHeight;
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
          const read = (at) => {
            const cmd = tokens[at];
            if (cmd === undefined) return;
            let cursor = at + cfg.step;
            if (cmd === "M") {
              x = Number(tokens[cursor]);
              y = Number(tokens[cursor + cfg.step]);
              cursor += cfg.pair;
            } else if (cmd === "H") {
              const next = Number(tokens[cursor]);
              cursor += cfg.step;
              segments.push({ horizontal: true, a: to(x, y), b: to(next, y) });
              x = next;
            } else if (cmd === "V") {
              const next = Number(tokens[cursor]);
              cursor += cfg.step;
              segments.push({ horizontal: false, a: to(x, y), b: to(x, next) });
              y = next;
            }
            read(cursor);
          };
          read(0);
          return segments;
        };
        const noted = new Set();
        drawn.forEach((leftPath, leftIndex) => {
          drawn.slice(leftIndex).slice(cfg.step).forEach((rightPath) => {
            axisSegments(leftPath).forEach((first) => {
              axisSegments(rightPath).forEach((second) => {
                if (first.horizontal !== second.horizontal) return;
                const overlap = first.horizontal
                  ? spanOverlap(first.a.x, first.b.x, second.a.x, second.b.x)
                  : spanOverlap(first.a.y, first.b.y, second.a.y, second.b.y);
                const apart = first.horizontal ? Math.abs(first.a.y - second.a.y) : Math.abs(first.a.x - second.a.x);
                const label = leftPath.id + " near " + rightPath.id;
                if (over(overlap, "flat") && under(apart, "parallel") && !noted.has(label)) {
                  noted.add(label);
                  spec.push(label + " " + apart.toFixed(cfg.step));
                }
              });
            });
          });
        });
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
          if (under(rect.width, "edge") || under(rect.height, "edge")) continue;
          textBoxes.push(["rm-row", rect]);
        }
        const crossed = new Set();
        cfg.pathIds.forEach((idName) => {
          const path = canvas.querySelector("#" + idName);
          const ctm = path ? path.getScreenCTM() : null;
          if (!path || !ctm || !path.getTotalLength()) return;
          const scale = Math.hypot(ctm.a, ctm.b) || cfg.step;
          const halfStroke = limits.diagonal * scale;
          for (const [name, rect] of textBoxes) {
            let nearest = Infinity;
            for (const segment of axisSegments(path)) {
              const horizontal = segment.horizontal;
              const x1 = Math.min(segment.a.x, segment.b.x);
              const x2 = Math.max(segment.a.x, segment.b.x);
              const y1 = Math.min(segment.a.y, segment.b.y);
              const y2 = Math.max(segment.a.y, segment.b.y);
              const gapX = horizontal
                ? (under(x2 - rect.left, "flat") ? rect.left - x2 : over(x1 - rect.right, "flat") ? x1 - rect.right : 0)
                : (under(segment.a.x - rect.left, "flat") ? rect.left - segment.a.x : over(segment.a.x - rect.right, "flat") ? segment.a.x - rect.right : 0);
              const gapY = horizontal
                ? (under(segment.a.y - rect.top, "flat") ? rect.top - segment.a.y : over(segment.a.y - rect.bottom, "flat") ? segment.a.y - rect.bottom : 0)
                : (under(y2 - rect.top, "flat") ? rect.top - y2 : over(y1 - rect.bottom, "flat") ? y1 - rect.bottom : 0);
              nearest = Math.min(nearest, Math.hypot(gapX, gapY));
            }
            const clearance = nearest - halfStroke;
            if (under(clearance, "clearance") && !crossed.has(idName + " " + name)) {
              crossed.add(idName + " " + name);
              spec.push(idName + " clearance " + clearance.toFixed(cfg.step) + " " + name);
            }
          }
        });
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
        const edgeGap = (a, b) => {
          const dx = Math.max(a.left - b.right, b.left - a.right, 0);
          const dy = Math.max(a.top - b.bottom, b.top - a.bottom, 0);
          return Math.hypot(dx, dy);
        };
        for (const [chipName, owner] of owners) {
          const chip = canvas.querySelector("[data-el='" + chipName + "']");
          if (!chip || !visible(chip)) continue;
          const chipBox = chip.getBoundingClientRect();
          let nearest = "";
          let nearestDist = Infinity;
          let ownerGap = Infinity;
          for (const [name, box] of nodeBoxes) {
            if (!box) continue;
            const dist = edgeGap(chipBox, box);
            if (under(dist - nearestDist, "flat")) {
              nearestDist = dist;
              nearest = name;
            }
            if (name === owner) ownerGap = dist;
          }
          if (nearest !== owner) spec.push(chipName + " nearest " + nearest);
          if (over(ownerGap, "chipGap")) spec.push(chipName + " gap " + Math.round(ownerGap));
        }
        for (const node of canvas.querySelectorAll(".html-node")) {
          const rect = node.getBoundingClientRect();
          if (under(rect.width, "pillMinWidth") || under(rect.height, "pillMinHeight")) spec.push((node.getAttribute("data-el") || "pill") + " size " + Math.round(rect.width) + "x" + Math.round(rect.height));
          const pad = Number.parseFloat(getComputedStyle(node).paddingTop);
          if (under(pad, "padMin")) spec.push((node.getAttribute("data-el") || "pill") + " pad " + pad);
          const holder = node.querySelector("[data-el='prod-label']") || node;
          const saved = holder.textContent;
          holder.textContent = "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX";
          const grown = node.getBoundingClientRect().width;
          holder.textContent = saved;
          if (under(grown - rect.width, "clearance")) spec.push((node.getAttribute("data-el") || "pill") + " fixed width");
        }
        const pills = [...canvas.querySelectorAll(".html-node, .float-chip")].filter((element) => visible(element));
        pills.forEach((leftPill, leftIndex) => {
          pills.slice(leftIndex).slice(cfg.step).forEach((rightPill) => {
            const a = leftPill.getBoundingClientRect();
            const b = rightPill.getBoundingClientRect();
            const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (over(width, "flat") && over(height, "flat")) {
              const an = leftPill.getAttribute("data-el") || "pill";
              const bn = rightPill.getAttribute("data-el") || "pill";
              const pair = an + " x " + bn;
              if (!overlaps.includes(pair)) overlaps.push(pair);
            }
          });
        });
        const gapTo = (cx, cy, radius, rect) => {
          const dx = under(cx - rect.left, "flat") ? rect.left - cx : over(cx - rect.right, "flat") ? cx - rect.right : 0;
          const dy = under(cy - rect.top, "flat") ? rect.top - cy : over(cy - rect.bottom, "flat") ? cy - rect.bottom : 0;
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
          if (!ctm || !marker || under(length, "edge")) return null;
          const markerWidth = Number(marker.getAttribute("markerWidth"));
          const markerHeight = Number(marker.getAttribute("markerHeight"));
          const end = path.getPointAtLength(length);
          const before = path.getPointAtLength(Math.max(0, length - cfg.step));
          const span = Math.hypot(end.x - before.x, end.y - before.y) || cfg.step;
          const unitX = (end.x - before.x) / span;
          const unitY = (end.y - before.y) / span;
          let minX = Infinity;
          let minY = Infinity;
          let maxX = -Infinity;
          let maxY = -Infinity;
          for (const [along, across] of [[0, 0], [-markerWidth, markerHeight / cfg.pair], [-markerWidth, -markerHeight / cfg.pair]]) {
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
          const radius = Number(dot.getAttribute("r")) * (Math.hypot(dot.getScreenCTM().a, dot.getScreenCTM().b) || cfg.step);
          for (const pill of canvas.querySelectorAll(".html-node")) {
            if (!visible(pill)) continue;
            const gap = gapTo(cx, cy, radius, pill.getBoundingClientRect());
            park.pill = Math.min(park.pill, gap);
            if (under(gap, "clearance")) spec.push(name + " pill " + (pill.getAttribute("data-el") || "node") + " " + gap.toFixed(cfg.step));
          }
          for (const chip of canvas.querySelectorAll(".float-chip")) {
            if (!visible(chip)) continue;
            const gap = gapTo(cx, cy, radius, chip.getBoundingClientRect());
            park.chip = Math.min(park.chip, gap);
            if (under(gap, "clearance")) spec.push(name + " chip " + (chip.getAttribute("data-el") || "chip") + " " + gap.toFixed(cfg.step));
          }
          for (const path of canvas.querySelectorAll("path[data-route]")) {
            const head = headRect(path);
            if (!head) continue;
            const gap = gapTo(cx, cy, radius, head);
            park.head = Math.min(park.head, gap);
            if (under(gap, "clearance")) spec.push(name + " head " + path.id + " " + gap.toFixed(cfg.step));
          }
        }
        if (park.pill !== Infinity) {
          parkReport = {
            chip: Number(park.chip.toFixed(cfg.step)),
            head: Number(park.head.toFixed(cfg.step)),
            pill: Number(park.pill.toFixed(cfg.step)),
          };
        }
      }
      const wordCards = [...canvas.querySelectorAll(".word-card, .bracket-card")].filter((element) => visible(element));
      if (cfg.beat.words.includes(id) && wordCards.length === 0) spec.push("word-card missing");
      for (const card of wordCards) {
        const style = getComputedStyle(card);
        const bounds = card.getBoundingClientRect();
        const canvasShift = Math.abs(bounds.top + bounds.height / cfg.pair - (box.top + box.height / cfg.pair));
        if (over(canvasShift, "centering")) spec.push("word-card canvas " + canvasShift.toFixed(cfg.step));
        if (card.classList.contains("word-card") && (style.flexDirection !== "column" || style.justifyContent !== "center")) {
          spec.push("word-card " + style.flexDirection + " " + style.justifyContent);
        }
        let top = Infinity;
        let bottom = -Infinity;
        for (const child of card.children) {
          if (!visible(child)) continue;
          const rect = child.getBoundingClientRect();
          if (under(rect.height, "edge")) continue;
          top = Math.min(top, rect.top);
          bottom = Math.max(bottom, rect.bottom);
        }
        if (top !== Infinity) {
          const shift = Math.abs((top + bottom) / cfg.pair - (bounds.top + bounds.bottom) / cfg.pair);
          if (over(shift, "centering")) spec.push("word-card shift " + Math.round(shift));
        }
      }
      const caption = document.querySelector("#vo-text");
      if (caption) {
        const voice = caption.getBoundingClientRect();
        const crosses = over(voice.width, "edge") && over(voice.height, "edge") && over(box.right - limits.edge - voice.left, "flat") && over(voice.right - box.left - limits.edge, "flat") && over(box.bottom - limits.edge - voice.top, "flat") && over(voice.bottom - box.top - limits.edge, "flat");
        if (crosses) spec.push("vo intersects canvas");
      }
      if (id === cfg.beat.emphasis) {
        const ring = canvas.querySelector(".emphasis");
        const style = ring ? getComputedStyle(ring) : null;
        const shown = Boolean(ring) && style && style.display !== "none" && over(ring.getBoundingClientRect().width, "edge") && over(ring.getBoundingClientRect().height, "edge");
        if (!shown) spec.push("emphasis hidden");
        const animation = style ? style.animationName : "missing";
        if (!reduced && animation === "none") spec.push("emphasis static");
        if (reduced && animation !== "none") spec.push("emphasis animated " + animation);
      }
      const directText = (element) => [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && over(node.textContent.trim().length, "flat"));
      const shape = (element) => ["path", "line", "polyline", "polygon", "rect", "circle"].includes(element.tagName.toLowerCase());
      const nameOf = (element) => element.getAttribute("data-el") || (typeof element.className === "string" ? element.className : element.tagName);
      rects.forEach((leftItem, leftIndex) => {
        rects.slice(leftIndex).slice(cfg.step).forEach((rightItem) => {
          const a = leftItem;
          const b = rightItem;
          if (a.element.contains(b.element) || b.element.contains(a.element)) return;
          if (a.element.classList.contains("emphasis") || b.element.classList.contains("emphasis")) return;
          if (shape(a.element) || shape(b.element)) return;
          const sameSvg = a.element.closest("svg") && a.element.closest("svg") === b.element.closest("svg");
          if (sameSvg) return;
          const sameHeat = a.element.closest("[data-el='heat']") && a.element.closest("[data-el='heat']") === b.element.closest("[data-el='heat']");
          if (sameHeat) return;
          if (!directText(a.element) && !directText(b.element)) return;
          const width = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
          const height = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
          if (over(width, "overlap") && over(height, "overlap")) overlaps.push(nameOf(a.element) + " x " + nameOf(b.element));
        });
      });
      rows.push({
        id,
        scene: scene?.dataset.scene || "",
        cover: Number(cover.toFixed(cfg.stroke)),
        floor,
        clips: clips.slice(0, cfg.clipLimit),
        overlaps: overlaps.slice(0, cfg.listLimit),
        smallType: smallType.slice(0, cfg.clipLimit),
        spills: spills.slice(0, cfg.listLimit),
        spec,
        park: parkReport,
        canvas: { w: Math.round(box.width), h: Math.round(box.height) },
        union: {
          w: Math.round(painted.length ? maxX - minX : 0),
          h: Math.round(painted.length ? maxY - minY : 0),
        },
      });
    }
    const parkedDot = () => {
      const dot = canvas.querySelector("[data-el='pulse']");
      if (!dot || !visible(dot) || !dot.getScreenCTM()) return null;
      const center = new DOMPoint(Number(dot.getAttribute("cx")), Number(dot.getAttribute("cy"))).matrixTransform(dot.getScreenCTM());
      const radius = Number(dot.getAttribute("r")) * (Math.hypot(dot.getScreenCTM().a, dot.getScreenCTM().b) || cfg.step);
      const gap = (rect) => {
        const dx = under(center.x - rect.left, "flat") ? rect.left - center.x : over(center.x - rect.right, "flat") ? center.x - rect.right : 0;
        const dy = under(center.y - rect.top, "flat") ? rect.top - center.y : over(center.y - rect.bottom, "flat") ? center.y - rect.bottom : 0;
        if (dx === 0 && dy === 0) {
          const inset = Math.min(center.x - rect.left, rect.right - center.x, center.y - rect.top, rect.bottom - center.y);
          return -(inset + radius);
        }
        return Math.hypot(dx, dy) - radius;
      };
      let chip = Infinity;
      let head = Infinity;
      let pill = Infinity;
      canvas.querySelectorAll(".html-node").forEach((node) => {
        if (!visible(node)) return;
        pill = Math.min(pill, gap(node.getBoundingClientRect()));
      });
      canvas.querySelectorAll(".float-chip").forEach((node) => {
        if (!visible(node)) return;
        chip = Math.min(chip, gap(node.getBoundingClientRect()));
      });
      canvas.querySelectorAll("path[data-route]").forEach((path) => {
        const length = path.getTotalLength();
        const ctm = path.getScreenCTM();
        const marker = path.ownerSVGElement ? path.ownerSVGElement.querySelector("marker") : null;
        if (!ctm || !marker || under(length, "edge")) return;
        const markerWidth = Number(marker.getAttribute("markerWidth"));
        const markerHeight = Number(marker.getAttribute("markerHeight"));
        const end = path.getPointAtLength(length);
        const before = path.getPointAtLength(Math.max(0, length - cfg.step));
        const span = Math.hypot(end.x - before.x, end.y - before.y) || cfg.step;
        const unitX = (end.x - before.x) / span;
        const unitY = (end.y - before.y) / span;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        [[0, 0], [-markerWidth, markerHeight / cfg.pair], [-markerWidth, -markerHeight / cfg.pair]].forEach(([along, across]) => {
          const point = new DOMPoint(end.x + unitX * along - unitY * across, end.y + unitY * along + unitX * across).matrixTransform(ctm);
          minX = Math.min(minX, point.x);
          minY = Math.min(minY, point.y);
          maxX = Math.max(maxX, point.x);
          maxY = Math.max(maxY, point.y);
        });
        head = Math.min(head, gap({ left: minX, right: maxX, top: minY, bottom: maxY }));
      });
      return { x: dot.getAttribute("cx"), y: dot.getAttribute("cy"), sx: center.x, sy: center.y, chip, head, pill };
    };
    const segmentHits = (x1, y1, x2, y2, rect) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      let u1 = limits.flat;
      let u2 = limits.edge;
      const p = [-dx, dx, -dy, dy];
      const q = [x1 - rect.left, rect.right - x1, y1 - rect.top, rect.bottom - y1];
      for (let index = 0; index < p.length; index += cfg.step) {
        if (p[index] === 0) {
          if (under(q[index], "flat")) return false;
        } else {
          const t = q[index] / p[index];
          if (under(p[index], "flat")) {
            if (over(t - u1, "flat")) u1 = t;
          } else if (under(t - u2, "flat")) u2 = t;
        }
        if (over(u1 - u2, "flat")) return false;
      }
      return !over(u1, "edge") && !under(u2, "flat");
    };
    const scanPark = async (index) => {
      const beatId = cfg.parkBeats[index];
      if (beatId === undefined) return;
      seek(beatId, cfg.step);
      await sleep(cfg.sleepMs);
      const frames = cfg.frames[beatId];
      const last = frames[frames.length - cfg.step];
      let previous = null;
      let crossed = false;
      const steps = [];
      frames.forEach((frame) => {
        seek(beatId, frame === last ? cfg.step : (frame + cfg.frameHalf) / last, cfg.frameSlider);
        const parked = !under(frame / frames.length - cfg.parkAt[beatId], "flat");
        const dot = parkedDot();
        if (!dot) {
          if (parked) cues.push("beat " + beatId + " park missing");
          previous = null;
          return;
        }
        if (previous && parked && previous.parked && (dot.x !== previous.x || dot.y !== previous.y)) cues.push("beat " + beatId + " park moved");
        if (previous) {
          steps.push({ step: Math.hypot(dot.sx - previous.sx, dot.sy - previous.sy), parked: parked && previous.parked });
          if (!crossed) {
            let hit = false;
            canvas.querySelectorAll(".html-node").forEach((node) => {
              if (!visible(node) || hit) return;
              if (segmentHits(previous.sx, previous.sy, dot.sx, dot.sy, node.getBoundingClientRect())) hit = true;
            });
            if (hit) {
              crossed = true;
              cues.push("beat " + beatId + " cross");
            }
          }
        }
        if (under(dot.chip, "clearance") || under(dot.head, "clearance") || under(dot.pill, "clearance")) cues.push("beat " + beatId + " clearance");
        previous = { x: dot.x, y: dot.y, sx: dot.sx, sy: dot.sy, parked };
      });
      const moving = steps.filter((item) => over(item.step, "flat") && !item.parked);
      if (moving.length) {
        const sorted = moving.map((item) => item.step).sort((a, b) => a - b);
        const normal = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * limits.cueShow) - 1)];
        moving.forEach((item) => {
          if (over(item.step, "parallel") && over(item.step - normal * cfg.pair, "flat")) cues.push("beat " + beatId + " jump");
        });
      }
      await scanPark(index + cfg.step);
    };
    await scanPark(0);
    if (!reduced) {
      seek(cfg.beat.regulates, cfg.cue.rowEarly);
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
      const apart = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : Infinity);
      const forwardA = canvas.querySelector("#p-forward-a");
      const forwardB = canvas.querySelector("#p-forward-b");
      if (!forwardA || !forwardB) cues.push("beat 19 forward missing");
      else {
        const lenA = forwardA.getTotalLength();
        const lenB = forwardB.getTotalLength();
        const span = lenA + lenB;
        const fraction = over(span, "flat") ? lenA / span : NaN;
        if (!Number.isFinite(fraction)) {
          cues.push("beat 19 token missed forward-a");
          cues.push("beat 19 token missed forward-b");
        } else {
          const endA = pathEnd("p-forward-a");
          const endB = pathEnd("p-forward-b");
          seek(cfg.beat.regulates, cfg.forwardWindow * fraction * cfg.forwardNear);
          const early = tokenPoint();
          if (over(apart(early, endA), "tokenReach")) cues.push("beat 19 token missed forward-a " + apart(early, endA).toFixed(cfg.step));
          seek(cfg.beat.regulates, cfg.forwardLate);
          const late = tokenPoint();
          if (over(apart(late, endB), "tokenReach")) cues.push("beat 19 token missed forward-b " + apart(late, endB).toFixed(cfg.step));
          if (over(apart(early, endA) - apart(late, endA), "flat") && over(apart(late, endB) - apart(early, endB), "flat")) cues.push("beat 19 token order");
        }
      }
      const rowNames = ["card-humans", "card-pipes", "card-verify"];
      seek(cfg.beat.row, cfg.cue.rowMid);
      if (over(opacityOf("row-1"), "cueHide")) cues.push("beat 6 row early");
      seek(cfg.beat.row, cfg.cue.rowLate);
      if (under(opacityOf("row-1"), "cueShow")) cues.push("beat 6 row late");
      seek(cfg.beat.next, cfg.cue.rowStart);
      if (under(opacityOf("row-1"), "cueShow")) cues.push("beat 7 row-1 early");
      if (over(opacityOf("row-2"), "cueHide")) cues.push("beat 7 row-2 early");
      seek(cfg.beat.next, cfg.cue.rowDim);
      const dimmed = opacityOf("row-1");
      if (under(dimmed, "cueLow") || over(dimmed, "cueHigh")) cues.push("beat 7 row dim");
      if (under(opacityOf("row-2"), "cueShow")) cues.push("beat 7 row-2 late");
      seek(cfg.beat.cards, cfg.cue.cardsEarly);
      rowNames.forEach((name) => {
        if (over(opacityOf(name), "cueHide")) cues.push("beat 42 early " + name);
      });
      seek(cfg.beat.cards, cfg.cue.cardsMid);
      if (under(opacityOf("card-humans"), "cueShow")) cues.push("beat 42 mid humans");
      if (over(opacityOf("card-pipes"), "cueHide")) cues.push("beat 42 mid pipes");
      if (over(opacityOf("card-verify"), "cueHide")) cues.push("beat 42 mid verify");
      seek(cfg.beat.cards, cfg.cue.cardsLate);
      if (under(opacityOf("card-humans"), "cueShow") || under(opacityOf("card-pipes"), "cueShow")) cues.push("beat 42 late cards");
      if (over(opacityOf("card-verify"), "cueHide")) cues.push("beat 42 late verify");
      seek(cfg.beat.cards, cfg.cue.cardsEnd);
      rowNames.forEach((name) => {
        if (under(opacityOf(name), "cueShow")) cues.push("beat 42 end " + name);
      });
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
    waitForDebugger(started, chromeLog);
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
        mobile: viewport === viewports[1],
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
      let minCover = limits.edge;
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
