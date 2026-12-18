import {
  ART_H,
  ART_HORIZON,
  ART_W,
  heroCenterX,
  INK,
  PAPER,
  PARALLAX,
  scrollForParallaxBand,
} from "../palette";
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
  wrap,
  type PixelCanvas,
} from "../pixel";
import { cachedLayer, tiledLayer } from "../layer-cache";
import { billboard, gasSign, milePost, sign } from "../scenery-props";
import { type StageArt } from "./common";

export const S9 = {
  skyTop: "#9ec4c8",
  skyHigh: "#b5d2d0",
  skyMid: "#c8d8d4",
  skyLow: "#d4e0dc",
  dawnTop: "#f6b48a",
  dawnHigh: "#e8c4a8",
  dawnMid: "#d0d4c8",
  dawnLow: "#b8ccc8",
  goldTop: "#e8a868",
  goldHigh: "#d4b080",
  goldMid: "#b8c090",
  goldLow: "#8aa878",
  duskTop: "#5a6878",
  duskHigh: "#6a7880",
  duskMid: "#7a8880",
  duskLow: "#6a8070",
  haze: "#c9d6d2",
  hazeDeep: "#a8bcb6",
  arch: "#cfd8dc",
  archLight: "#e8eef2",
  archShadow: "#9aabb2",
  glint: "#fff3b0",
  river: "#8a6a4a",
  riverDeep: "#6a4e38",
  riverLight: "#a88868",
  hillFar: "#6aa06a",
  hill: "#4f8f4a",
  hillDark: "#3a6e38",
  hillShadow: "#2f5530",
  bluff: "#7a8a68",
  bluffDark: "#5a6a48",
  barn: "#a05040",
  barnRoof: "#6a4038",
  barnDoor: "#3a2820",
  road: "#7a7874",
  shoulder: "#8a8680",
  cloud: "#e4ece8",
  cloudShadow: "#b8c8c4",
} as const;

export const ARCH_W = 96;
export const ARCH_H = 108;
export const ARCH_CANVAS_W = ARCH_W * 2;
export const HORIZON = ART_HORIZON;

const CLOUD_LOOP = ART_W;

type PropSlot = readonly [string, number];
type Bounds = { x0: number; y0: number; x1: number; y1: number };

function parallaxOffset(
  scroll: number,
  parallax: number,
  band: "far" | "mid" | "gameplay",
  loop: number,
): number {
  const s = scrollForParallaxBand(scroll, band);
  return wrap(Math.round((s * parallax) / 2), loop);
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

type TimeOfDay = "dawn" | "day" | "gold" | "dusk";

function timeOfDay(p: number): TimeOfDay {
  if (p < 0.1) return "dawn";
  if (p < 0.7) return "day";
  if (p < 0.92) return "gold";
  return "dusk";
}

export function sky09(p: number): PixelCanvas {
  const tod = timeOfDay(p);
  return cachedLayer(`s9:sky:${tod}`, () => buildSky(tod));
}

function buildSky(tod: TimeOfDay): PixelCanvas {
  const [c, g] = mk();
  if (tod === "dawn") {
    skyBands(g, S9.dawnTop, S9.dawnHigh, S9.dawnMid, S9.dawnLow);
  } else if (tod === "day") {
    skyBands(g, S9.skyTop, S9.skyHigh, S9.skyMid, S9.skyLow);
  } else if (tod === "gold") {
    skyBands(g, S9.goldTop, S9.goldHigh, S9.goldMid, S9.goldLow);
  } else {
    skyBands(g, S9.duskTop, S9.duskHigh, S9.duskMid, S9.duskLow);
  }
  dither(g, 0, 96, ART_W, 20, null, S9.haze, 0, 0.55);
  dither(g, 0, 108, ART_W, 16, null, S9.hazeDeep, 0.15, 0.7);
  return c;
}

export function sun09(p: number): PixelCanvas {
  const tod = timeOfDay(p);
  return cachedLayer(`s9:sun:${tod}`, () => buildSun(tod));
}

function buildSun(tod: TimeOfDay): PixelCanvas {
  const [c, g] = mk();
  if (tod === "dusk") {
    disc(g, 86, 108, 12, S9.goldTop);
    dither(g, 70, 92, 36, 36, null, S9.goldTop, 0, 0);
    return c;
  }
  const cx = tod === "dawn" ? 340 : 372;
  const cy = tod === "dawn" ? 88 : 70;
  const rim = tod === "gold" ? S9.goldHigh : S9.skyHigh;
  const core = tod === "gold" ? S9.glint : PAPER;
  for (let y = -16; y <= 16; y += 1) {
    for (let x = -16; x <= 16; x += 1) {
      const d = Math.sqrt(x * x + y * y);
      if (
        d > 9 &&
        d <= 16 &&
        ((x + cx + y + cy) & 1) === 0 &&
        ((x + cx) & 1) === 0
      ) {
        pxl(g, cx + x, cy + y, rim);
      }
    }
  }
  disc(g, cx, cy, 9, core);
  return c;
}

export function clouds09(scroll: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.clouds, "far", CLOUD_LOOP);
  // The haze streak dithers along x in screen space, so tiles are built per phase.
  return tiledLayer("s9:clouds", off, buildClouds, 4);
}

function buildClouds(off: number): PixelCanvas {
  const [c, g] = mk();
  const puff = (x0: number, y0: number, w: number) => {
    rect(g, x0 + 4, y0 + 3, w - 8, 3, S9.cloud);
    rect(g, x0 + 8, y0, w - 16, 4, S9.cloud);
    rect(g, x0, y0 + 5, w, 2, S9.cloudShadow);
    rect(g, x0 + 4, y0 + 5, w - 8, 1, S9.cloudShadow);
  };
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    puff(x0 + 48, 22, 52);
    puff(x0 + 180, 36, 40);
    puff(x0 + 310, 18, 46);
    dither(g, x0 + 90, 48, 70, 3, null, S9.haze, 0, 0.6, "x");
  }
  return c;
}

function ridgeBand(
  g: CanvasRenderingContext2D,
  off: number,
  base: number,
  amp: number,
  colTop: string,
  colBody: string,
  seed: number,
  depth = HORIZON + 8,
): void {
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    const h =
      0.5 +
      0.3 * Math.sin(u + seed) +
      0.16 * Math.sin(u * 3 + seed * 1.3) +
      0.1 * Math.sin(u * 7 + seed * 0.7);
    const top = Math.round(base - amp * h);
    for (let y = top; y < depth; y += 1) {
      g.fillStyle = y < top + 2 ? colTop : colBody;
      g.fillRect(x, y, 1, 1);
    }
  }
}

export function mid09(scroll: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.mid, "mid", ART_W);
  const [c, g] = mk();
  g.drawImage(tiledLayer("s9:mid:ridges", off, buildRidges), 0, 0);
  // The bluff marks sit at fixed screen columns and are picked by scroll, so
  // they do not slide with the ridges and are drawn per frame.
  for (let x = 6; x < ART_W - 6; x += 19) {
    if (hash(wrap(x + off, ART_W) * 1.7) < 0.45) continue;
    const u = (wrap(x + off + 110, ART_W) / ART_W) * Math.PI * 2;
    const top = Math.round(
      116 - 16 * (0.5 + 0.3 * Math.sin(u + 3.1) + 0.16 * Math.sin(u * 3 + 4)),
    );
    rect(g, x, top + 3, 2, 2, S9.bluffDark);
  }
  return c;
}

function buildRidges(off: number): PixelCanvas {
  const [c, g] = mk();
  ridgeBand(g, off, 108, 14, S9.bluff, S9.hillFar, 1.2, HORIZON + 4);
  dither(g, 0, 112, ART_W, 8, null, S9.haze, 0.4, 0);
  ridgeBand(g, off + 110, 116, 16, S9.hill, S9.hillDark, 3.1, HORIZON + 8);
  ridgeBand(g, off + 220, 124, 12, S9.hillDark, S9.hillShadow, 5.4, HORIZON + 8);
  return c;
}

export function gatewayArch(): PixelCanvas {
  const W = ARCH_W;
  const H = ARCH_H;
  const [c, g] = mk(W + 2, H + 2);
  g.translate(1, 1);
  const cx = W / 2;
  const half = W / 2 - 1;
  const legStart = 0.4;
  for (let x = 0; x < W; x += 1) {
    const u = (x - cx + 0.5) / half;
    const au = Math.abs(u);
    if (au > 1) continue;
    const outerTop = Math.round(2 + (H - 4) * au * au);
    const thickness = Math.max(5, Math.round(7 + 5 * au * au));
    const lit = u <= 0;
    const paint = (y0: number, y1: number) => {
      for (let y = y0; y < y1; y += 1) {
        let col: string = lit ? S9.arch : S9.archShadow;
        if (lit && y <= y0 + 1) col = S9.archLight;
        if (lit && au < 0.55 && y <= y0 + 3 && bayer(x, y) < 0.45) col = S9.glint;
        if (!lit && y === y0) col = S9.arch;
        if (y >= H - 3) col = S9.archShadow;
        pxl(g, x, y, col);
      }
    };
    if (au >= legStart) {
      paint(outerTop, H);
      if (lit) {
        line(g, x, outerTop, x, Math.min(H - 1, outerTop + 18), S9.archLight);
      }
    } else {
      paint(outerTop, Math.min(H, outerTop + thickness));
    }
  }
  for (let x = Math.round(cx - 6); x <= Math.round(cx + 6); x += 1) {
    const u = (x - cx + 0.5) / half;
    const ot = Math.round(2 + (H - 4) * u * u);
    pxl(g, x, ot, S9.glint);
    pxl(g, x, ot + 1, S9.archLight);
  }
  rect(g, Math.round(cx - 3), 2, 6, 2, S9.glint);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return outline(c, S9.archShadow);
}

function riverStrip(): PixelCanvas {
  return cachedLayer("s9:river", buildRiverStrip);
}

function buildRiverStrip(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 118, ART_W, 14, S9.river);
  dither(g, 0, 118, ART_W, 3, S9.hillShadow, S9.river, 0, 1);
  rect(g, 0, 128, ART_W, 4, S9.riverDeep);
  for (let x = 0; x < ART_W; x += 1) {
    if (hash(x * 0.61 + 4) > 0.9) {
      rect(
        g,
        x,
        120 + Math.floor(hash(x * 2.2) * 6),
        3 + Math.floor(hash(x) * 3),
        1,
        S9.riverLight,
      );
    }
  }
  return c;
}

let archCache: PixelCanvas | null = null;

function archCached(): PixelCanvas {
  if (!archCache) archCache = gatewayArch();
  return archCache;
}

export function gatewayArchIdentifyingBox(progress: number): Bounds {
  const cx = Math.round(heroCenterX(ARCH_CANVAS_W, progress) / 2);
  const x = Math.round(cx - ARCH_W / 2 - 1);
  const y = HORIZON - ARCH_H - 1;
  return { x0: x, y0: y, x1: x + ARCH_W + 2, y1: y + ARCH_H + 2 };
}

export function hero09(p: number): PixelCanvas {
  const [c, g] = mk();
  const cx = heroCenterX(ARCH_CANVAS_W, p) / 2;
  const img = archCached();
  blit(g, img, Math.round(cx - ARCH_W / 2 - 1), HORIZON - ARCH_H - 1);
  if (p >= 0.12 && p <= 0.95) {
    g.drawImage(riverStrip(), 0, 0);
  }
  return c;
}

function barn(): PixelCanvas {
  return propCanvas(
    36,
    28,
    (g) => {
      rect(g, 2, 10, 32, 18, S9.barn);
      for (let y = 3; y <= 10; y += 1) {
        const t = (y - 2) / 8;
        const x0 = Math.round(2 + 16 * t);
        const x1 = Math.round(34 - 16 * t);
        rect(g, x0, y, x1 - x0, 1, S9.barnRoof);
      }
      line(g, 2, 10, 18, 2, INK);
      line(g, 18, 2, 34, 10, INK);
      rect(g, 14, 18, 8, 10, S9.barnDoor);
      rect(g, 6, 14, 5, 5, INK);
      rect(g, 25, 14, 5, 5, INK);
      rect(g, 7, 15, 3, 3, PAPER);
      rect(g, 26, 15, 3, 3, PAPER);
    },
    INK,
  );
}

function missouriTree(): PixelCanvas {
  return propCanvas(
    28,
    36,
    (g) => {
      rect(g, 12, 22, 4, 14, INK);
      disc(g, 14, 14, 11, S9.hillDark);
      disc(g, 10, 12, 7, S9.hill);
      disc(g, 18, 13, 6, S9.hillFar);
      dither(g, 4, 18, 20, 6, null, S9.hillShadow, 0, 1);
    },
    INK,
  );
}

function fencePost(): PixelCanvas {
  return propCanvas(
    8,
    22,
    (g) => {
      rect(g, 3, 0, 2, 22, INK);
      rect(g, 0, 6, 8, 2, INK);
      rect(g, 0, 14, 8, 2, INK);
    },
    null,
  );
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
  if (kind === "barn") return barn();
  if (kind === "tree") return missouriTree();
  if (kind === "fence") return fencePost();
  if (kind === "stl") return sign(["ST. LOUIS", "CITY LIMITS"], PAPER);
  return undefined;
}

export const FRAME_PROPS_S9 = {
  p10: [
    ["tree", 18],
    ["bb", 120],
    ["barn", 220],
    ["tree", 330],
    ["fence", 400],
    ["tree", 450],
  ],
  p40: [
    ["tree", 10],
    ["barn", 90],
    ["bb", 200],
    ["tree", 290],
    ["fence", 360],
    ["tree", 440],
  ],
  p50: [
    ["tree", 20],
    ["bb", 100],
    ["gas", 300],
    ["barn", 380],
    ["tree", 450],
  ],
  p70: [
    ["tree", 8],
    ["barn", 80],
    ["bb", 180],
    ["tree", 280],
    ["fence", 360],
    ["tree", 430],
  ],
  p85: [
    ["tree", 30],
    ["bb", 110],
    ["barn", 220],
    ["tree", 340],
    ["fence", 420],
  ],
  p92: [
    ["tree", 40],
    ["bb", 140],
    ["stl", 250],
    ["barn", 360],
    ["tree", 450],
  ],
} as const;

function propsForProgress(p: number): readonly PropSlot[] {
  if (p < 0.25) return FRAME_PROPS_S9.p10;
  if (p < 0.45) return FRAME_PROPS_S9.p40;
  if (p < 0.6) return FRAME_PROPS_S9.p50;
  if (p < 0.82) return FRAME_PROPS_S9.p70;
  if (p < 0.92) return FRAME_PROPS_S9.p85;
  return FRAME_PROPS_S9.p92;
}

function boxesOverlap(a: Bounds, b: Bounds): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

function propSlotDrawBounds(slot: PropSlot): Bounds | null {
  const kind = slot[0];
  const x = slot[1];
  const img = propImage(kind);
  if (!img) return null;
  const y0 = HORIZON - img.height + 1;
  return { x0: x, y0, x1: x + img.width, y1: y0 + img.height };
}

function filterPropSlots(
  slots: readonly PropSlot[],
  exclude?: Bounds,
): PropSlot[] {
  if (!exclude) return [...slots];
  return slots.filter((slot) => {
    const b = propSlotDrawBounds(slot);
    if (!b) return true;
    return !boxesOverlap(b, exclude);
  });
}

export function placedPropSlots09(
  p: number,
  scroll: number,
): readonly PropSlot[] {
  const scrollS = scrollForParallaxBand(scroll, "gameplay");
  const off = wrap(Math.round((scrollS * PARALLAX.props) / 2), ART_W);
  const base = propsForProgress(p);
  const scrolled = base.map(
    (slot) => [slot[0], wrap(slot[1] - off, ART_W)] as const,
  );
  const exclude =
    p >= 0.15 && p <= 0.9 ? gatewayArchIdentifyingBox(p) : undefined;
  return filterPropSlots(scrolled, exclude);
}

export function props09(slots: readonly PropSlot[]): PixelCanvas {
  const [c, g] = mk();
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    const img = propImage(kind);
    if (!img) continue;
    blit(g, img, x, HORIZON - img.height + 1);
  }
  return c;
}

const milePostArt = new Map<number, PixelCanvas>();

function milePostCached(n: number): PixelCanvas {
  let img = milePostArt.get(n);
  if (!img) {
    img = milePost(n);
    milePostArt.set(n, img);
  }
  return img;
}

function buildRoad(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S9.road);
  rect(g, 0, 250, ART_W, 1, INK);
  rect(g, 0, 251, ART_W, 3, S9.shoulder);
  rect(g, 0, 254, ART_W, 1, INK);
  rect(g, 0, 255, ART_W, 15, S9.road);
  return c;
}

export function fg09(scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(cachedLayer("s9:fg:road", buildRoad), 0, 0);
  // Mile posts are numbered left to right and the stakes repeat every 90 px,
  // so neither repeats every ART_W: they are placed per frame.
  const loop = 160;
  const off = parallaxOffset(scroll, PARALLAX.fg, "gameplay", loop);
  for (let x = 28 - off; x < ART_W; x += loop) {
    blit(g, milePostCached(170 + Math.floor((x + off) / loop)), x, 255);
  }
  for (let x = 70 - off; x < ART_W; x += 90) {
    rect(g, wrap(Math.round(x), ART_W), 256, 2, 10, INK);
  }
  return c;
}

export function composeStage09(
  g: CanvasRenderingContext2D,
  progress: number,
  scroll: number,
): void {
  const layers = [
    sky09(progress),
    sun09(progress),
    clouds09(scroll),
    mid09(scroll),
    hero09(progress),
    props09(placedPropSlots09(progress, scroll)),
  ];
  for (const layer of layers) g.drawImage(layer, 0, 0, ART_W * 2, ART_H * 2);
}

export function composeForeground09(
  g: CanvasRenderingContext2D,
  scroll: number,
): void {
  g.drawImage(fg09(scroll), 0, 0, ART_W * 2, ART_H * 2);
}

export function skyLayer09(p: number, scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(sky09(p), 0, 0);
  g.drawImage(sun09(p), 0, 0);
  g.drawImage(clouds09(scroll), 0, 0);
  return c;
}

export const art: StageArt = {
  sky: skyLayer09,
  mid: (_p, scroll) => mid09(scroll),
  hero: hero09,
  props: (p, scroll) => props09(placedPropSlots09(p, scroll)),
  fg: fg09,
  composeBackground: composeStage09,
  composeForeground: composeForeground09,
};
