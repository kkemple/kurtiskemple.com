import {
  ART_H,
  ART_HORIZON,
  ART_W,
  heroCenterX,
  INK,
  PAPER,
  PARALLAX,
  S7,
  STATE_CROSSING_S7,
  scrollForParallaxBand,
  WHITE,
} from "../palette";
import {
  billboard,
  gasSign,
  milePost,
  sign,
} from "../scenery-props";
import {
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
import { type StageArt } from "./common";

export const BB_W = 72;
export const BB_H = 96;
export type Stage07PropSlot =
  | readonly [string, number]
  | readonly [string, number, unknown];

type Bounds = { x0: number; y0: number; x1: number; y1: number };

const HORIZON = ART_HORIZON;
const CLOUD_LOOP = ART_W;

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
  top: string,
  high: string,
  mid: string,
  low: string,
): readonly (readonly [number, number, string, string])[] {
  return [
    [0, 18, top, top],
    [18, 28, top, high],
    [28, 44, high, high],
    [44, 56, high, mid],
    [56, 78, mid, mid],
    [78, 92, mid, low],
    [92, 132, low, low],
  ];
}

type SkyTone7 = "dawn" | "day" | "gold" | "dusk";

function skyTone7(p: number): SkyTone7 {
  if (p >= 0.92) return "dusk";
  if (p >= 0.7) return "gold";
  if (p < 0.1) return "dawn";
  return "day";
}

export function sky7(p: number): PixelCanvas {
  const tone = skyTone7(p);
  return cachedLayer(`s7:sky:${tone}`, () => buildSky7(tone));
}

function buildSky7(tone: SkyTone7): PixelCanvas {
  const [c, g] = mk();
  const dawn = tone === "dawn";
  const gold = tone === "gold";
  const dusk = tone === "dusk";
  const bands = dusk
    ? skyBands(S7.skyDuskTop, S7.skyDuskMid, S7.skyDuskLow, S7.wheatFar)
    : gold
      ? skyBands(S7.skyTop, S7.skyHigh, S7.skyGold, S7.skyDawn)
      : dawn
        ? skyBands(S7.skyDawn, S7.skyGold, S7.skyHigh, S7.skyLow)
        : skyBands(S7.skyTop, S7.skyHigh, S7.skyMid, S7.skyLow);
  for (const [y0, y1, a, b] of bands) {
    if (a === b) rect(g, 0, y0, ART_W, y1 - y0, a);
    else dither(g, 0, y0, ART_W, y1 - y0, a, b, 0, 1);
  }
  return c;
}

export function sun7(p: number): PixelCanvas {
  const dusk = p >= 0.92;
  const gold = p >= 0.7;
  const key = dusk ? "s7:sun:dusk" : gold ? "s7:sun:gold" : "s7:sun:day";
  return cachedLayer(key, () => buildSun7(dusk, gold));
}

function buildSun7(dusk: boolean, gold: boolean): PixelCanvas {
  const [c, g] = mk();
  const cx = dusk ? 420 : gold ? 390 : 360;
  const cy = dusk ? 96 : gold ? 58 : 28;
  const glow = dusk || gold ? S7.skyGold : PAPER;
  const core = dusk ? S7.wheat : gold ? S7.skyDawn : PAPER;
  for (let y = -16; y <= 16; y += 1) {
    for (let x = -16; x <= 16; x += 1) {
      const d = Math.sqrt(x * x + y * y);
      if (d > 9 && d <= 16 && ((x + y + cx) & 1) === 0 && ((x + cx) & 1) === 0) {
        pxl(g, cx + x, cy + y, glow);
      }
    }
  }
  disc(g, cx, cy, 9, core);
  return c;
}

export function clouds7(scroll: number, p: number): PixelCanvas {
  if (p >= 0.95) return cachedLayer("s7:clouds:none", () => mk()[0]);
  const off = parallaxOffset(scroll, PARALLAX.clouds, "far", CLOUD_LOOP);
  return tiledLayer("s7:clouds", off, buildClouds7);
}

function buildClouds7(off: number): PixelCanvas {
  const [c, g] = mk();
  const puff = (x0: number, y0: number, w: number) => {
    rect(g, x0 + 4, y0 + 3, w - 8, 3, S7.cloud);
    rect(g, x0 + 10, y0, w - 20, 4, S7.cloud);
    rect(g, x0, y0 + 5, w, 2, S7.cloudShadow);
    rect(g, x0 + 6, y0 + 5, w - 12, 1, S7.cloudShadow);
  };
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    puff(x0 + 40, 18, 56);
    puff(x0 + 180, 10, 40);
    puff(x0 + 310, 26, 48);
  }
  return c;
}

function wheatField(
  g: CanvasRenderingContext2D,
  off: number,
  base: number,
  amp: number,
  far: boolean,
): void {
  const topCol = far ? S7.wheatFar : S7.wheat;
  const body = far ? S7.wheat : S7.wheatDark;
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    const top = Math.round(
      base -
        amp *
          (0.55 +
            0.22 * Math.sin(u * 2 + 0.4) +
            0.14 * Math.sin(u * 5 + 1.2) +
            0.08 * Math.sin(u * 11)),
    );
    for (let y = top; y < HORIZON; y += 1) {
      g.fillStyle = y < top + 2 ? topCol : body;
      g.fillRect(x, y, 1, 1);
    }
    if (!far && hash(wrap(x + off, ART_W) * 1.7) > 0.92) {
      pxl(g, x, top + 1, S7.hay);
    }
  }
}

function chalkRidge(g: CanvasRenderingContext2D, off: number): void {
  const base = HORIZON;
  for (let x = 0; x < ART_W; x += 1) {
    const t = wrap(x + off, ART_W);
    const u = (t / ART_W) * Math.PI * 2;
    const pulse =
      Math.max(0, Math.sin(u * 3 + 0.4)) * 0.7 +
      Math.max(0, Math.sin(u * 5 + 1.8)) * 0.45;
    let rise = Math.round(8 + pulse * 22);
    if (hash(t * 1.3) > 0.88) rise += 3;
    const top = base - rise;
    const lit = Math.sin(u * 3 + 0.4) >= 0;
    for (let y = top; y < base; y += 1) {
      const d = y - top;
      const col: string =
        d < 2
          ? lit
            ? S7.chalkLight
            : S7.chalk
          : lit
            ? S7.chalk
            : S7.chalkShadow;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
    pxl(g, x, top, S7.chalkShadow);
  }
}

export function mid7(scroll: number, p: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.mid, "mid", ART_W);
  const chalk = p >= 0.35;
  const fields = tiledLayer(
    chalk ? "s7:mid:chalk" : "s7:mid:plain",
    off,
    (o) => buildFields7(o, chalk),
  );
  const kansas = smooth(STATE_CROSSING_S7 - 0.04, STATE_CROSSING_S7 + 0.06, p);
  if (kansas <= 0.2) return fields;
  // The Kansas haze is the same at every x, so it stays out of the moving
  // tile. It is cached once fully faded in, and drawn per frame while fading.
  const [c, g] = mk();
  g.drawImage(fields, 0, 0);
  if (kansas >= 1) {
    g.drawImage(cachedLayer("s7:mid:kansas", () => buildKansasHaze7(1)), 0, 0);
  } else {
    dither(g, 0, 112, ART_W, 20, null, S7.wheatFar, 0, kansas * 0.35);
  }
  return c;
}

function buildKansasHaze7(kansas: number): PixelCanvas {
  const [c, g] = mk();
  dither(g, 0, 112, ART_W, 20, null, S7.wheatFar, 0, kansas * 0.35);
  return c;
}

function buildFields7(off: number, chalk: boolean): PixelCanvas {
  const [c, g] = mk();
  wheatField(g, off, 118, 6, true);
  wheatField(g, wrap(off + 61, ART_W), 126, 5, false);
  if (chalk) chalkRidge(g, wrap(off + 17, ART_W));
  return c;
}

export function farTurbines7(p: number): PixelCanvas {
  const early = p < 0.5;
  return cachedLayer(early ? "s7:turbines:early" : "s7:turbines:late", () =>
    buildFarTurbines7(early),
  );
}

function buildFarTurbines7(early: boolean): PixelCanvas {
  const [c, g] = mk();
  const spots = early ? [90, 210, 340] : [70, 180, 290, 400];
  for (const x of spots) {
    const scale = x % 3 === 0 ? 0.75 : 1;
    const mastH = Math.round(42 * scale);
    const hubY = HORIZON - 10 - mastH;
    const col = S7.turbineFar;
    rect(g, x, hubY, 2, mastH, col);
    disc(g, x + 1, hubY, 2, S7.chalkShadow);
    const blade = Math.round(15 * scale);
    line(g, x + 1, hubY, x + 1 + blade, hubY - Math.round(blade * 0.3), col);
    line(g, x + 1, hubY, x + 1 - Math.round(blade * 0.5), hubY + Math.round(blade * 0.5), col);
    line(g, x + 1, hubY, x + 1 + Math.round(blade * 0.15), hubY + blade, col);
  }
  return c;
}

export function buffaloBill(): PixelCanvas {
  const [c, g] = mk(BB_W, BB_H);
  const bronze = S7.bronze;
  const lit = S7.bronzeLight;
  const dark = S7.bronzeDark;
  rect(g, 8, BB_H - 6, BB_W - 16, 6, dark);
  rect(g, 10, BB_H - 8, BB_W - 20, 2, lit);
  rect(g, 18, 62, 10, 28, bronze);
  rect(g, 18, 62, 3, 28, lit);
  rect(g, 25, 62, 3, 28, dark);
  rect(g, 14, 54, 38, 14, bronze);
  rect(g, 14, 54, 38, 3, lit);
  rect(g, 14, 65, 38, 3, dark);
  rect(g, 48, 58, 14, 8, bronze);
  rect(g, 58, 52, 8, 10, bronze);
  pxl(g, 64, 50, lit);
  rect(g, 12, 66, 8, 18, dark);
  rect(g, 42, 68, 8, 16, dark);
  rect(g, 8, 80, 12, 6, bronze);
  rect(g, 44, 82, 14, 5, bronze);
  rect(g, 26, 36, 14, 20, bronze);
  rect(g, 26, 36, 4, 20, lit);
  rect(g, 36, 36, 4, 20, dark);
  rect(g, 22, 30, 22, 10, bronze);
  rect(g, 22, 30, 22, 2, lit);
  rect(g, 28, 22, 12, 10, bronze);
  rect(g, 28, 22, 12, 2, lit);
  rect(g, 26, 16, 16, 8, dark);
  rect(g, 24, 14, 20, 4, bronze);
  rect(g, 30, 10, 8, 6, lit);
  rect(g, 40, 24, 18, 4, bronze);
  rect(g, 54, 18, 4, 12, bronze);
  rect(g, 56, 14, 6, 6, lit);
  disc(g, 34, 26, 2, dark);
  line(g, 40, 40, 56, 34, dark);
  line(g, 40, 42, 52, 48, dark);
  return outline(c, dark);
}

let bbCache: PixelCanvas | null = null;

function buffaloCached(): PixelCanvas {
  if (!bbCache) bbCache = buffaloBill();
  return bbCache;
}

export function buffaloBillIdentifyingBox(progress: number): Bounds {
  const cx = Math.round(heroCenterX(BB_W * 2, progress) / 2);
  const x = Math.round(cx - BB_W / 2);
  const y = HORIZON - BB_H;
  return { x0: x, y0: y, x1: x + BB_W, y1: y + BB_H };
}

export function hero7(p: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(farTurbines7(p), 0, 0);
  const img = buffaloCached();
  const cx = heroCenterX(BB_W * 2, p) / 2;
  blit(g, img, Math.round(cx - BB_W / 2), HORIZON - BB_H);
  return c;
}

function grainElevator(): PixelCanvas {
  return propCanvas(
    36,
    64,
    (g) => {
      rect(g, 6, 18, 24, 46, S7.elevator);
      rect(g, 6, 18, 4, 46, WHITE);
      rect(g, 26, 18, 4, 46, S7.elevatorShadow);
      rect(g, 4, 14, 28, 6, S7.elevatorRoof);
      rect(g, 10, 4, 16, 12, S7.elevator);
      rect(g, 10, 4, 16, 2, WHITE);
      rect(g, 14, 0, 8, 6, S7.elevatorRoof);
      for (let y = 24; y < 58; y += 8) {
        rect(g, 12, y, 4, 4, INK);
        rect(g, 20, y, 4, 4, INK);
      }
      rect(g, 0, 48, 8, 16, S7.elevatorShadow);
      rect(g, 28, 44, 8, 20, S7.elevatorShadow);
    },
    INK,
  );
}

function hayBale(): PixelCanvas {
  return propCanvas(
    28,
    18,
    (g) => {
      disc(g, 14, 10, 10, S7.hay);
      disc(g, 12, 8, 7, S7.hay);
      rect(g, 4, 10, 20, 6, S7.hayDark);
      for (let x = 6; x < 24; x += 4) pxl(g, x, 8, S7.hayDark);
    },
    INK,
  );
}

function fencePost(): PixelCanvas {
  return propCanvas(
    10,
    28,
    (g) => {
      rect(g, 3, 0, 3, 28, S7.fence);
      rect(g, 0, 6, 10, 2, S7.fence);
      rect(g, 0, 16, 10, 2, S7.fence);
    },
    INK,
  );
}

function windTurbineProp(): PixelCanvas {
  return propCanvas(
    28,
    56,
    (g) => {
      rect(g, 12, 14, 3, 42, S7.turbine);
      rect(g, 12, 14, 1, 42, S7.chalkShadow);
      disc(g, 13, 14, 3, S7.chalkShadow);
      line(g, 13, 14, 26, 6, S7.turbine);
      line(g, 13, 14, 2, 24, S7.turbine);
      line(g, 13, 14, 18, 30, S7.turbine);
    },
    INK,
  );
}

const propArt7 = new Map<string, PixelCanvas | undefined>();

/** Prop art by kind, built once. Shared: draw it, never draw onto it. */
export function propImage7(kind: string): PixelCanvas | undefined {
  if (!propArt7.has(kind)) propArt7.set(kind, buildPropImage7(kind));
  return propArt7.get(kind);
}

function buildPropImage7(kind: string): PixelCanvas | undefined {
  if (kind === "bb") return billboard();
  if (kind === "gas") return gasSign();
  if (kind === "elev") return grainElevator();
  if (kind === "hay") return hayBale();
  if (kind === "fence") return fencePost();
  if (kind === "turb") return windTurbineProp();
  if (kind === "ks") return sign(["WELCOME TO", "KANSAS"], PAPER);
  if (kind === "hays") return sign(["HAYS", "CITY LIMITS"], WHITE);
  return undefined;
}

export const FRAME_PROPS_S7 = {
  p10: [
    ["fence", 18],
    ["hay", 70],
    ["bb", 140],
    ["elev", 250],
    ["fence", 340],
    ["turb", 420],
  ],
  p40: [
    ["hay", 12],
    ["fence", 60],
    ["elev", 120],
    ["bb", 220],
    ["hay", 320],
    ["turb", 400],
  ],
  p50: [
    ["fence", 8],
    ["hay", 54],
    ["gas", 180],
    ["bb", 280],
    ["elev", 360],
    ["turb", 440],
  ],
  p55: [
    ["fence", 20],
    ["ks", 110],
    ["hay", 190],
    ["bb", 270],
    ["elev", 360],
    ["turb", 450],
  ],
  p75: [
    ["hay", 16],
    ["elev", 80],
    ["fence", 160],
    ["bb", 240],
    ["hay", 340],
    ["turb", 420],
  ],
  p92: [
    ["elev", 30],
    ["hays", 120],
    ["bb", 210],
    ["fence", 300],
    ["hay", 370],
    ["elev", 440],
  ],
} as const;

function propsForStage7(p: number): readonly Stage07PropSlot[] {
  if (p < 0.35) return FRAME_PROPS_S7.p10;
  if (p < STATE_CROSSING_S7) return FRAME_PROPS_S7.p40;
  if (p < 0.52) return FRAME_PROPS_S7.p50;
  if (p < 0.62) return FRAME_PROPS_S7.p55;
  if (p < 0.9) return FRAME_PROPS_S7.p75;
  return FRAME_PROPS_S7.p92;
}

export function propsSlots7(
  p: number,
  scroll: number,
): readonly Stage07PropSlot[] {
  const scrollS = scrollForParallaxBand(scroll, "gameplay");
  const off = wrap(Math.round((scrollS * PARALLAX.props) / 2), ART_W);
  return propsForStage7(p).map(
    (slot) => [slot[0], wrap(slot[1] - off, ART_W)] as const,
  );
}

function boxesOverlap(a: Bounds, b: Bounds): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

export function propSlotDrawBounds7(slot: Stage07PropSlot): Bounds | null {
  const kind = slot[0];
  const x = slot[1];
  const img = propImage7(kind);
  if (!img) return null;
  const y0 = HORIZON - img.height + 1;
  return { x0: x, y0, x1: x + img.width, y1: y0 + img.height };
}

export function placedPropSlots7(
  p: number,
  scroll: number,
): readonly Stage07PropSlot[] {
  const exclude = buffaloBillIdentifyingBox(p);
  const slots = propsSlots7(p, scroll);
  return slots.filter((slot) => {
    const b = propSlotDrawBounds7(slot);
    if (!b) return false;
    return !boxesOverlap(b, exclude);
  });
}

export function props7(slots: readonly Stage07PropSlot[]): PixelCanvas {
  const [c, g] = mk();
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    const img = propImage7(kind);
    if (!img) continue;
    blit(g, img, x, HORIZON - img.height + 1);
  }
  return c;
}

const milePosts7 = new Map<number, PixelCanvas>();

function milePost7(n: number): PixelCanvas {
  let img = milePosts7.get(n);
  if (img === undefined) {
    img = milePost(n);
    milePosts7.set(n, img);
  }
  return img;
}

// The posts repeat every 160 art pixels and their numbers step at the wrap,
// so they are not a 480-pixel tile: the road is cached, the posts drawn on it.
export function fg7(scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(cachedLayer("s7:fg:road", buildRoad7), 0, 0);
  const loop = 160;
  const off = parallaxOffset(scroll, PARALLAX.fg, "gameplay", loop);
  for (let x = 20 - off; x < ART_W; x += loop) {
    blit(g, milePost7(70 + Math.floor((x + off) / loop)), x, 255);
  }
  for (let x = 90 - off; x < ART_W; x += 48) {
    rect(g, x, 252, 2, 10, S7.fence);
  }
  return c;
}

function buildRoad7(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S7.roadDark);
  rect(g, 0, 250, ART_W, 1, INK);
  for (let x = 0; x < ART_W; x += 1) {
    const u = (x / ART_W) * Math.PI * 2;
    const h = 2 + Math.round(1.5 * Math.sin(u * 5) + Math.sin(u * 11));
    rect(g, x, 251, 1, h, S7.road);
  }
  return c;
}

export function composeStage07(
  g: CanvasRenderingContext2D,
  progress: number,
  scroll: number,
): void {
  const layers = [
    sky7(progress),
    sun7(progress),
    clouds7(scroll, progress),
    mid7(scroll, progress),
    hero7(progress),
    props7(placedPropSlots7(progress, scroll)),
  ];
  for (const layer of layers) g.drawImage(layer, 0, 0, ART_W * 2, ART_H * 2);
}

export function composeStage07Fg(
  g: CanvasRenderingContext2D,
  scroll: number,
): void {
  g.drawImage(fg7(scroll), 0, 0, ART_W * 2, ART_H * 2);
}

export function skyStack7(p: number, scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(sky7(p), 0, 0);
  g.drawImage(sun7(p), 0, 0);
  g.drawImage(clouds7(scroll, p), 0, 0);
  return c;
}

export const art: StageArt = {
  sky: skyStack7,
  mid: (p, scroll) => mid7(scroll, p),
  hero: hero7,
  props: (p, scroll) => props7(placedPropSlots7(p, scroll)),
  fg: fg7,
  composeBackground: composeStage07,
  composeForeground: composeStage07Fg,
};
