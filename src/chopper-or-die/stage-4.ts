import {
  ART_H,
  ART_HORIZON,
  ART_W,
  heroCenterX,
  INK,
  PAPER,
  PARALLAX,
  reducedMotion,
  scrollForParallaxBand,
  STATE_CROSSING_S4,
  WHITE,
} from "./palette";
export { STATE_CROSSING_S4 };
import {
  bayer,
  blit,
  disc,
  dither,
  hash,
  mk,
  mixDither,
  outline,
  propCanvas,
  pxl,
  rect,
  smooth,
  wrap,
  type PixelCanvas,
} from "./pixel";
import { billboard, milePost, sign } from "./scenery-props";

export const S4 = {
  skyDawnTop: "#f6b48a",
  skyDawnMid: "#f3d4b8",
  skyDawnLow: "#e8ebe8",
  skyTop: "#dce8f0",
  skyHigh: "#c8d8e4",
  skyMid: "#b4c8d4",
  skyLow: "#a8bcc8",
  skyHaze: "#e8ece8",
  skyGoldTop: "#e8a060",
  skyGoldMid: "#d8b898",
  skyGoldLow: "#c8c8b8",
  skyDuskTop: "#5a4a78",
  skyDuskMid: "#a87888",
  skyDuskLow: "#d8a888",
  salt: "#f4f1e8",
  saltMid: "#e8e4d8",
  saltShadow: "#d4d0c4",
  saltCrust: "#c8c4b8",
  lake: "#3fa7a0",
  lakeDeep: "#2a7a76",
  lakeFar: "#6bc4bc",
  lakeShine: "#8fd4cc",
  treeRed: "#e2573b",
  treeRedLight: "#f07858",
  treeRedDark: "#a83c28",
  treeBlue: "#2a6fdb",
  treeBlueLight: "#4a8ef0",
  treeBlueDark: "#1a4a9a",
  treeTeal: "#2a9a8a",
  treeTealLight: "#4abaaa",
  treeOrange: "#e89040",
  trunk: "#c8c4bc",
  trunkDark: "#8a8680",
  trunkLight: "#e0dcd4",
  wasatch: "#7a8a98",
  wasatchDark: "#5a6a78",
  wasatchSnow: "#f2f6fa",
  wasatchFar: "#9aa8b4",
  saltair: "#e8e0d0",
  saltairRoof: "#c45a3a",
  saltairDome: "#d8d0c0",
  saltairShadow: "#a89888",
  rail: "#6a6860",
  road: "#c8c4bc",
  fg: "#b8b4ac",
} as const;

export const TREE_W = 72;
export const TREE_H = 100;
export const SALTAIR_W = 110;
export const SALTAIR_H = 48;
export const WASATCH_W = 240;

const HORIZON = ART_HORIZON;
const CLOUD_LOOP = ART_W;

type LayerBuildOpts = { seal?: boolean; offOverride?: number };
type PropSlot = readonly [string, number];

function sealWrapEdges(canvas: PixelCanvas): void {
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return;
  const { width: w, height: h } = canvas;
  if (w < 2 || h < 1) return;
  const left = g.getImageData(0, 0, 1, h);
  g.putImageData(left, w - 1, 0);
}

function parallaxOffset(
  scroll: number,
  parallax: number,
  band: "far" | "mid" | "gameplay",
  loop: number,
): number {
  const s = scrollForParallaxBand(scroll, band);
  return wrap(Math.round((s * parallax) / 2), loop);
}

function layerOff(
  scroll: number,
  parallax: number,
  band: "far" | "mid" | "gameplay",
  loop: number,
  opts?: LayerBuildOpts,
): number {
  if (opts?.offOverride !== undefined) return Math.round(opts.offOverride);
  return parallaxOffset(scroll, parallax, band, loop);
}

function skyBands(
  g: CanvasRenderingContext2D,
  top: string,
  high: string,
  mid: string,
  low: string,
): void {
  rect(g, 0, 0, ART_W, 18, top);
  dither(g, 0, 18, ART_W, 8, top, high, 0, 1);
  rect(g, 0, 26, ART_W, 20, high);
  dither(g, 0, 46, ART_W, 8, high, mid, 0, 1);
  rect(g, 0, 54, ART_W, 28, mid);
  dither(g, 0, 82, ART_W, 8, mid, low, 0, 1);
  rect(g, 0, 90, ART_W, 42, low);
}

export function sky4(p: number, opts?: LayerBuildOpts): PixelCanvas {
  const [c, g] = mk();
  if (p < 0.1) {
    const w = smooth(0, 0.1, p);
    const pick = (a: string, b: string) => (w < 0.5 ? a : b);
    skyBands(
      g,
      pick(S4.skyDawnTop, S4.skyTop),
      pick(S4.skyDawnMid, S4.skyHigh),
      pick(S4.skyDawnLow, S4.skyMid),
      pick(S4.skyHaze, S4.skyLow),
    );
  } else if (p < 0.7) {
    skyBands(g, S4.skyTop, S4.skyHigh, S4.skyMid, S4.skyLow);
  } else if (p < 0.92) {
    const w = smooth(0.7, 0.92, p);
    const pick = (a: string, b: string) => (w < 0.5 ? a : b);
    skyBands(
      g,
      pick(S4.skyTop, S4.skyGoldTop),
      pick(S4.skyHigh, S4.skyGoldMid),
      pick(S4.skyMid, S4.skyGoldLow),
      pick(S4.skyLow, S4.saltMid),
    );
  } else {
    const w = smooth(0.92, 1, p);
    const pick = (a: string, b: string) => (w < 0.5 ? a : b);
    skyBands(
      g,
      pick(S4.skyGoldTop, S4.skyDuskTop),
      pick(S4.skyGoldMid, S4.skyDuskMid),
      pick(S4.skyGoldLow, S4.skyDuskLow),
      pick(S4.saltMid, S4.salt),
    );
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

export function sun4(p: number): PixelCanvas {
  const [c, g] = mk();
  if (p >= 0.92) {
    disc(g, 88, 108, 12, S4.skyGoldTop);
    dither(g, 70, 92, 36, 36, null, S4.skyGoldTop, 0, 0);
    return c;
  }
  const cx = Math.round(380 - smooth(0, 1, p) * 40);
  const cy = Math.round(28 + smooth(0, 0.7, p) * 18);
  const r = p < 0.1 ? 12 : 10;
  for (let y = -r - 6; y <= r + 6; y += 1) {
    for (let x = -r - 6; x <= r + 6; x += 1) {
      const d = Math.sqrt(x * x + y * y);
      if (
        d > r &&
        d <= r + 6 &&
        ((x + cx + y + cy) & 1) === 0 &&
        ((x + cx) & 1) === 0
      ) {
        pxl(g, cx + x, cy + y, p < 0.1 ? S4.skyDawnMid : S4.skyHaze);
      }
    }
  }
  disc(g, cx, cy, r, PAPER);
  return c;
}

export function clouds4(
  scroll: number,
  p: number,
  opts?: LayerBuildOpts,
): PixelCanvas {
  const [c, g] = mk();
  if (p >= 0.92) return c;
  const off = layerOff(scroll, PARALLAX.clouds, "far", CLOUD_LOOP, opts);
  const haze = p < 0.15 || (p > 0.35 && p < 0.85);
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    dither(g, x0 + 48, 22, 110, 4, null, S4.skyHaze, 0, haze ? 0.55 : 0.35, "x");
    dither(g, x0 + 200, 36, 80, 3, null, S4.skyHaze, 0.1, 0.5, "x");
    dither(g, x0 + 320, 18, 90, 3, null, WHITE, 0, 0.25, "x");
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function heatShimmer(g: CanvasRenderingContext2D, y0: number, h: number): void {
  if (reducedMotion()) return;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < ART_W; x += 1) {
      if (bayer(x, y0 + y) > 0.72) continue;
      if (hash(x * 0.37 + (y0 + y) * 1.1) < 0.88) continue;
      const srcY = y0 + y + ((x + y) % 3 === 0 ? -1 : 1);
      if (srcY < 0 || srcY >= ART_H) continue;
      pxl(g, x, y0 + y, S4.saltMid);
    }
  }
}

function saltPlain(off: number, lakeAmt: number, opts?: LayerBuildOpts): PixelCanvas {
  const [c, g] = mk();
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    const rip =
      2 *
      (0.5 +
        0.35 * Math.sin(u * 5 + 1) +
        0.2 * Math.sin(u * 11 + 2) +
        (hash(wrap(x + off, ART_W) * 0.9) - 0.5));
    const top = Math.round(118 + rip);
    for (let y = top; y < 132; y += 1) {
      const d = y - top;
      let col: string = S4.salt;
      if (d > 8) col = S4.saltMid;
      if (d > 12 && bayer(x, y) < 0.35) col = S4.saltCrust;
      if (hash(wrap(x + off, ART_W) * 2.1 + y) > 0.97) col = S4.saltShadow;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
  if (lakeAmt > 0.05) {
    const [lake, lg] = mk();
    for (let x = 0; x < ART_W; x += 1) {
      const u = (wrap(x + off * 0.7, ART_W) / ART_W) * Math.PI * 2;
      const top = Math.round(122 + 3 * Math.sin(u * 3 + 0.5));
      for (let y = top; y < 132; y += 1) {
        const shine =
          hash(wrap(x, ART_W) * 1.7 + y * 0.3) > 0.92
            ? S4.lakeShine
            : bayer(x, y) < 0.4
              ? S4.lakeFar
              : S4.lake;
        lg.fillStyle = shine;
        lg.fillRect(x, y, 1, 1);
      }
    }
    const mixed = mixDither(c, lake, lakeAmt);
    heatShimmer(mixed.getContext("2d")!, 116, 12);
    if (opts?.seal !== false) sealWrapEdges(mixed);
    return mixed;
  }
  heatShimmer(g, 114, 10);
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function wasatchMid(off: number, opts?: LayerBuildOpts): PixelCanvas {
  const [c, g] = mk();
  const tops: number[] = [];
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    const h =
      0.5 +
      0.32 * Math.sin(u + 0.4) +
      0.18 * Math.sin(u * 3 + 1.2) +
      0.1 * Math.sin(u * 7 + 0.6);
    tops.push(
      Math.round(96 - 28 * h + (hash(wrap(x + off, ART_W) * 0.8) - 0.5) * 2),
    );
  }
  tops[ART_W - 1] = tops[0]!;
  for (let x = 0; x < ART_W; x += 1) {
    const top = tops[x]!;
    const slope = tops[wrap(x + 2, ART_W)]! - tops[wrap(x - 2, ART_W)]!;
    const lit = slope <= 0;
    const snow =
      Math.max(0, (100 - top) * 0.35 + (hash(wrap(x, ART_W) * 0.5) - 0.5) * 2);
    for (let y = top; y < 132; y += 1) {
      const d = y - top;
      let col: string = lit ? S4.wasatch : S4.wasatchDark;
      if (d < snow) col = lit ? S4.wasatchSnow : S4.wasatchFar;
      else if (d < snow + 2 && bayer(x, y) < 0.45) col = S4.wasatchSnow;
      if (y > 124) col = S4.saltMid;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
  outline(c, S4.wasatchDark);
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

export function mid4(
  scroll: number,
  p: number,
  opts?: LayerBuildOpts,
): PixelCanvas {
  const off = layerOff(scroll, PARALLAX.mid, "mid", ART_W, opts);
  const lakeAmt = smooth(0.35, 0.55, p);
  let out = saltPlain(off, lakeAmt, { seal: false });
  const wasatchAmt = smooth(0.78, 0.92, p);
  if (wasatchAmt > 0) {
    out = mixDither(out, wasatchMid(off, { seal: false }), wasatchAmt);
  }
  if (opts?.seal !== false) sealWrapEdges(out);
  return out;
}

function sphere(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  light: string,
  base: string,
  dark: string,
): void {
  for (let y = -r; y <= r; y += 1) {
    for (let x = -r; x <= r; x += 1) {
      if (x * x + y * y > r * r) continue;
      const lit = x + y < -r * 0.15;
      const shade = x + y > r * 0.35;
      g.fillStyle = lit ? light : shade ? dark : base;
      g.fillRect(cx + x, cy + y, 1, 1);
    }
  }
}

export function treeOfUtah(): PixelCanvas {
  const [c, g] = mk(TREE_W + 2, TREE_H + 2);
  g.translate(1, 1);
  const cx = Math.floor(TREE_W / 2);
  rect(g, cx - 10, TREE_H - 8, 20, 8, S4.trunkDark);
  rect(g, cx - 8, TREE_H - 8, 16, 2, S4.trunk);
  rect(g, cx - 6, 38, 12, TREE_H - 46, S4.trunk);
  rect(g, cx - 6, 38, 3, TREE_H - 46, S4.trunkLight);
  rect(g, cx + 3, 38, 3, TREE_H - 46, S4.trunkDark);
  for (let y = 42; y < TREE_H - 10; y += 8) {
    rect(g, cx - 6, y, 12, 1, S4.trunkDark);
  }
  rect(g, cx - 8, 34, 16, 6, S4.trunk);
  rect(g, cx - 8, 34, 16, 1, S4.trunkLight);
  const pods: readonly (readonly [number, number, number, string, string, string])[] = [
    [cx - 18, 22, 11, S4.treeBlueLight, S4.treeBlue, S4.treeBlueDark],
    [cx + 18, 24, 10, S4.treeRedLight, S4.treeRed, S4.treeRedDark],
    [cx - 6, 12, 12, S4.treeTealLight, S4.treeTeal, S4.treeBlueDark],
    [cx + 10, 14, 11, S4.treeOrange, S4.treeRed, S4.treeRedDark],
    [cx - 14, 6, 9, S4.treeBlueLight, S4.treeBlue, S4.treeBlueDark],
    [cx + 4, 4, 10, S4.treeRedLight, S4.treeRed, S4.treeRedDark],
  ];
  for (const [sx, sy, r, light, base, dark] of pods) {
    sphere(g, sx, sy, r, light, base, dark);
  }
  rect(g, cx - 2, 28, 4, 8, S4.trunkDark);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return outline(c, S4.trunkDark);
}

export function saltairPavilion(): PixelCanvas {
  const [c, g] = mk(SALTAIR_W + 2, SALTAIR_H + 2);
  g.translate(1, 1);
  rect(g, 4, 28, SALTAIR_W - 8, 18, S4.saltair);
  rect(g, 4, 28, SALTAIR_W - 8, 2, S4.saltairDome);
  rect(g, 4, 44, SALTAIR_W - 8, 2, S4.saltairShadow);
  for (let x = 10; x < SALTAIR_W - 10; x += 10) {
    rect(g, x, 32, 3, 12, S4.saltairShadow);
    rect(g, x + 1, 33, 1, 10, WHITE);
  }
  const domes: readonly (readonly [number, number, number])[] = [
    [22, 18, 12],
    [55, 12, 16],
    [88, 18, 12],
  ];
  for (const [dx, dy, r] of domes) {
    for (let y = -r; y <= 0; y += 1) {
      const w = Math.floor(Math.sqrt(r * r - y * y + 0.5));
      rect(g, dx - w, dy + y, w * 2 + 1, 1, S4.saltairDome);
      if (y > -r + 2) {
        rect(g, dx - w, dy + y, 2, 1, WHITE);
        rect(g, dx + w - 1, dy + y, 2, 1, S4.saltairShadow);
      }
    }
    rect(g, dx - 2, dy - r - 4, 4, 5, S4.saltairRoof);
    disc(g, dx, dy - r - 5, 2, S4.saltairRoof);
  }
  rect(g, 48, 20, 14, 10, S4.saltairRoof);
  rect(g, 50, 22, 10, 6, S4.saltair);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return outline(c, S4.saltairShadow);
}

function wasatchSkyline(width = WASATCH_W): PixelCanvas {
  const [c, g] = mk(width, 56);
  for (let x = 0; x < width; x += 1) {
    const u = (x / width) * Math.PI * 2;
    const h = Math.round(
      18 +
        22 * (0.5 + 0.35 * Math.sin(u * 1.2) + 0.2 * Math.sin(u * 3.1 + 1)) +
        (hash(x * 1.3) - 0.5) * 3,
    );
    const top = 56 - h;
    for (let y = top; y < 56; y += 1) {
      const d = y - top;
      let col: string = S4.wasatch;
      if (d < 4) col = S4.wasatchSnow;
      else if (d < 7 && bayer(x, y) < 0.5) col = S4.wasatchSnow;
      else if (x % 17 < 2) col = S4.wasatchDark;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
  return outline(c, S4.wasatchDark);
}

function railPost(): PixelCanvas {
  return propCanvas(
    8,
    28,
    (g) => {
      rect(g, 3, 0, 2, 28, S4.rail);
      rect(g, 1, 4, 6, 2, S4.rail);
      rect(g, 1, 14, 6, 2, S4.rail);
      rect(g, 2, 0, 4, 2, S4.saltCrust);
    },
    INK,
  );
}

function saltMound(): PixelCanvas {
  return propCanvas(
    22,
    12,
    (g) => {
      for (let x = 0; x < 22; x += 1) {
        const h = Math.round(4 + 6 * Math.sin((x / 21) * Math.PI));
        rect(g, x, 12 - h, 1, h, S4.salt);
        if (x > 2 && x < 20) pxl(g, x, 12 - h, S4.saltMid);
      }
      dither(g, 2, 6, 18, 4, null, S4.saltCrust, 0.2, 0.7);
    },
    INK,
  );
}

let treeCache: PixelCanvas | null = null;
let saltairCache: PixelCanvas | null = null;
let wasatchCache: PixelCanvas | null = null;

function treeCached(): PixelCanvas {
  if (!treeCache) treeCache = treeOfUtah();
  return treeCache;
}

function saltairCached(): PixelCanvas {
  if (!saltairCache) saltairCache = saltairPavilion();
  return saltairCache;
}

function wasatchCached(): PixelCanvas {
  if (!wasatchCache) wasatchCache = wasatchSkyline();
  return wasatchCache;
}

function saltairCx(p: number): number {
  return 960 + SALTAIR_W - ((p - 0.55) / 0.4) * (960 + SALTAIR_W * 2);
}

function wasatchCx(p: number): number {
  return 960 + WASATCH_W - ((p - 0.82) / 0.16) * (960 + WASATCH_W * 2);
}

export function hero4(p: number): PixelCanvas {
  const [c, g] = mk();
  if (p >= 0.82) {
    const img = wasatchCached();
    blit(
      g,
      img,
      Math.round(wasatchCx(p) / 2 - img.width / 2),
      HORIZON - img.height + 4,
    );
  }
  if (p >= 0.55) {
    const img = saltairCached();
    blit(
      g,
      img,
      Math.round(saltairCx(p) / 2 - img.width / 2),
      HORIZON - img.height + 2,
    );
  }
  const treeWCanvas = TREE_W * 2;
  const cx = heroCenterX(treeWCanvas, p) / 2;
  const img = treeCached();
  blit(g, img, Math.round(cx - TREE_W / 2 - 1), HORIZON - TREE_H - 1);
  return c;
}

export const FRAME_PROPS_S4 = {
  p05: [
    ["ut", 40],
    ["rail", 120],
    ["bb", 220],
    ["mound", 320],
    ["rail", 420],
  ] as const,
  p25: [
    ["rail", 30],
    ["mound", 100],
    ["bb", 180],
    ["rail", 280],
    ["mound", 380],
    ["rail", 450],
  ] as const,
  p55: [
    ["rail", 20],
    ["bb", 90],
    ["mound", 200],
    ["rail", 310],
    ["mound", 400],
  ] as const,
  p80: [
    ["rail", 50],
    ["bb", 140],
    ["mound", 260],
    ["rail", 360],
    ["mound", 440],
  ] as const,
  p95: [
    ["rail", 80],
    ["bb", 160],
    ["mound", 280],
    ["rail", 400],
  ] as const,
};

function propsForStage4(p: number): readonly PropSlot[] {
  if (p < STATE_CROSSING_S4 + 0.08) return FRAME_PROPS_S4.p05;
  if (p < 0.4) return FRAME_PROPS_S4.p25;
  if (p < 0.7) return FRAME_PROPS_S4.p55;
  if (p < 0.9) return FRAME_PROPS_S4.p80;
  return FRAME_PROPS_S4.p95;
}

function propImage4(kind: string): PixelCanvas | undefined {
  if (kind === "bb") return billboard();
  if (kind === "rail") return railPost();
  if (kind === "mound") return saltMound();
  if (kind === "ut") return sign(["WELCOME TO", "UTAH"], PAPER);
  return undefined;
}

export function propsSlots4(p: number, scroll: number): readonly PropSlot[] {
  const scrollS = scrollForParallaxBand(scroll, "gameplay");
  const off = wrap(Math.round((scrollS * PARALLAX.props) / 2), ART_W);
  return propsForStage4(p).map(
    ([kind, x]) => [kind, wrap(x - off, ART_W)] as const,
  );
}

export function props4(
  slots: readonly PropSlot[],
  opts?: LayerBuildOpts,
): PixelCanvas {
  const [c, g] = mk();
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    const img = propImage4(kind);
    if (!img) continue;
    blit(g, img, x, HORIZON - img.height + 1);
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

export function fg4(scroll: number, opts?: LayerBuildOpts): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S4.fg);
  rect(g, 0, 250, ART_W, 1, INK);
  for (let x = 0; x < ART_W; x += 1) {
    if (hash(x * 2.3) > 0.85) pxl(g, x, 251, S4.salt);
    if (hash(x * 1.7 + 3) > 0.9) pxl(g, x, 252, S4.saltCrust);
  }
  const loop = 160;
  const off = layerOff(scroll, PARALLAX.fg, "gameplay", loop, opts);
  for (let x = 20 - off; x < ART_W; x += loop) {
    blit(g, milePost(26 + Math.floor((x + off) / loop)), x, 255);
  }
  for (let x = 70 - off; x < ART_W; x += 80) {
    rect(g, x, 252, 2, 10, S4.rail);
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

export type WrapLayerName4 = "sky" | "clouds" | "mid" | "fg" | "props";

export function wrappingLayers4(): readonly WrapLayerName4[] {
  return ["sky", "clouds", "mid", "fg", "props"];
}

export function wrappingLayer4(
  layer: WrapLayerName4,
  progress: number,
  scroll: number,
  seal = true,
  offOverride?: number,
): PixelCanvas {
  const opts: LayerBuildOpts = { seal };
  if (offOverride !== undefined) opts.offOverride = offOverride;
  if (layer === "sky") return sky4(progress, opts);
  if (layer === "clouds") return clouds4(scroll, progress, opts);
  if (layer === "mid") return mid4(scroll, progress, opts);
  if (layer === "fg") return fg4(scroll, opts);
  if (layer === "props") return props4(propsSlots4(progress, scroll), opts);
  return mk()[0];
}

export function composeStage4(
  g: CanvasRenderingContext2D,
  progress: number,
  scroll: number,
): void {
  const layers = [
    sky4(progress),
    sun4(progress),
    clouds4(scroll, progress),
    mid4(scroll, progress),
    hero4(progress),
    props4(propsSlots4(progress, scroll)),
  ];
  for (const layer of layers) g.drawImage(layer, 0, 0, 960, 540);
}

export function composeFg4(g: CanvasRenderingContext2D, scroll: number): void {
  g.drawImage(fg4(scroll), 0, 0, 960, 540);
}

export function skyStack4(p: number, scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(sky4(p), 0, 0);
  g.drawImage(sun4(p), 0, 0);
  g.drawImage(clouds4(scroll, p), 0, 0);
  return c;
}
