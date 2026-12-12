import {
  ART_HORIZON,
  ART_W,
  heroCenterX,
  INK,
  PAPER,
  PARALLAX,
  S12,
  scrollForParallaxBand,
  STATE_CROSSING_S12_FRAC,
  WHITE,
} from "../palette";
import {
  billboard,
  gasSign,
  milePost,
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
  mixDither,
  outline,
  poly,
  propCanvas,
  pxl,
  rect,
  smooth,
  wrap,
  type PixelCanvas,
} from "../pixel";
import { VIEW_H as VH, VIEW_W as VW } from "../constants";

export const STAGE_ID = 12;
export const STATE_CROSSING_S12 = STATE_CROSSING_S12_FRAC;
export { S12 };

const HORIZON = ART_HORIZON;
const CLOUD_LOOP = ART_W;

export type LayerBuildOpts = { seal?: boolean; offOverride?: number };
export type WrapLayerName = "sky" | "clouds" | "mid" | "fg" | "props";
type PropSlot = readonly [string, number];
type Bounds = { x0: number; y0: number; x1: number; y1: number };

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
  top: string,
  mid: string,
  low: string,
  opts?: LayerBuildOpts,
): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 0, ART_W, 18, top);
  dither(g, 0, 18, ART_W, 10, top, mid, 0, 1);
  rect(g, 0, 28, ART_W, 24, mid);
  dither(g, 0, 52, ART_W, 10, mid, low, 0, 1);
  rect(g, 0, 62, ART_W, 70, low);
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function stars(g: CanvasRenderingContext2D, density: number): void {
  for (let i = 0; i < 48; i += 1) {
    if (hash(i * 17.3 + 2) > density) continue;
    const x = Math.floor(hash(i * 3.1) * (ART_W - 4)) + 2;
    const y = Math.floor(hash(i * 5.7 + 1) * 56) + 4;
    if (x <= 0 || x >= ART_W - 1) continue;
    pxl(g, x, y, S12.foam);
    if (hash(i * 9.1) > 0.7) pxl(g, x + 1, y, S12.mist);
  }
}

export function sky12(p: number, opts?: LayerBuildOpts): PixelCanvas {
  const dawn = smooth(0.12, 0.38, p);
  const coral = smooth(0.62, 0.82, p);
  const sunrise = smooth(0.82, 0.96, p);
  let top: string = S12.preDawn;
  let mid: string = S12.preDawnMid;
  let low: string = S12.dawnBlue;
  if (dawn > 0.5) {
    top = S12.dawnBlue;
    mid = S12.dawnLav;
    low = S12.mist;
  }
  if (coral > 0.5) {
    top = S12.coralDeep;
    mid = S12.coral;
    low = S12.coralLight;
  }
  if (sunrise > 0.5) {
    top = S12.coral;
    mid = S12.coralLight;
    low = S12.oceanFar;
  }
  const c = skyBands(top, mid, low, { seal: false });
  const g = c.getContext("2d");
  if (!g) throw new Error("2d context unavailable");
  if (p < 0.35) stars(g, 0.55 - p);
  if (p >= 0.8) {
    const waveY = 108;
    rect(g, 0, waveY, ART_W, 24, S12.ocean);
    dither(g, 0, waveY, ART_W, 4, S12.oceanFar, S12.ocean, 0, 1);
    rect(g, 0, waveY + 18, ART_W, 6, S12.oceanDeep);
    for (let x = 0; x < ART_W; x += 1) {
      const u = (x / ART_W) * Math.PI * 2;
      const crest = Math.round(2 * Math.sin(u * 7 + p * 18));
      if ((x + Math.floor(p * 40)) % 2 === 0) {
        pxl(g, x, waveY + 6 + crest, S12.foam);
      }
      if (hash(x * 0.41 + 3) > 0.92) {
        rect(g, x, waveY + 10 + (crest & 1), 3, 1, S12.foam);
      }
    }
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

export function sun12(p: number): PixelCanvas {
  const [c, g] = mk();
  if (p < 0.55) {
    if (p < 0.22) {
      disc(g, 400, 28, 6, S12.mist);
      disc(g, 400, 28, 4, S12.foam);
    }
    return c;
  }
  const rise = smooth(0.7, 0.95, p);
  const cx = 410;
  const cy = Math.round(118 - rise * 78);
  const r = Math.round(8 + rise * 6);
  if (p >= 0.78) {
    dither(g, cx - r - 10, cy - r - 8, r * 2 + 20, r * 2 + 16, null, S12.sun, 0, 0);
  }
  for (let y = -r - 4; y <= r + 4; y += 1) {
    for (let x = -r - 4; x <= r + 4; x += 1) {
      const d = Math.sqrt(x * x + y * y);
      if (
        d > r - 2 &&
        d <= r + 4 &&
        ((x + cx + y + cy) & 1) === 0 &&
        ((x + cx) & 1) === 0
      ) {
        pxl(g, cx + x, cy + y, S12.sun);
      }
    }
  }
  disc(g, cx, cy, Math.max(5, r - 2), S12.sunCore);
  disc(g, cx, cy, Math.max(3, r - 5), PAPER);
  return c;
}

export function clouds12(
  scroll: number,
  p: number,
  opts?: LayerBuildOpts,
): PixelCanvas {
  const [c, g] = mk();
  if (p >= 0.88) {
    if (opts?.seal !== false) sealWrapEdges(c);
    return c;
  }
  const off = layerOff(scroll, PARALLAX.clouds, "far", CLOUD_LOOP, opts);
  const tint = p < 0.4 ? S12.mist : p < 0.7 ? WHITE : S12.coralLight;
  const shade = p < 0.4 ? S12.ridgeFar : S12.mist;
  const cloud = (x0: number, y0: number, w: number) => {
    rect(g, x0 + 4, y0 + 3, w - 8, 3, tint);
    rect(g, x0 + 8, y0, w - 16, 4, tint);
    rect(g, x0, y0 + 5, w, 2, shade);
  };
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    cloud(x0 + 48, 18, 48);
    cloud(x0 + 210, 28, 36);
    cloud(x0 + 340, 14, 40);
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function ridgeBand(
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
  let seamTop = 0;
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    let h = 0.5;
    for (let k = 0; k < harm.length; k += 1) {
      h += harm[k]! * Math.sin(u * (k * 2 + 1) + seed + k);
    }
    let top = Math.round(base - amp * h);
    if (x === 0) seamTop = top;
    else if (x === ART_W - 1) top = seamTop;
    for (let y = top; y < depth; y += 1) {
      g.fillStyle = y < top + 2 ? colTop : colBody;
      g.fillRect(x, y, 1, 1);
    }
  }
}

function blueRidgeMid(off: number, opts?: LayerBuildOpts): PixelCanvas {
  const [c, g] = mk();
  ridgeBand(g, {
    off,
    base: 96,
    amp: 26,
    harm: [0.3, 0.14, 0.08],
    colTop: S12.ridgeFar,
    colBody: S12.ridgeFar,
    seed: 1,
  });
  dither(g, 0, 100, ART_W, 8, null, S12.mist, 0.35, 0);
  ridgeBand(g, {
    off: off + 90,
    base: 110,
    amp: 22,
    harm: [0.28, 0.12],
    colTop: S12.ridgeMid,
    colBody: S12.ridgeMid,
    seed: 4,
  });
  ridgeBand(g, {
    off: off + 180,
    base: 122,
    amp: 16,
    harm: [0.24, 0.1],
    colTop: S12.ridgeNear,
    colBody: S12.ridgeNear,
    seed: 7,
  });
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function tidewaterMid(off: number, opts?: LayerBuildOpts): PixelCanvas {
  const [c, g] = mk();
  ridgeBand(g, {
    off,
    base: 118,
    amp: 10,
    harm: [0.2, 0.08],
    colTop: S12.pineFar,
    colBody: S12.pineFar,
    seed: 2,
  });
  ridgeBand(g, {
    off: off + 120,
    base: 126,
    amp: 8,
    harm: [0.18, 0.1],
    colTop: S12.pine,
    colBody: S12.pineDark,
    seed: 5,
  });
  for (let x = 8; x < ART_W - 8; x += 28) {
    if (hash(wrap(x + off, ART_W)) > 0.55) {
      rect(g, x, 118, 5, 10, S12.pineDark);
      rect(g, x + 1, 116, 3, 3, S12.pine);
    }
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function duneMid(off: number, opts?: LayerBuildOpts): PixelCanvas {
  const [c, g] = mk();
  let seam = 0;
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    let top = Math.round(
      114 -
        10 *
          (0.5 +
            0.3 * Math.sin(u + 1) +
            0.16 * Math.sin(u * 3 + 2) +
            0.1 * Math.sin(u * 7)),
    );
    if (x === 0) seam = top;
    else if (x === ART_W - 1) top = seam;
    for (let y = top; y < 132; y += 1) {
      const lit = wrap(x + 2, ART_W) >= wrap(x - 2, ART_W);
      g.fillStyle =
        y < top + 3
          ? lit
            ? S12.sand
            : S12.dune
          : lit
            ? S12.dune
            : S12.duneShadow;
      g.fillRect(x, y, 1, 1);
    }
    if (hash(wrap(x + off, ART_W) * 1.4) > 0.82) {
      pxl(g, x, top - 1, S12.grass);
      pxl(g, x, top - 2, S12.grass);
    }
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

export function mid12(
  scroll: number,
  p: number,
  opts?: LayerBuildOpts,
): PixelCanvas {
  const off = layerOff(scroll, PARALLAX.mid, "mid", ART_W, opts);
  const tCoast = smooth(0.38, 0.52, p);
  const tDune = smooth(0.68, 0.82, p);
  let out = blueRidgeMid(off, { seal: false });
  if (tCoast > 0) {
    out = mixDither(out, tidewaterMid(off, { seal: false }), tCoast);
  }
  if (tDune > 0) {
    out = mixDither(out, duneMid(off, { seal: false }), tDune);
  }
  if (opts?.seal !== false) sealWrapEdges(out);
  return out;
}

export const BR_W = 170;
export const BR_H = 70;

export function blueRidge(): PixelCanvas {
  const [c, g] = mk(BR_W, BR_H);
  const profile: readonly (readonly [number, number])[] = [
    [0, 8],
    [18, 22],
    [36, 40],
    [52, 58],
    [70, 48],
    [88, 62],
    [108, 44],
    [128, 36],
    [148, 20],
    [169, 6],
  ];
  const hAt = (x: number) => {
    for (let i = 0; i + 1 < profile.length; i += 1) {
      const a = profile[i]!;
      const b = profile[i + 1]!;
      if (x >= a[0] && x <= b[0]) {
        return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
      }
    }
    return 6;
  };
  for (let x = 0; x < BR_W; x += 1) {
    const h = Math.round(hAt(x) + (hash(x * 1.3) - 0.5) * 3);
    const top = BR_H - h;
    const lit = hAt(Math.min(BR_W - 1, x + 2)) <= hAt(Math.max(0, x - 2));
    for (let y = top; y < BR_H; y += 1) {
      const d = y - top;
      let col: string = lit ? S12.ridgeMid : S12.ridgeNear;
      if (d < 3) col = lit ? S12.ridgeFar : S12.ridgeMid;
      if (d < 2 && bayer(x, y) < 0.35) col = S12.mist;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
  for (let x = 10; x < BR_W - 10; x += 7) {
    const base = BR_H - Math.round(hAt(x) * 0.35);
    if (hash(x) > 0.4) {
      poly(
        g,
        [
          [x - 3, base],
          [x, base - 8],
          [x + 3, base],
        ],
        S12.pineDark,
      );
    }
  }
  return outline(c, S12.ridgeNear);
}

export const HR_W = 160;
export const HR_H = 58;

export function hamptonRoads(): PixelCanvas {
  const [c, g] = mk(HR_W + 2, HR_H + 2);
  g.translate(1, 1);
  const deckY = 34;
  rect(g, 0, deckY, HR_W, 3, S12.tunnelLit);
  rect(g, 0, deckY + 3, HR_W, 1, S12.tunnel);
  for (let x = 0; x < HR_W; x += 8) {
    line(g, x, deckY + 4, x + 4, deckY + 10, S12.tunnel);
    line(g, x + 4, deckY + 10, x + 8, deckY + 4, S12.tunnel);
  }
  rect(g, 0, deckY + 10, HR_W, 2, S12.oceanDeep);
  const towers = [28, 88];
  for (const tx of towers) {
    rect(g, tx - 3, 4, 7, deckY - 4, S12.tunnelLit);
    rect(g, tx - 3, 4, 1, deckY - 4, S12.mist);
    rect(g, tx + 3, 4, 1, deckY - 4, S12.tunnel);
    rect(g, tx - 5, 2, 11, 4, S12.tunnel);
    for (const by of [10, 18, 26]) rect(g, tx - 3, by, 7, 1, S12.tunnel);
  }
  for (let x = towers[0]!; x <= towers[1]!; x += 1) {
    const u = (x - 58) / 30;
    const cy = Math.round(6 + 18 * u * u);
    pxl(g, x, cy, S12.mist);
    pxl(g, x, cy + 1, S12.tunnelLit);
    if ((x - towers[0]!) % 5 === 0) line(g, x, cy + 2, x, deckY, S12.tunnel);
  }
  const portalX = 118;
  rect(g, portalX, 16, 36, 28, S12.tunnel);
  rect(g, portalX + 2, 18, 32, 22, INK);
  rect(g, portalX + 4, 20, 12, 18, S12.tunnelAmber);
  rect(g, portalX + 20, 20, 12, 18, S12.tunnelAmber);
  rect(g, portalX, 14, 36, 3, S12.tunnelLit);
  rect(g, portalX + 14, 8, 8, 8, S12.tunnel);
  for (const px of [28, 88, 136]) rect(g, px - 2, deckY + 12, 5, 8, S12.tunnel);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return outline(c, S12.tunnel);
}

export const NP_W = 48;
export const NP_H = 72;

export function kingNeptune(): PixelCanvas {
  const [c, g] = mk(NP_W + 2, NP_H + 2);
  g.translate(1, 1);
  rect(g, 10, 62, 28, 10, S12.bronze);
  rect(g, 12, 62, 24, 2, S12.neptuneLight);
  rect(g, 18, 40, 12, 24, S12.neptune);
  rect(g, 18, 40, 4, 24, S12.neptuneLight);
  rect(g, 26, 40, 4, 24, S12.neptuneShadow);
  disc(g, 24, 28, 10, S12.neptune);
  disc(g, 21, 26, 4, S12.neptuneLight);
  rect(g, 16, 18, 16, 6, S12.neptuneShadow);
  poly(
    g,
    [
      [14, 18],
      [24, 4],
      [34, 18],
    ],
    S12.neptune,
  );
  pxl(g, 24, 6, S12.neptuneLight);
  rect(g, 6, 36, 14, 4, S12.bronze);
  rect(g, 2, 28, 4, 18, S12.bronze);
  rect(g, 0, 26, 8, 4, S12.neptuneLight);
  line(g, 4, 28, 4, 12, S12.bronze);
  line(g, 3, 12, 8, 18, S12.bronze);
  line(g, 5, 12, 10, 16, S12.bronze);
  rect(g, 30, 38, 14, 4, S12.bronze);
  rect(g, 40, 34, 6, 14, S12.neptuneShadow);
  for (const [lx, ly] of [
    [20, 48],
    [26, 52],
    [22, 56],
  ] as const) {
    pxl(g, lx, ly, S12.neptuneLight);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  return outline(c, S12.neptuneShadow);
}

export const PIER_W = 110;
export const PIER_H = 36;

export function fishingPier(): PixelCanvas {
  const [c, g] = mk(PIER_W + 2, PIER_H + 2);
  g.translate(1, 1);
  rect(g, 0, 14, PIER_W, 4, S12.pier);
  rect(g, 0, 14, PIER_W, 1, S12.boardwalk);
  for (let x = 6; x < PIER_W; x += 14) {
    rect(g, x, 18, 3, 16, S12.pier);
    rect(g, x + 1, 18, 1, 16, S12.boardwalk);
  }
  for (let x = 0; x < PIER_W; x += 6) {
    rect(g, x, 10, 2, 5, S12.pier);
  }
  rect(g, PIER_W - 28, 0, 24, 14, S12.boardwalk);
  rect(g, PIER_W - 26, 2, 20, 10, S12.tunnel);
  for (let x = PIER_W - 24; x < PIER_W - 8; x += 4) {
    pxl(g, x, 4, S12.boardLight);
    pxl(g, x, 8, S12.boardLight);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  return outline(c, INK);
}

function beachGrass(): PixelCanvas {
  return propCanvas(
    20,
    28,
    (g) => {
      for (let i = 0; i < 7; i += 1) {
        const x = 2 + i * 2;
        line(g, x, 26, x + (i % 2 === 0 ? -2 : 2), 4 + (i % 3), S12.grass);
      }
      rect(g, 0, 24, 20, 4, S12.sand);
    },
    INK,
  );
}

function pineProp(): PixelCanvas {
  return propCanvas(
    22,
    40,
    (g) => {
      rect(g, 9, 32, 4, 8, INK);
      poly(
        g,
        [
          [2, 34],
          [11, 18],
          [20, 34],
        ],
        S12.pineDark,
      );
      poly(
        g,
        [
          [4, 26],
          [11, 10],
          [18, 26],
        ],
        S12.pine,
      );
      poly(
        g,
        [
          [6, 16],
          [11, 2],
          [16, 16],
        ],
        S12.pineFar,
      );
    },
    INK,
  );
}

function tollSign(): PixelCanvas {
  return sign(["TOLL", "AHEAD"], S12.foam, INK, 12);
}

function boardwalkLight(): PixelCanvas {
  return propCanvas(
    10,
    36,
    (g) => {
      rect(g, 4, 8, 2, 28, INK);
      rect(g, 1, 0, 8, 8, S12.boardLight);
      rect(g, 1, 7, 8, 1, INK);
    },
    INK,
  );
}

let brCache: PixelCanvas | null = null;
let hrCache: PixelCanvas | null = null;
let npCache: PixelCanvas | null = null;
let pierCache: PixelCanvas | null = null;

function blueRidgeCached(): PixelCanvas {
  if (!brCache) brCache = blueRidge();
  return brCache;
}
function hamptonCached(): PixelCanvas {
  if (!hrCache) hrCache = hamptonRoads();
  return hrCache;
}
function neptuneCached(): PixelCanvas {
  if (!npCache) npCache = kingNeptune();
  return npCache;
}
function pierCached(): PixelCanvas {
  if (!pierCache) pierCache = fishingPier();
  return pierCache;
}

function hamptonCx(p: number): number {
  return 960 + HR_W - ((p - 0.4) / 0.35) * (960 + HR_W * 2);
}

function neptuneCx(p: number): number {
  return 960 + NP_W - ((p - 0.72) / 0.26) * (960 + NP_W * 2);
}

export function hero12(p: number): PixelCanvas {
  const [c, g] = mk();
  if (p <= 0.58) {
    const img = blueRidgeCached();
    const cx = heroCenterX(BR_W * 2, p, 0.06, 0.55) / 2;
    blit(g, img, Math.round(cx - BR_W / 2), HORIZON - BR_H + 4);
  }
  if (p >= 0.4 && p <= 0.78) {
    const img = hamptonCached();
    const cx = hamptonCx(p) / 2;
    blit(g, img, Math.round(cx - (HR_W + 2) / 2), HORIZON - HR_H - 1);
  }
  if (p >= 0.72) {
    const pier = pierCached();
    const np = neptuneCached();
    const cx = neptuneCx(p) / 2;
    blit(g, pier, Math.round(cx - PIER_W / 2 - 20), HORIZON - PIER_H + 2);
    blit(g, np, Math.round(cx - NP_W / 2), HORIZON - NP_H + 2);
  }
  return c;
}

export const FRAME_PROPS_S12 = {
  p05: [
    ["pine", 24],
    ["bb", 140],
    ["pine", 260],
    ["pine", 380],
    ["pine", 450],
  ] as const,
  p08: [
    ["pine", 18],
    ["va", 120],
    ["bb", 220],
    ["pine", 340],
    ["pine", 440],
  ] as const,
  p30: [
    ["pine", 10],
    ["bb", 90],
    ["pine", 200],
    ["toll", 300],
    ["pine", 420],
  ] as const,
  p50: [
    ["pine", 20],
    ["bb", 110],
    ["gas", 300],
    ["pine", 400],
    ["toll", 450],
  ] as const,
  p70: [
    ["grass", 16],
    ["bb", 100],
    ["pine", 200],
    ["grass", 320],
    ["light", 420],
  ] as const,
  p90: [
    ["grass", 12],
    ["light", 80],
    ["bb", 180],
    ["grass", 280],
    ["light", 380],
    ["grass", 450],
  ] as const,
};

function propsForProgress(p: number): readonly PropSlot[] {
  if (p < STATE_CROSSING_S12) return FRAME_PROPS_S12.p05;
  if (p < 0.2) return FRAME_PROPS_S12.p08;
  if (p < 0.45) return FRAME_PROPS_S12.p30;
  if (p < 0.62) return FRAME_PROPS_S12.p50;
  if (p < 0.82) return FRAME_PROPS_S12.p70;
  return FRAME_PROPS_S12.p90;
}

function propImage(kind: string): PixelCanvas | undefined {
  if (kind === "bb") return billboard();
  if (kind === "pine") return pineProp();
  if (kind === "gas") return gasSign();
  if (kind === "va") return sign(["WELCOME TO", "VIRGINIA"], S12.foam);
  if (kind === "toll") return tollSign();
  if (kind === "grass") return beachGrass();
  if (kind === "light") return boardwalkLight();
  return undefined;
}

export function propsSlots12(p: number, scroll: number): readonly PropSlot[] {
  const scrollS = scrollForParallaxBand(scroll, "gameplay");
  const off = wrap(Math.round((scrollS * PARALLAX.props) / 2), ART_W);
  return propsForProgress(p).map(
    ([kind, x]) => [kind, wrap(x - off, ART_W)] as const,
  );
}

export function props12(
  slots: readonly PropSlot[],
  opts?: LayerBuildOpts,
): PixelCanvas {
  const [c, g] = mk();
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    const img = propImage(kind);
    if (!img) continue;
    const bottom = kind === "grass" ? 2 : 1;
    blit(g, img, x, HORIZON - img.height + bottom);
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

export function fg12(scroll: number, opts?: LayerBuildOpts): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S12.shoulder);
  rect(g, 0, 250, ART_W, 1, INK);
  rect(g, 0, 251, ART_W, 3, S12.sand);
  rect(g, 0, 254, ART_W, 1, INK);
  rect(g, 0, 255, ART_W, 15, S12.road);
  const loop = 160;
  const off = layerOff(scroll, PARALLAX.fg, "gameplay", loop, opts);
  for (let x = 24 - off; x < ART_W; x += loop) {
    blit(g, milePost(2800 + Math.floor((x + off) / loop)), x, 255);
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

export function wrappingLayers12(): readonly WrapLayerName[] {
  return ["sky", "clouds", "mid", "fg", "props"];
}

export function wrappingLayerCanvas12(
  layer: WrapLayerName,
  progress: number,
  scroll: number,
  seal = true,
  offOverride?: number,
): PixelCanvas {
  const opts: LayerBuildOpts = { seal };
  if (offOverride !== undefined) opts.offOverride = offOverride;
  if (layer === "sky") return sky12(progress, opts);
  if (layer === "clouds") return clouds12(scroll, progress, opts);
  if (layer === "mid") return mid12(scroll, progress, opts);
  if (layer === "fg") return fg12(scroll, opts);
  if (layer === "props") {
    return props12(propsSlots12(progress, scroll), opts);
  }
  return mk()[0];
}

export function skyStack12(p: number, scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(sky12(p), 0, 0);
  g.drawImage(sun12(p), 0, 0);
  g.drawImage(clouds12(scroll, p), 0, 0);
  return c;
}

export function composeS12Background(
  g: CanvasRenderingContext2D,
  progress: number,
  scroll: number,
): void {
  const layers = [
    sky12(progress),
    sun12(progress),
    clouds12(scroll, progress),
    mid12(scroll, progress),
    hero12(progress),
    props12(propsSlots12(progress, scroll)),
  ];
  for (const layer of layers) g.drawImage(layer, 0, 0, VW, VH);
}

export function composeS12Foreground(
  g: CanvasRenderingContext2D,
  scroll: number,
): void {
  g.drawImage(fg12(scroll), 0, 0, VW, VH);
}

export function neptuneIdentifyingBox(progress: number): Bounds {
  const cx = Math.round(neptuneCx(progress) / 2);
  const x = Math.round(cx - NP_W / 2);
  const y = HORIZON - NP_H + 2;
  return { x0: x, y0: y, x1: x + NP_W + 2, y1: y + NP_H };
}
