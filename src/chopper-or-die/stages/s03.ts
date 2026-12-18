import {
  ART_HORIZON,
  ART_W,
  heroCenterX,
  INK,
  PAPER,
  PARALLAX,
  S3,
  scrollForParallaxBand,
  WHITE,
  WW_CANVAS_W,
  WW_P_IN,
  WW_P_OUT,
  YELLOW,
} from "../palette";
import {
  bayer,
  blit,
  disc,
  dither,
  hash,
  line,
  mk,
  mixDither,
  outline,
  propCanvas,
  pxl,
  rect,
  smooth,
  wrap,
  type PixelCanvas,
} from "../pixel";
import { billboard, gasSign, milePost, sign } from "../scenery-props";
import { cachedLayer, tiledLayer } from "../layer-cache";
import { type StageArt, boxesOverlap, stackArt } from "./common";

export const WW_W = 75;
export const WW_H = 95;
export { WW_CANVAS_W, WW_P_IN, WW_P_OUT };

const HORIZON = ART_HORIZON;
const CLOUD_LOOP = ART_W;

export type PropSlot = readonly [string, number] | readonly [string, number, unknown];

function layerOff(
  scroll: number,
  parallax: number,
  band: "far" | "mid" | "gameplay",
  loop: number,
): number {
  const s = scrollForParallaxBand(scroll, band);
  return wrap(Math.round((s * parallax) / 2), loop);
}

function ridge(
  g: CanvasRenderingContext2D,
  opts: {
    off: number;
    base: number;
    amp: number;
    harm: readonly number[];
    colTop: string;
    colBody: string;
    colEdge?: string;
    seed?: number;
    depth?: number;
    flat?: number;
  },
): void {
  const {
    off,
    base,
    amp,
    harm,
    colTop,
    colBody,
    colEdge,
    seed = 0,
    depth = 132,
    flat = 0,
  } = opts;
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    let h = 0.5;
    for (let k = 0; k < harm.length; k += 1) {
      h += harm[k]! * Math.sin(u * (k * 2 + 1) + seed + k);
    }
    let top = Math.round(base - amp * h);
    if (flat > 0) {
      const mesa = 0.5 + 0.5 * Math.sin(u * 3.2 + seed);
      if (mesa > 0.72) top = Math.round(base - amp * (0.35 + flat * mesa));
    }
    for (let y = top; y < depth; y += 1) {
      g.fillStyle = y < top + 2 ? colTop : colBody;
      g.fillRect(x, y, 1, 1);
    }
    if (colEdge) pxl(g, x, top - 1, colEdge);
  }
}

export function wendoverWill(lit: boolean): PixelCanvas {
  const [c, g] = mk(WW_W, WW_H);
  const body = lit ? S3.ridgeDark : S3.ridge;
  const shade = lit ? INK : S3.ridgeDark;
  const edge = lit ? S3.neon : S3.ridgeDark;
  const boot = lit ? S3.neonGlow : S3.mesaShadow;
  rect(g, 28, 18, 20, 8, body);
  rect(g, 24, 20, 28, 4, body);
  rect(g, 32, 10, 12, 10, body);
  rect(g, 30, 8, 16, 3, shade);
  rect(g, 28, 12, 4, 2, shade);
  rect(g, 34, 26, 12, 28, body);
  rect(g, 34, 26, 3, 28, shade);
  rect(g, 43, 26, 3, 28, lit ? edge : shade);
  rect(g, 30, 30, 6, 10, body);
  rect(g, 46, 30, 6, 8, body);
  for (let i = 0; i < 18; i += 1) {
    const x = 50 + Math.floor(i * 0.55);
    const y = 22 - i;
    rect(g, x, y, 4, 4, body);
    if (lit && i % 3 === 0) pxl(g, x + 3, y, YELLOW);
  }
  rect(g, 58, 4, 8, 6, body);
  rect(g, 60, 2, 4, 3, shade);
  if (lit) {
    pxl(g, 62, 3, YELLOW);
    pxl(g, 61, 5, S3.neon);
  }
  rect(g, 36, 54, 8, 28, body);
  rect(g, 44, 54, 8, 28, body);
  rect(g, 36, 54, 2, 28, shade);
  rect(g, 50, 54, 2, 28, shade);
  rect(g, 34, 80, 12, 6, boot);
  rect(g, 44, 80, 12, 6, boot);
  rect(g, 32, 84, 14, 4, shade);
  rect(g, 44, 84, 14, 4, shade);
  rect(g, 30, 88, 16, 4, edge);
  rect(g, 44, 88, 16, 4, edge);
  rect(g, 26, 92, 24, 3, shade);
  if (lit) {
    for (const [x, y] of [
      [36, 14],
      [40, 28],
      [42, 40],
      [38, 56],
      [46, 66],
      [52, 18],
      [56, 12],
    ] as const) {
      pxl(g, x, y, YELLOW);
    }
    line(g, 34, 26, 34, 52, edge);
    line(g, 45, 26, 45, 52, edge);
    line(g, 50, 22, 64, 6, edge);
  }
  return outline(c, edge);
}

function sagebrush(): PixelCanvas {
  return propCanvas(
    28,
    18,
    (g) => {
      rect(g, 12, 12, 4, 6, INK);
      for (const [x, y, w] of [
        [4, 8, 10],
        [10, 4, 12],
        [16, 8, 10],
        [8, 10, 14],
      ] as const) {
        disc(g, x + w / 2, y + 4, Math.floor(w / 2), S3.sage);
        disc(g, x + w / 2 - 2, y + 2, Math.floor(w / 3), S3.sageFar);
      }
      dither(g, 2, 10, 24, 6, null, S3.sageDark, 0, 0.55);
    },
    INK,
  );
}

function fencePost(): PixelCanvas {
  return propCanvas(
    10,
    36,
    (g) => {
      rect(g, 3, 0, 4, 36, S3.mesaShadow);
      rect(g, 4, 0, 2, 36, S3.mesa);
      rect(g, 0, 8, 10, 2, INK);
      rect(g, 0, 20, 10, 2, INK);
    },
    INK,
  );
}

function nextServices(): PixelCanvas {
  return sign(["NEXT", "SERVICES"], PAPER, INK, 12);
}

const propArt = new Map<string, PixelCanvas | undefined>();

/** Prop art by kind, built once. Shared: draw it, never draw onto it. */
export function propImage3(kind: string): PixelCanvas | undefined {
  if (!propArt.has(kind)) propArt.set(kind, buildPropImage3(kind));
  return propArt.get(kind);
}

function buildPropImage3(kind: string): PixelCanvas | undefined {
  if (kind === "bb") return billboard();
  if (kind === "sage") return sagebrush();
  if (kind === "fence") return fencePost();
  if (kind === "next") return nextServices();
  if (kind === "gas") return gasSign();
  return undefined;
}

export const FRAME_PROPS_S3 = {
  p10: [
    ["sage", 18],
    ["fence", 90],
    ["bb", 160],
    ["sage", 260],
    ["fence", 340],
    ["sage", 420],
  ],
  p30: [
    ["sage", 12],
    ["next", 70],
    ["bb", 180],
    ["gas", 300],
    ["fence", 380],
    ["sage", 440],
  ],
  p50: [
    ["fence", 20],
    ["sage", 80],
    ["bb", 150],
    ["sage", 250],
    ["fence", 330],
    ["sage", 410],
  ],
  p65: [
    ["sage", 8],
    ["gas", 100],
    ["bb", 200],
    ["fence", 300],
    ["sage", 380],
    ["fence", 450],
  ],
  p80: [
    ["sage", 30],
    ["fence", 110],
    ["bb", 190],
    ["sage", 280],
    ["fence", 360],
    ["sage", 430],
  ],
  p95: [
    ["fence", 40],
    ["sage", 120],
    ["bb", 210],
    ["sage", 320],
    ["fence", 400],
  ],
} as const;

function propsForProgress(p: number): readonly PropSlot[] {
  if (p < 0.25) return FRAME_PROPS_S3.p10;
  if (p < 0.4) return FRAME_PROPS_S3.p30;
  if (p < 0.6) return FRAME_PROPS_S3.p50;
  if (p < 0.75) return FRAME_PROPS_S3.p65;
  if (p < 0.9) return FRAME_PROPS_S3.p80;
  return FRAME_PROPS_S3.p95;
}

export function propsForStage3(p: number, scroll: number): readonly PropSlot[] {
  const scrollS = scrollForParallaxBand(scroll, "gameplay");
  const off = wrap(Math.round((scrollS * PARALLAX.props) / 2), ART_W);
  return propsForProgress(p).map(
    (slot) => [slot[0], wrap(slot[1] - off, ART_W)] as const,
  );
}

export function willIdentifyingBox(progress: number): {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
} | null {
  if (progress < WW_P_IN || progress > WW_P_OUT) return null;
  const cx = Math.round(heroCenterX(WW_CANVAS_W, progress, WW_P_IN, WW_P_OUT) / 2);
  const x = Math.round(cx - WW_W / 2);
  const y = HORIZON - WW_H;
  return { x0: x, y0: y, x1: x + WW_W, y1: y + WW_H };
}

type SkyPhase3 = "day" | "eve" | "night";

export function sky3(p: number): PixelCanvas {
  const dusk = smooth(0.7, 0.92, p);
  const night = smooth(0.9, 1, p);
  const phase: SkyPhase3 = dusk < 0.5 ? "day" : night > 0.5 ? "night" : "eve";
  return cachedLayer(`s3:sky:${phase}`, () => buildSky3(phase));
}

function buildSky3(phase: SkyPhase3): PixelCanvas {
  const [c, g] = mk();
  const night = phase === "night" ? 1 : 0;
  const pick = (day: string, eve: string) => (phase !== "day" ? eve : day);
  const top = pick(S3.skyTop, night > 0.5 ? S3.duskTop : S3.duskMid);
  const mid = pick(S3.skyHigh, night > 0.5 ? S3.duskMid : S3.duskLow);
  const low = pick(S3.skyMid, night > 0.5 ? S3.duskLow : S3.duskHorizon);
  const ground = pick(S3.skyLow, S3.duskHorizon);
  rect(g, 0, 0, ART_W, 18, top);
  dither(g, 0, 18, ART_W, 10, top, mid, 0, 1);
  rect(g, 0, 28, ART_W, 24, mid);
  dither(g, 0, 52, ART_W, 12, mid, low, 0, 1);
  rect(g, 0, 64, ART_W, 40, low);
  dither(g, 0, 104, ART_W, 10, low, ground, 0, 1);
  rect(g, 0, 114, ART_W, 18, ground);
  return c;
}

const SUN3_R = 14;

export function sun3(p: number): PixelCanvas {
  const [c, g] = mk();
  if (p >= 0.95) return c;
  const dusk = p >= 0.78;
  const cx = Math.round(360 - smooth(0.1, 0.9, p) * 220);
  const cy = Math.round(28 + smooth(0.55, 0.92, p) * 70);
  // The sun moves every frame, so only its sprite is cached. The halo
  // checkerboard follows cx, so the day sprite is keyed on its parity.
  const parity = cx & 1;
  const sprite = cachedLayer(
    dusk ? "s3:sun:dusk" : `s3:sun:day:${parity}`,
    () => buildSun3(dusk, parity),
  );
  blit(g, sprite, cx - SUN3_R, cy - SUN3_R);
  return c;
}

function buildSun3(dusk: boolean, parity: number): PixelCanvas {
  const [c, g] = mk(SUN3_R * 2 + 1, SUN3_R * 2 + 1);
  const cx = SUN3_R;
  const cy = SUN3_R;
  if (dusk) {
    // The original also ran a dither here with t0 = t1 = 0, which draws nothing.
    disc(g, cx, cy, 12, S3.duskHorizon);
  } else {
    for (let y = -14; y <= 14; y += 1) {
      for (let x = -14; x <= 14; x += 1) {
        const d = Math.sqrt(x * x + y * y);
        if (d > 8 && d <= 14 && ((x + y + parity) & 1) === 0) {
          pxl(g, cx + x, cy + y, S3.skyHigh);
        }
      }
    }
    disc(g, cx, cy, 8, PAPER);
  }
  return c;
}

export function clouds3(scroll: number, p: number): PixelCanvas {
  if (p >= 0.88) return cachedLayer("s3:clouds:none", () => mk()[0]);
  const off = layerOff(scroll, PARALLAX.clouds, "far", CLOUD_LOOP);
  const eve = p >= 0.72;
  return tiledLayer(eve ? "s3:clouds:eve" : "s3:clouds:day", off, (o) =>
    buildClouds3(o, eve),
  );
}

function buildClouds3(off: number, eve: boolean): PixelCanvas {
  const [c, g] = mk();
  const col = eve ? S3.mesa : WHITE;
  const shade = eve ? S3.mesaShadow : S3.skyMid;
  const cloud = (x0: number, y0: number, w: number) => {
    rect(g, x0 + 4, y0 + 3, w - 8, 3, col);
    rect(g, x0 + 8, y0, w - 16, 4, col);
    rect(g, x0, y0 + 5, w, 2, shade);
  };
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    cloud(x0 + 40, 18, 48);
    cloud(x0 + 210, 28, 40);
    cloud(x0 + 360, 14, 36);
  }
  return c;
}

function farRidges(off: number): PixelCanvas {
  const [c, g] = mk();
  ridge(g, {
    off,
    base: 98,
    amp: 18,
    harm: [0.28, 0.12],
    colTop: S3.ridgeFar,
    colBody: S3.ridgeFar,
    seed: 2,
  });
  ridge(g, {
    off: off + 90,
    base: 110,
    amp: 16,
    harm: [0.24, 0.14],
    colTop: S3.ridge,
    colBody: S3.ridgeDark,
    seed: 5,
  });
  return c;
}

/** The mesa ridges, without the sage tufts (see drawMesaSage3). */
function basinMesas(off: number): PixelCanvas {
  const [c, g] = mk();
  ridge(g, {
    off,
    base: 108,
    amp: 14,
    harm: [0.22, 0.1],
    colTop: S3.mesaFar,
    colBody: S3.mesaFar,
    seed: 1,
    flat: 0.55,
  });
  ridge(g, {
    off: off + 130,
    base: 118,
    amp: 18,
    harm: [0.2, 0.12],
    colTop: S3.mesa,
    colBody: S3.mesaShadow,
    seed: 4,
    flat: 0.7,
  });
  return c;
}

/**
 * Sage tufts on the mesas. They sit at fixed screen columns and only switch on
 * and off with the scroll, so they do not slide with the tile and are drawn
 * per frame, only in the rows `rowOn` keeps (the rows where the mesa layer
 * survives the crossfades).
 */
function drawMesaSage3(
  g: CanvasRenderingContext2D,
  off: number,
  rowOn: (y: number) => boolean,
): void {
  for (let x = 8; x < ART_W - 8; x += 37) {
    if (hash(wrap(x + off, ART_W)) > 0.55) {
      const top = 118 - Math.floor(hash(x * 1.7) * 10);
      g.fillStyle = S3.sage;
      for (let y = top; y < top + 3; y += 1) {
        if (rowOn(y)) g.fillRect(x, y, 5, 1);
      }
      if (rowOn(top - 1)) pxl(g, x + 2, top - 1, S3.sageDark);
    }
  }
}

function duskBasin(off: number): PixelCanvas {
  const [c, g] = mk();
  ridge(g, {
    off,
    base: 100,
    amp: 20,
    harm: [0.26, 0.12],
    colTop: S3.ridge,
    colBody: S3.ridgeDark,
    seed: 7,
  });
  ridge(g, {
    off: off + 70,
    base: 116,
    amp: 16,
    harm: [0.22, 0.1],
    colTop: S3.mesaShadow,
    colBody: S3.ridgeDark,
    seed: 9,
    flat: 0.45,
  });
  return c;
}

/**
 * mixDither on a full-width layer takes row y from the second layer when
 * bayer(0, y) < w, so only four thresholds matter. Returns how many of them a
 * weight passes, and a weight that passes exactly that many.
 */
function mixStep(w: number): { n: number; rep: number } {
  const passed: number[] = [];
  for (let y = 0; y < 4; y += 1) {
    const t = bayer(0, y);
    if (t < w) passed.push(t);
  }
  const n = passed.length;
  if (n === 0) return { n, rep: 0 };
  if (n === 4) return { n, rep: 1 };
  return { n, rep: Math.max(...passed) + 0.01 };
}

export function mid3(scroll: number, p: number): PixelCanvas {
  const off = layerOff(scroll, PARALLAX.mid, "mid", ART_W);
  const mesa = mixStep(smooth(0.15, 0.28, p));
  const dusk = mixStep(smooth(0.82, 0.94, p));
  const ridges = tiledLayer(`s3:mid:${mesa.n}:${dusk.n}`, off, (o) =>
    buildMid3(o, mesa.rep, dusk.rep),
  );
  const [c, g] = mk();
  g.drawImage(ridges, 0, 0);
  if (mesa.n > 0) {
    drawMesaSage3(
      g,
      off,
      (y) => bayer(0, y) < mesa.rep && !(bayer(0, y) < dusk.rep),
    );
  }
  return c;
}

function buildMid3(off: number, tMesa: number, tDusk: number): PixelCanvas {
  let out = farRidges(off);
  if (tMesa > 0) out = mixDither(out, basinMesas(off), tMesa);
  if (tDusk > 0) out = mixDither(out, duskBasin(off), tDusk);
  return out;
}

let willCacheDay: PixelCanvas | null = null;
let willCacheLit: PixelCanvas | null = null;

function willCached(lit: boolean): PixelCanvas {
  if (lit) {
    if (!willCacheLit) willCacheLit = wendoverWill(true);
    return willCacheLit;
  }
  if (!willCacheDay) willCacheDay = wendoverWill(false);
  return willCacheDay;
}

export function hero3(p: number): PixelCanvas {
  const [c, g] = mk();
  if (p < WW_P_IN || p > WW_P_OUT) return c;
  const lit = p >= 0.92;
  const img = willCached(lit);
  const cx = heroCenterX(WW_CANVAS_W, p, WW_P_IN, WW_P_OUT) / 2;
  blit(g, img, Math.round(cx - WW_W / 2), HORIZON - WW_H);
  return c;
}

export function props3(slots: readonly PropSlot[]): PixelCanvas {
  const [c, g] = mk();
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    const img = propImage3(kind);
    if (!img) continue;
    blit(g, img, x, HORIZON - img.height + 1);
  }
  return c;
}

const milePosts3 = new Map<number, PixelCanvas>();

function milePost3(n: number): PixelCanvas {
  let img = milePosts3.get(n);
  if (img === undefined) {
    img = milePost(n);
    milePosts3.set(n, img);
  }
  return img;
}

export function fg3(scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(cachedLayer("s3:fg:road", buildRoad3), 0, 0);
  const loop = 160;
  const off = layerOff(scroll, PARALLAX.fg, "gameplay", loop);
  for (let x = 24 - off; x < ART_W; x += loop) {
    blit(g, milePost3(80 + Math.floor((x + off) / loop)), x, 255);
  }
  return c;
}

function buildRoad3(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S3.roadDark);
  rect(g, 0, 250, ART_W, 1, INK);
  rect(g, 0, 251, ART_W, 3, S3.sand);
  rect(g, 0, 254, ART_W, 1, INK);
  rect(g, 0, 255, ART_W, 15, S3.road);
  for (let x = 0; x < ART_W; x += 1) {
    if (hash(x * 2.3) > 0.82) pxl(g, x, 256 + Math.floor(hash(x) * 4), S3.roadDark);
  }
  return c;
}

export function propSlotDrawBounds3(slot: PropSlot): {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
} | null {
  const kind = slot[0];
  const x = slot[1];
  const img = propImage3(kind);
  if (!img) return null;
  const y0 = HORIZON - img.height + 1;
  return { x0: x, y0, x1: x + img.width, y1: y0 + img.height };
}

export function composeStage3(
  g: CanvasRenderingContext2D,
  progress: number,
  scroll: number,
  slots: readonly PropSlot[],
): void {
  const layers = [
    sky3(progress),
    sun3(progress),
    clouds3(scroll, progress),
    mid3(scroll, progress),
    hero3(progress),
    props3(slots),
  ];
  for (const layer of layers) g.drawImage(layer, 0, 0, 960, 540);
}

export function composeFg3(
  g: CanvasRenderingContext2D,
  scroll: number,
): void {
  g.drawImage(fg3(scroll), 0, 0, 960, 540);
}

function placedPropSlots(p: number, scroll: number): readonly PropSlot[] {
  const slots = propsForStage3(p, scroll);
  const exclude = willIdentifyingBox(p);
  if (!exclude) return slots;
  return slots.filter((slot) => {
    const b = propSlotDrawBounds3(slot);
    return b === null || !boxesOverlap(b, exclude);
  });
}

export const art: StageArt = {
  sky: (p, scroll) => stackArt([sky3(p), sun3(p), clouds3(scroll, p)]),
  mid: (p, scroll) => mid3(scroll, p),
  hero: hero3,
  props: (p, scroll) => props3(placedPropSlots(p, scroll)),
  fg: fg3,
  composeBackground: (g, p, scroll) =>
    composeStage3(g, p, scroll, placedPropSlots(p, scroll)),
  composeForeground: composeFg3,
};
