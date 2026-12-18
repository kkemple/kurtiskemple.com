import {
  ART_HORIZON,
  ART_W,
  heroCenterX,
  INK,
  PAPER,
  PARALLAX,
  scrollForParallaxBand,
  WHITE,
} from "../palette";
import {
  billboard,
  gasSign,
  sign,
} from "../scenery-props";
import {
  bayer,
  blit,
  disc,
  dither,
  hash,
  line,
  mk,
  outline,
  propCanvas,
  pxl,
  rect,
  smooth,
  wrap,
  type PixelCanvas,
} from "../pixel";
import { cachedLayer, tiledLayer } from "../layer-cache";
import { VIEW_H as VH, VIEW_W as VW } from "../constants";
import { type StageArt } from "./common";

export const S5 = {
  skyTop: "#1a4fa8",
  skyHigh: "#2f6fd0",
  skyMid: "#5a8fdc",
  skyLow: "#9ec0ef",
  dawnTop: "#f6b48a",
  dawnMid: "#e8c9a8",
  dawnLow: "#c8d4e4",
  goldTop: "#e8905a",
  goldMid: "#d07048",
  goldLow: "#8a4a3a",
  duskTop: "#5a2a3a",
  duskMid: "#8a3a48",
  duskLow: "#c4512d",
  slick: "#c4512d",
  slickLight: "#e07048",
  slickShadow: "#8a3018",
  sand: "#e8905a",
  sandLight: "#f0b078",
  sandShadow: "#b86838",
  plum: "#5a2a3a",
  plumDeep: "#3a1824",
  mesaFar: "#d4a07a",
  mesaMid: "#c07048",
  mesaNear: "#a84828",
  lasal: "#9aa8b8",
  lasalShadow: "#6a7888",
  snow: "#f2f6fa",
  juniper: "#3a5c3a",
  juniperLight: "#5a7c52",
  juniperDark: "#243828",
  road: "#8a5540",
  roadLight: "#a07058",
  roadShadow: "#6a4030",
} as const;

export const DA_W = 96;
export const DA_H = 100;
export const DA_CANVAS_W = DA_W * 2;

const HORIZON = ART_HORIZON;
const CLOUD_LOOP = ART_W;

export type Stage05PropSlot = readonly [string, number];

function layerOff(
  scroll: number,
  parallax: number,
  band: "far" | "mid" | "gameplay",
  loop: number,
): number {
  const s = scrollForParallaxBand(scroll, band);
  return wrap(Math.round((s * parallax) / 2), loop);
}

function skyRamp(
  g: CanvasRenderingContext2D,
  top: string,
  mid: string,
  low: string,
): void {
  rect(g, 0, 0, ART_W, 18, top);
  dither(g, 0, 18, ART_W, 10, top, mid, 0, 1);
  rect(g, 0, 28, ART_W, 24, mid);
  dither(g, 0, 52, ART_W, 10, mid, low, 0, 1);
  rect(g, 0, 62, ART_W, 70, low);
}

type SkyPalette = "dusk" | "gold" | "dawn" | "day";

export function sky5(p: number): PixelCanvas {
  const dawn = 1 - smooth(0.02, 0.12, p);
  const gold = smooth(0.68, 0.78, p) * (1 - smooth(0.9, 0.98, p));
  const dusk = smooth(0.9, 0.98, p);
  let pal: SkyPalette = "day";
  if (dusk > 0.55) pal = "dusk";
  else if (gold > 0.55) pal = "gold";
  else if (dawn > 0.55) pal = "dawn";
  return cachedLayer(`s5:sky:${pal}`, () => buildSky(pal));
}

function buildSky(pal: SkyPalette): PixelCanvas {
  const [c, g] = mk();
  if (pal === "dusk") skyRamp(g, S5.duskTop, S5.duskMid, S5.duskLow);
  else if (pal === "gold") skyRamp(g, S5.goldTop, S5.goldMid, S5.goldLow);
  else if (pal === "dawn") skyRamp(g, S5.dawnTop, S5.dawnMid, S5.dawnLow);
  else skyRamp(g, S5.skyTop, S5.skyHigh, S5.skyLow);
  return c;
}

export function sun5(p: number): PixelCanvas {
  const dusk = p >= 0.92;
  const dawn = p < 0.1;
  const key = dusk ? "s5:sun:dusk" : dawn ? "s5:sun:dawn" : "s5:sun:day";
  return cachedLayer(key, () => buildSun(dusk, dawn));
}

function buildSun(dusk: boolean, dawn: boolean): PixelCanvas {
  const [c, g] = mk();
  if (dusk) {
    disc(g, 400, 108, 12, S5.sand);
    dither(g, 380, 90, 40, 36, null, S5.sandLight, 0, 0);
    return c;
  }
  const cx = dawn ? 90 : 360;
  const cy = dawn ? 96 : 28;
  const r = dawn ? 11 : 9;
  for (let y = -r - 6; y <= r + 6; y += 1) {
    for (let x = -r - 6; x <= r + 6; x += 1) {
      const d = Math.sqrt(x * x + y * y);
      if (
        d > r &&
        d <= r + 6 &&
        ((x + cx + y + cy) & 1) === 0 &&
        ((x + cx) & 1) === 0
      ) {
        pxl(g, cx + x, cy + y, dawn ? S5.dawnMid : S5.skyMid);
      }
    }
  }
  disc(g, cx, cy, r, dawn ? S5.dawnTop : PAPER);
  return c;
}

export function clouds5(scroll: number, p: number): PixelCanvas {
  if (p >= 0.92) return cachedLayer("s5:clouds:none", () => mk()[0]);
  const off = layerOff(scroll, PARALLAX.clouds, "far", CLOUD_LOOP);
  const dawn = p < 0.1;
  return tiledLayer(dawn ? "s5:clouds:dawn" : "s5:clouds:day", off, (o) =>
    buildClouds(o, dawn),
  );
}

function buildClouds(off: number, dawn: boolean): PixelCanvas {
  const [c, g] = mk();
  const cloud = (x0: number, y0: number, w: number) => {
    const col = dawn ? S5.dawnLow : WHITE;
    const shade = S5.skyLow;
    rect(g, x0 + 4, y0 + 3, w - 8, 3, col);
    rect(g, x0 + 8, y0, w - 18, 4, col);
    rect(g, x0, y0 + 5, w, 2, shade);
  };
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    cloud(x0 + 48, 16, 46);
    cloud(x0 + 210, 28, 38);
    cloud(x0 + 340, 12, 42);
  }
  return c;
}

function ridgeFill(
  g: CanvasRenderingContext2D,
  off: number,
  base: number,
  amp: number,
  harm: readonly number[],
  colTop: string,
  colBody: string,
  seed: number,
  depth = 132,
): void {
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    let h = 0.5;
    for (let k = 0; k < harm.length; k += 1) {
      h += harm[k]! * Math.sin(u * (k * 2 + 1) + seed + k);
    }
    const top = Math.round(base - amp * h);
    for (let y = top; y < depth; y += 1) {
      g.fillStyle = y < top + 2 ? colTop : colBody;
      g.fillRect(x, y, 1, 1);
    }
  }
}

function canyonRidges(off: number): PixelCanvas {
  const [c, g] = mk();
  ridgeFill(g, off, 98, 28, [0.32, 0.14, 0.08], S5.mesaFar, S5.mesaFar, 2);
  ridgeFill(
    g,
    off + 90,
    112,
    24,
    [0.28, 0.16],
    S5.mesaMid,
    S5.mesaNear,
    5,
  );
  return c;
}

/**
 * Plum streaks down the canyon wall. They sit at fixed screen columns (and
 * their lengths hash screen x) while the wall moves under them, so they are
 * not part of the sliding tile and are drawn each frame.
 */
function canyonStreaks(g: CanvasRenderingContext2D, off: number): void {
  for (let x = 6; x < ART_W - 6; x += 18) {
    const u = (wrap(x + off + 90, ART_W) / ART_W) * Math.PI * 2;
    const top = Math.round(
      112 - 24 * (0.5 + 0.28 * Math.sin(u + 5) + 0.16 * Math.sin(u * 3)),
    );
    if (hash(wrap(x, ART_W) * 1.4) > 0.4) {
      rect(g, x, top + 6, 2, 10 + Math.floor(hash(x) * 8), S5.plum);
    }
  }
}

function canyonWalls(off: number): PixelCanvas {
  const walls = tiledLayer("s5:mid:canyon", off, canyonRidges);
  const g = walls.getContext("2d");
  if (!g) throw new Error("2d context unavailable");
  canyonStreaks(g, off);
  return walls;
}

function redMesas(off: number): PixelCanvas {
  return tiledLayer("s5:mid:mesas", off, buildRedMesas);
}

function buildRedMesas(off: number): PixelCanvas {
  const [c, g] = mk();
  ridgeFill(g, off, 104, 18, [0.22, 0.1], S5.mesaFar, S5.mesaFar, 1);
  const tops: number[] = [];
  const lits: boolean[] = [];
  for (let x = 0; x < ART_W; x += 1) {
    const wx = wrap(x + off, ART_W);
    const cell = Math.floor(wx / 96);
    const local = wx - cell * 96;
    const w = 42 + Math.floor(hash(cell * 3.1 + 2) * 28);
    const h = 18 + Math.floor(hash(cell * 7.7 + 4) * 22);
    const x0 = 48 - Math.floor(w / 2);
    let top = 132;
    if (local >= x0 && local < x0 + w) {
      const edge = Math.min(local - x0, x0 + w - 1 - local);
      const taper = Math.min(6, edge);
      top = 132 - h + (6 - taper);
    } else {
      const u = (wx / ART_W) * Math.PI * 2;
      top = Math.round(122 - 8 * (0.5 + 0.3 * Math.sin(u * 3 + 2)));
    }
    tops.push(top);
    lits.push(local < x0 + w * 0.55);
  }
  for (let x = 0; x < ART_W; x += 1) {
    const top = tops[x]!;
    const lit = lits[x]!;
    for (let y = top; y < 132; y += 1) {
      const d = y - top;
      let col: string = lit ? S5.slick : S5.slickShadow;
      if (d < 2) col = lit ? S5.sand : S5.sandShadow;
      else if (d < 4 && bayer(0, y) < 0.45) col = lit ? S5.sand : S5.slick;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
  ridgeFill(
    g,
    off + 160,
    122,
    12,
    [0.2, 0.1],
    S5.mesaNear,
    S5.plum,
    8,
  );
  return c;
}

/**
 * Same pixels as mixDither(a, b, w) for full-width layers: there the Bayer
 * threshold only depends on the row (bayer(0, y)), so whole rows are taken
 * from b where bayer(0, y) < w and from a elsewhere. Copying rows with
 * drawImage onto a clear canvas copies each pixel as is, without reading the
 * pixels back.
 */
function mixRows(a: PixelCanvas, b: PixelCanvas, w: number): PixelCanvas {
  const fromB = [0, 1, 2, 3].map((r) => bayer(0, r) < w);
  if (fromB.every((v) => !v)) return a;
  if (fromB.every((v) => v)) return b;
  const [c, g] = mk(a.width, a.height);
  for (let y = 0; y < a.height; y += 1) {
    const src = fromB[y & 3] ? b : a;
    g.drawImage(src, 0, y, a.width, 1, 0, y, a.width, 1);
  }
  return c;
}

export function mid5(scroll: number, p: number): PixelCanvas {
  const off = layerOff(scroll, PARALLAX.mid, "mid", ART_W);
  const t = smooth(0.35, 0.55, p);
  if (t >= 1) return redMesas(off);
  const walls = canyonWalls(off);
  if (t <= 0) return walls;
  return mixRows(walls, redMesas(off), t);
}

function laSalRange(): PixelCanvas {
  const [c, g] = mk(160, 48);
  const peaks: readonly (readonly [number, number, number])[] = [
    [8, 28, 18],
    [36, 38, 22],
    [68, 44, 26],
    [98, 36, 20],
    [128, 30, 16],
  ];
  for (const [x, h, w] of peaks) {
    for (let i = 0; i < w; i += 1) {
      const t = i / (w - 1);
      const rise = t < 0.5 ? t * 2 : (1 - t) * 2;
      const top = 48 - Math.round(h * rise);
      const lit = i < w * 0.5;
      for (let y = top; y < 48; y += 1) {
        const d = y - top;
        let col: string = lit ? S5.lasal : S5.lasalShadow;
        if (d < Math.max(2, h * 0.22)) col = S5.snow;
        g.fillStyle = col;
        g.fillRect(x + i, y, 1, 1);
      }
    }
  }
  return c;
}

function archColumn(
  filled: boolean[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let s = 0; s <= steps; s += 1) {
    const t = s / steps;
    const x = Math.round(x0 + (x1 - x0) * t);
    const y = Math.round(y0 + (y1 - y0) * t);
    for (let dy = -1; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        const px = x + dx;
        const py = y + dy;
        if (px < 0 || py < 0 || px >= DA_W || py >= DA_H) continue;
        filled[py]![px] = true;
      }
    }
  }
}

export function delicateArch(): PixelCanvas {
  const [c, g] = mk(DA_W, DA_H);
  const filled: boolean[][] = Array.from({ length: DA_H }, () =>
    Array.from({ length: DA_W }, () => false),
  );
  for (let y = 78; y < DA_H; y += 1) {
    for (let x = 8; x < 88; x += 1) {
      const edge = Math.min(x - 8, 87 - x);
      if (edge + (y - 78) * 2 > 4) filled[y]![x] = true;
    }
  }
  for (let y = 40; y < 90; y += 1) {
    for (let x = 14; x < 34; x += 1) {
      const lean = Math.floor((90 - y) * 0.08);
      filled[y]![x + lean] = true;
    }
  }
  for (let y = 48; y < 90; y += 1) {
    for (let x = 62; x < 78; x += 1) {
      const lean = Math.floor((90 - y) * 0.18);
      filled[y]![x - lean] = true;
    }
  }
  archColumn(filled, 22, 40, 48, 18);
  archColumn(filled, 48, 18, 70, 46);
  for (let y = 20; y < 44; y += 1) {
    for (let x = 40; x < 58; x += 1) {
      const u = (x - 49) / 12;
      const v = (y - 18) / 28;
      if (u * u + (v - 0.15) * (v - 0.15) * 1.4 < 0.55) filled[y]![x] = false;
    }
  }
  for (let y = 44; y < 78; y += 1) {
    for (let x = 34; x < 62; x += 1) {
      const u = (x - 48) / 16;
      const v = (y - 58) / 28;
      if (u * u * 0.7 + v * v < 0.85) filled[y]![x] = false;
    }
  }
  for (let y = 0; y < DA_H; y += 1) {
    for (let x = 0; x < DA_W; x += 1) {
      if (!filled[y]![x]) continue;
      const left = x > 0 && filled[y]![x - 1];
      const up = y > 0 && filled[y - 1]![x];
      const lit = !left || (up && x < 48);
      const edge =
        !(x > 0 && filled[y]![x - 1]) ||
        !(x < DA_W - 1 && filled[y]![x + 1]) ||
        !(y > 0 && filled[y - 1]![x]) ||
        !(y < DA_H - 1 && filled[y + 1]![x]);
      let col: string = lit ? S5.slick : S5.slickShadow;
      if (lit && y < 36) col = S5.sand;
      if (!lit && y < 40) col = S5.sandShadow;
      if (edge) col = S5.plum;
      if (lit && x < 30 && y > 50 && y < 78) col = S5.slickLight;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
  for (let x = 18; x < 76; x += 1) {
    if (hash(x * 2.2) > 0.72) pxl(g, x, 76 + Math.floor(hash(x) * 4), S5.sandLight);
  }
  return outline(c, S5.plumDeep);
}

let archCache: PixelCanvas | null = null;
let lasalCache: PixelCanvas | null = null;

function archCached(): PixelCanvas {
  if (!archCache) archCache = delicateArch();
  return archCache;
}

function lasalCached(): PixelCanvas {
  if (!lasalCache) lasalCache = laSalRange();
  return lasalCache;
}

export function hero5(p: number): PixelCanvas {
  const [c, g] = mk();
  const img = archCached();
  const lasal = lasalCached();
  const cx = heroCenterX(DA_CANVAS_W, p) / 2;
  const ax = Math.round(cx - DA_W / 2);
  const ay = HORIZON - DA_H + 4;
  if (p >= 0.08 && p <= 0.95) {
    blit(g, lasal, Math.round(ax - 28), HORIZON - lasal.height - 8);
  }
  blit(g, img, ax, ay);
  return c;
}

export function juniper(): PixelCanvas {
  return propCanvas(
    26,
    36,
    (g) => {
      rect(g, 11, 24, 4, 12, INK);
      disc(g, 13, 16, 11, S5.juniperDark);
      disc(g, 10, 12, 8, S5.juniper);
      disc(g, 16, 14, 7, S5.juniperLight);
      dither(g, 4, 20, 18, 6, null, S5.juniperDark, 0, 1);
    },
    INK,
  );
}

export function cairn(): PixelCanvas {
  return propCanvas(
    18,
    22,
    (g) => {
      rect(g, 4, 16, 10, 5, S5.sandShadow);
      rect(g, 5, 11, 8, 5, S5.slick);
      rect(g, 6, 6, 6, 5, S5.sand);
      rect(g, 7, 2, 4, 4, S5.slickLight);
      line(g, 5, 11, 12, 11, S5.plum);
      line(g, 6, 6, 11, 6, S5.plum);
    },
    INK,
  );
}

export function rvSign(): PixelCanvas {
  return sign(["RV", "PULL-OUT"], WHITE, INK, 12);
}

const propArt = new Map<string, PixelCanvas | undefined>();

/** Prop art by kind, built once. Shared: draw it, never draw onto it. */
function propImage(kind: string): PixelCanvas | undefined {
  if (!propArt.has(kind)) propArt.set(kind, buildPropImage(kind));
  return propArt.get(kind);
}

function buildPropImage(kind: string): PixelCanvas | undefined {
  if (kind === "bb") return billboard();
  if (kind === "gas") return gasSign();
  if (kind === "juniper") return juniper();
  if (kind === "cairn") return cairn();
  if (kind === "rv") return rvSign();
  if (kind === "moab") return sign(["MOAB"], S5.sand, INK, 10);
  return undefined;
}

export const FRAME_PROPS_S5 = {
  p10: [
    ["juniper", 16],
    ["bb", 110],
    ["cairn", 220],
    ["juniper", 310],
    ["cairn", 420],
  ],
  p35: [
    ["juniper", 8],
    ["cairn", 96],
    ["bb", 180],
    ["juniper", 300],
    ["rv", 400],
  ],
  p50: [
    ["juniper", 20],
    ["gas", 200],
    ["bb", 70],
    ["cairn", 340],
    ["juniper", 430],
  ],
  p70: [
    ["juniper", 12],
    ["cairn", 140],
    ["bb", 250],
    ["rv", 360],
    ["juniper", 450],
  ],
  p90: [
    ["juniper", 40],
    ["bb", 160],
    ["moab", 280],
    ["cairn", 380],
    ["juniper", 460],
  ],
} as const;

export function propsForProgress(p: number): readonly Stage05PropSlot[] {
  if (p < 0.3) return FRAME_PROPS_S5.p10;
  if (p < 0.45) return FRAME_PROPS_S5.p35;
  if (p < 0.6) return FRAME_PROPS_S5.p50;
  if (p < 0.85) return FRAME_PROPS_S5.p70;
  return FRAME_PROPS_S5.p90;
}

export function propsSlots(
  p: number,
  scroll: number,
): readonly Stage05PropSlot[] {
  const scrollS = scrollForParallaxBand(scroll, "gameplay");
  const off = wrap(Math.round((scrollS * PARALLAX.props) / 2), ART_W);
  return propsForProgress(p).map(
    ([kind, x]) => [kind, wrap(x - off, ART_W)] as const,
  );
}

export function props5(slots: readonly Stage05PropSlot[]): PixelCanvas {
  const [c, g] = mk();
  for (const [kind, x] of slots) {
    const img = propImage(kind);
    if (!img) continue;
    blit(g, img, x, HORIZON - img.height + 1);
  }
  return c;
}

const FG_LOOP = 160;

export function fg5(scroll: number): PixelCanvas {
  const off = layerOff(scroll, PARALLAX.fg, "gameplay", FG_LOOP);
  return tiledLayer("s5:fg", off, buildFg);
}

function buildFg(off: number): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S5.roadShadow);
  rect(g, 0, 250, ART_W, 1, INK);
  rect(g, 0, 251, ART_W, 3, S5.roadLight);
  rect(g, 0, 254, ART_W, 1, INK);
  rect(g, 0, 255, ART_W, 15, S5.road);
  for (let x = 20 - off; x < ART_W; x += FG_LOOP) {
    rect(g, x, 256, 5, 12, INK);
    rect(g, x + 1, 257, 3, 2, S5.slick);
  }
  return c;
}

export function skyStack5(p: number, scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(sky5(p), 0, 0);
  g.drawImage(sun5(p), 0, 0);
  g.drawImage(clouds5(scroll, p), 0, 0);
  return c;
}

export function composeStage05(
  g: CanvasRenderingContext2D,
  progress: number,
  scroll: number,
  viewW: number,
  viewH: number,
): void {
  const layers = [
    sky5(progress),
    sun5(progress),
    clouds5(scroll, progress),
    mid5(scroll, progress),
    hero5(progress),
    props5(propsSlots(progress, scroll)),
  ];
  for (const layer of layers) g.drawImage(layer, 0, 0, viewW, viewH);
}

export function composeStage05Foreground(
  g: CanvasRenderingContext2D,
  scroll: number,
  viewW: number,
  viewH: number,
): void {
  g.drawImage(fg5(scroll), 0, 0, viewW, viewH);
}

export const DA_FULLY_VISIBLE_FRAC =
  ((960 - DA_CANVAS_W) / (960 + DA_CANVAS_W)) * 0.8;

export const art: StageArt = {
  sky: skyStack5,
  mid: (p, scroll) => mid5(scroll, p),
  hero: hero5,
  props: (p, scroll) => props5(propsSlots(p, scroll)),
  fg: fg5,
  composeBackground: (g, p, scroll) => composeStage05(g, p, scroll, VW, VH),
  composeForeground: (g, scroll) =>
    composeStage05Foreground(g, scroll, VW, VH),
};
