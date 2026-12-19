import {
  ART_H,
  ART_HORIZON,
  ART_W,
  heroCenterX,
  INK,
  PAPER,
  PARALLAX,
  STATE_CROSSING_S11,
  WHITE,
  scrollForParallaxBand,
} from "../palette";

import {
  billboard,
  gasSign,
  pineTree,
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
import { buildSetting, widenedWindow } from "../landmark-setting";
import {
  type Bounds,
  boxesOverlap,
  parallaxOffset,
  stackArt,
  type StageArt,
} from "./common";

const STATE_CROSSING = STATE_CROSSING_S11;

const S11 = {
  skyTop: "#3b5b7a",
  skyHigh: "#5a7a96",
  skyMid: "#8aa3b4",
  skyLow: "#c9d6df",
  mist: "#c9d6df",
  mistDeep: "#a8bbc8",
  ridgeFar: "#6b8496",
  ridgeMid: "#4a6a7a",
  ridgeNear: "#3b5b7a",
  greenFar: "#7ab07a",
  green: "#5aa05a",
  greenDark: "#3f7a3f",
  domeGold: "#f2c14e",
  domeGoldLit: "#ffe08a",
  domeGoldShadow: "#c49a2e",
  steel: "#8a96a0",
  steelLit: "#b4c0c8",
  steelShadow: "#5a646e",
  stone: "#9aa4ae",
  fence: "#f2efe6",
  coal: "#2a2e34",
  road: "#4a5058",
  wet: "#3a4048",
} as const;

const HORIZON = ART_HORIZON;
const CLOUD_LOOP = ART_W;

type PropSlot = readonly [string, number];

const NR_W = 160;
const NR_H = 70;

function newRiverGorge(): PixelCanvas {
  const [c, g] = mk(NR_W + 2, NR_H + 2);
  g.translate(1, 1);
  const deckY = 28;
  const left = 18;
  const right = NR_W - 18;
  const mid = Math.round((left + right) / 2);
  const archTop = 8;
  const archBot = 62;
  for (let x = left; x <= right; x += 1) {
    const t = (x - left) / (right - left);
    const u = (t - 0.5) * 2;
    const y = Math.round(archTop + (archBot - archTop) * u * u);
    rect(g, x, y, 1, 3, S11.steel);
    pxl(g, x, y, S11.steelLit);
    pxl(g, x, y + 2, S11.steelShadow);
  }
  for (let x = left; x <= right; x += 6) {
    const t = (x - left) / (right - left);
    const u = (t - 0.5) * 2;
    const y = Math.round(archTop + (archBot - archTop) * u * u);
    line(g, x, y + 3, x, deckY, S11.steelShadow);
  }
  rect(g, 0, deckY, NR_W, 3, S11.steel);
  rect(g, 0, deckY, NR_W, 1, S11.steelLit);
  rect(g, 0, deckY + 3, NR_W, 1, S11.steelShadow);
  for (let x = 4; x < NR_W; x += 8) {
    line(g, x, deckY + 4, x + 4, deckY + 10, S11.steelShadow);
    line(g, x + 4, deckY + 10, x + 8, deckY + 4, S11.steelShadow);
  }
  rect(g, 0, deckY + 11, NR_W, 1, S11.steelShadow);
  for (const px of [left, mid, right]) {
    rect(g, px - 3, deckY + 4, 6, NR_H - deckY - 4, S11.stone);
    rect(g, px - 3, deckY + 4, 1, NR_H - deckY - 4, S11.steelLit);
    rect(g, px + 2, deckY + 4, 1, NR_H - deckY - 4, S11.steelShadow);
  }
  rect(g, left - 10, archBot - 2, 20, 6, S11.ridgeNear);
  rect(g, right - 10, archBot - 2, 20, 6, S11.ridgeNear);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return outline(c, S11.steelShadow);
}

const CAP_W = 72;
const CAP_H = 78;

function capitolDome(): PixelCanvas {
  const [c, g] = mk(CAP_W + 2, CAP_H + 2);
  g.translate(1, 1);
  const cx = Math.floor(CAP_W / 2);
  rect(g, 8, 48, CAP_W - 16, 30, WHITE);
  rect(g, 8, 48, CAP_W - 16, 1, S11.mist);
  rect(g, 8, 48, 1, 30, S11.mistDeep);
  rect(g, CAP_W - 9, 48, 1, 30, S11.ridgeMid);
  for (let x = 14; x < CAP_W - 14; x += 10) {
    rect(g, x, 54, 5, 8, S11.ridgeNear);
    rect(g, x + 1, 55, 3, 6, S11.skyLow);
  }
  rect(g, cx - 10, 40, 20, 10, WHITE);
  rect(g, cx - 10, 40, 20, 1, S11.mist);
  disc(g, cx, 28, 14, S11.domeGold);
  disc(g, cx - 3, 24, 8, S11.domeGoldLit);
  for (let a = -10; a <= 10; a += 4) {
    line(g, cx + a, 28, cx, 14, S11.domeGoldShadow);
  }
  rect(g, cx - 2, 6, 4, 10, S11.domeGold);
  rect(g, cx - 1, 4, 2, 3, S11.domeGoldLit);
  pxl(g, cx, 2, S11.domeGoldLit);
  rect(g, 4, 76, CAP_W - 8, 2, S11.ridgeNear);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return outline(c, S11.ridgeNear);
}

function horseFence(): PixelCanvas {
  return propCanvas(
    48,
    28,
    (g) => {
      rect(g, 2, 8, 44, 2, S11.fence);
      rect(g, 2, 18, 44, 2, S11.fence);
      for (const x of [4, 16, 28, 40]) {
        rect(g, x, 4, 3, 24, S11.fence);
        rect(g, x + 1, 4, 1, 24, WHITE);
      }
    },
    INK,
  );
}

function coalTruck(): PixelCanvas {
  return propCanvas(
    44,
    28,
    (g) => {
      rect(g, 2, 10, 28, 12, S11.coal);
      rect(g, 2, 10, 28, 1, S11.steel);
      rect(g, 30, 12, 12, 10, S11.steelShadow);
      rect(g, 32, 14, 6, 5, S11.skyLow);
      rect(g, 6, 8, 20, 3, S11.coal);
      disc(g, 10, 24, 4, INK);
      disc(g, 34, 24, 4, INK);
      pxl(g, 10, 23, S11.steel);
      pxl(g, 34, 23, S11.steel);
    },
    INK,
  );
}

function roadsidePine(): PixelCanvas {
  return pineTree(false);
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
  if (kind === "fence") return horseFence();
  if (kind === "pine") return roadsidePine();
  if (kind === "coal") return coalTruck();
  if (kind === "wv") return sign(["WELCOME TO", "WEST VIRGINIA"], PAPER);
  if (kind === "ky") return sign(["KENTUCKY"], PAPER);
  return undefined;
}

const FRAME_PROPS = {
  p05: [
    ["ky", 40],
    ["fence", 120],
    ["bb", 220],
    ["fence", 320],
    ["pine", 420],
  ],
  p30: [
    ["fence", 20],
    ["pine", 100],
    ["bb", 180],
    ["fence", 280],
    ["pine", 400],
  ],
  p50: [
    ["pine", 12],
    ["bb", 90],
    ["gas", 300],
    ["pine", 400],
    ["fence", 450],
  ],
  p58: [
    ["pine", 30],
    ["wv", 180],
    ["bb", 280],
    ["pine", 400],
  ],
  p70: [
    ["pine", 8],
    ["coal", 120],
    ["bb", 220],
    ["pine", 330],
    ["coal", 430],
  ],
  p90: [
    ["pine", 40],
    ["bb", 160],
    ["pine", 280],
    ["coal", 380],
    ["pine", 450],
  ],
} as const;

function propsForProgress(p: number): readonly PropSlot[] {
  if (p < 0.2) return FRAME_PROPS.p05;
  if (p < 0.45) return FRAME_PROPS.p30;
  if (p < STATE_CROSSING) return FRAME_PROPS.p50;
  if (p < 0.65) return FRAME_PROPS.p58;
  if (p < 0.85) return FRAME_PROPS.p70;
  return FRAME_PROPS.p90;
}

function propsForStage(p: number, scroll: number): readonly PropSlot[] {
  const scrollS = scrollForParallaxBand(scroll, "gameplay");
  const off = wrap(Math.round((scrollS * PARALLAX.props) / 2), ART_W);
  return propsForProgress(p).map(
    ([kind, x]) => [kind, wrap(x - off, ART_W)] as const,
  );
}

function gorgeIdentifyingBox(progress: number): Bounds {
  const cx = Math.round(gorgeCx(progress));
  const x = Math.round(cx - NR_W / 2 - 1);
  const y = HORIZON - NR_H - 1;
  return { x0: x, y0: y, x1: x + NR_W + 2, y1: y + NR_H + 2 };
}

function propSlotDrawBounds(slot: PropSlot): Bounds | null {
  const kind = slot[0];
  const x = slot[1];
  const img = propImage(kind);
  if (!img) return null;
  const y0 = HORIZON - img.height + (kind === "pine" ? 1 : 0);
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

function placedPropSlots(p: number, scroll: number): readonly PropSlot[] {
  const exclude =
    p >= 0.32 && p <= 0.92 ? gorgeIdentifyingBox(p) : undefined;
  return filterPropSlots(propsForStage(p, scroll), exclude);
}

function sky(): PixelCanvas {
  return cachedLayer("s11:sky", buildSky);
}

function buildSky(): PixelCanvas {
  const [c, g] = mk();
  const bands: readonly (readonly [number, number, string, string])[] = [
    [0, 18, S11.skyTop, S11.skyTop],
    [18, 28, S11.skyTop, S11.skyHigh],
    [28, 44, S11.skyHigh, S11.skyHigh],
    [44, 56, S11.skyHigh, S11.skyMid],
    [56, 78, S11.skyMid, S11.skyMid],
    [78, 92, S11.skyMid, S11.skyLow],
    [92, 132, S11.skyLow, S11.skyLow],
  ];
  for (const [y0, y1, a, b] of bands) {
    if (a === b) rect(g, 0, y0, ART_W, y1 - y0, a);
    else dither(g, 0, y0, ART_W, y1 - y0, a, b, 0, 1);
  }
  return c;
}

function sunDisk(p: number): PixelCanvas {
  const dusk = p >= 0.92;
  return cachedLayer(dusk ? "s11:sun:dusk" : "s11:sun:day", () =>
    buildSunDisk(dusk),
  );
}

function buildSunDisk(dusk: boolean): PixelCanvas {
  const [c, g] = mk();
  if (dusk) {
    disc(g, 86, 108, 12, S11.domeGold);
    dither(g, 70, 92, 34, 34, null, S11.domeGold, 0, 0);
  } else {
    const cx = 360;
    const cy = 42;
    for (let y = -12; y <= 12; y += 1) {
      for (let x = -12; x <= 12; x += 1) {
        const d = Math.sqrt(x * x + y * y);
        if (d > 7 && d <= 12 && ((x + y) & 1) === 0) {
          pxl(g, cx + x, cy + y, S11.mist);
        }
      }
    }
    disc(g, cx, cy, 7, PAPER);
  }
  return c;
}

function clouds(scroll: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.clouds, "far", CLOUD_LOOP);
  // Cloud dither is placed in screen space, so tiles are built per phase.
  return tiledLayer("s11:clouds", off, buildClouds, 4);
}

function buildClouds(off: number): PixelCanvas {
  const [c, g] = mk();
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    dither(g, x0 + 36, 28, 110, 5, null, S11.mist, 0, 0.65, "x");
    dither(g, x0 + 160, 40, 80, 4, null, S11.mist, 0.1, 0.75, "x");
    dither(g, x0 + 300, 22, 96, 5, null, S11.mist, 0, 0.55, "x");
  }
  return c;
}

function mistBands(scroll: number): { back: PixelCanvas; front: PixelCanvas } {
  const off = parallaxOffset(scroll, PARALLAX.fog, "far", ART_W);
  return {
    back: tiledLayer("s11:mist:back", off, (o) => buildMist(o, "back")),
    front: tiledLayer("s11:mist:front", off, (o) => buildMist(o, "front")),
  };
}

function buildMist(off: number, which: "back" | "front"): PixelCanvas {
  const [c, g] = mk();
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    const e2 = 2.2 * Math.sin(u * 2 + 1) + 1.2 * Math.sin(u * 5 + 2);
    const e3 = 1.8 * Math.sin(u * 3 + 2) + 1.1 * Math.sin(u * 7 + 1);
    if (which === "back") {
      const top = 88 + e2;
      const bot = 118 + e3;
      for (let y = Math.floor(top - 5); y < Math.ceil(bot + 4); y += 1) {
        let a = 1;
        if (y < top) a = 1 - (top - y) / 5;
        if (y > bot) a = 1 - (y - bot) / 4;
        if (a > 0 && (a >= 1 || bayer(0, y) < a)) pxl(g, x, y, S11.mist);
      }
    } else {
      const ft = 82 + e3;
      const thr = 0.16 + 0.08 * Math.sin(u);
      for (let y = Math.floor(ft - 1); y < ft + 3; y += 1) {
        if (bayer(0, y) < thr) pxl(g, x, y, S11.mistDeep);
      }
    }
  }
  return c;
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
    seed?: number;
    depth?: number;
  },
): void {
  const {
    off,
    base,
    amp,
    harm,
    colTop,
    colBody,
    seed = 0,
    depth = 132,
  } = opts;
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

function mid(scroll: number, p: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.mid, "mid", ART_W);
  const dusk = smooth(0.88, 0.98, p) > 0.5;
  const ridges = tiledLayer(dusk ? "s11:mid:dusk" : "s11:mid:day", off, (o) =>
    buildRidges(o, dusk),
  );
  // The mist band is the same at every x, so it stays out of the moving tile.
  const [c, g] = mk();
  g.drawImage(ridges, 0, 0);
  g.drawImage(cachedLayer("s11:mid:mist", buildMidMist), 0, 0);
  return c;
}

function buildMidMist(): PixelCanvas {
  const [c, g] = mk();
  dither(g, 0, 108, ART_W, 10, null, S11.mist, 0.45, 0);
  return c;
}

function buildRidges(off: number, dusk: boolean): PixelCanvas {
  const [c, g] = mk();
  const farTop = dusk ? S11.ridgeFar : S11.greenFar;
  const farBody = dusk ? S11.ridgeMid : S11.green;
  const nearTop = dusk ? S11.ridgeMid : S11.green;
  const nearBody = dusk ? S11.ridgeNear : S11.greenDark;
  ridge(g, {
    off,
    base: 98,
    amp: 18,
    harm: [0.28, 0.14, 0.08],
    colTop: farTop,
    colBody: farBody,
    seed: 2,
  });
  ridge(g, {
    off: off + 90,
    base: 112,
    amp: 16,
    harm: [0.26, 0.12, 0.07],
    colTop: nearTop,
    colBody: nearBody,
    seed: 5,
  });
  ridge(g, {
    off: off + 200,
    base: 124,
    amp: 12,
    harm: [0.22, 0.1],
    colTop: S11.greenDark,
    colBody: S11.ridgeNear,
    seed: 8,
  });
  return c;
}

let gorgeCache: PixelCanvas | null = null;
let capitolCache: PixelCanvas | null = null;

/**
 * The bridge across its gorge: wooded rims at deck height on both sides,
 * the road running off the deck onto them, the walls dropping steeply to
 * the arch's footings, and the New River at the bottom.
 */
const NR_SIDE = 80;
const NR_SET_W = NR_W + 2 + NR_SIDE * 2;
const NR_GROUND = 8;
// Centred at 62% (it was 50%), so the capitol, which comes first on the
// road east, has room to pass before it.
const [NR_P0, NR_P1] = widenedWindow(0.22, 1.02, NR_W * 2, NR_SET_W * 2);

function gorgeSetting(): PixelCanvas {
  const img = newRiverGorge();
  const deckH = img.height - 29;
  return buildSetting({
    img,
    side: NR_SIDE,
    ground: NR_GROUND,
    left: [
      [0, 0],
      [20, 14],
      [44, deckH + 3],
      [NR_SIDE + 2, deckH + 1],
      [NR_SIDE + 9, deckH - 18],
      [NR_SIDE + 16, 12],
      [NR_SIDE + 22, 7],
      [NR_SIDE + 34, -2],
    ],
    right: [
      [-34, -2],
      [-22, 7],
      [-16, 12],
      [-9, deckH - 18],
      [-2, deckH + 1],
      [NR_SIDE - 44, deckH + 3],
      [NR_SIDE - 20, 14],
      [NR_SIDE, 0],
    ],
    land: {
      light: S11.greenFar,
      main: S11.green,
      shade: S11.greenDark,
      edge: "#2c5a2c",
      trees: S11.greenDark,
      treeChance: [0.65, 0.65],
    },
    backdrop: {
      h: deckH - 6,
      top: S11.green,
      main: S11.greenDark,
      shade: "#2c5a2c",
    },
    water: {
      h: 4,
      reach: 0,
      top: S11.mist,
      main: S11.ridgeMid,
      deep: S11.ridgeNear,
      fleck: S11.mist,
    },
    approach: {
      deckH,
      deck: {
        edge: S11.steel,
        shadow: S11.steelShadow,
        pier: S11.stone,
        pierShade: S11.steelShadow,
        pierGap: 9,
      },
      road: S11.road,
      rail: S11.steelShadow,
      left: { kind: "hill", viaductUntil: 0 },
      right: { kind: "hill", viaductUntil: 0 },
    },
  }).canvas;
}

function gorgeCached(): PixelCanvas {
  if (!gorgeCache) gorgeCache = gorgeSetting();
  return gorgeCache;
}

function gorgeCx(p: number): number {
  return heroCenterX(NR_SET_W * 2, p, NR_P0, NR_P1) / 2;
}

function capitolCached(): PixelCanvas {
  if (!capitolCache) capitolCache = capitolDome();
  return capitolCache;
}

/** Gap between the capitol and the gorge's west rim. */
const CAP_GAP = 30;

/** The capitol leads the gorge across the screen, so neither covers the other. */
function capitolCx(p: number): number {
  return gorgeCx(p) - NR_SET_W / 2 - CAP_GAP - CAP_W / 2;
}

function hero(p: number): PixelCanvas {
  const [c, g] = mk();
  const capX = Math.round(capitolCx(p) - CAP_W / 2 - 1);
  if (capX > -CAP_W - 2 && capX < ART_W) {
    blit(g, capitolCached(), capX, HORIZON - CAP_H - 1);
  }
  const img = gorgeCached();
  blit(g, img, Math.round(gorgeCx(p) - NR_SET_W / 2), HORIZON + NR_GROUND - img.height);
  return c;
}

function props(slots: readonly PropSlot[]): PixelCanvas {
  const [c, g] = mk();
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    const img = propImage(kind);
    if (!img) continue;
    blit(g, img, x, HORIZON - img.height + (kind === "pine" ? 1 : 0));
  }
  return c;
}

function fg(): PixelCanvas {
  return cachedLayer("s11:fg", buildFg);
}

function buildFg(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S11.wet);
  rect(g, 0, 250, ART_W, 1, S11.steelShadow);
  for (let x = 0; x < ART_W; x += 1) {
    if (hash(x * 1.7) > 0.82) pxl(g, x, 251, S11.road);
    if (hash(x * 2.3 + 3) > 0.9) pxl(g, x, 253, S11.mistDeep);
  }
  for (let x = 18; x < ART_W; x += 64) {
    rect(g, x, 255, 3, 12, S11.steelShadow);
    rect(g, x + 1, 255, 1, 12, S11.steel);
  }
  return c;
}

function skyLayer(p: number, scroll: number): PixelCanvas {
  const mist = mistBands(scroll);
  return stackArt([sky(), sunDisk(p), clouds(scroll), mist.back]);
}

function midLayer(p: number, scroll: number): PixelCanvas {
  return mid(scroll, p);
}

function heroLayer(p: number): PixelCanvas {
  return hero(p);
}

function propsLayer(p: number, scroll: number): PixelCanvas {
  const mist = mistBands(scroll);
  return stackArt([mist.front, props(placedPropSlots(p, scroll))]);
}

function fgLayer(scroll: number): PixelCanvas {
  void scroll;
  return fg();
}

function composeBackground(
  g: CanvasRenderingContext2D,
  progress: number,
  scroll: number,
): void {
  const mist = mistBands(scroll);
  const layers = [
    sky(),
    sunDisk(progress),
    clouds(scroll),
    mid(scroll, progress),
    mist.back,
    hero(progress),
    mist.front,
    props(placedPropSlots(progress, scroll)),
  ];
  for (const layer of layers) {
    g.drawImage(layer, 0, 0, ART_W * 2, ART_H * 2);
  }
}

function composeForeground(g: CanvasRenderingContext2D): void {
  g.drawImage(fg(), 0, 0, ART_W * 2, ART_H * 2);
}

export const art: StageArt = {
  sky: skyLayer,
  mid: midLayer,
  hero: heroLayer,
  props: propsLayer,
  fg: fgLayer,
  composeBackground,
  composeForeground: (g) => composeForeground(g),
};
