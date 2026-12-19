import {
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
import { buildSetting, widenedWindow } from "../landmark-setting";
import { VIEW_H as VH, VIEW_W as VW } from "../constants";
import {
  boxesOverlap,
  milePostCached,
  parallaxOffset,
  type StageArt,
} from "./common";

const S10 = {
  skyTop: "#8ab4c8",
  skyHigh: "#b8d0dc",
  skyMid: "#d6e2e8",
  skyLow: "#e8eef2",
  dawnTop: "#f0b090",
  dawnMid: "#e8c8a0",
  dawnLow: "#d0d8e0",
  goldTop: "#c47a5a",
  goldMid: "#e8a060",
  goldLow: "#e8c547",
  duskTop: "#3a4a6a",
  duskMid: "#6a5a7a",
  duskLow: "#c47a2c",
  fog: "#d8e4ec",
  river: "#3a7ca5",
  riverDeep: "#2a5a7a",
  riverLite: "#5a9ab8",
  corn: "#e8c547",
  cornDark: "#c4a030",
  cornLite: "#f0d878",
  field: "#8a9a4a",
  fieldDark: "#6a7a38",
  barn: "#a8392b",
  barnDark: "#7a2818",
  bourbon: "#c47a2c",
  bourbonDark: "#8a5420",
  bourbonLite: "#e0a050",
  steel: "#8a949c",
  steelLite: "#b0b8c0",
  steelDark: "#4a545c",
  light: "#ffcf5a",
  road: "#7a7670",
  shoulder: "#9a9690",
} as const;

const BF_W = 180;
const BF_H = 72;
const BF_CANVAS_W = BF_W * 2;
const HORIZON = ART_HORIZON;
const CLOUD_LOOP = ART_W;

type PropSlot = readonly [string, number];

function skyBands(
  g: CanvasRenderingContext2D,
  top: string,
  mid: string,
  low: string,
): void {
  rect(g, 0, 0, ART_W, 18, top);
  dither(g, 0, 18, ART_W, 8, top, mid, 0, 1);
  rect(g, 0, 26, ART_W, 24, mid);
  dither(g, 0, 50, ART_W, 8, mid, low, 0, 1);
  rect(g, 0, 58, ART_W, 74, low);
}

type SkyPalette = "dawn" | "day" | "gold" | "dusk";

/**
 * Each crossfade snaps at its midpoint, so the sky is always one of four
 * palettes: the first half of a fade shows the earlier palette, the second
 * half the later one.
 */
function skyPalette(p: number): SkyPalette {
  if (p < 0.1) return smooth(0, 0.1, p) >= 0.5 ? "day" : "dawn";
  if (p < 0.7) return "day";
  if (p < 0.92) return smooth(0.7, 0.92, p) >= 0.5 ? "gold" : "day";
  return smooth(0.92, 1, p) >= 0.5 ? "dusk" : "gold";
}

function sky10(p: number): PixelCanvas {
  const pal = skyPalette(p);
  return cachedLayer(`s10:sky:${pal}`, () => buildSky(pal));
}

function buildSky(pal: SkyPalette): PixelCanvas {
  const [c, g] = mk();
  if (pal === "dawn") skyBands(g, S10.dawnTop, S10.dawnMid, S10.dawnLow);
  else if (pal === "day") skyBands(g, S10.skyTop, S10.skyHigh, S10.skyLow);
  else if (pal === "gold") skyBands(g, S10.goldTop, S10.goldMid, S10.goldLow);
  else skyBands(g, S10.duskTop, S10.duskMid, S10.duskLow);
  return c;
}

function sun10(p: number): PixelCanvas {
  const phase = p >= 0.92 ? "dusk" : p >= 0.7 ? "gold" : "day";
  return cachedLayer(`s10:sun:${phase}`, () => buildSun(phase));
}

function buildSun(phase: "day" | "gold" | "dusk"): PixelCanvas {
  const [c, g] = mk();
  if (phase === "dusk") {
    disc(g, 88, 108, 12, S10.bourbonLite);
    dither(g, 72, 92, 32, 32, null, S10.bourbon, 0, 0);
    return c;
  }
  if (phase === "gold") {
    disc(g, 360, 58, 11, S10.goldLow);
    for (let y = -14; y <= 14; y += 1) {
      for (let x = -14; x <= 14; x += 1) {
        const d = Math.sqrt(x * x + y * y);
        if (d > 8 && d <= 14 && ((x + y) & 1) === 0) {
          pxl(g, 360 + x, 58 + y, S10.goldMid);
        }
      }
    }
    return c;
  }
  for (let y = -14; y <= 14; y += 1) {
    for (let x = -14; x <= 14; x += 1) {
      const d = Math.sqrt(x * x + y * y);
      if (d > 8 && d <= 14 && ((x + y + 40) & 1) === 0 && ((x + 40) & 1) === 0) {
        pxl(g, 390 + x, 40 + y, PAPER);
      }
    }
  }
  disc(g, 390, 40, 8, PAPER);
  return c;
}

function clouds10(scroll: number, p: number): PixelCanvas {
  if (p >= 0.92) return cachedLayer("s10:clouds:none", () => mk()[0]);
  const off = parallaxOffset(scroll, PARALLAX.clouds, "far", CLOUD_LOOP);
  return tiledLayer("s10:clouds", off, buildClouds);
}

function buildClouds(off: number): PixelCanvas {
  const [c, g] = mk();
  const cloud = (x0: number, y0: number, w: number) => {
    rect(g, x0 + 4, y0 + 4, w - 8, 3, S10.fog);
    rect(g, x0 + 8, y0, w - 18, 4, WHITE);
    rect(g, x0, y0 + 6, w, 2, S10.skyHigh);
  };
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    cloud(x0 + 48, 18, 52);
    cloud(x0 + 210, 28, 40);
    cloud(x0 + 340, 14, 44);
  }
  return c;
}

function fog10(scroll: number): { back: PixelCanvas; front: PixelCanvas } {
  const off = parallaxOffset(scroll, PARALLAX.fog, "far", ART_W);
  return {
    back: tiledLayer("s10:fog:back", off, (o) => buildFog(o, "back")),
    front: tiledLayer("s10:fog:front", off, (o) => buildFog(o, "front")),
  };
}

function buildFog(off: number, which: "back" | "front"): PixelCanvas {
  const [c, g] = mk();
  const edge = (x: number, k: number) => {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    return 2.2 * Math.sin(u * k + k) + 1.4 * Math.sin(u * (k + 2) + k + 1);
  };
  for (let x = 0; x < ART_W; x += 1) {
    if (which === "back") {
      const top = 90 + edge(x, 2);
      const bot = 118 + edge(x, 3);
      for (let y = Math.floor(top - 5); y < Math.ceil(bot + 5); y += 1) {
        let a = 1;
        if (y < top) a = 1 - (top - y) / 5;
        if (y > bot) a = 1 - (y - bot) / 5;
        if (a > 0 && (a >= 1 || bayer(0, y) < a * 0.85)) pxl(g, x, y, S10.fog);
      }
    } else {
      const ft = 82 + edge(x, 4);
      const thr =
        0.16 + 0.1 * Math.sin((wrap(x + off, ART_W) / ART_W) * Math.PI * 2);
      for (let y = Math.floor(ft - 1); y < ft + 3; y += 1) {
        if (bayer(0, y) < thr) pxl(g, x, y, S10.fog);
      }
    }
  }
  return c;
}

function buildRiver(): PixelCanvas {
  const [c, g] = mk();
  const y0 = 116;
  rect(g, 0, y0, ART_W, 14, S10.river);
  dither(g, 0, y0, ART_W, 3, S10.fieldDark, S10.river, 0, 1);
  rect(g, 0, y0 + 14, ART_W, 4, S10.riverDeep);
  for (let x = 0; x < ART_W; x += 1) {
    if (hash(x * 0.61 + 4) > 0.92) {
      rect(g, x, y0 + 3 + Math.floor(hash(x * 2.1) * 8), 3, 1, S10.riverLite);
    }
  }
  return c;
}

function mid10(scroll: number, p: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.mid, "mid", ART_W);
  const [c, g] = mk();
  g.drawImage(tiledLayer("s10:mid:fields", off, buildFields), 0, 0);
  // Silos move at a fifth of the field speed from fixed screen slots, so they
  // do not slide with the fields and are drawn per frame.
  for (let x = 8; x < ART_W; x += 56) {
    const wx = wrap(x - Math.round(off * 0.2), ART_W);
    if (hash(wx * 0.3) > 0.45) {
      const bx = wx;
      const by = 104;
      rect(g, bx, by, 10, 28, S10.steelDark);
      rect(g, bx + 1, by + 1, 8, 4, S10.steel);
      rect(g, bx - 2, by + 24, 14, 4, S10.barnDark);
      for (let wy = by + 6; wy < by + 22; wy += 4) {
        pxl(g, bx + 3, wy, S10.light);
        pxl(g, bx + 6, wy, S10.light);
      }
    }
  }
  if (p >= 0.75) g.drawImage(cachedLayer("s10:mid:river", buildRiver), 0, 0);
  return c;
}

function buildFields(off: number): PixelCanvas {
  const [c, g] = mk();
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    const far =
      108 -
      Math.round(
        6 *
          (0.5 +
            0.3 * Math.sin(u * 2 + 0.4) +
            0.16 * Math.sin(u * 5 + 1.2)),
      );
    const near =
      118 -
      Math.round(
        8 *
          (0.5 +
            0.28 * Math.sin(u * 3 + 1.1) +
            0.14 * Math.sin(u * 7 + 0.6)),
      );
    for (let y = far; y < 132; y += 1) pxl(g, x, y, S10.field);
    for (let y = near; y < 132; y += 1) {
      pxl(g, x, y, y < near + 2 ? S10.cornLite : S10.fieldDark);
    }
    if (hash(wrap(x + off, ART_W) * 1.4) > 0.88) {
      pxl(g, x, near + 1, S10.corn);
    }
  }
  return c;
}

function bigFourBridge(lit: boolean): PixelCanvas {
  const [solid, g] = mk(BF_W + 2, BF_H + 2);
  g.translate(1, 1);
  const deckY = 48;
  const topY = 8;
  const pierXs = [18, 70, 122, 162];
  rect(g, 0, deckY, BF_W, 4, S10.steel);
  rect(g, 0, deckY, BF_W, 1, S10.steelLite);
  rect(g, 0, deckY + 3, BF_W, 1, S10.steelDark);
  rect(g, 0, topY, BF_W, 3, S10.steel);
  rect(g, 0, topY, BF_W, 1, S10.steelLite);
  for (const px of pierXs) {
    rect(g, px - 3, topY, 6, deckY - topY, S10.steel);
    rect(g, px - 3, topY, 1, deckY - topY, S10.steelLite);
    rect(g, px + 2, topY, 1, deckY - topY, S10.steelDark);
    rect(g, px - 5, deckY + 4, 10, BF_H - deckY - 4, S10.steelDark);
    rect(g, px - 5, deckY + 4, 10, 1, S10.steel);
  }
  for (let i = 0; i + 1 < pierXs.length; i += 1) {
    const a = pierXs[i]!;
    const b = pierXs[i + 1]!;
    const mid = Math.round((a + b) / 2);
    line(g, a + 3, topY + 3, mid, deckY - 1, S10.steelDark);
    line(g, mid, deckY - 1, b - 3, topY + 3, S10.steelDark);
    line(g, a + 3, deckY - 1, mid, topY + 4, S10.steel);
    line(g, mid, topY + 4, b - 3, deckY - 1, S10.steel);
    for (const y of [18, 28, 38]) {
      rect(g, a + 2, y, b - a - 4, 1, S10.steelDark);
    }
  }
  rect(g, 0, topY, 4, deckY - topY + 4, S10.steelDark);
  rect(g, BF_W - 4, topY, 4, deckY - topY + 4, S10.steelDark);
  for (let x = 6; x < BF_W - 6; x += 8) {
    rect(g, x, deckY + 4, 2, 3, S10.steelDark);
  }
  if (lit) {
    for (let x = 8; x < BF_W - 4; x += 10) {
      pxl(g, x, deckY - 2, S10.light);
      pxl(g, x, topY + 4, YELLOW);
    }
    for (const px of pierXs) {
      pxl(g, px, topY - 1, S10.light);
      pxl(g, px - 1, topY - 1, YELLOW);
      pxl(g, px + 1, topY - 1, YELLOW);
    }
  }
  outline(solid, S10.steelDark);
  const [res, r] = mk(BF_W + 2, BF_H + 2);
  r.drawImage(solid, 0, 0);
  return res;
}

function louisvilleSkyline(): PixelCanvas {
  const [c, g] = mk(160, 52);
  const blocks: readonly (readonly [number, number, number])[] = [
    [0, 18, 22],
    [20, 28, 18],
    [36, 40, 24],
    [58, 22, 20],
    [76, 48, 28],
    [102, 26, 18],
    [118, 34, 22],
    [138, 20, 20],
  ];
  for (const [x, h, w] of blocks) {
    rect(g, x, 52 - h, w, h, S10.steelDark);
    rect(g, x, 52 - h, w, 1, S10.steel);
    for (let wy = 52 - h + 4; wy < 50; wy += 5) {
      for (let wx = x + 2; wx < x + w - 2; wx += 4) {
        if (hash(wx * 3.1 + wy) > 0.55) {
          pxl(g, wx, wy, hash(wx + wy) > 0.8 ? S10.light : S10.bourbonLite);
        }
      }
    }
  }
  rect(g, 82, 0, 6, 8, S10.barn);
  return c;
}

function cornStalk(): PixelCanvas {
  return propCanvas(
    18,
    36,
    (g) => {
      rect(g, 8, 10, 2, 26, S10.fieldDark);
      for (const [dx, dy] of [
        [-6, 14],
        [4, 12],
        [-5, 22],
        [5, 20],
        [-4, 28],
        [3, 26],
      ] as const) {
        line(g, 9, dy, 9 + dx, dy - 6, S10.corn);
        pxl(g, 9 + dx, dy - 6, S10.cornLite);
      }
      disc(g, 9, 8, 3, S10.cornDark);
      pxl(g, 9, 7, S10.cornLite);
    },
    INK,
  );
}

function silo(): PixelCanvas {
  return propCanvas(
    28,
    48,
    (g) => {
      rect(g, 6, 10, 16, 38, S10.steel);
      rect(g, 6, 10, 3, 38, S10.steelLite);
      rect(g, 19, 10, 3, 38, S10.steelDark);
      rect(g, 4, 8, 20, 4, S10.barn);
      rect(g, 4, 8, 20, 1, S10.barnDark);
      for (let y = 16; y < 44; y += 6) rect(g, 8, y, 12, 1, S10.steelDark);
      rect(g, 10, 42, 8, 6, S10.barnDark);
    },
    INK,
  );
}

function grainBin(): PixelCanvas {
  return propCanvas(
    34,
    30,
    (g) => {
      rect(g, 2, 10, 30, 18, S10.steel);
      rect(g, 2, 10, 30, 2, S10.steelLite);
      rect(g, 2, 26, 30, 2, S10.steelDark);
      for (let x = 4; x < 30; x += 5) rect(g, x, 12, 1, 14, S10.steelDark);
      rect(g, 14, 4, 6, 8, S10.steelDark);
      rect(g, 12, 2, 10, 3, S10.steel);
    },
    INK,
  );
}

function bourbonStack(): PixelCanvas {
  return propCanvas(
    36,
    28,
    (g) => {
      const drawBarrel = (x: number, y: number) => {
        rect(g, x, y, 14, 10, S10.bourbon);
        rect(g, x, y, 14, 1, S10.bourbonLite);
        rect(g, x, y + 9, 14, 1, S10.bourbonDark);
        rect(g, x + 1, y + 3, 12, 1, S10.bourbonDark);
        rect(g, x + 1, y + 6, 12, 1, S10.bourbonDark);
        pxl(g, x + 2, y + 1, S10.bourbonLite);
      };
      drawBarrel(2, 16);
      drawBarrel(18, 16);
      drawBarrel(10, 6);
    },
    INK,
  );
}

function sluggerBat(): PixelCanvas {
  return propCanvas(
    22,
    52,
    (g) => {
      rect(g, 9, 0, 4, 10, S10.bourbonDark);
      rect(g, 8, 10, 6, 28, S10.bourbon);
      rect(g, 8, 10, 1, 28, S10.bourbonLite);
      rect(g, 13, 10, 1, 28, S10.bourbonDark);
      rect(g, 7, 38, 8, 6, S10.bourbonLite);
      rect(g, 6, 44, 10, 4, S10.bourbon);
      rect(g, 8, 48, 6, 4, S10.barn);
      pxl(g, 10, 20, YELLOW);
      pxl(g, 11, 26, YELLOW);
    },
    INK,
  );
}

function barnProp(): PixelCanvas {
  return propCanvas(
    40,
    32,
    (g) => {
      rect(g, 2, 12, 36, 20, S10.barn);
      rect(g, 2, 12, 36, 2, S10.barnDark);
      line(g, 2, 12, 20, 2, S10.barnDark);
      line(g, 20, 2, 38, 12, S10.barnDark);
      for (let x = 4; x < 38; x += 1) {
        const u = Math.abs(x - 20) / 18;
        const y = Math.round(2 + 10 * u);
        pxl(g, x, y, S10.barnDark);
        for (let yy = y + 1; yy < 12; yy += 1) pxl(g, x, yy, S10.barn);
      }
      rect(g, 16, 22, 8, 10, INK);
      rect(g, 17, 23, 6, 8, S10.bourbonDark);
      rect(g, 6, 16, 6, 6, INK);
      rect(g, 28, 16, 6, 6, INK);
    },
    INK,
  );
}

const FRAME_PROPS = {
  early: [
    ["corn", 16],
    ["bb", 90],
    ["silo", 170],
    ["corn", 250],
    ["barn", 320],
    ["corn", 400],
    ["bin", 450],
  ],
  mid: [
    ["corn", 10],
    ["bb", 70],
    ["bin", 150],
    ["gas", 250],
    ["silo", 340],
    ["corn", 420],
  ],
  late: [
    ["corn", 20],
    ["bb", 80],
    ["barrel", 160],
    ["silo", 240],
    ["bat", 330],
    ["barrel", 400],
    ["barn", 450],
  ],
  end: [
    ["barrel", 30],
    ["bat", 100],
    ["bb", 180],
    ["barrel", 280],
    ["ky", 360],
    ["barn", 440],
  ],
} as const;

const CROSS_KY = 0.97;

function propsForProgress(p: number): readonly PropSlot[] {
  if (p < 0.04) {
    return [
      ["il", 40],
      ["corn", 120],
      ["bb", 220],
      ["silo", 320],
      ["corn", 420],
    ];
  }
  if (p < 0.45) return FRAME_PROPS.early;
  if (p < 0.55) {
    return [
      ...FRAME_PROPS.mid,
      ["in", 200],
    ];
  }
  if (p < 0.85) return FRAME_PROPS.late;
  if (p < CROSS_KY) return FRAME_PROPS.late;
  return FRAME_PROPS.end;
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
  if (kind === "corn") return cornStalk();
  if (kind === "silo") return silo();
  if (kind === "bin") return grainBin();
  if (kind === "barrel") return bourbonStack();
  if (kind === "bat") return sluggerBat();
  if (kind === "barn") return barnProp();
  if (kind === "il") return sign(["WELCOME TO", "ILLINOIS"], PAPER);
  if (kind === "in") return sign(["WELCOME TO", "INDIANA"], PAPER);
  if (kind === "ky") return sign(["WELCOME TO", "KENTUCKY"], PAPER);
  return undefined;
}

function propsSlots10(
  p: number,
  scroll: number,
): readonly PropSlot[] {
  const scrollS = scrollForParallaxBand(scroll, "gameplay");
  const off = wrap(Math.round((scrollS * PARALLAX.props) / 2), ART_W);
  return propsForProgress(p).map(
    ([kind, x]) => [kind, wrap(x - off, ART_W)] as const,
  );
}

function bigFourExclude(progress: number): {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
} | null {
  if (progress < 0.1 || progress > 0.9) return null;
  const cx = Math.round(bigFourCx(progress));
  const x = Math.round(cx - BF_W / 2 - 1);
  const y = HORIZON - BF_H - 1;
  return { x0: x + 20, y0: y + 6, x1: x + BF_W - 20, y1: y + BF_H - 8 };
}

function filterProps(
  slots: readonly PropSlot[],
  exclude: { x0: number; y0: number; x1: number; y1: number } | null,
): PropSlot[] {
  if (!exclude) return [...slots];
  return slots.filter((slot) => {
    const img = propImage(slot[0]);
    if (!img) return true;
    const y0 = HORIZON - img.height + 1;
    const box = {
      x0: slot[1],
      y0,
      x1: slot[1] + img.width,
      y1: y0 + img.height,
    };
    return !boxesOverlap(box, exclude);
  });
}

function props10(slots: readonly PropSlot[]): PixelCanvas {
  const [c, g] = mk();
  for (const slot of slots) {
    const img = propImage(slot[0]);
    if (!img) continue;
    blit(g, img, slot[1], HORIZON - img.height + 1);
  }
  return c;
}

let bfCacheLit: PixelCanvas | null = null;
let bfCacheDim: PixelCanvas | null = null;
let skylineCache: PixelCanvas | null = null;

/**
 * The Big Four on the Ohio: the river under the spans, the piers rising out
 * of it, and the walkway coming down a long ramp to each bank.
 */
const BF_SIDE = 64;
const BF_SET_W = BF_W + 2 + BF_SIDE * 2;
const BF_GROUND = 8;
const [BF_P0, BF_P1] = widenedWindow(0.1, 0.9, BF_CANVAS_W, BF_SET_W * 2);
const BF_BANK = "#a4b45e";
const BF_BANK_EDGE = "#55632a";

function bigFourSetting(lit: boolean): PixelCanvas {
  const img = bigFourBridge(lit);
  return buildSetting({
    img,
    side: BF_SIDE,
    ground: BF_GROUND,
    left: [
      [0, 0],
      [14, 3],
      [BF_SIDE - 14, 5],
      [BF_SIDE - 2, 3],
      [BF_SIDE + 8, -2],
    ],
    right: [
      [-8, -2],
      [2, 3],
      [14, 5],
      [BF_SIDE - 14, 3],
      [BF_SIDE, 0],
    ],
    land: {
      light: BF_BANK,
      main: S10.field,
      shade: S10.fieldDark,
      edge: BF_BANK_EDGE,
      trees: S10.fieldDark,
      treeChance: [0.35, 0.35],
    },
    water: {
      h: 12,
      reach: 20,
      top: S10.riverLite,
      main: S10.river,
      deep: S10.riverDeep,
      fleck: S10.riverLite,
      footings: [19, 71, 123, 163],
      footingW: 12,
      footing: S10.steelDark,
      footingLight: S10.steel,
      foam: S10.fog,
    },
    approach: {
      deckH: img.height - 49,
      deck: {
        edge: S10.steel,
        shadow: S10.steelDark,
        pier: S10.steel,
        pierShade: S10.steelDark,
        pierGap: 10,
      },
      road: S10.steel,
      rail: S10.steelLite,
      left: { kind: "ramp", length: BF_SIDE - 6 },
      right: { kind: "ramp", length: BF_SIDE - 6 },
    },
  }).canvas;
}

function bridgeCached(lit: boolean): PixelCanvas {
  if (lit) {
    if (!bfCacheLit) bfCacheLit = bigFourSetting(true);
    return bfCacheLit;
  }
  if (!bfCacheDim) bfCacheDim = bigFourSetting(false);
  return bfCacheDim;
}

function bigFourCx(p: number): number {
  return heroCenterX(BF_SET_W * 2, p, BF_P0, BF_P1) / 2;
}

function skylineCached(): PixelCanvas {
  if (!skylineCache) skylineCache = louisvilleSkyline();
  return skylineCache;
}

function hero10(p: number): PixelCanvas {
  const [c, g] = mk();
  const lit = p >= 0.7;
  const img = bridgeCached(lit);
  blit(g, img, Math.round(bigFourCx(p) - BF_SET_W / 2), HORIZON + BF_GROUND - img.height);
  if (p >= 0.88) {
    const sky = skylineCached();
    const sx = Math.round(
      (960 + 160 - ((p - 0.88) / 0.12) * 1120) / 2 - sky.width / 2,
    );
    blit(g, sky, sx, HORIZON - sky.height);
  }
  return c;
}

function buildRoad(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S10.road);
  rect(g, 0, 250, ART_W, 1, INK);
  rect(g, 0, 251, ART_W, 3, S10.shoulder);
  rect(g, 0, 254, ART_W, 1, INK);
  rect(g, 0, 255, ART_W, 15, S10.road);
  return c;
}

function fg10(scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(cachedLayer("s10:fg:road", buildRoad), 0, 0);
  // The 140 px post spacing does not divide ART_W and the posts are numbered,
  // so posts and stakes are placed per frame.
  const loop = 140;
  const off = parallaxOffset(scroll, PARALLAX.fg, "gameplay", loop);
  for (let x = 20 - off; x < ART_W; x += loop) {
    blit(g, milePostCached(1840 + Math.floor((x + off) / loop)), x, 255);
  }
  for (let x = 60 - off; x < ART_W; x += loop) {
    rect(g, x, 256, 3, 12, INK);
    rect(g, x + 1, 256, 1, 12, S10.bourbon);
  }
  return c;
}

function placedProps(p: number, scroll: number): readonly PropSlot[] {
  return filterProps(propsSlots10(p, scroll), bigFourExclude(p));
}

function skyLayer10(p: number, scroll: number): PixelCanvas {
  const fog = fog10(scroll);
  const [c, g] = mk();
  g.drawImage(sky10(p), 0, 0);
  g.drawImage(sun10(p), 0, 0);
  g.drawImage(clouds10(scroll, p), 0, 0);
  g.drawImage(fog.back, 0, 0);
  return c;
}

function midLayer10(p: number, scroll: number): PixelCanvas {
  return mid10(scroll, p);
}

function heroLayer10(p: number): PixelCanvas {
  return hero10(p);
}

function propsLayer10(p: number, scroll: number): PixelCanvas {
  const fog = fog10(scroll);
  const [c, g] = mk();
  g.drawImage(fog.front, 0, 0);
  g.drawImage(props10(placedProps(p, scroll)), 0, 0);
  return c;
}

function fgLayer10(scroll: number): PixelCanvas {
  return fg10(scroll);
}

function composeStage10Background(
  g: CanvasRenderingContext2D,
  progress: number,
  scroll: number,
  viewW: number,
  viewH: number,
): void {
  const fog = fog10(scroll);
  const layers = [
    sky10(progress),
    sun10(progress),
    clouds10(scroll, progress),
    mid10(scroll, progress),
    fog.back,
    hero10(progress),
    fog.front,
    props10(placedProps(progress, scroll)),
  ];
  for (const layer of layers) g.drawImage(layer, 0, 0, viewW, viewH);
}

function composeStage10Foreground(
  g: CanvasRenderingContext2D,
  scroll: number,
  viewW: number,
  viewH: number,
): void {
  g.drawImage(fg10(scroll), 0, 0, viewW, viewH);
}

export const art: StageArt = {
  sky: skyLayer10,
  mid: midLayer10,
  hero: heroLayer10,
  props: propsLayer10,
  fg: fgLayer10,
  composeBackground: (g, p, scroll) =>
    composeStage10Background(g, p, scroll, VW, VH),
  composeForeground: (g, scroll) =>
    composeStage10Foreground(g, scroll, VW, VH),
};
