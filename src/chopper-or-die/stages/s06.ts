import {
  ART_HORIZON,
  ART_W,
  INK,
  PAPER,
  PARALLAX,
  scrollForParallaxBand,
  WHITE,
  YELLOW,
} from "../palette";
import {
  bayer,
  blit,
  disc,
  dither,
  hash,
  mk,
  outline,
  propCanvas,
  pxl,
  rect,
  smooth,
  text,
  textWidth,
  wrap,
  type PixelCanvas,
} from "../pixel";
import { billboard, gasSign, pineTree, sign } from "../scenery-props";
import { cachedLayer, tiledLayer } from "../layer-cache";
import { buildSetting } from "../landmark-setting";
import {
  parallaxOffset,
  type StageArt,
} from "./common";

const S6 = {
  skyTop: "#9bb0c4",
  skyHigh: "#8aa0b4",
  skyMid: "#7a8fa3",
  skyLow: "#6c7a8a",
  cloud: "#d7e0e8",
  cloudShadow: "#a8b6c2",
  hail: "#f2f6fa",
  granite: "#6c7a8a",
  graniteLit: "#8492a0",
  graniteShadow: "#4d5864",
  cliff: "#5a6874",
  cliffLit: "#7a8894",
  cliffShadow: "#3e4852",
  pineFar: "#3a634c",
  pine: "#2a5740",
  pineDark: "#234d3a",
  snow: "#f2f6fa",
  snowShadow: "#c9d6e3",
  river: "#2f8f7a",
  riverDeep: "#217060",
  riverFoam: "#a8d8cf",
  tunnel: "#4a5260",
  tunnelLit: "#6a7484",
  tunnelDark: "#2a3038",
  amber: "#ffb347",
  amberLit: "#ffc870",
  amberShadow: "#c78120",
  duskTop: "#3a4560",
  duskMid: "#6a7088",
  duskLow: "#9a8a78",
  road: "#5a6068",
  curb: "#7a828c",
  denver: "#2a3038",
  denverLit: "#4a5464",
  window: "#ffb347",
} as const;

const STATE_CROSSING_S6 = 0.2;
const ET_W = 140;
const ET_H = 72;
const GC_W = 160;
const GC_H = 58;

type PropSlot = readonly [string, number];

const HORIZON = ART_HORIZON;
const CLOUD_LOOP = ART_W;

function ridge(
  g: CanvasRenderingContext2D,
  opts: {
    off: number;
    base: number;
    amp: number;
    harm: readonly number[];
    teeth?: number;
    colTop: string;
    colBody: string;
    colEdge?: string;
    seed?: number;
    depth?: number;
  },
): void {
  const {
    off,
    base,
    amp,
    harm,
    teeth,
    colTop,
    colBody,
    colEdge,
    seed = 0,
    depth = 132,
  } = opts;
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    let h = 0.5;
    for (let k = 0; k < harm.length; k += 1) {
      h += harm[k]! * Math.sin(u * (k * 2 + 1) + seed + k);
    }
    let top = base - amp * h;
    if (teeth) {
      const toothU = u * teeth + seed * 0.9;
      const s = 0.5 + 0.5 * Math.sin(toothU);
      top -=
        s * 6 + (hash(wrap(x + off, ART_W) * 1.9 + seed) > 0.86 ? 4 : 0);
    }
    top = Math.round(top);
    for (let y = top; y < depth; y += 1) {
      g.fillStyle = y < top + 2 ? colTop : colBody;
      g.fillRect(x, y, 1, 1);
    }
    if (colEdge) pxl(g, x, top - 1, colEdge);
  }
}

function rockSlideFence(): PixelCanvas {
  return propCanvas(
    40,
    28,
    (g) => {
      rect(g, 2, 4, 3, 24, INK);
      rect(g, 35, 4, 3, 24, INK);
      for (let y = 6; y < 26; y += 4) {
        rect(g, 2, y, 36, 2, S6.graniteLit);
        rect(g, 2, y, 36, 1, S6.amber);
      }
      for (let x = 8; x < 34; x += 6) {
        rect(g, x, 8, 2, 16, S6.graniteShadow);
      }
    },
    INK,
  );
}

function guardRail(): PixelCanvas {
  return propCanvas(
    48,
    18,
    (g) => {
      rect(g, 0, 6, 48, 4, S6.graniteLit);
      rect(g, 0, 6, 48, 1, WHITE);
      rect(g, 0, 9, 48, 1, S6.graniteShadow);
      for (let x = 4; x < 48; x += 12) {
        rect(g, x, 10, 3, 8, INK);
        rect(g, x + 1, 10, 1, 8, S6.granite);
      }
    },
    INK,
  );
}

function runawaySign(): PixelCanvas {
  return sign(["RUNAWAY", "TRUCK RAMP"], S6.amber, INK, 12);
}

function eisenhowerTunnel(): PixelCanvas {
  const [c, g] = mk(ET_W + 2, ET_H + 2);
  g.translate(1, 1);
  const portalY = 18;
  const portalH = 46;
  const archTop = 8;
  rect(g, 0, portalY, ET_W, portalH, S6.granite);
  rect(g, 0, portalY, ET_W, 2, S6.graniteLit);
  rect(g, 0, ET_H - 6, ET_W, 6, S6.graniteShadow);
  for (let x = 0; x < ET_W; x += 1) {
    const u = (x - ET_W / 2) / (ET_W / 2);
    const top = Math.round(archTop + 14 * u * u);
    for (let y = top; y < portalY + 4; y += 1) {
      g.fillStyle = y < top + 2 ? S6.graniteLit : S6.granite;
      g.fillRect(x, y, 1, 1);
    }
    pxl(g, x, top, S6.amber);
  }
  rect(g, 18, portalY + 6, ET_W - 36, portalH - 10, S6.tunnelDark);
  rect(g, 22, portalY + 10, ET_W - 44, portalH - 18, INK);
  for (let x = 28; x < ET_W - 28; x += 10) {
    rect(g, x, portalY + 8, 2, portalH - 14, S6.tunnel);
  }
  rect(g, 8, portalY + 2, ET_W - 16, 4, S6.amber);
  rect(g, 10, portalY + 3, ET_W - 20, 2, S6.amberLit);
  for (const lx of [12, ET_W - 16]) {
    rect(g, lx, portalY + 8, 4, 8, S6.amberShadow);
    pxl(g, lx + 1, portalY + 10, S6.amberLit);
  }
  text(
    g,
    "I-70",
    Math.round((ET_W - textWidth("I-70")) / 2),
    portalY + 14,
    S6.amberLit,
    INK,
  );
  rect(g, 0, ET_H - 4, ET_W, 2, S6.road);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return outline(c, S6.graniteShadow);
}

function glenwoodCanyon(): PixelCanvas {
  const [c, g] = mk(GC_W + 2, GC_H + 2);
  g.translate(1, 1);
  for (let x = 0; x < GC_W; x += 1) {
    const leftWall =
      8 +
      Math.round(
        18 * Math.sin((x / GC_W) * Math.PI) +
          4 * Math.sin((x / 11) * Math.PI) +
          (hash(x * 1.3) - 0.5) * 3,
      );
    const rightDrop = Math.round(
      10 + 8 * Math.sin((x / GC_W) * Math.PI * 2) + (hash(x * 2.1) - 0.5) * 2,
    );
    const top = Math.max(2, GC_H - leftWall - rightDrop);
    for (let y = top; y < GC_H - 14; y += 1) {
      const lit = x % 17 < 9;
      g.fillStyle = lit ? S6.cliffLit : S6.cliff;
      g.fillRect(x, y, 1, 1);
      if (y < top + 2) g.fillStyle = S6.cliffShadow;
      if (y < top + 2) g.fillRect(x, y, 1, 1);
    }
  }
  rect(g, 0, GC_H - 14, GC_W, 8, S6.river);
  rect(g, 0, GC_H - 14, GC_W, 2, S6.riverDeep);
  for (let x = 2; x < GC_W; x += 5) {
    if (hash(x * 0.7) > 0.45) {
      rect(g, x, GC_H - 12 + Math.floor(hash(x) * 4), 3, 1, S6.riverFoam);
    }
  }
  rect(g, 0, GC_H - 6, GC_W, 6, S6.pineDark);
  for (let x = 4; x < GC_W; x += 9) {
    const th = 6 + Math.floor(hash(x * 3) * 8);
    rect(g, x, GC_H - 6 - th, 3, th, S6.pine);
    pxl(g, x + 1, GC_H - 6 - th, S6.pineFar);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  return outline(c, S6.cliffShadow);
}

function denverSkyline(width = 220, seedShift = 2): PixelCanvas {
  const [c, g] = mk(width, 56);
  let x = 0;
  let i = 0;
  while (x < width) {
    const bw = 10 + Math.floor(hash(i + seedShift) * 16);
    const bh = 14 + Math.floor(hash(i * 2.7 + seedShift) * 36);
    rect(g, x, 56 - bh, bw, bh, S6.denver);
    rect(g, x, 56 - bh, 1, bh, S6.denverLit);
    for (let wy = 56 - bh + 3; wy < 54; wy += 4) {
      for (let wx = x + 2; wx < x + bw - 2; wx += 3) {
        if (hash(wx * 5.1 + wy * 1.7) > 0.55) {
          pxl(g, wx, wy, hash(wx + wy) > 0.8 ? S6.window : YELLOW);
        }
      }
    }
    if (bh > 36 && hash(i) > 0.4) {
      rect(g, x + Math.floor(bw / 2), 56 - bh - 5, 1, 5, S6.denver);
    }
    x += bw + (hash(i * 4) > 0.65 ? 2 : 0);
    i += 1;
  }
  return c;
}

let etCache: PixelCanvas | null = null;
let gcCache: PixelCanvas | null = null;

/**
 * The tunnel cut into its mountain: the Divide rises from the valley on
 * both sides to snow above the portal, and the road runs along the
 * mountain's foot into it.
 */
const ET_SIDE = 96;
const ET_HEADROOM = 30;
const ET_GROUND = 8;
const ET_SET_W = ET_W + 2 + ET_SIDE * 2;

function eisenhowerSetting(): PixelCanvas {
  const img = eisenhowerTunnel();
  const mid = (ET_W + 2) / 2;
  return buildSetting({
    img,
    headroom: ET_HEADROOM,
    side: ET_SIDE,
    ground: ET_GROUND,
    left: [
      [0, 0],
      [24, 12],
      [52, 38],
      [78, 66],
      [ET_SIDE + 22, 90],
      [ET_SIDE + mid, 100],
    ],
    right: [
      [-mid, 100],
      [-22, 90],
      [18, 64],
      [46, 36],
      [74, 12],
      [ET_SIDE, 0],
    ],
    land: {
      light: S6.graniteLit,
      main: S6.granite,
      shade: S6.graniteShadow,
      edge: S6.cliffShadow,
      trees: S6.pine,
      treeChance: [0.55, 0.55],
      snowAbove: 74,
      snow: S6.snow,
      snowShade: S6.snowShadow,
    },
    approach: {
      deckH: 3,
      deck: {
        edge: S6.granite,
        shadow: S6.graniteShadow,
        pier: S6.granite,
        pierShade: S6.graniteShadow,
        pierGap: 10,
      },
      road: S6.road,
      rail: S6.amber,
      left: { kind: "hill", viaductUntil: 0 },
      right: { kind: "hill", viaductUntil: 0 },
    },
  }).canvas;
}

function eisenhowerCached(): PixelCanvas {
  if (!etCache) etCache = eisenhowerSetting();
  return etCache;
}

/**
 * Centred at 59% of the stage and crossing at the speed the portal alone
 * did (it was mapped from 28%-90% onto the default window).
 */
function eisenhowerCx(p: number): number {
  return (480 - (p - 0.59) * 2000) / 2;
}

function glenwoodCached(): PixelCanvas {
  if (!gcCache) gcCache = glenwoodCanyon();
  return gcCache;
}

/** Denver skylines are fixed art: built once, never drawn onto. */
function denverCached(width: number, seedShift: number): PixelCanvas {
  return cachedLayer(`s6:denver:${width}:${seedShift}`, () =>
    denverSkyline(width, seedShift),
  );
}

function skyBands(p: number): PixelCanvas {
  const dusk = smooth(0.78, 0.92, p) >= 0.5;
  return cachedLayer(dusk ? "s6:sky:dusk" : "s6:sky:day", () =>
    buildSkyBands(dusk),
  );
}

function buildSkyBands(dusk: boolean): PixelCanvas {
  const pick = (a: string, b: string) => (dusk ? b : a);
  const [c, g] = mk();
  const top = pick(S6.skyTop, S6.duskTop);
  const mid = pick(S6.skyMid, S6.duskMid);
  const low = pick(S6.skyLow, S6.duskLow);
  rect(g, 0, 0, ART_W, 18, top);
  dither(g, 0, 18, ART_W, 10, top, mid, 0, 1);
  rect(g, 0, 28, ART_W, 24, mid);
  dither(g, 0, 52, ART_W, 10, mid, low, 0, 1);
  rect(g, 0, 62, ART_W, 70, low);
  return c;
}

function sunHail(p: number): PixelCanvas {
  const dusk = p >= 0.88;
  const sun = cachedLayer(dusk ? "s6:sun:dusk" : "s6:sun:day", () =>
    buildSun(dusk),
  );
  if (!(p > 0.08 && p < 0.9)) return sun;
  // Hail positions follow progress continuously, so they are drawn per frame.
  const [c, g] = mk();
  g.drawImage(sun, 0, 0);
  for (let i = 0; i < 48; i += 1) {
    const x = Math.floor(hash(i * 7.1 + p * 3) * (ART_W - 4)) + 2;
    const y = Math.floor(hash(i * 3.3 + 9) * 70) + 8;
    if (bayer(x, y) < 0.35) pxl(g, x, y, S6.hail);
  }
  return c;
}

function buildSun(dusk: boolean): PixelCanvas {
  const [c, g] = mk();
  if (dusk) {
    disc(g, 86, 108, 12, S6.amber);
    dither(g, 70, 94, 32, 32, null, S6.amberLit, 0, 0);
  } else {
    for (let y = -12; y <= 12; y += 1) {
      for (let x = -12; x <= 12; x += 1) {
        const d = Math.sqrt(x * x + y * y);
        if (d > 7 && d <= 12 && ((x + y) & 1) === 0) {
          pxl(g, 110 + x, 28 + y, S6.cloud);
        }
      }
    }
    disc(g, 110, 28, 7, S6.hail);
  }
  return c;
}

function clouds(scroll: number, p: number): PixelCanvas {
  if (p >= 0.92) return cachedLayer("s6:clouds:none", () => mk()[0]);
  const off = parallaxOffset(scroll, PARALLAX.clouds, "far", CLOUD_LOOP);
  return tiledLayer("s6:clouds", off, buildClouds);
}

function buildClouds(off: number): PixelCanvas {
  const [c, g] = mk();
  const cloud = (x0: number, y0: number, w: number) => {
    rect(g, x0 + 4, y0 + 3, w - 8, 4, S6.cloud);
    rect(g, x0 + 10, y0, w - 20, 4, S6.cloud);
    rect(g, x0, y0 + 6, w, 2, S6.cloudShadow);
  };
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    cloud(x0 + 40, 12, 70);
    cloud(x0 + 180, 22, 54);
    cloud(x0 + 320, 16, 60);
  }
  return c;
}

/** Canyon walls and river: everything in canyonMid that slides whole. */
function buildCanyon(off: number): PixelCanvas {
  const [c, g] = mk();
  ridge(g, {
    off,
    base: 100,
    amp: 26,
    harm: [0.32, 0.14],
    colTop: S6.cliffLit,
    colBody: S6.cliff,
    seed: 2,
  });
  ridge(g, {
    off: off + 90,
    base: 116,
    amp: 18,
    harm: [0.26, 0.12],
    colTop: S6.cliff,
    colBody: S6.cliffShadow,
    seed: 5,
  });
  dither(g, 0, 114, ART_W, 8, null, S6.river, 0.2, 0.9);
  rect(g, 0, 120, ART_W, 8, S6.river);
  dither(g, 0, 120, ART_W, 2, S6.riverDeep, S6.river, 0, 1);
  return c;
}

/**
 * The foam's row hashes screen x and its 3-wide dashes clip at the canvas
 * edges, so it does not slide whole and is drawn each frame on the tile.
 */
function canyonMid(off: number): PixelCanvas {
  const c = tiledLayer("s6:mid:canyon", off, buildCanyon);
  const g = c.getContext("2d");
  if (!g) throw new Error("2d context unavailable");
  for (let x = 0; x < ART_W; x += 1) {
    if (hash(wrap(x + off, ART_W) * 0.61) > 0.92) {
      rect(
        g,
        x,
        122 + Math.floor(hash(x * 2.2) * 4),
        3,
        1,
        S6.riverFoam,
      );
    }
  }
  return c;
}

function peakTops(off: number): number[] {
  const tops: number[] = [];
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    const h =
      0.5 +
      0.34 * Math.sin(u + 1.2) +
      0.18 * Math.sin(u * 3 + 0.4) +
      0.1 * Math.sin(u * 7 + 2);
    tops.push(
      Math.round(96 - 42 * h + (hash(wrap(x + off, ART_W) * 0.8) - 0.5) * 2),
    );
  }
  return tops;
}

function peakLit(tops: readonly number[], x: number): boolean {
  return tops[wrap(x + 2, ART_W)]! - tops[wrap(x - 2, ART_W)]! <= 0;
}

/** Peak body and its outline, without snow caps: slides whole. */
function buildPeakBase(off: number): PixelCanvas {
  const [c, g] = mk();
  const tops = peakTops(off);
  for (let x = 0; x < ART_W; x += 1) {
    const top = tops[x]!;
    g.fillStyle = peakLit(tops, x) ? S6.graniteLit : S6.graniteShadow;
    if (top < 132) g.fillRect(x, top, 1, 132 - top);
  }
  // Snow only recolours opaque pixels, so the outline does not depend on it.
  outline(c, S6.graniteShadow);
  return c;
}

/** Pine ridge drawn over the peaks: slides whole. */
function buildPeakPines(off: number): PixelCanvas {
  const [c, g2] = mk();
  ridge(g2, {
    off: off + 110,
    base: 118,
    amp: 14,
    harm: [0.22, 0.1],
    teeth: 8,
    colTop: S6.pine,
    colBody: S6.pineDark,
    seed: 6,
  });
  return c;
}

/**
 * Snow caps hash screen x for their depth while the peaks slide, so they are
 * drawn each frame between the base tile and the pine tile.
 * `which` names the tile keys; a different off needs its own keys because a
 * tiled view is reused per key.
 */
function peakMid(off: number, which: "a" | "b"): PixelCanvas {
  const base = tiledLayer(`s6:mid:peak:${which}`, off, buildPeakBase);
  const [c, g] = mk();
  g.drawImage(base, 0, 0);
  const tops = peakTops(off);
  for (let x = 0; x < ART_W; x += 1) {
    const top = tops[x]!;
    const lit = peakLit(tops, x);
    const cap =
      Math.max(0, ((100 - top) / 42) * 14 - 2 + (hash(x * 0.4) - 0.5) * 3);
    g.fillStyle = lit ? S6.snow : S6.snowShadow;
    let d = 0;
    while (top + d < 132 && d < cap) d += 1;
    if (d > 0) g.fillRect(x, top, 1, d);
    for (const e of [d, d + 1]) {
      const y = top + e;
      if (y < 132 && e < cap + 2 && bayer(0, y) < 0.5) g.fillRect(x, y, 1, 1);
    }
  }
  g.drawImage(tiledLayer(`s6:mid:pines:${which}`, off, buildPeakPines), 0, 0);
  return c;
}

/** Front Range ridges: slide whole. */
function buildFrontRange(off: number): PixelCanvas {
  const [c, g] = mk();
  ridge(g, {
    off,
    base: 102,
    amp: 28,
    harm: [0.3, 0.14],
    colTop: S6.graniteLit,
    colBody: S6.granite,
    seed: 8,
  });
  ridge(g, {
    off: off + 70,
    base: 118,
    amp: 16,
    harm: [0.24, 0.12],
    teeth: 7,
    colTop: S6.pineDark,
    colBody: S6.pineDark,
    seed: 9,
  });
  return c;
}

/** The skyline sits at a fixed screen x, so it is drawn on the tile each frame. */
function frontRangeMid(off: number): PixelCanvas {
  const c = tiledLayer("s6:mid:front", off, buildFrontRange);
  const g = c.getContext("2d");
  if (!g) throw new Error("2d context unavailable");
  blit(g, denverCached(230, 4), 250, 132 - 56);
  return c;
}

type MidSource = "canyon" | "peakA" | "peakB" | "front";

/**
 * Same pixels as the chain of mixDither calls on main. For full-width layers
 * mixDither's threshold is bayer(0, y), which depends only on the row, so
 * each row comes whole from one source. Rows are copied with drawImage onto a
 * clear canvas, which copies each pixel as is.
 */
function mid(scroll: number, p: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.mid, "mid", ART_W);
  const t1 = smooth(0.18, 0.28, p);
  const t2 = smooth(0.55, 0.68, p) * 0.65;
  const t3 = smooth(0.82, 0.92, p);
  const rowSource = [0, 1, 2, 3].map((r): MidSource => {
    const v = bayer(0, r);
    if (v < t3) return "front";
    if (v < t2) return "peakB";
    if (v < t1) return "peakA";
    return "canyon";
  });
  const sources = new Map<MidSource, PixelCanvas>();
  for (const s of rowSource) {
    if (sources.has(s)) continue;
    if (s === "canyon") sources.set(s, canyonMid(off));
    else if (s === "peakA") sources.set(s, peakMid(off, "a"));
    else if (s === "peakB") sources.set(s, peakMid(off + 40, "b"));
    else sources.set(s, frontRangeMid(off));
  }
  if (sources.size === 1) return sources.get(rowSource[0]!)!;
  const [c, g] = mk();
  for (let y = 0; y < c.height; y += 1) {
    const src = sources.get(rowSource[y & 3]!)!;
    g.drawImage(src, 0, y, ART_W, 1, 0, y, ART_W, 1);
  }
  return c;
}

function denverCx(p: number): number {
  return 960 + 110 - ((p - 0.78) / 0.2) * 1180;
}

function glenwoodCx(p: number): number {
  return 960 + 160 - ((p - 0.08) / 0.42) * 1280;
}

function hero(p: number): PixelCanvas {
  const [c, g] = mk();
  if (p >= 0.08 && p <= 0.55) {
    const img = glenwoodCached();
    blit(
      g,
      img,
      Math.round(glenwoodCx(p) / 2 - GC_W / 2 - 1),
      HORIZON - GC_H - 1,
    );
  }
  const et = eisenhowerCached();
  const etX = Math.round(eisenhowerCx(p) - ET_SET_W / 2);
  if (etX < ART_W && etX + ET_SET_W > 0) {
    blit(g, et, etX, HORIZON + ET_GROUND - et.height);
  }
  if (p >= 0.78) {
    const sky = denverCached(200, 7);
    blit(
      g,
      sky,
      Math.round(denverCx(p) / 2 - sky.width / 2),
      HORIZON - sky.height,
    );
  }
  return c;
}

const FRAME_PROPS = {
  p08: [
    ["pine", 16],
    ["bb", 110],
    ["rail", 210],
    ["pine", 320],
    ["pine", 430],
  ] as const,
  p20: [
    ["pine", 12],
    ["bb", 88],
    ["co", 210],
    ["fence", 340],
    ["pine", 430],
  ] as const,
  p35: [
    ["pine", 8],
    ["rail", 96],
    ["bb", 180],
    ["fence", 280],
    ["pine", 400],
    ["ramp", 450],
  ] as const,
  p50: [
    ["pine", 20],
    ["bb", 70],
    ["gas", 300],
    ["rail", 380],
    ["pine", 450],
  ] as const,
  p70: [
    ["pine", 10],
    ["fence", 120],
    ["bb", 200],
    ["rail", 310],
    ["pine", 420],
  ] as const,
  p88: [
    ["pine", 24],
    ["bb", 140],
    ["rail", 260],
    ["pine", 380],
    ["pine", 450],
  ] as const,
};

function propsForProgress(p: number): readonly PropSlot[] {
  if (p < STATE_CROSSING_S6) return FRAME_PROPS.p08;
  if (p < 0.35) return FRAME_PROPS.p20;
  if (p < 0.48) return FRAME_PROPS.p35;
  if (p < 0.62) return FRAME_PROPS.p50;
  if (p < 0.82) return FRAME_PROPS.p70;
  return FRAME_PROPS.p88;
}

const propArt = new Map<string, PixelCanvas | undefined>();

/** Prop art by kind, built once. Shared: draw it, never draw onto it. */
function propImage(kind: string): PixelCanvas | undefined {
  if (!propArt.has(kind)) propArt.set(kind, buildPropImage(kind));
  return propArt.get(kind);
}

function buildPropImage(kind: string): PixelCanvas | undefined {
  if (kind === "bb") return billboard();
  if (kind === "pine") return pineTree(true);
  if (kind === "gas") return gasSign();
  if (kind === "co") return sign(["WELCOME TO", "COLORADO"], PAPER);
  if (kind === "fence") return rockSlideFence();
  if (kind === "rail") return guardRail();
  if (kind === "ramp") return runawaySign();
  return undefined;
}

function propsForStage(p: number, scroll: number): readonly PropSlot[] {
  const scrollS = scrollForParallaxBand(scroll, "gameplay");
  const off = wrap(Math.round((scrollS * PARALLAX.props) / 2), ART_W);
  return propsForProgress(p).map(
    (slot) => [slot[0], wrap(slot[1] - off, ART_W)] as const,
  );
}

function props(slots: readonly PropSlot[]): PixelCanvas {
  const [c, g] = mk();
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    const img = propImage(kind);
    if (!img) continue;
    const bottom = kind === "pine" ? 1 : 0;
    blit(g, img, x, HORIZON - img.height + bottom);
  }
  return c;
}

const FG_LOOP = 160;

/**
 * The road and its foam dots (fixed screen x) are cached; the few posts that
 * scroll are drawn over them each frame.
 */
function fg(scroll: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.fg, "gameplay", FG_LOOP);
  const [c, g] = mk();
  g.drawImage(cachedLayer("s6:fg:static", buildFgStatic), 0, 0);
  for (let x = 18 - off; x < ART_W; x += FG_LOOP) {
    rect(g, x, 256, 4, 10, INK);
    rect(g, x + 1, 257, 2, 2, S6.amber);
  }
  return c;
}

function buildFgStatic(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S6.road);
  rect(g, 0, 250, ART_W, 1, INK);
  rect(g, 0, 251, ART_W, 3, S6.curb);
  rect(g, 0, 254, ART_W, 1, S6.graniteShadow);
  for (let x = 0; x < ART_W; x += 1) {
    if (hash(x * 1.7) > 0.82) pxl(g, x, 252, S6.riverFoam);
  }
  return c;
}


function skyLayer(p: number, scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(skyBands(p), 0, 0);
  g.drawImage(sunHail(p), 0, 0);
  g.drawImage(clouds(scroll, p), 0, 0);
  return c;
}

function midLayer(p: number, scroll: number): PixelCanvas {
  return mid(scroll, p);
}

function heroLayer(p: number): PixelCanvas {
  return hero(p);
}

function propsLayer(p: number, scroll: number): PixelCanvas {
  return props(propsForStage(p, scroll));
}

function fgLayer(scroll: number): PixelCanvas {
  return fg(scroll);
}

function composeBackground(
  g: CanvasRenderingContext2D,
  progress: number,
  scroll: number,
): void {
  const layers = [
    skyBands(progress),
    sunHail(progress),
    clouds(scroll, progress),
    mid(scroll, progress),
    hero(progress),
    props(propsForStage(progress, scroll)),
  ];
  for (const layer of layers) g.drawImage(layer, 0, 0, 960, 540);
}

function composeForeground(
  g: CanvasRenderingContext2D,
  scroll: number,
): void {
  g.drawImage(fg(scroll), 0, 0, 960, 540);
}

export const art: StageArt = {
  sky: skyLayer,
  mid: midLayer,
  hero: heroLayer,
  props: propsLayer,
  fg: fgLayer,
  composeBackground,
  composeForeground,
};
