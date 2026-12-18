import {
  ART_H,
  ART_HORIZON,
  ART_W,
  heroCenterX,
  INK,
  PAPER,
  PARALLAX,
  scrollForParallaxBand,
  WHITE,
  YELLOW,
} from "../palette";
import { billboard, gasSign, milePost, sign } from "../scenery-props";
import {
  blit,
  disc,
  dither,
  hash,
  line,
  mk,
  outline,
  poly,
  propCanvas,
  pxl,
  rect,
  wrap,
  type PixelCanvas,
} from "../pixel";
import { cachedLayer, tiledLayer } from "../layer-cache";
import { type StageArt } from "./common";

export const S8 = {
  skyTop: "#4a3f6b",
  skyHigh: "#5a5080",
  skyMid: "#6b5f8a",
  skyLow: "#8a7a9a",
  storm: "#3a3258",
  rain: "#9aa0b8",
  limestone: "#e9dfc4",
  limestoneLight: "#f4efe0",
  limestoneShadow: "#c4b89a",
  prairie: "#6aa84f",
  prairieFar: "#8ab86a",
  prairieDark: "#4a7a38",
  chalk: "#d9d2bd",
  brick: "#b5452f",
  brickDark: "#8a3424",
  roof: "#5a4038",
  steel: "#8a9098",
  steelLight: "#b0b6be",
  steelDark: "#4a5058",
  road: "#6a6e72",
  fieldEdge: "#c8c07a",
} as const;

export const STATE_CROSSING_S8 = 0.93;
export const CF_W = 150;
export const CF_H = 92;
export const CF_CANVAS_W = CF_W * 2;
export const LM_W = 48;
export const LM_H = 88;
export const US_W = 160;
export const US_H = 56;

const HORIZON = ART_HORIZON;
const CLOUD_LOOP = ART_W;

type PropSlot = readonly [string, number];

function parallaxOffset(
  scroll: number,
  parallax: number,
  band: "far" | "mid" | "gameplay",
  loop: number,
): number {
  const s = scrollForParallaxBand(scroll, band);
  return wrap(Math.round((s * parallax) / 2), loop);
}

function tower(
  g: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  w: number,
  h: number,
): void {
  rect(g, x, baseY - h, w, h, S8.limestone);
  rect(g, x, baseY - h, 2, h, S8.limestoneLight);
  rect(g, x + w - 2, baseY - h, 2, h, S8.limestoneShadow);
  for (let by = baseY - h + 10; by < baseY - 8; by += 12) {
    rect(g, x + 2, by, w - 4, 2, S8.limestoneShadow);
  }
  for (let wy = baseY - h + 16; wy < baseY - 14; wy += 14) {
    rect(g, x + Math.floor(w / 2) - 3, wy, 6, 8, INK);
    rect(g, x + Math.floor(w / 2) - 2, wy + 1, 4, 6, S8.storm);
  }
  const tip = baseY - h;
  poly(
    g,
    [
      [x - 2, tip],
      [x + w / 2, tip - 18],
      [x + w + 2, tip],
    ],
    S8.roof,
  );
  poly(
    g,
    [
      [x, tip],
      [x + w / 2, tip - 14],
      [x + w / 2, tip],
    ],
    S8.brick,
  );
  rect(g, x + Math.floor(w / 2) - 1, tip - 24, 2, 8, S8.limestoneShadow);
  rect(g, x + Math.floor(w / 2) - 3, tip - 26, 6, 2, S8.limestone);
  pxl(g, x + Math.floor(w / 2), tip - 28, S8.limestoneLight);
}

export function cathedralOfThePlains(): PixelCanvas {
  const [c, g] = mk(CF_W + 2, CF_H + 2);
  g.translate(1, 1);
  const base = CF_H - 2;
  rect(g, 18, base - 42, 114, 42, S8.limestone);
  rect(g, 18, base - 42, 114, 2, S8.limestoneLight);
  rect(g, 18, base - 2, 114, 2, S8.limestoneShadow);
  poly(
    g,
    [
      [40, base - 42],
      [75, base - 58],
      [110, base - 42],
    ],
    S8.roof,
  );
  poly(
    g,
    [
      [48, base - 42],
      [75, base - 52],
      [75, base - 42],
    ],
    S8.brick,
  );
  disc(g, 75, base - 28, 10, INK);
  disc(g, 75, base - 28, 8, S8.storm);
  for (let a = 0; a < 8; a += 1) {
    const ang = (a / 8) * Math.PI * 2;
    line(
      g,
      75,
      base - 28,
      75 + Math.round(Math.cos(ang) * 7),
      base - 28 + Math.round(Math.sin(ang) * 7),
      S8.limestoneShadow,
    );
  }
  for (const dx of [28, 52, 84, 108]) {
    rect(g, dx, base - 18, 8, 14, INK);
    rect(g, dx + 1, base - 17, 6, 12, S8.storm);
    rect(g, dx, base - 18, 8, 1, S8.limestoneLight);
  }
  rect(g, 68, base - 14, 14, 14, INK);
  rect(g, 70, base - 12, 10, 12, S8.brickDark);
  rect(g, 72, base - 10, 6, 4, S8.limestone);
  tower(g, 8, base, 28, 78);
  tower(g, 114, base, 28, 78);
  rect(g, 0, base, CF_W, 2, S8.prairieDark);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return outline(c, S8.limestoneShadow);
}

export function libertyMemorial(): PixelCanvas {
  const [c, g] = mk(LM_W, LM_H);
  rect(g, 8, LM_H - 18, 32, 18, S8.limestone);
  rect(g, 8, LM_H - 18, 32, 2, S8.limestoneLight);
  rect(g, 14, 10, 20, LM_H - 28, S8.limestone);
  rect(g, 14, 10, 3, LM_H - 28, S8.limestoneLight);
  rect(g, 31, 10, 3, LM_H - 28, S8.limestoneShadow);
  for (let y = 18; y < LM_H - 30; y += 10) {
    rect(g, 18, y, 12, 2, S8.limestoneShadow);
  }
  rect(g, 10, 4, 28, 10, S8.limestoneShadow);
  rect(g, 12, 6, 24, 6, S8.limestone);
  rect(g, 22, 0, 4, 6, S8.steelDark);
  rect(g, 20, 0, 8, 2, S8.steel);
  return outline(c, S8.limestoneShadow);
}

export function unionStationSkyline(): PixelCanvas {
  const [c, g] = mk(US_W, US_H);
  rect(g, 0, US_H - 28, US_W, 28, S8.steelDark);
  rect(g, 0, US_H - 28, US_W, 2, S8.steel);
  for (let x = 6; x < US_W - 6; x += 10) {
    rect(g, x, US_H - 22, 4, 6, S8.storm);
  }
  rect(g, 20, US_H - 48, 36, 20, S8.steel);
  rect(g, 22, US_H - 46, 32, 4, S8.steelLight);
  for (let x = 26; x < 52; x += 6) {
    rect(g, x, US_H - 40, 3, 8, INK);
  }
  rect(g, 70, 8, 22, US_H - 36, S8.brick);
  rect(g, 70, 8, 3, US_H - 36, S8.limestoneLight);
  rect(g, 89, 8, 3, US_H - 36, S8.brickDark);
  rect(g, 66, 2, 30, 10, S8.roof);
  poly(
    g,
    [
      [66, 8],
      [81, 0],
      [96, 8],
    ],
    S8.roof,
  );
  rect(g, 110, US_H - 44, 40, 16, S8.steelDark);
  rect(g, 114, US_H - 40, 8, 8, S8.storm);
  rect(g, 132, US_H - 40, 8, 8, S8.storm);
  return c;
}

function barn(): PixelCanvas {
  return propCanvas(
    44,
    36,
    (g) => {
      rect(g, 2, 14, 40, 22, S8.brick);
      rect(g, 2, 14, 40, 2, S8.brickDark);
      poly(
        g,
        [
          [0, 16],
          [22, 0],
          [44, 16],
        ],
        S8.roof,
      );
      poly(
        g,
        [
          [4, 16],
          [22, 4],
          [22, 16],
        ],
        S8.brickDark,
      );
      rect(g, 18, 22, 10, 14, INK);
      rect(g, 20, 24, 6, 10, S8.limestoneShadow);
      rect(g, 8, 20, 6, 6, INK);
      rect(g, 30, 20, 6, 6, INK);
    },
    INK,
  );
}

function barrel(): PixelCanvas {
  return propCanvas(
    16,
    20,
    (g) => {
      rect(g, 2, 2, 12, 16, S8.brick);
      rect(g, 2, 2, 12, 2, S8.limestone);
      rect(g, 2, 16, 12, 2, S8.brickDark);
      rect(g, 2, 8, 12, 2, S8.brickDark);
      rect(g, 3, 3, 2, 14, S8.limestoneLight);
    },
    INK,
  );
}

function coneGate(): PixelCanvas {
  return propCanvas(
    28,
    22,
    (g) => {
      poly(
        g,
        [
          [2, 20],
          [8, 4],
          [14, 20],
        ],
        YELLOW,
      );
      poly(
        g,
        [
          [14, 20],
          [20, 4],
          [26, 20],
        ],
        YELLOW,
      );
      rect(g, 0, 18, 28, 4, INK);
      rect(g, 6, 8, 4, 2, WHITE);
      rect(g, 18, 8, 4, 2, WHITE);
    },
    INK,
  );
}

function fencePost(): PixelCanvas {
  return propCanvas(
    10,
    28,
    (g) => {
      rect(g, 3, 0, 4, 28, S8.limestoneShadow);
      rect(g, 0, 6, 10, 2, S8.limestone);
      rect(g, 0, 16, 10, 2, S8.limestone);
    },
    INK,
  );
}

export function sky8(_p: number): PixelCanvas {
  return cachedLayer("s8:sky", buildSky8);
}

function buildSky8(): PixelCanvas {
  const [c, g] = mk();
  const bands: readonly (readonly [number, number, string, string])[] = [
    [0, 18, S8.skyTop, S8.skyTop],
    [18, 28, S8.skyTop, S8.skyHigh],
    [28, 44, S8.skyHigh, S8.skyHigh],
    [44, 54, S8.skyHigh, S8.skyMid],
    [54, 74, S8.skyMid, S8.skyMid],
    [74, 86, S8.skyMid, S8.skyLow],
    [86, 132, S8.skyLow, S8.skyLow],
  ];
  for (const [y0, y1, a, b] of bands) {
    if (a === b) rect(g, 0, y0, ART_W, y1 - y0, a);
    else dither(g, 0, y0, ART_W, y1 - y0, a, b, 0, 1);
  }
  rect(g, 0, 0, ART_W, 22, S8.storm);
  dither(g, 0, 18, ART_W, 12, S8.storm, S8.skyTop, 0, 1);
  for (let i = 0; i < 48; i += 1) {
    const x = Math.floor(hash(i * 7.1) * ART_W);
    const y = 8 + Math.floor(hash(i * 3.3) * 70);
    const len = 6 + Math.floor(hash(i * 1.9) * 10);
    line(g, x, y, x + 2, y + len, S8.rain);
  }
  return c;
}

export function sun8(p: number): PixelCanvas {
  const day = p < 0.7;
  return cachedLayer(day ? "s8:sun:day" : "s8:sun:dusk", () => buildSun8(day));
}

function buildSun8(day: boolean): PixelCanvas {
  const [c, g] = mk();
  if (day) {
    disc(g, 390, 42, 9, S8.limestoneLight);
    dither(g, 370, 24, 40, 40, null, S8.limestone, 0, 0.4);
  } else {
    disc(g, 70, 100, 12, S8.brick);
    dither(g, 50, 80, 40, 40, null, S8.brick, 0, 0.35);
  }
  return c;
}

export function clouds8(scroll: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.clouds, "far", CLOUD_LOOP);
  return tiledLayer("s8:clouds", off, buildClouds8);
}

function buildClouds8(off: number): PixelCanvas {
  const [c, g] = mk();
  const puff = (x0: number, y0: number, w: number) => {
    rect(g, x0 + 4, y0 + 3, w - 8, 4, S8.skyMid);
    rect(g, x0 + 10, y0, w - 18, 5, S8.skyHigh);
    rect(g, x0, y0 + 6, w, 3, S8.storm);
  };
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    puff(x0 + 40, 18, 70);
    puff(x0 + 210, 28, 56);
    puff(x0 + 340, 12, 48);
  }
  return c;
}

export function mid8(scroll: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.mid, "mid", ART_W);
  return tiledLayer("s8:mid", off, buildMid8);
}

function buildMid8(off: number): PixelCanvas {
  const [c, g] = mk();
  const fieldTop = (px: number, base: number, amp: number, seed: number) => {
    const u = (wrap(px + off, ART_W) / ART_W) * Math.PI * 2;
    return (
      base -
      amp *
        (0.5 +
          0.3 * Math.sin(u + seed) +
          0.16 * Math.sin(u * 3 + seed * 2) +
          0.1 * Math.sin(u * 7 + seed))
    );
  };
  const farTops: number[] = [];
  const midTops: number[] = [];
  const nearTops: number[] = [];
  for (let x = 0; x < ART_W; x += 1) {
    farTops.push(Math.round(fieldTop(x, 108, 10, 0.4)));
    midTops.push(Math.round(fieldTop(wrap(x + 80, ART_W), 118, 12, 1.2)));
    nearTops.push(Math.round(fieldTop(wrap(x + 160, ART_W), 126, 8, 2.1)));
  }
  for (let x = 0; x < ART_W; x += 1) {
    const tFar = farTops[x]!;
    const tMid = midTops[x]!;
    const tNear = nearTops[x]!;
    for (let y = tFar; y < 132; y += 1) pxl(g, x, y, S8.prairieFar);
    for (let y = tMid; y < 132; y += 1) pxl(g, x, y, S8.prairie);
    for (let y = tNear; y < 132; y += 1) pxl(g, x, y, S8.prairieDark);
    if (hash(wrap(x + off, ART_W) * 1.4) > 0.88) {
      pxl(g, x, tNear + 1, S8.fieldEdge);
    }
  }
  // Full-width y dither: the same at every x, so it is safe inside the tile.
  dither(g, 0, 120, ART_W, 8, null, S8.chalk, 0.15, 0.55);
  return c;
}

let cfCache: PixelCanvas | null = null;
let lmCache: PixelCanvas | null = null;
let usCache: PixelCanvas | null = null;

function cathedralCached(): PixelCanvas {
  if (!cfCache) cfCache = cathedralOfThePlains();
  return cfCache;
}

function libertyCached(): PixelCanvas {
  if (!lmCache) lmCache = libertyMemorial();
  return lmCache;
}

function unionCached(): PixelCanvas {
  if (!usCache) usCache = unionStationSkyline();
  return usCache;
}

function libertyCx(p: number): number {
  return 960 + LM_W - ((p - 0.72) / 0.26) * (960 + LM_W * 2);
}

export function cathedralIdentifyingBox(progress: number): {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
} {
  const cx = Math.round(heroCenterX(CF_CANVAS_W, progress) / 2);
  const x = Math.round(cx - CF_W / 2 - 1);
  const y = HORIZON - CF_H - 1;
  return { x0: x, y0: y, x1: x + CF_W + 2, y1: y + CF_H + 2 };
}

export function hero8(p: number): PixelCanvas {
  const [c, g] = mk();
  if (p <= 0.92) {
    const img = cathedralCached();
    const cx = heroCenterX(CF_CANVAS_W, p) / 2;
    blit(g, img, Math.round(cx - CF_W / 2 - 1), HORIZON - CF_H - 1);
  }
  if (p >= 0.72) {
    const us = unionCached();
    const ucx = heroCenterX(US_W * 2, p, 0.72, 0.98) / 2;
    blit(g, us, Math.round(ucx - US_W / 2), HORIZON - US_H + 4);
    const lm = libertyCached();
    const lcx = libertyCx(p) / 2;
    blit(g, lm, Math.round(lcx - LM_W / 2), HORIZON - LM_H);
  }
  return c;
}

const propArt8 = new Map<string, PixelCanvas | undefined>();

/** Prop art by kind, built once. Shared: draw it, never draw onto it. */
function propImage8(kind: string): PixelCanvas | undefined {
  if (!propArt8.has(kind)) propArt8.set(kind, buildPropImage8(kind));
  return propArt8.get(kind);
}

function buildPropImage8(kind: string): PixelCanvas | undefined {
  if (kind === "bb") return billboard();
  if (kind === "gas") return gasSign();
  if (kind === "barn") return barn();
  if (kind === "barrel") return barrel();
  if (kind === "cone") return coneGate();
  if (kind === "fence") return fencePost();
  if (kind === "mo") return sign(["WELCOME TO", "MISSOURI"], PAPER);
  if (kind === "ks") return sign(["KANSAS"], PAPER);
  return undefined;
}

export const FRAME_PROPS_S8 = {
  p10: [
    ["barn", 24],
    ["bb", 8],
    ["fence", 100],
    ["barn", 340],
    ["cone", 420],
  ],
  p40: [
    ["barrel", 18],
    ["cone", 70],
    ["bb", 8],
    ["barn", 340],
    ["fence", 400],
    ["barrel", 450],
  ],
  p50: [
    ["barn", 24],
    ["bb", 8],
    ["gas", 380],
    ["cone", 440],
  ],
  p70: [
    ["barrel", 12],
    ["cone", 70],
    ["bb", 8],
    ["barn", 340],
    ["barrel", 420],
  ],
  p90: [
    ["barn", 24],
    ["bb", 8],
    ["fence", 100],
    ["cone", 380],
  ],
  p93: [
    ["barn", 20],
    ["bb", 8],
    ["mo", 340],
    ["fence", 420],
  ],
} as const;

function propsForStage8(p: number): readonly PropSlot[] {
  if (p < 0.3) return FRAME_PROPS_S8.p10;
  if (p < 0.48) return FRAME_PROPS_S8.p40;
  if (p < 0.58) return FRAME_PROPS_S8.p50;
  if (p < 0.88) return FRAME_PROPS_S8.p70;
  if (p < STATE_CROSSING_S8) return FRAME_PROPS_S8.p90;
  return FRAME_PROPS_S8.p93;
}

export function propsSlots8(p: number, scroll: number): readonly PropSlot[] {
  const scrollS = scrollForParallaxBand(scroll, "gameplay");
  const off = wrap(Math.round((scrollS * PARALLAX.props) / 2), ART_W);
  return propsForStage8(p).map(
    (slot) => [slot[0], wrap(slot[1] - off, ART_W)] as const,
  );
}

function boxesOverlap(
  a: { x0: number; y0: number; x1: number; y1: number },
  b: { x0: number; y0: number; x1: number; y1: number },
): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

export function propSlotDrawBounds8(
  slot: PropSlot,
): { x0: number; y0: number; x1: number; y1: number } | null {
  const img = propImage8(slot[0]);
  if (!img) return null;
  const y0 = HORIZON - img.height + 1;
  return { x0: slot[1], y0, x1: slot[1] + img.width, y1: y0 + img.height };
}

export function placedPropSlots8(p: number, scroll: number): readonly PropSlot[] {
  const slots = propsSlots8(p, scroll);
  const exclude =
    p >= 0.15 && p <= 0.85 ? cathedralIdentifyingBox(p) : undefined;
  if (!exclude) return slots;
  return slots.filter((slot) => {
    const b = propSlotDrawBounds8(slot);
    if (!b) return true;
    return !boxesOverlap(b, exclude);
  });
}

export function props8(slots: readonly PropSlot[]): PixelCanvas {
  const [c, g] = mk();
  for (const slot of slots) {
    const img = propImage8(slot[0]);
    if (!img) continue;
    blit(g, img, slot[1], HORIZON - img.height + 1);
  }
  return c;
}

const milePosts8 = new Map<number, PixelCanvas>();

function milePost8(n: number): PixelCanvas {
  let img = milePosts8.get(n);
  if (img === undefined) {
    img = milePost(n);
    milePosts8.set(n, img);
  }
  return img;
}

// The posts repeat every 160 art pixels and their numbers step at the wrap,
// so they are not a 480-pixel tile: the road is cached, the posts drawn on it.
export function fg8(scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(cachedLayer("s8:fg:road", buildRoad8), 0, 0);
  const loop = 160;
  const off = parallaxOffset(scroll, PARALLAX.fg, "gameplay", loop);
  for (let x = 24 - off; x < ART_W; x += loop) {
    blit(g, milePost8(168 + Math.floor((x + off) / loop)), x, 255);
  }
  return c;
}

function buildRoad8(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S8.road);
  rect(g, 0, 250, ART_W, 1, INK);
  rect(g, 0, 251, ART_W, 3, S8.chalk);
  rect(g, 0, 254, ART_W, 1, INK);
  rect(g, 0, 255, ART_W, 15, S8.road);
  return c;
}

export function composeStage8(
  g: CanvasRenderingContext2D,
  progress: number,
  scroll: number,
): void {
  const layers = [
    sky8(progress),
    sun8(progress),
    clouds8(scroll),
    mid8(scroll),
    hero8(progress),
    props8(placedPropSlots8(progress, scroll)),
  ];
  for (const layer of layers) {
    g.drawImage(layer, 0, 0, ART_W * 2, ART_H * 2);
  }
}

export function composeFg8(
  g: CanvasRenderingContext2D,
  scroll: number,
): void {
  g.drawImage(fg8(scroll), 0, 0, ART_W * 2, ART_H * 2);
}

export function skyStack8(p: number, scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(sky8(p), 0, 0);
  g.drawImage(sun8(p), 0, 0);
  g.drawImage(clouds8(scroll), 0, 0);
  return c;
}

export const art: StageArt = {
  sky: skyStack8,
  mid: (_p, scroll) => mid8(scroll),
  hero: hero8,
  props: (p, scroll) => props8(placedPropSlots8(p, scroll)),
  fg: fg8,
  composeBackground: composeStage8,
  composeForeground: composeFg8,
};
