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

function approxEqual(actual, expected, eps, label) {
  if (!(Math.abs(actual - expected) <= eps)) {
    fail(`${label}: got ${actual}, expected ${expected} ± ${eps}`);
  }
}

function parseColor(input) {
  if (typeof input !== "string") return null;
  const hex = input.trim().toLowerCase();
  if (hex === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const short = /^#([0-9a-f]{3})$/i.exec(hex);
  if (short) {
    const s = short[1];
    return {
      r: parseInt(s[0] + s[0], 16),
      g: parseInt(s[1] + s[1], 16),
      b: parseInt(s[2] + s[2], 16),
      a: 255,
    };
  }
  const full = /^#([0-9a-f]{6})$/i.exec(hex);
  if (full) {
    const h = full[1];
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 255,
    };
  }
  const rgba = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(
    hex,
  );
  if (rgba) {
    return {
      r: Math.round(Number(rgba[1])),
      g: Math.round(Number(rgba[2])),
      b: Math.round(Number(rgba[3])),
      a: Math.round(Number(rgba[4] ?? 1) * 255),
    };
  }
  return null;
}

function ensureImageDataShim() {
  if (typeof globalThis.ImageData === "function") return;
  function FakeImageData(dataOrW, heightOrH, maybeH) {
    const width = typeof dataOrW === "number" ? dataOrW : heightOrH;
    const height = typeof dataOrW === "number" ? heightOrH : maybeH;
    const data =
      typeof dataOrW === "number"
        ? new Uint8ClampedArray(width * height * 4)
        : dataOrW;
    Object.defineProperties(this, {
      width: { value: width, enumerable: true },
      height: { value: height, enumerable: true },
      data: { value: data, enumerable: true },
    });
  }
  globalThis.ImageData = FakeImageData;
}

class FakeHTMLElement {}
class FakeHTMLCanvasElement extends FakeHTMLElement {}
class FakeCanvasRenderingContext2D {}

function makeRecordingCanvas(width = 0, height = 0) {
  const el = {
    width,
    height,
    nodeType: 1,
  };
  Object.setPrototypeOf(el, FakeHTMLCanvasElement.prototype);
  let data = new Uint8ClampedArray(Math.max(0, width * height * 4));
  const syncSize = () => {
    const need = Math.max(0, el.width * el.height * 4);
    if (data.length !== need) data = new Uint8ClampedArray(need);
  };
  const putPx = (x, y, c) => {
    if (!c || c.a === 0) return;
    if (x < 0 || y < 0 || x >= el.width || y >= el.height) return;
    const i = (y * el.width + x) * 4;
    if (c.a >= 255) {
      data[i] = c.r;
      data[i + 1] = c.g;
      data[i + 2] = c.b;
      data[i + 3] = 255;
      return;
    }
    const a = c.a / 255;
    data[i] = Math.round(c.r * a + data[i] * (1 - a));
    data[i + 1] = Math.round(c.g * a + data[i + 1] * (1 - a));
    data[i + 2] = Math.round(c.b * a + data[i + 2] * (1 - a));
    data[i + 3] = Math.max(data[i + 3], c.a);
  };
  const fillRectPx = (x, y, w, h, c) => {
    if (!c || c.a === 0 || w <= 0 || h <= 0) return;
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(el.width, Math.ceil(x + w));
    const y1 = Math.min(el.height, Math.ceil(y + h));
    for (let yy = y0; yy < y1; yy += 1) {
      for (let xx = x0; xx < x1; xx += 1) putPx(xx, yy, c);
    }
  };
  const strokeRectPx = (x, y, w, h, c, lineWidth) => {
    const lw = Math.max(1, Math.round(lineWidth || 1));
    fillRectPx(x, y, w, lw, c);
    fillRectPx(x, y + h - lw, w, lw, c);
    fillRectPx(x, y, lw, h, c);
    fillRectPx(x + w - lw, y, lw, h, c);
  };

  const state = {
    fillStyle: "#000000",
    strokeStyle: "#000000",
    font: "10px sans-serif",
    lineWidth: 1,
    globalAlpha: 1,
    textAlign: "left",
    textBaseline: "alphabetic",
    lineJoin: "miter",
    imageSmoothingEnabled: false,
  };
  const stack = [];
  let tx = 0;
  let ty = 0;
  let path = [];
  let pathStart = null;
  const transforms = [{ tx: 0, ty: 0 }];
  const metrics = {
    landmarkFonts: [],
    strokeStyles: [],
    strokeRectStyles: [],
    strokeCalls: 0,
    strokeRectCalls: 0,
  };

  const applyAlpha = (c) => {
    if (!c) return null;
    return {
      r: c.r,
      g: c.g,
      b: c.b,
      a: Math.round(c.a * Math.max(0, Math.min(1, state.globalAlpha))),
    };
  };

  const ctx = {
    canvas: el,
    get fillStyle() {
      return state.fillStyle;
    },
    set fillStyle(v) {
      state.fillStyle = v;
    },
    get strokeStyle() {
      return state.strokeStyle;
    },
    set strokeStyle(v) {
      state.strokeStyle = v;
    },
    get font() {
      return state.font;
    },
    set font(v) {
      state.font = v;
    },
    get lineWidth() {
      return state.lineWidth;
    },
    set lineWidth(v) {
      state.lineWidth = v;
    },
    get globalAlpha() {
      return state.globalAlpha;
    },
    set globalAlpha(v) {
      state.globalAlpha = v;
    },
    get textAlign() {
      return state.textAlign;
    },
    set textAlign(v) {
      state.textAlign = v;
    },
    get textBaseline() {
      return state.textBaseline;
    },
    set textBaseline(v) {
      state.textBaseline = v;
    },
    get lineJoin() {
      return state.lineJoin;
    },
    set lineJoin(v) {
      state.lineJoin = v;
    },
    get imageSmoothingEnabled() {
      return state.imageSmoothingEnabled;
    },
    set imageSmoothingEnabled(v) {
      state.imageSmoothingEnabled = v;
    },
    save() {
      stack.push({
        ...state,
        tx,
        ty,
      });
      transforms.push({ tx, ty });
    },
    restore() {
      const prev = stack.pop();
      if (!prev) return;
      Object.assign(state, prev);
      tx = prev.tx;
      ty = prev.ty;
      transforms.pop();
    },
    translate(x, y) {
      tx += x;
      ty += y;
    },
    rotate() {},
    setTransform() {
      tx = 0;
      ty = 0;
    },
    beginPath() {
      path = [];
      pathStart = null;
    },
    closePath() {
      if (pathStart) path.push(pathStart);
    },
    moveTo(x, y) {
      pathStart = [x + tx, y + ty];
      path.push(pathStart);
    },
    lineTo(x, y) {
      path.push([x + tx, y + ty]);
    },
    quadraticCurveTo(_cpx, _cpy, x, y) {
      path.push([x + tx, y + ty]);
    },
    arc(cx, cy, r) {
      const steps = Math.max(8, Math.ceil(r * 4));
      for (let i = 0; i <= steps; i += 1) {
        const a = (i / steps) * Math.PI * 2;
        path.push([cx + tx + Math.cos(a) * r, cy + ty + Math.sin(a) * r]);
      }
    },
    ellipse(cx, cy, rx, ry) {
      const steps = Math.max(12, Math.ceil((rx + ry) * 2));
      for (let i = 0; i <= steps; i += 1) {
        const a = (i / steps) * Math.PI * 2;
        path.push([cx + tx + Math.cos(a) * rx, cy + ty + Math.sin(a) * ry]);
      }
    },
    fill() {
      const c = applyAlpha(parseColor(state.fillStyle));
      if (!c || path.length < 3) return;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const [x, y] of path) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
      for (let y = Math.floor(minY); y <= Math.ceil(maxY); y += 1) {
        const xs = [];
        for (let i = 0; i < path.length; i += 1) {
          const a = path[i];
          const b = path[(i + 1) % path.length];
          if (!a || !b) continue;
          const [xa, ya] = a;
          const [xb, yb] = b;
          const yc = y + 0.5;
          if ((ya <= yc && yb > yc) || (yb <= yc && ya > yc)) {
            xs.push(xa + ((yc - ya) / (yb - ya)) * (xb - xa));
          }
        }
        xs.sort((l, r) => l - r);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          fillRectPx(xs[i], y, xs[i + 1] - xs[i], 1, c);
        }
      }
    },
    stroke() {
      metrics.strokeCalls += 1;
      metrics.strokeStyles.push(String(state.strokeStyle));
      const c = applyAlpha(parseColor(state.strokeStyle));
      if (!c || path.length < 2) return;
      const lw = Math.max(1, Math.round(state.lineWidth || 1));
      for (let i = 0; i + 1 < path.length; i += 1) {
        const [x0, y0] = path[i];
        const [x1, y1] = path[i + 1];
        let ax = Math.round(x0);
        let ay = Math.round(y0);
        const bx = Math.round(x1);
        const by = Math.round(y1);
        const dx = Math.abs(bx - ax);
        const dy = -Math.abs(by - ay);
        const sx = ax < bx ? 1 : -1;
        const sy = ay < by ? 1 : -1;
        let err = dx + dy;
        for (;;) {
          fillRectPx(ax - Math.floor(lw / 2), ay - Math.floor(lw / 2), lw, lw, c);
          if (ax === bx && ay === by) break;
          const e2 = 2 * err;
          if (e2 >= dy) {
            err += dy;
            ax += sx;
          }
          if (e2 <= dx) {
            err += dx;
            ay += sy;
          }
        }
      }
    },
    fillRect(x, y, w, h) {
      syncSize();
      fillRectPx(x + tx, y + ty, w, h, applyAlpha(parseColor(state.fillStyle)));
    },
    strokeRect(x, y, w, h) {
      syncSize();
      metrics.strokeRectCalls += 1;
      metrics.strokeRectStyles.push(String(state.strokeStyle));
      strokeRectPx(
        x + tx,
        y + ty,
        w,
        h,
        applyAlpha(parseColor(state.strokeStyle)),
        state.lineWidth,
      );
    },
    fillText(text, x, y) {
      const fontPx = Number((/(\d+(?:\.\d+)?)px/.exec(state.font) || [])[1] || 0);
      if (/GATE|DONNER|BRIDGE|SUMMIT/i.test(String(text))) {
        metrics.landmarkFonts.push(fontPx);
      }
      const c = applyAlpha(parseColor(state.fillStyle));
      if (!c || fontPx <= 0) return;
      const w = Math.max(4, Math.round(String(text).length * fontPx * 0.55));
      const h = Math.max(2, Math.round(fontPx * 0.7));
      fillRectPx(x + tx - (state.textAlign === "center" ? w / 2 : 0), y + ty - h, w, h, c);
    },
    strokeText(text, x, y) {
      const fontPx = Number((/(\d+(?:\.\d+)?)px/.exec(state.font) || [])[1] || 0);
      if (/GATE|DONNER|BRIDGE|SUMMIT/i.test(String(text))) {
        metrics.landmarkFonts.push(fontPx);
      }
      metrics.strokeCalls += 1;
      metrics.strokeStyles.push(String(state.strokeStyle));
      const c = applyAlpha(parseColor(state.strokeStyle));
      if (!c || fontPx <= 0) return;
      const w = Math.max(4, Math.round(String(text).length * fontPx * 0.55));
      const h = Math.max(2, Math.round(fontPx * 0.7));
      strokeRectPx(
        x + tx - (state.textAlign === "center" ? w / 2 : 0),
        y + ty - h,
        w,
        h,
        c,
        Math.max(1, Math.round(state.lineWidth || 1)),
      );
    },
    measureText(text) {
      const fontPx = Number((/(\d+(?:\.\d+)?)px/.exec(state.font) || [])[1] || 10);
      return {
        width: String(text).length * fontPx * 0.55,
        actualBoundingBoxAscent: fontPx * 0.7,
        actualBoundingBoxDescent: fontPx * 0.2,
      };
    },
    drawImage(image, dx, dy, dw, dh) {
      syncSize();
      if (!image || !image.__buf) return;
      const sw = image.width;
      const sh = image.height;
      const tw = dw == null ? sw : dw;
      const th = dh == null ? sh : dh;
      for (let y = 0; y < Math.floor(th); y += 1) {
        const sy = Math.min(sh - 1, Math.floor((y * sh) / th));
        for (let x = 0; x < Math.floor(tw); x += 1) {
          const sx = Math.min(sw - 1, Math.floor((x * sw) / tw));
          const si = (sy * sw + sx) * 4;
          const a = image.__buf[si + 3];
          if (!a) continue;
          putPx(Math.floor(dx + tx + x), Math.floor(dy + ty + y), {
            r: image.__buf[si],
            g: image.__buf[si + 1],
            b: image.__buf[si + 2],
            a,
          });
        }
      }
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    createImageData(w, h) {
      return new ImageData(w, h);
    },
    getImageData(x, y, w, h) {
      syncSize();
      const out = new ImageData(w, h);
      for (let row = 0; row < h; row += 1) {
        for (let col = 0; col < w; col += 1) {
          const sx = x + col;
          const sy = y + row;
          if (sx < 0 || sy < 0 || sx >= el.width || sy >= el.height) continue;
          const si = (sy * el.width + sx) * 4;
          const di = (row * w + col) * 4;
          out.data[di] = data[si];
          out.data[di + 1] = data[si + 1];
          out.data[di + 2] = data[si + 2];
          out.data[di + 3] = data[si + 3];
        }
      }
      return out;
    },
    putImageData(image, dx, dy) {
      syncSize();
      for (let row = 0; row < image.height; row += 1) {
        for (let col = 0; col < image.width; col += 1) {
          const si = (row * image.width + col) * 4;
          putPx(dx + col, dy + row, {
            r: image.data[si],
            g: image.data[si + 1],
            b: image.data[si + 2],
            a: image.data[si + 3],
          });
        }
      }
    },
    __metrics: metrics,
    __getData: () => {
      syncSize();
      return data;
    },
  };
  Object.setPrototypeOf(ctx, FakeCanvasRenderingContext2D.prototype);
  el.getContext = () => {
    syncSize();
    return ctx;
  };
  Object.defineProperty(el, "__buf", {
    configurable: true,
    get() {
      syncSize();
      return data;
    },
  });
  return el;
}

ensureImageDataShim();
globalThis.HTMLElement = FakeHTMLElement;
globalThis.HTMLCanvasElement = FakeHTMLCanvasElement;
globalThis.CanvasRenderingContext2D = FakeCanvasRenderingContext2D;
globalThis.document = {
  createElement(tag) {
    if (tag === "canvas") return makeRecordingCanvas(0, 0);
    const el = { nodeType: 1 };
    Object.setPrototypeOf(el, FakeHTMLElement.prototype);
    return el;
  },
  createTextNode(text) {
    return { nodeType: 3, textContent: String(text) };
  },
  getElementById() {
    return null;
  },
};
globalThis.window = globalThis;

const {
  BLINK_HZ,
  blinkOn,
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
  roadOutlineColor,
  INK,
  LIGHT_OUTLINE,
  S1,
  S2,
  TEAL,
  WHITE,
  YELLOW,
  PINK,
} = await import("../src/chopper-or-die/palette.ts");
const { VIEW_W, VIEW_H, ROAD_TOP, LANE_H } = await import(
  "../src/chopper-or-die/constants.ts"
);
const { STAGE_STATE_CROSSINGS, stageAt } = await import("../src/chopper-or-die/route.ts");
const { draw } = await import("../src/chopper-or-die/render.ts");
const { drawStageBackground, FRAME_PROPS } = await import(
  "../src/chopper-or-die/background.ts"
);
const { billboard } = await import("../src/chopper-or-die/scenery-props.ts");

if (BLINK_HZ > 3) fail(`BLINK_HZ ${BLINK_HZ} exceeds 3`);

function measuredBlinkHz() {
  const step = 0.00025;
  let rising = blinkOn(0) ? 1 : 0;
  for (let t = step; t < 1; t += step) {
    if (blinkOn(t) && !blinkOn(t - step)) rising += 1;
  }
  return rising;
}

const blinkHzMeasured = measuredBlinkHz();
if (blinkHzMeasured > 3) {
  fail(`blinkOn measures ${blinkHzMeasured} Hz, must be ≤ 3`);
}
if (blinkHzMeasured !== BLINK_HZ) {
  fail(`blinkOn measures ${blinkHzMeasured} Hz, expected ${BLINK_HZ}`);
}

approxEqual(GG_FULLY_VISIBLE_FRAC, fullyVisibleFraction(360), 0.001, "GG fully visible fraction");
approxEqual(GG_FULLY_VISIBLE_MI, 30 * GG_FULLY_VISIBLE_FRAC, 0.05, "GG fully visible miles");
approxEqual(TEAL_ON_WHITE_RATIO, contrastRatio(TEAL, WHITE), 0.02, "teal on white");
approxEqual(SNOW_ON_GRANITE_RATIO, contrastRatio(S2.snow, S2.granite), 0.02, "snow on granite");
if (STATE_CROSSING_S2 !== 0.94) fail(`STATE_CROSSING_S2 ${STATE_CROSSING_S2}`);
if (STAGE_STATE_CROSSINGS[2] !== 0.94) fail(`STAGE_STATE_CROSSINGS[2] must be 0.94`);

const outlineS1 = roadOutlineColor(1);
const outlineS2 = roadOutlineColor(2);
const outlineRatioS1 = contrastRatio(outlineS1, S1.road);
const outlineRatioS2 = contrastRatio(outlineS2, S2.road);
if (!Number.isFinite(outlineRatioS1) || !(outlineRatioS1 >= ROAD_OUTLINE_MIN_RATIO)) {
  fail(
    `Stage 1 road outline contrast ${outlineRatioS1} < ${ROAD_OUTLINE_MIN_RATIO} (color ${outlineS1})`,
  );
}
if (!Number.isFinite(outlineRatioS2) || !(outlineRatioS2 >= ROAD_OUTLINE_MIN_RATIO)) {
  fail(
    `Stage 2 road outline contrast ${outlineRatioS2} < ${ROAD_OUTLINE_MIN_RATIO} (color ${outlineS2})`,
  );
}
if (!outlineMeetsRoadRule(1)) {
  fail(`Stage 1 road outline contrast ${ROAD_OBJECT_CONTRAST.stage1Outline} < ${ROAD_OUTLINE_MIN_RATIO}`);
}
if (!outlineMeetsRoadRule(2)) {
  fail(`Stage 2 road outline contrast ${ROAD_OBJECT_CONTRAST.stage2Outline} < ${ROAD_OUTLINE_MIN_RATIO}`);
}
approxEqual(outlineRatioS1, contrastRatio(INK, S1.road), 0.01, "s1 outline color");
approxEqual(outlineRatioS2, contrastRatio(LIGHT_OUTLINE, S2.road), 0.01, "s2 outline color");
approxEqual(ROAD_OBJECT_CONTRAST.padS1, outlineRatioS1, 0.01, "pad s1 outline");
approxEqual(ROAD_OBJECT_CONTRAST.padS2, outlineRatioS2, 0.01, "pad s2 outline");
if (!(ROAD_OBJECT_CONTRAST.padS2 >= ROAD_OUTLINE_MIN_RATIO)) {
  fail(`Stage 2 gas pad outline contrast ${ROAD_OBJECT_CONTRAST.padS2} < ${ROAD_OUTLINE_MIN_RATIO}`);
}

const ROAD_OBJECTS = [
  "ramp",
  "pothole",
  "oil",
  "trash",
  "sheep",
  "deer",
  "rival",
  "pick",
  "gas",
  "slugger",
  "soda",
  "wrench",
  "pad",
];

const outlineMins = { stage1: {}, stage2: {} };
for (const kind of ROAD_OBJECTS) {
  outlineMins.stage1[kind] = Number(outlineRatioS1.toFixed(2));
  outlineMins.stage2[kind] = Number(outlineRatioS2.toFixed(2));
  if (!(outlineMins.stage1[kind] >= ROAD_OUTLINE_MIN_RATIO)) {
    fail(`Stage 1 ${kind} outline contrast ${outlineMins.stage1[kind]} < ${ROAD_OUTLINE_MIN_RATIO}`);
  }
  if (!(outlineMins.stage2[kind] >= ROAD_OUTLINE_MIN_RATIO)) {
    fail(`Stage 2 ${kind} outline contrast ${outlineMins.stage2[kind]} < ${ROAD_OUTLINE_MIN_RATIO}`);
  }
}

function blankGame(stageIndex, stageDistance) {
  const stage = stageAt(stageIndex);
  return {
    mode: "playing",
    score: 0,
    scoreCarry: 0,
    distance: stageDistance,
    stageDistance,
    stageIndex,
    fuelGal: 5,
    ridesTaken: 1,
    stageScore: 0,
    lowFuelWarned: false,
    sputterTimer: 0,
    outOfGasPending: false,
    sluggerSpawned: false,
    stationsVisited: [],
    speed: 7,
    baseSpeed: 7,
    minSpeed: 4.4,
    maxSpeed: 13.5,
    health: 4,
    maxHealth: 5,
    combo: 1,
    bestCombo: 1,
    comboTimer: 0,
    scrollX: 0,
    time: 0.25,
    shakeTime: 0,
    shakeMag: 0,
    spawnTimer: 1,
    trafficTimer: 1,
    stageMiles: stage.miles,
  };
}

function blankPlayer() {
  return {
    x: 210,
    y: ROAD_TOP + LANE_H * 2.2,
    z: 0,
    vz: 0,
    wheelie: false,
    wheelieAngle: 0,
    whipTimer: 0,
    trickTimer: 0,
    trickPose: "none",
    airTricks: 0,
    invulnTimer: 0,
    wipeoutTimer: 0,
    wobbleTimer: 0,
    boostTimer: 0,
    wheelSpin: 0,
    airHadTrick: false,
  };
}

function entity(type, x, y, extra = {}) {
  return {
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    rot: 0,
    bashed: false,
    hit: false,
    passing: type === "pass_car" || type === "pass_moto",
    variant: "muscle",
    color: PINK,
    whooshed: false,
    dodged: false,
    ...extra,
  };
}

function makeDrawState(stageIndex, stageDistance, entities = []) {
  return {
    game: blankGame(stageIndex, stageDistance),
    player: blankPlayer(),
    entities,
    warnings: [],
    particles: [],
    popups: [],
  };
}

function countColor(buf, w, h, hex, bandY0 = 0, bandY1 = h) {
  const want = parseColor(hex);
  if (!want) return 0;
  let n = 0;
  for (let y = bandY0; y < bandY1; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      if (buf[i + 3] < 200) continue;
      if (
        Math.abs(buf[i] - want.r) <= 2 &&
        Math.abs(buf[i + 1] - want.g) <= 2 &&
        Math.abs(buf[i + 2] - want.b) <= 2
      ) {
        n += 1;
      }
    }
  }
  return n;
}

function drawFrame(stageIndex, stageDistance, entities = []) {
  const canvas = makeRecordingCanvas(VIEW_W, VIEW_H);
  const ctx = canvas.getContext("2d");
  draw(ctx, makeDrawState(stageIndex, stageDistance, entities));
  return { canvas, ctx, metrics: ctx.__metrics, data: ctx.__getData() };
}

const labelFrame = drawFrame(0, 0);
const landmarkFont = Math.max(0, ...labelFrame.metrics.landmarkFonts);
if (!(landmarkFont > 0)) fail("Landmark label was not drawn by render path");
const cssScale = MOBILE_CANVAS_CSS_W / VIEW_W;
const labelCssCap = landmarkFont * cssScale;
if (labelCssCap + 0.05 < LANDMARK_LABEL_MIN_CSS_CAP_PX) {
  fail(
    `Landmark label CSS cap height ${labelCssCap.toFixed(2)} < ${LANDMARK_LABEL_MIN_CSS_CAP_PX} at 390 (fontPx=${landmarkFont})`,
  );
}
if (landmarkFont < LANDMARK_LABEL_FONT_PX) {
  fail(
    `Landmark label font ${landmarkFont}px is below LANDMARK_LABEL_FONT_PX ${LANDMARK_LABEL_FONT_PX}`,
  );
}

function drawFrameOffPlayer(stageIndex, stageDistance, entities = []) {
  const state = makeDrawState(stageIndex, stageDistance, entities);
  state.player.x = -400;
  state.player.y = -400;
  const canvas = makeRecordingCanvas(VIEW_W, VIEW_H);
  const ctx = canvas.getContext("2d");
  draw(ctx, state);
  return { canvas, ctx, metrics: ctx.__metrics, data: ctx.__getData() };
}

function assertOutlineStroke(stageIndex, type) {
  const stage = stageAt(stageIndex);
  const expected = roadOutlineColor(stage.id).toLowerCase();
  const y = ROAD_TOP + LANE_H * 1.5;
  const dist = stage.distanceUnits * 0.05;
  const baseline = drawFrameOffPlayer(stageIndex, dist, []);
  const withEntity = drawFrameOffPlayer(stageIndex, dist, [entity(type, 420, y)]);
  const styles = [
    ...withEntity.metrics.strokeStyles,
    ...withEntity.metrics.strokeRectStyles,
  ].map((s) => String(s).toLowerCase());
  if (withEntity.metrics.strokeCalls + withEntity.metrics.strokeRectCalls < 1) {
    fail(`Road object ${type} on stage ${stage.id} drew no outline strokes`);
  }
  if (!styles.some((s) => s === expected)) {
    fail(
      `Road object ${type} on stage ${stage.id} missing outline stroke color ${expected}, got ${styles.join(",") || "(none)"}`,
    );
  }
  const baseCount = countColor(
    baseline.data,
    VIEW_W,
    VIEW_H,
    expected,
    ROAD_TOP - 40,
    VIEW_H,
  );
  const withCount = countColor(
    withEntity.data,
    VIEW_W,
    VIEW_H,
    expected,
    ROAD_TOP - 40,
    VIEW_H,
  );
  if (withCount - baseCount < 8) {
    fail(
      `Road object ${type} on stage ${stage.id} outline pixels delta ${withCount - baseCount} < 8 for ${expected}`,
    );
  }
}

for (const type of [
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
]) {
  assertOutlineStroke(0, type);
  assertOutlineStroke(1, type);
}

{
  const stage = stageAt(1);
  const dist = stage.distanceUnits * 0.5;
  const { metrics, data } = drawFrame(1, dist);
  const expected = roadOutlineColor(2).toLowerCase();
  const styles = [...metrics.strokeStyles, ...metrics.strokeRectStyles].map((s) =>
    String(s).toLowerCase(),
  );
  if (!styles.some((s) => s === expected)) {
    fail(
      `Gas station pad on stage 2 missing outline stroke ${expected}, got ${styles.join(",") || "(none)"}`,
    );
  }
  const padPixels = countColor(data, VIEW_W, VIEW_H, expected, ROAD_TOP, ROAD_TOP + 40);
  if (padPixels < 20) {
    fail(`Gas station pad outline pixels ${padPixels} < 20 for ${expected}`);
  }
  const inkPosts = countColor(data, VIEW_W, VIEW_H, INK, ROAD_TOP - 70, ROAD_TOP + 2);
  if (inkPosts < 40) {
    fail(`Floating GAS sign posts missing (ink pixels ${inkPosts})`);
  }
}

function billboardSignature(stageId, progress) {
  const canvas = makeRecordingCanvas(VIEW_W, VIEW_H);
  const ctx = canvas.getContext("2d");
  drawStageBackground(ctx, stageId, progress, 0);
  const data = ctx.__getData();
  return {
    yellow: countColor(data, VIEW_W, VIEW_H, YELLOW, 120, 280),
    pink: countColor(data, VIEW_W, VIEW_H, PINK, 120, 280),
  };
}

const bb = billboard();
const bbCtx = bb.getContext("2d");
const bbData = bbCtx.getImageData(0, 0, bb.width, bb.height).data;
const bbYellow = countColor(bbData, bb.width, bb.height, YELLOW);
const bbPink = countColor(bbData, bb.width, bb.height, PINK);
if (bbYellow < 80) fail(`billboard() yellow face pixels ${bbYellow} < 80`);
if (bbPink < 10) fail(`billboard() pink letter pixels ${bbPink} < 10`);

const s1Bb = billboardSignature(1, 0.5);
const s2Bb = billboardSignature(2, 0.5);
if (s1Bb.pink < 20 || s1Bb.yellow < 200) {
  fail(
    `Stage 1 scenery missing CHOPPER OR DIE billboard (yellow=${s1Bb.yellow}, pink=${s1Bb.pink})`,
  );
}
if (s2Bb.pink < 20 || s2Bb.yellow < 200) {
  fail(
    `Stage 2 scenery missing CHOPPER OR DIE billboard (yellow=${s2Bb.yellow}, pink=${s2Bb.pink})`,
  );
}
function propListHasBb(list) {
  return list.some((slot) => slot[0] === "bb");
}
if (!propListHasBb(FRAME_PROPS.s1)) fail("Stage 1 FRAME_PROPS must include a billboard");
for (const [key, list] of Object.entries(FRAME_PROPS.s2)) {
  if (!propListHasBb(list)) fail(`Stage 2 FRAME_PROPS.${key} must include a billboard`);
}

console.log(
  JSON.stringify(
    {
      blinkHz: Number(blinkHzMeasured.toFixed(2)),
      roadOutlineS1: Number(outlineRatioS1.toFixed(2)),
      roadOutlineS2: Number(outlineRatioS2.toFixed(2)),
      labelCssCapAt390: Number(labelCssCap.toFixed(2)),
      labelFontPx: landmarkFont,
      ggFullyVisibleFrac: GG_FULLY_VISIBLE_FRAC,
      stateCrossingS2: STATE_CROSSING_S2,
      tealOnWhite: TEAL_ON_WHITE_RATIO,
      snowOnGranite: SNOW_ON_GRANITE_RATIO,
      outlineMins,
      padOutlineS1: Number(ROAD_OBJECT_CONTRAST.padS1.toFixed(2)),
      padOutlineS2: Number(ROAD_OBJECT_CONTRAST.padS2.toFixed(2)),
      billboardS1: s1Bb,
      billboardS2: s2Bb,
      root,
    },
    null,
    2,
  ),
);
console.log("check-chopper-phase2: ok");
