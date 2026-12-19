import {
  ART_HORIZON,
  ART_W,
  heroCenterX,
  INK,
  PAPER,
  PARALLAX,
  S1,
} from "../palette";
import { cachedLayer, tiledLayer } from "../layer-cache";
import { buildSetting } from "../landmark-setting";
import {
  BAY_LAND,
  bayBridge,
  GG_W,
  GGX_CONCRETE,
  GGX_CONCRETE_SHADE,
  GGX_GROUND,
  GGX_H,
  GGX_W,
  goldenGateCrossing,
} from "../landmarks";
import {
  billboard,
  cablePole,
  lampPost,
  sign,
  victorians,
} from "../scenery-props";
import {
  bayer,
  blit,
  disc,
  dither,
  hash,
  mk,
  pxl,
  rect,
  wrap,
  type PixelCanvas,
} from "../pixel";
import { VIEW_H as VH, VIEW_W as VW } from "../constants";
import {
  boxesOverlap,
  parallaxOffset,
  stackArt,
  type Bounds,
  type StageArt,
} from "./common";

// Stage 1: San Francisco.

const HORIZON = ART_HORIZON;
const CLOUD_LOOP = ART_W;

type PropSlot = readonly [string, number];

function sky1(): PixelCanvas {
  return cachedLayer("s1:sky", buildSky1);
}

function buildSky1(): PixelCanvas {
  const [c, g] = mk();
  const bands: readonly (readonly [number, number, string, string])[] = [
    [0, 16, S1.skyTop, S1.skyTop],
    [16, 24, S1.skyTop, S1.skyHigh],
    [24, 34, S1.skyHigh, S1.skyHigh],
    [34, 42, S1.skyHigh, S1.skyMid],
    [42, 60, S1.skyMid, S1.skyMid],
    [60, 68, S1.skyMid, S1.skyLow],
    [68, 132, S1.skyLow, S1.skyLow],
  ];
  for (const [y0, y1, a, b] of bands) {
    if (a === b) rect(g, 0, y0, ART_W, y1 - y0, a);
    else dither(g, 0, y0, ART_W, y1 - y0, a, b, 0, 1);
  }
  rect(g, 0, 98, ART_W, 8, S1.bayDeep);
  dither(g, 0, 106, ART_W, 4, S1.bayDeep, S1.bay, 0, 1);
  rect(g, 0, 110, ART_W, 4, S1.bay);
  dither(g, 0, 114, ART_W, 4, S1.bay, S1.bayFar, 0, 1);
  rect(g, 0, 118, ART_W, 14, S1.bayFar);
  for (let x = 3; x < ART_W - 3; x += 1) {
    if (hash(wrap(x, ART_W) * 0.71) > 0.93) {
      const w = 3 + Math.floor(hash(wrap(x, ART_W) * 2) * 3);
      const x0 = Math.max(1, Math.min(x, ART_W - 1 - w));
      rect(
        g,
        x0,
        100 + Math.floor(hash(wrap(x, ART_W)) * 22),
        w,
        1,
        hash(wrap(x, ART_W)) > 0.5 ? S1.skyLow : S1.bay,
      );
    }
  }
  return c;
}

function sun1(): PixelCanvas {
  return cachedLayer("s1:sun", buildSun1);
}

function buildSun1(): PixelCanvas {
  const [c, g] = mk();
  dither(g, 346, 46, 52, 52, null, PAPER, 0, 0);
  for (let y = -17; y <= 17; y += 1) {
    for (let x = -17; x <= 17; x += 1) {
      const d = Math.sqrt(x * x + y * y);
      if (
        d > 10 &&
        d <= 17 &&
        ((x + 372 + y + 74) & 1) === 0 &&
        ((x + 372) & 1) === 0
      ) {
        pxl(g, 372 + x, 74 + y, S1.skyHigh);
      }
    }
  }
  disc(g, 372, 74, 10, PAPER);
  return c;
}

function clouds1(scroll: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.clouds, "far", CLOUD_LOOP);
  // Cloud dither is placed in screen space, so tiles are built per phase.
  return tiledLayer("s1:clouds", off, buildClouds1, 4);
}

function buildClouds1(off: number): PixelCanvas {
  const [c, g] = mk();
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    dither(g, x0 + 42, 34, 120, 5, null, S1.fog, 0, 0.7, "x");
    dither(g, x0 + 113, 44, 90, 3, null, S1.fog, 0.1, 0.8, "x");
    dither(g, x0 + 282, 30, 100, 4, null, S1.fog, 0, 0.6, "x");
    dither(g, x0 + 338, 52, 70, 3, null, S1.fog, 0.1, 0.7, "x");
  }
  return c;
}

function fog1(scroll: number): { back: PixelCanvas; front: PixelCanvas } {
  const off = parallaxOffset(scroll, PARALLAX.fog, "far", ART_W);
  return {
    back: tiledLayer("s1:fog:back", off, (o) => buildFog1(o, "back")),
    front: tiledLayer("s1:fog:front", off, (o) => buildFog1(o, "front")),
  };
}

function buildFog1(off: number, which: "back" | "front"): PixelCanvas {
  const [c, g] = mk();
  const edge = (x: number, k: number) => {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    return (
      2.5 * Math.sin(u * k + k) + 1.5 * Math.sin(u * (k + 3) + k + 3)
    );
  };
  for (let x = 0; x < ART_W; x += 1) {
    if (which === "back") {
      const top = 86 + edge(x, 2);
      const bot = 111 + edge(x, 3);
      for (let y = Math.floor(top - 6); y < Math.ceil(bot + 6); y += 1) {
        let a = 1;
        if (y < top) a = 1 - (top - y) / 6;
        if (y > bot) a = 1 - (y - bot) / 6;
        if (a > 0 && (a >= 1 || bayer(0, y) < a)) pxl(g, x, y, S1.fog);
      }
    } else {
      const ft = 78 + edge(x, 4);
      const frontThr =
        0.18 +
        0.1 * Math.sin((wrap(x + off, ART_W) / ART_W) * Math.PI * 2);
      for (let y = Math.floor(ft - 1); y < ft + 3; y += 1) {
        if (bayer(0, y) < frontThr) pxl(g, x, y, S1.fog);
      }
    }
  }
  return c;
}

function mid1Top(px: number, off: number, base: number, amp: number): number {
  const u = (wrap(px + off, ART_W) / ART_W) * Math.PI * 2;
  return (
    base -
    amp *
      (0.5 +
        0.28 * Math.sin(u + 0.6) +
        0.18 * Math.sin(u * 3 + 2) +
        0.12 * Math.sin(u * 7 + 1))
  );
}

function mid1(scroll: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.mid, "mid", ART_W);
  const view = tiledLayer("s1:mid", off, buildMid1);
  // The haze flecks sit at fixed screen columns, so they go on per frame.
  const g = view.getContext("2d");
  if (!g) throw new Error("2d context unavailable");
  for (let x = 1; x < ART_W - 1; x += 1) {
    if (hash(wrap(x, ART_W) * 1.3 + 4) > 0.82) {
      const t2 = Math.round(mid1Top(wrap(x + 97, ART_W), off, 128, 8));
      pxl(g, x, t2 + 1, S1.haze);
    }
  }
  return view;
}

function buildMid1(off: number): PixelCanvas {
  const [c, g] = mk();
  for (let x = 0; x < ART_W; x += 1) {
    const t1 = Math.round(mid1Top(x, off, 120, 8));
    const t2 = Math.round(mid1Top(wrap(x + 97, ART_W), off, 128, 8));
    for (let y = t1; y < 132; y += 1) pxl(g, x, y, S1.haze);
    for (let y = t2; y < 132; y += 1) pxl(g, x, y, S1.hills);
  }
  return c;
}

const propArt = new Map<string, PixelCanvas | undefined>();

/** Prop art by kind, built once. Shared: never draw onto it. */
function propImage(kind: string): PixelCanvas | undefined {
  if (!propArt.has(kind)) propArt.set(kind, buildPropImage(kind));
  return propArt.get(kind);
}

function buildPropImage(kind: string): PixelCanvas | undefined {
  if (kind === "bb") return billboard();
  if (kind === "lamp") return lampPost();
  if (kind === "pole") return cablePole();
  if (kind === "vic") return victorians();
  if (kind === "sf") return sign(["SAN", "FRANCISCO"]);
  return undefined;
}

const FRAME_PROPS: readonly PropSlot[] = [
  ["bb", 8],
  ["lamp", 300],
  ["vic", 280],
  ["pole", 448],
];

function propBounds(slot: PropSlot): Bounds | null {
  const [kind, x] = slot;
  const img = propImage(kind);
  if (!img) return null;
  const y0 = HORIZON - img.height + (kind === "vic" ? 10 : 1);
  return { x0: x, y0, x1: x + img.width, y1: y0 + img.height };
}

/** Prop slots this frame, minus any that would cover the Golden Gate. */
function placedPropSlots(p: number, scroll: number): readonly PropSlot[] {
  const off = parallaxOffset(scroll, PARALLAX.props, "gameplay", ART_W);
  const exclude = goldenGateIdentifyingBox(p);
  return FRAME_PROPS.map(([kind, x]) => [kind, wrap(x - off, ART_W)] as const)
    .filter((slot) => {
      const b = propBounds(slot);
      return b === null || !boxesOverlap(b, exclude);
    });
}

function props1(slots: readonly PropSlot[]): PixelCanvas {
  const [c, g] = mk();
  const base = HORIZON;
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    const img = propImage(kind);
    if (!img) continue;
    const bottom = kind === "vic" ? 10 : 1;
    blit(g, img, x, base - img.height + bottom);
  }
  return c;
}

function fg1(): PixelCanvas {
  return cachedLayer("s1:fg", buildFg1);
}

function buildFg1(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S1.road);
  rect(g, 0, 250, ART_W, 1, INK);
  rect(g, 0, 251, ART_W, 3, S1.fog);
  rect(g, 0, 254, ART_W, 1, INK);
  rect(g, 0, 255, ART_W, 15, S1.road);
  for (let x = 14; x < ART_W; x += 80) {
    rect(g, x, 256, 6, 12, INK);
    rect(g, x + 1, 257, 4, 2, S1.gg);
  }
  return c;
}

/**
 * The crossing (bridge and shores) is twice as wide as the bridge alone, so
 * it crosses the screen over the whole stage, at the speed the bridge alone
 * crossed between 10% and 90%. Centred at 50%, as before.
 */
const GGX_P0 = 0;
const GGX_P1 = 1;

function goldenGateCx(progress: number): number {
  return heroCenterX(GGX_W * 2, progress, GGX_P0, GGX_P1) / 2;
}

/** The bridge itself: props may stand in front of the shores, not of it. */
function goldenGateIdentifyingBox(progress: number): Bounds {
  const cx = Math.round(goldenGateCx(progress));
  const x = Math.round(cx - GG_W / 2 - 1);
  const y = HORIZON - GGX_H + GGX_GROUND;
  return { x0: x, y0: y, x1: x + GG_W + 2, y1: HORIZON };
}

/**
 * The Bay Bridge on its water: the city shore (left) with the deck coming
 * down to it on a ramp, and Yerba Buena Island (right), where the road goes
 * into the hill.
 */
const BB_SIDE = 40;

function bayBridgeSetting(): PixelCanvas {
  const img = bayBridge();
  return buildSetting({
    img,
    side: BB_SIDE,
    ground: 8,
    left: [
      [0, 0],
      [10, 3],
      [26, 5],
      [BB_SIDE - 4, 3],
      [BB_SIDE + 2, -2],
    ],
    right: [
      [-3, -2],
      [2, 8],
      [12, 20],
      [22, 22],
      [32, 10],
      [BB_SIDE, 0],
    ],
    land: { ...BAY_LAND, treeChance: [0.15, 0.6] },
    water: {
      h: 5,
      reach: BB_SIDE - 4,
      top: S1.bayFar,
      main: S1.bay,
      deep: S1.bayDeep,
      fleck: S1.bayFar,
      footings: [15, 55, 75, 99, 117],
      footingW: 7,
      footing: S1.bayDeep,
      footingLight: S1.bayFar,
      foam: S1.fog,
    },
    approach: {
      deckH: img.height - 35,
      deck: {
        edge: S1.bay,
        shadow: S1.bayDeep,
        truss: S1.bayDeep,
        trussPeriod: 4,
        trussDepth: 3,
        pier: GGX_CONCRETE,
        pierShade: GGX_CONCRETE_SHADE,
        pierGap: 8,
      },
      road: S1.road,
      rail: S1.bayDeep,
      left: { kind: "ramp", length: 30 },
      right: { kind: "hill", viaductUntil: 4 },
    },
  }).canvas;
}

/** Gap between the Golden Gate's Marin shore and the Bay Bridge's city shore. */
const BB_GAP = 20;

/**
 * Follows the Golden Gate crossing across the screen, just past its Marin
 * shore, so neither covers the other: it comes in at about 45% and is still
 * in view at the end of the stage.
 */
function bayBridgeCx(p: number, widthArt: number): number {
  return goldenGateCx(p) + GGX_W / 2 + BB_GAP + widthArt / 2;
}

function hero1(p: number): PixelCanvas {
  const [c, g] = mk();
  const bb = cachedLayer("s1:bayBridgeSetting", bayBridgeSetting);
  const bbX = Math.round(bayBridgeCx(p, bb.width) - bb.width / 2);
  if (bbX < ART_W) blit(g, bb, bbX, HORIZON + 8 - bb.height);
  const img = cachedLayer("s1:goldenGateCrossing", goldenGateCrossing);
  blit(
    g,
    img,
    Math.round(goldenGateCx(p) - GGX_W / 2),
    HORIZON + GGX_GROUND - GGX_H,
  );
  return c;
}

export const art: StageArt = {
  sky: (_p, scroll) =>
    stackArt([sky1(), sun1(), clouds1(scroll), fog1(scroll).back]),
  mid: (_p, scroll) => mid1(scroll),
  hero: hero1,
  props: (p, scroll) =>
    stackArt([fog1(scroll).front, props1(placedPropSlots(p, scroll))]),
  fg: () => fg1(),
  composeBackground(g, p, scroll) {
    const fog = fog1(scroll);
    const layers = [
      sky1(),
      sun1(),
      clouds1(scroll),
      mid1(scroll),
      fog.back,
      hero1(p),
      fog.front,
      props1(placedPropSlots(p, scroll)),
    ];
    for (const layer of layers) g.drawImage(layer, 0, 0, VW, VH);
  },
  composeForeground(g) {
    g.drawImage(fg1(), 0, 0, VW, VH);
  },
};
