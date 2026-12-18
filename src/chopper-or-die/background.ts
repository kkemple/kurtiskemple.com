import {
  ART_HORIZON,
  ART_W,
  heroCenterX,
  INK,
  isPixelStage,
  PAPER,
  PARALLAX,
  S1,
  S2,
  DISSOLVE_DURATION_S,
  dissolveDurationS,
  reducedMotion,
  scrollForParallaxBand,
  STATE_CROSSING_S2,
} from "./palette";
import * as stage06 from "./stage06-rockies";
import { cachedLayer, tiledLayer } from "./layer-cache";
import {
  bayBridge,
  DN_H,
  DN_W,
  donnerSummit,
  GG_H,
  GG_W,
  goldenGate,
  renoArch,
  renoSkyline,
  RN_H,
  RN_W,
} from "./landmarks";
import {
  billboard,
  cablePole,
  gasSign,
  lampPost,
  milePost,
  oakTree,
  pineTree,
  sign,
  snowPole,
  victorians,
} from "./scenery-props";
import {
  composeFg3,
  composeStage3,
  FRAME_PROPS_S3,
  hero3,
  mid3,
  propImage3,
  propSlotDrawBounds3,
  props3,
  propsForStage3,
  sky3,
  sun3,
  clouds3,
  fg3,
  willIdentifyingBox,
} from "./stage03-basin";
import {
  buffaloBillIdentifyingBox,
  composeStage07,
  composeStage07Fg,
  fg7,
  FRAME_PROPS_S7,
  hero7,
  mid7,
  placedPropSlots7,
  propImage7,
  propSlotDrawBounds7,
  props7,
  propsSlots7,
  skyStack7,
} from "./stage07";
import {
  blit,
  disc,
  dither,
  hash,
  mk,
  mixDither,
  outline,
  pxl,
  quantize,
  rect,
  smooth,
  wrap,
  textWidth,
  type PixelCanvas,
  bayer,
} from "./pixel";
import {
  composeStage05,
  composeStage05Foreground,
  fg5,
  hero5,
  mid5,
  props5,
  propsSlots,
  skyStack5,
} from "./stage05";
import { VIEW_H as VH, VIEW_W as VW } from "./constants";
import {
  composeFg4,
  composeStage4,
  FRAME_PROPS_S4,
  hero4,
  mid4,
  props4,
  propsSlots4,
  skyStack4,
  fg4,
} from "./stage-4";
import {
  composeFg8,
  composeStage8,
  FRAME_PROPS_S8,
  hero8,
  mid8,
  placedPropSlots8,
  props8,
  propsSlots8,
  skyStack8,
  fg8,
} from "./stage-08";
import {
  composeForeground09,
  composeStage09,
  fg09,
  mid09,
  hero09,
  props09,
  placedPropSlots09,
  skyLayer09,
} from "./stage-09";
import {
  STAGE10_ID,
  composeStage10Background,
  composeStage10Foreground,
  fgLayer10,
  heroLayer10,
  midLayer10,
  propsLayer10,
  skyLayer10,
} from "./stage-10";
import * as s11 from "./stage11-alleghenies";
import {
  STAGE_ID as S12_ID,
  composeS12Background,
  composeS12Foreground,
  fg12,
  hero12,
  mid12,
  props12,
  propsSlots12,
  skyStack12,
} from "./stages/s12";

const HORIZON = ART_HORIZON;

type PropSlot = readonly [string, number] | readonly [string, number, unknown];

function bayer2(x: number, y: number): number {
  return bayer(x, y);
}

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

function mixDissolveFrames(
  from: PixelCanvas,
  to: PixelCanvas,
  weight: number,
): PixelCanvas {
  if (reducedMotion()) {
    const [c, g] = mk(from.width, from.height);
    g.drawImage(from, 0, 0);
    g.globalAlpha = Math.max(0, Math.min(1, weight));
    g.drawImage(to, 0, 0);
    g.globalAlpha = 1;
    return c;
  }
  return mixDither(from, to, weight);
}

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
        if (a > 0 && (a >= 1 || bayer2(0, y) < a)) pxl(g, x, y, S1.fog);
      }
    } else {
      const ft = 78 + edge(x, 4);
      const frontThr =
        0.18 +
        0.1 * Math.sin((wrap(x + off, ART_W) / ART_W) * Math.PI * 2);
      for (let y = Math.floor(ft - 1); y < ft + 3; y += 1) {
        if (bayer2(0, y) < frontThr) pxl(g, x, y, S1.fog);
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

type Bounds = { x0: number; y0: number; x1: number; y1: number };

function boxesOverlap(a: Bounds, b: Bounds): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}


const propArt = new Map<string, PixelCanvas | undefined>();

/** Prop art, built once per stage, kind and snow. Shared: never draw onto it. */
function propImage(
  stageId: number,
  kind: string,
  snowy: boolean,
): PixelCanvas | undefined {
  const key = `${stageId}:${kind}:${snowy}`;
  if (!propArt.has(key)) propArt.set(key, buildPropImage(stageId, kind, snowy));
  return propArt.get(key);
}

function buildPropImage(
  stageId: number,
  kind: string,
  snowy: boolean,
): PixelCanvas | undefined {
  if (stageId === 7) return propImage7(kind);
  if (stageId === 11) return s11.propImage(kind);
  if (kind === "bb") return billboard();
  if (kind === "lamp") return lampPost();
  if (kind === "pole") return cablePole();
  if (kind === "vic") return victorians();
  if (kind === "sf") return sign(["SAN", "FRANCISCO"]);
  if (stageId === 2) {
    if (kind === "pine") return pineTree(snowy);
    if (kind === "oak") return oakTree();
    if (kind === "spole") return snowPole(snowy);
    if (kind === "gas") return gasSign();
    if (kind === "chain") return sign(["CHAIN", "CONTROL"]);
    if (kind === "donner") return sign(["DONNER SUMMIT", "7200 FT"]);
    if (kind === "nv") return sign(["WELCOME TO", "NEVADA"], PAPER);
  }
  if (stageId === 3) return propImage3(kind);
  return undefined;
}

export function propSlotDrawBounds(
  stageId: number,
  slot: PropSlot,
  snowy = false,
): Bounds | null {
  if (stageId === 3) return propSlotDrawBounds3(slot);
  if (stageId === 7) return propSlotDrawBounds7(slot);
  const kind = slot[0];
  const x = slot[1];
  const img = propImage(stageId, kind, snowy);
  if (!img) return null;
  const base = HORIZON;
  const bottom =
    stageId === 1 && kind === "vic"
      ? 10
      : stageId === 2 && (kind === "pine" || kind === "oak")
        ? 1
        : stageId === 11 && kind === "pine"
          ? 1
          : 1;
  const y0 = base - img.height + bottom;
  return { x0: x, y0, x1: x + img.width, y1: y0 + img.height };
}

export function propSlotIntersectsExclude(
  stageId: number,
  slot: PropSlot,
  exclude: Bounds,
  snowy = false,
): boolean {
  const b = propSlotDrawBounds(stageId, slot, snowy);
  if (!b) return false;
  return boxesOverlap(b, exclude);
}

function filterPropSlots(
  stageId: number,
  slots: readonly PropSlot[],
  snowy: boolean,
  exclude?: Bounds,
): PropSlot[] {
  if (!exclude) return [...slots];
  return slots.filter(
    (slot) => !propSlotIntersectsExclude(stageId, slot, exclude, snowy),
  );
}

function props1(slots: readonly PropSlot[]): PixelCanvas {
  const [c, g] = mk();
  const base = HORIZON;
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    const img = propImage(1, kind, false);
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

const milePostArt = new Map<number, PixelCanvas>();

function milePostCached(n: number): PixelCanvas {
  let art = milePostArt.get(n);
  if (art === undefined) {
    art = milePost(n);
    milePostArt.set(n, art);
    if (milePostArt.size > 32) {
      const oldest = milePostArt.keys().next().value;
      if (oldest !== undefined) milePostArt.delete(oldest);
    }
  }
  return art;
}

function fg2(scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(cachedLayer("s2:fg", buildFg2), 0, 0);
  // Mile posts count up as they pass, so they are placed per frame.
  const loop = 160;
  const off = parallaxOffset(scroll, PARALLAX.fg, "gameplay", loop);
  for (let x = 24 - off; x < ART_W; x += loop) {
    blit(g, milePostCached(203 + Math.floor((x + off) / loop)), x, 255);
  }
  return c;
}

function buildFg2(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S2.snowShadow);
  rect(g, 0, 250, ART_W, 1, INK);
  for (let x = 0; x < ART_W; x += 1) {
    const u = (x / ART_W) * Math.PI * 2;
    const h =
      3 +
      Math.round(
        2 * Math.sin(u * 4) + 1.5 * Math.sin(u * 9) + Math.sin(u * 13),
      );
    rect(g, x, 251, 1, h, S2.snow);
  }
  return c;
}

function sky2(p: number): PixelCanvas {
  const dusk = smooth(0.85, STATE_CROSSING_S2, p) >= 0.5;
  return cachedLayer(dusk ? "s2:sky:dusk" : "s2:sky:day", () =>
    buildSky2(dusk),
  );
}

function buildSky2(dusk: boolean): PixelCanvas {
  const pick = (a: string, b: string) => (dusk ? b : a);
  const [c, g] = mk();
  const top = pick(S2.skyTop, S2.duskTop);
  const mid = pick(S2.skyMid, S2.duskMid);
  const low = pick(S2.skyLow, S2.duskLow);
  rect(g, 0, 0, ART_W, 20, top);
  dither(g, 0, 20, ART_W, 8, top, mid, 0, 1);
  rect(g, 0, 28, ART_W, 22, mid);
  dither(g, 0, 50, ART_W, 8, mid, low, 0, 1);
  rect(g, 0, 58, ART_W, 74, low);
  return c;
}

function sun2(p: number): PixelCanvas {
  const dusk = p >= 0.9;
  return cachedLayer(dusk ? "s2:sun:dusk" : "s2:sun:day", () =>
    buildSun2(dusk),
  );
}

function buildSun2(dusk: boolean): PixelCanvas {
  const [c, g] = mk();
  if (dusk) {
    disc(g, 90, 112, 14, S2.gold);
    dither(g, 70, 90, 40, 40, null, S2.gold, 0, 0);
  } else {
    for (let y = -14; y <= 14; y += 1) {
      for (let x = -14; x <= 14; x += 1) {
        const d = Math.sqrt(x * x + y * y);
        if (d > 8 && d <= 14 && (x + y + 200) % 2 === 0 && (x + 200) % 2 === 0) {
          pxl(g, 100 + x, 36 + y, S2.snow);
        }
      }
    }
    disc(g, 100, 36, 8, S2.snow);
  }
  return c;
}

function clouds2(scroll: number, p: number): PixelCanvas {
  if (p >= 0.9) return cachedLayer("s2:clouds:none", () => mk()[0]);
  const off = parallaxOffset(scroll, PARALLAX.clouds, "far", CLOUD_LOOP);
  return tiledLayer("s2:clouds", off, buildClouds2);
}

function buildClouds2(off: number): PixelCanvas {
  const [c, g] = mk();
  const cloud = (x0: number, y0: number, w: number) => {
    rect(g, x0 + 4, y0 + 4, w - 8, 3, S2.snow);
    rect(g, x0 + 8, y0, w - 18, 4, S2.snow);
    rect(g, x0, y0 + 6, w, 2, S2.snowShadow);
    rect(g, x0 + 4, y0 + 6, w - 8, 1, S2.snowShadow);
  };
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    cloud(x0 + 56, 14, 44);
    cloud(x0 + 268, 30, 36);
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
        s * 6 +
        (hash(wrap(x + off, ART_W) * 1.9 + seed) > 0.86 ? 4 : 0);
    }
    top = Math.round(top);
    for (let y = top; y < depth; y += 1) {
      g.fillStyle = y < top + 2 ? colTop : colBody;
      g.fillRect(x, y, 1, 1);
    }
    if (colEdge) pxl(g, x, top - 1, colEdge);
  }
}

function foothills(off: number): PixelCanvas {
  const [c, g] = mk();
  ridge(g, {
    off,
    base: 104,
    amp: 22,
    harm: [0.3, 0.12],
    colTop: S2.pineFar,
    colBody: S2.pineFar,
    seed: 1,
  });
  dither(g, 0, 112, ART_W, 10, null, S2.skyLow, 0.5, 0);
  ridge(g, {
    off: off + 140,
    base: 116,
    amp: 20,
    harm: [0.28, 0.14],
    colTop: S2.pine,
    colBody: S2.pine,
    seed: 3,
  });
  return c;
}

/** Foothill shrubs sit at fixed screen columns, so they go on per frame. */
function foothillShrubs(g: CanvasRenderingContext2D, off: number): void {
  for (let x = 4; x < ART_W - 4; x += 23) {
    const u = ((wrap(x + off + 140, ART_W) / ART_W) * Math.PI * 2);
    const top = Math.round(
      116 - 20 * (0.5 + 0.28 * Math.sin(u + 3) + 0.14 * Math.sin(u * 3 + 4)),
    );
    if (hash(wrap(x, ART_W)) > 0.35) {
      rect(g, x, top + 4, 3, 3, S2.pineDark);
      pxl(g, x + 1, top + 4, S2.pineFar);
    }
  }
}

function pineRidges(off: number): PixelCanvas {
  const [c, g] = mk();
  ridge(g, {
    off,
    base: 102,
    amp: 20,
    harm: [0.28, 0.14],
    teeth: 7,
    colTop: S2.pineFar,
    colBody: S2.pineFar,
    seed: 2,
  });
  ridge(g, {
    off: off + 70,
    base: 116,
    amp: 20,
    harm: [0.26, 0.14],
    teeth: 9,
    colTop: S2.pine,
    colBody: S2.pine,
    seed: 5,
  });
  ridge(g, {
    off: off * 1.0 + 200,
    base: 126,
    amp: 16,
    harm: [0.24, 0.12],
    teeth: 8,
    colTop: S2.pineDark,
    colBody: S2.pineDark,
    seed: 7,
  });
  return c;
}

function snowRidges(off: number): PixelCanvas {
  const [c, g] = mk();
  const build = (
    o: number,
    base: number,
    amp: number,
    seed: number,
    snowDepth: number,
  ) => {
    const tops: number[] = [];
    for (let x = 0; x < ART_W; x += 1) {
      const u = (wrap(x + o, ART_W) / ART_W) * Math.PI * 2;
      const h =
        0.5 +
        0.3 * Math.sin(u + seed) +
        0.16 * Math.sin(u * 3 + seed) +
        0.1 * Math.sin(u * 7 + seed);
      tops.push(
        Math.round(
          base - amp * h + (hash(wrap(x + o, ART_W) * 0.9) - 0.5) * 2,
        ),
      );
    }
    for (let x = 0; x < ART_W; x += 1) {
      const top = tops[x]!;
      const slope =
        tops[wrap(x + 2, ART_W)]! - tops[wrap(x - 2, ART_W)]!;
      const lit = slope <= 0;
      const cap =
        Math.max(
          0,
          (snowDepth * (base - top)) / amp / 1.2 -
            2 +
            (hash(wrap(x + o, ART_W) * 0.4 + seed) - 0.5) * 3,
        );
      for (let y = top; y < 132; y += 1) {
        const d = y - top;
        let col: string = lit ? S2.granite : S2.graniteShadow;
        if (d < cap) col = lit ? S2.snow : S2.snowShadow;
        else if (d < cap + 2 && bayer2(0, y) < 0.5) {
          col = lit ? S2.snow : S2.snowShadow;
        }
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
  };
  build(off, 100, 40, 1, 12);
  outline(c, S2.graniteShadow);
  const g2 = c.getContext("2d");
  if (!g2) throw new Error("2d context unavailable");
  const pinesBase = mk();
  ridge(pinesBase[1], {
    off: off + 120,
    base: 116,
    amp: 16,
    harm: [0.22, 0.12],
    teeth: 8,
    colTop: S2.pine,
    colBody: S2.pineDark,
    seed: 4,
  });
  g2.drawImage(pinesBase[0], 0, 0);
  return c;
}

function duskRidges(off: number): PixelCanvas {
  const [c, g] = mk();
  ridge(g, {
    off,
    base: 104,
    amp: 24,
    harm: [0.28, 0.14],
    teeth: 8,
    colTop: S2.pineDark,
    colBody: S2.pineDark,
    seed: 6,
  });
  ridge(g, {
    off: off + 60,
    base: 120,
    amp: 18,
    harm: [0.24, 0.12],
    teeth: 9,
    colTop: S2.pineDark,
    colBody: INK,
    seed: 8,
  });
  return c;
}

function mid2(scroll: number, p: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.mid, "mid", ART_W);
  const t1 = smooth(0.225, 0.275, p);
  const t2 = smooth(0.575, 0.625, p);
  const t3 = smooth(0.85, STATE_CROSSING_S2, p);
  // Each ridge set slides as one tile. A set fully covered by a later one
  // is skipped, which draws the same pixels as mixing in at weight 1.
  let out: PixelCanvas | null = null;
  if (t1 < 1) {
    out = tiledLayer("s2:mid:foothills", off, foothills);
    const g = out.getContext("2d");
    if (!g) throw new Error("2d context unavailable");
    foothillShrubs(g, off);
  }
  const mixIn = (layer: PixelCanvas, t: number): void => {
    if (t <= 0) return;
    out = out === null || t >= 1 ? layer : mixDither(out, layer, t);
  };
  if (t2 < 1) mixIn(tiledLayer("s2:mid:pines", off, pineRidges), t1);
  if (t3 < 1) mixIn(tiledLayer("s2:mid:snow", off, snowRidges), t2);
  if (t3 > 0) {
    const dusk = tiledLayer("s2:mid:dusk", off, duskRidges);
    const g = dusk.getContext("2d");
    if (!g) throw new Error("2d context unavailable");
    g.drawImage(cachedLayer("s2:mid:reno", buildRenoSkylineLayer), 0, 0);
    mixIn(dusk, t3);
  }
  return out ?? mk()[0];
}

function buildRenoSkylineLayer(): PixelCanvas {
  const [c, g] = mk();
  blit(g, renoSkyline(236, 3), 236, 132 - 60);
  return c;
}

function lake2(): PixelCanvas {
  return cachedLayer("s2:lake", buildLake2);
}

function buildLake2(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 112, ART_W, 20, S2.lake);
  dither(g, 0, 112, ART_W, 3, S2.pineDark, S2.lake, 0, 1);
  for (let x = 0; x < ART_W; x += 1) {
    if (hash(x * 0.57 + 9) > 0.93) {
      rect(g, x, 117 + Math.floor(hash(x * 3) * 8), 4, 1, S2.skyLow);
    }
  }
  return c;
}

function archCx(p: number): number {
  return 960 + 100 - ((p - 0.8) / 0.18) * 1160;
}

export function goldenGateIdentifyingBox(progress: number): {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
} {
  const cx = Math.round(heroCenterX(360, progress) / 2);
  const x = Math.round(cx - GG_W / 2 - 1);
  const y = HORIZON - GG_H - 1;
  return { x0: x, y0: y, x1: x + GG_W + 2, y1: y + GG_H + 2 };
}

export function renoArchLetterBounds(progress: number): {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
} {
  const cx = Math.round(archCx(progress) / 2);
  const archX = Math.round(cx - RN_W / 2);
  const archY = HORIZON - RN_H;
  const tw = textWidth("RENO");
  const letterX0 = archX + Math.round((RN_W - tw) / 2) - 1;
  return {
    x0: letterX0,
    y0: archY + 15,
    x1: letterX0 + tw + 2,
    y1: archY + 25,
  };
}

function bayBridgeCx(p: number): number {
  return 960 + 120 - ((p - 0.55) / 0.4) * 1200;
}

function hero1(p: number): PixelCanvas {
  const [c, g] = mk();
  if (p >= 0.55) {
    const bb = cachedLayer("s1:bayBridge", bayBridge);
    blit(
      g,
      bb,
      Math.round(bayBridgeCx(p) / 2 - bb.width / 2),
      HORIZON - bb.height,
    );
  }
  const cx = heroCenterX(360, p) / 2;
  const img = goldenGateCached();
  blit(g, img, Math.round(cx - GG_W / 2 - 1), HORIZON - GG_H - 1);
  return c;
}

function hero2(p: number): PixelCanvas {
  const [c, g] = mk();
  const donner = p <= 0.9;
  if (donner) {
    const img = donnerCached();
    const cx = heroCenterX(300, p) / 2;
    blit(g, img, Math.round(cx - DN_W / 2), HORIZON - 12 - DN_H + 12);
    if (p >= 0.2 && p <= 0.8) blit(g, lake2(), 0, 0);
  }
  if (p >= 0.8) {
    const img = renoCached();
    const cx = archCx(p) / 2;
    blit(g, img, Math.round(cx - RN_W / 2), HORIZON - RN_H);
  }
  return c;
}

function props2(slots: readonly PropSlot[], snowy: boolean): PixelCanvas {
  const [c, g] = mk();
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    const img = propImage(2, kind, snowy);
    if (!img) continue;
    blit(
      g,
      img,
      x,
      HORIZON - img.height + (kind === "pine" || kind === "oak" ? 1 : 0),
    );
  }
  return c;
}

let ggCache: PixelCanvas | null = null;
let dnCache: PixelCanvas | null = null;
let rnCache: PixelCanvas | null = null;

function goldenGateCached(): PixelCanvas {
  if (!ggCache) ggCache = goldenGate();
  return ggCache;
}
function donnerCached(): PixelCanvas {
  if (!dnCache) dnCache = donnerSummit();
  return dnCache;
}
function renoCached(): PixelCanvas {
  if (!rnCache) rnCache = renoArch();
  return rnCache;
}

export const FRAME_PROPS = {
  s1: [["bb", 8], ["lamp", 300], ["vic", 280], ["pole", 448]] as const,
  s2: {
    p10: [["oak", 20], ["bb", 120], ["oak", 232], ["pine", 330], ["oak", 400]] as const,
    p40: [["pine", 12], ["bb", 90], ["pine", 190], ["pine", 330], ["pine", 440]] as const,
    p50: [["pine", 8], ["bb", 22], ["gas", 380], ["pine", 440]] as const,
    p70: [["pine", 2], ["pine", 168], ["chain", 200], ["bb", 276], ["donner", 366]] as const,
    p85: [["pine", 8], ["chain", 340], ["bb", 52], ["pine", 450], ["donner", 458]] as const,
    p94: [["pine", 150], ["bb", 174], ["nv", 262], ["pine", 452]] as const,
  },
  s3: FRAME_PROPS_S3,
  s4: FRAME_PROPS_S4,
  s8: FRAME_PROPS_S8,
  s7: FRAME_PROPS_S7,
  s11: s11.FRAME_PROPS,
};

function propsForStage2(p: number): readonly PropSlot[] {
  if (p < 0.25) return FRAME_PROPS.s2.p10;
  if (p < 0.55) return FRAME_PROPS.s2.p40;
  if (p < 0.65) return FRAME_PROPS.s2.p50;
  if (p < 0.85) return FRAME_PROPS.s2.p70;
  if (p < STATE_CROSSING_S2) return FRAME_PROPS.s2.p85;
  return FRAME_PROPS.s2.p94;
}

function propsForStage(
  stageId: number,
  p: number,
  scroll: number,
): readonly PropSlot[] {
  if (stageId === 3) return propsForStage3(p, scroll);
  if (stageId === 6) return stage06.propsForStage(p, scroll);
  if (stageId === 7) return propsSlots7(p, scroll);
  if (stageId === 11) return s11.propsForStage(p, scroll);
  const scrollS = scrollForParallaxBand(scroll, "gameplay");
  const off = wrap(Math.round((scrollS * PARALLAX.props) / 2), ART_W);
  if (stageId === 1) {
    return FRAME_PROPS.s1.map(([kind, x]) => [kind, wrap(x - off, ART_W)] as const);
  }
  if (stageId === 4) return propsSlots4(p, scroll);
  if (stageId === 8) return propsSlots8(p, scroll);
  if (stageId === 5) return propsSlots(p, scroll);
  const base = propsForStage2(p);
  return base.map((slot) => [slot[0], wrap(slot[1] - off, ART_W)] as const);
}

function stageExcludeBounds(stageId: number, p: number): Bounds | undefined {
  if (stageId === 1) return goldenGateIdentifyingBox(p);
  if (stageId === 2 && p >= 0.85 && p <= 0.93) return renoArchLetterBounds(p);
  if (stageId === 3) {
    const box = willIdentifyingBox(p);
    return box ?? undefined;
  }
  if (stageId === 7) return buffaloBillIdentifyingBox(p);
  return undefined;
}

function placedPropSlots(
  stageId: number,
  p: number,
  scroll: number,
): readonly PropSlot[] {
  if (stageId === 8) return placedPropSlots8(p, scroll);
  if (stageId === 7) return placedPropSlots7(p, scroll);
  if (stageId === 11) return s11.placedPropSlots(p, scroll);
  const snowy = stageId === 2 && p >= 0.6;
  const exclude = stageExcludeBounds(stageId, p);
  return filterPropSlots(stageId, propsForStage(stageId, p, scroll), snowy, exclude);
}

type FrameCache = {
  key: string;
  canvas: HTMLCanvasElement;
};

let bgFrameCache: FrameCache | null = null;
let fgFrameCache: FrameCache | null = null;

function frameCacheKey(
  stageId: number,
  progress: number,
  scrollX: number,
): string {
  return `${stageId}:${Math.round(progress * 100)}:${quantize(scrollX)}`;
}

function makeViewCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = VW;
  canvas.height = VH;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("2d context unavailable");
  g.imageSmoothingEnabled = false;
  return [canvas, g];
}

function stackArt(layers: readonly PixelCanvas[]): PixelCanvas {
  const [c, g] = mk();
  for (const layer of layers) g.drawImage(layer, 0, 0);
  return c;
}

function skyLayer(stageId: number, p: number, scroll: number): PixelCanvas {
  if (stageId === 1) {
    const fog = fog1(scroll);
    return stackArt([sky1(), sun1(), clouds1(scroll), fog.back]);
  }
  if (stageId === 2) {
    return stackArt([sky2(p), sun2(p), clouds2(scroll, p)]);
  }
  if (stageId === 3) {
    return stackArt([sky3(p), sun3(p), clouds3(scroll, p)]);
  }
  if (stageId === 4) return skyStack4(p, scroll);
  if (stageId === 8) return skyStack8(p, scroll);
  if (stageId === 5) return skyStack5(p, scroll);
  if (stageId === 6) return stage06.skyLayer(p, scroll);
  if (stageId === 7) return skyStack7(p, scroll);
  if (stageId === 9) return skyLayer09(p, scroll);
  if (stageId === STAGE10_ID) return skyLayer10(p, scroll);
  if (stageId === 11) return s11.skyLayer(p, scroll);
  if (stageId === S12_ID) return skyStack12(p, scroll);
  return mk()[0];
}

function midLayer(stageId: number, p: number, scroll: number): PixelCanvas {
  if (stageId === 1) return mid1(scroll);
  if (stageId === 2) return mid2(scroll, p);
  if (stageId === 3) return mid3(scroll, p);
  if (stageId === 4) return mid4(scroll, p);
  if (stageId === 8) return mid8(scroll);
  if (stageId === 5) return mid5(scroll, p);
  if (stageId === 6) return stage06.midLayer(p, scroll);
  if (stageId === 7) return mid7(scroll, p);
  if (stageId === 9) return mid09(scroll);
  if (stageId === STAGE10_ID) return midLayer10(p, scroll);
  if (stageId === 11) return s11.midLayer(p, scroll);
  if (stageId === S12_ID) return mid12(scroll, p);
  return mk()[0];
}

function heroLayer(stageId: number, p: number): PixelCanvas {
  if (stageId === 1) return hero1(p);
  if (stageId === 2) return hero2(p);
  if (stageId === 3) return hero3(p);
  if (stageId === 4) return hero4(p);
  if (stageId === 8) return hero8(p);
  if (stageId === 5) return hero5(p);
  if (stageId === 6) return stage06.heroLayer(p);
  if (stageId === 7) return hero7(p);
  if (stageId === 9) return hero09(p);
  if (stageId === STAGE10_ID) return heroLayer10(p);
  if (stageId === 11) return s11.heroLayer(p);
  if (stageId === S12_ID) return hero12(p);
  return mk()[0];
}

function propsLayer(stageId: number, p: number, scroll: number): PixelCanvas {
  if (stageId === 1) {
    const fog = fog1(scroll);
    return stackArt([
      fog.front,
      props1(placedPropSlots(1, p, scroll)),
    ]);
  }
  if (stageId === 2) {
    return props2(placedPropSlots(2, p, scroll), p >= 0.6);
  }
  if (stageId === 3) {
    return props3(placedPropSlots(3, p, scroll));
  }
  if (stageId === 4) return props4(propsSlots4(p, scroll));
  if (stageId === 8) return props8(placedPropSlots8(p, scroll));
  if (stageId === 5) return props5(propsSlots(p, scroll));
  if (stageId === 6) return stage06.propsLayer(p, scroll);
  if (stageId === 7) {
    return props7(placedPropSlots7(p, scroll));
  }
  if (stageId === 9) {
    return props09(placedPropSlots09(p, scroll));
  }
  if (stageId === STAGE10_ID) return propsLayer10(p, scroll);
  if (stageId === 11) return s11.propsLayer(p, scroll);
  if (stageId === S12_ID) {
    return props12(propsSlots12(p, scroll));
  }
  return mk()[0];
}

function fgLayer(stageId: number, scroll: number): PixelCanvas {
  if (stageId === 1) return fg1();
  if (stageId === 2) return fg2(scroll);
  if (stageId === 3) return fg3(scroll);
  if (stageId === 4) return fg4(scroll);
  if (stageId === 8) return fg8(scroll);
  if (stageId === 5) return fg5(scroll);
  if (stageId === 6) return stage06.fgLayer(scroll);
  if (stageId === 7) return fg7(scroll);
  if (stageId === 9) return fg09(scroll);
  if (stageId === STAGE10_ID) return fgLayer10(scroll);
  if (stageId === 11) return s11.fgLayer(scroll);
  if (stageId === S12_ID) return fg12(scroll);
  return mk()[0];
}

export const DISSOLVE_LAYER_START_S = {
  sky: 0,
  hero: 1,
  mid: 2,
  props: 3,
  road: 4,
} as const;

export function dissolveLayerWeight(
  dissolveTime: number,
  layerStartS: number,
  short = false,
): number {
  const scale = dissolveDurationS(short) / DISSOLVE_DURATION_S;
  const start = layerStartS * scale;
  const ramp = 4 * scale;
  if (dissolveTime <= start) return 0;
  if (dissolveTime >= start + ramp) return 1;
  return (dissolveTime - start) / ramp;
}

function mixDissolveLayer(
  fromStageId: number,
  toStageId: number,
  fromProgress: number,
  toProgress: number,
  scroll: number,
  w: number,
  layer: "sky" | "mid" | "hero" | "props",
): PixelCanvas {
  const fromL =
    layer === "sky"
      ? skyLayer(fromStageId, fromProgress, scroll)
      : layer === "mid"
        ? midLayer(fromStageId, fromProgress, scroll)
        : layer === "hero"
          ? heroLayer(fromStageId, fromProgress)
          : propsLayer(fromStageId, fromProgress, scroll);
  const toL =
    layer === "sky"
      ? skyLayer(toStageId, toProgress, scroll)
      : layer === "mid"
        ? midLayer(toStageId, toProgress, scroll)
        : layer === "hero"
          ? heroLayer(toStageId, toProgress)
          : propsLayer(toStageId, toProgress, scroll);
  return mixDissolveFrames(fromL, toL, w);
}

function rasterStageBackground(
  stageId: number,
  progress: number,
  scrollX: number,
): PixelCanvas {
  const [canvas, g] = makeViewCanvas();
  composeStageBackground(g, stageId, progress, quantize(scrollX));
  return canvas;
}

export function drawStageDissolve(
  ctx: CanvasRenderingContext2D,
  fromStageId: number,
  toStageId: number,
  fromProgress: number,
  toProgress: number,
  dissolveTime: number,
  scrollX: number,
  dissolveShort = false,
): void {
  const scroll = quantize(scrollX);
  if (!isPixelStage(fromStageId) || !isPixelStage(toStageId)) {
    const w = dissolveLayerWeight(
      dissolveTime,
      DISSOLVE_LAYER_START_S.sky,
      dissolveShort,
    );
    const fromCanvas = isPixelStage(fromStageId)
      ? rasterStageBackground(fromStageId, fromProgress, scrollX)
      : mk(VW, VH)[0];
    const toCanvas = isPixelStage(toStageId)
      ? rasterStageBackground(toStageId, toProgress, scrollX)
      : mk(VW, VH)[0];
    const mixed = mixDissolveFrames(fromCanvas, toCanvas, w);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mixed, 0, 0);
    return;
  }
  const wSky = dissolveLayerWeight(dissolveTime, DISSOLVE_LAYER_START_S.sky, dissolveShort);
  const wHero = dissolveLayerWeight(dissolveTime, DISSOLVE_LAYER_START_S.hero, dissolveShort);
  const wMid = dissolveLayerWeight(dissolveTime, DISSOLVE_LAYER_START_S.mid, dissolveShort);
  const wProps = dissolveLayerWeight(dissolveTime, DISSOLVE_LAYER_START_S.props, dissolveShort);
  const [canvas, g] = makeViewCanvas();
  g.drawImage(
    mixDissolveLayer(
      fromStageId,
      toStageId,
      fromProgress,
      toProgress,
      scroll,
      wSky,
      "sky",
    ),
    0,
    0,
    VW,
    VH,
  );
  g.drawImage(
    mixDissolveLayer(
      fromStageId,
      toStageId,
      fromProgress,
      toProgress,
      scroll,
      wMid,
      "mid",
    ),
    0,
    0,
    VW,
    VH,
  );
  g.drawImage(
    mixDissolveLayer(
      fromStageId,
      toStageId,
      fromProgress,
      toProgress,
      scroll,
      wHero,
      "hero",
    ),
    0,
    0,
    VW,
    VH,
  );
  g.drawImage(
    mixDissolveLayer(
      fromStageId,
      toStageId,
      fromProgress,
      toProgress,
      scroll,
      wProps,
      "props",
    ),
    0,
    0,
    VW,
    VH,
  );
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, 0, 0);
}

export function drawDissolveForegroundStrip(
  ctx: CanvasRenderingContext2D,
  fromStageId: number,
  toStageId: number,
  scrollX: number,
  dissolveTime: number,
  dissolveShort = false,
): void {
  const scroll = quantize(scrollX);
  if (!isPixelStage(fromStageId) && !isPixelStage(toStageId)) return;
  const w = dissolveLayerWeight(
    dissolveTime,
    DISSOLVE_LAYER_START_S.road,
    dissolveShort,
  );
  if (!isPixelStage(fromStageId) || !isPixelStage(toStageId)) {
    const fromFg = isPixelStage(fromStageId) ? fgLayer(fromStageId, scroll) : mk()[0];
    const toFg = isPixelStage(toStageId) ? fgLayer(toStageId, scroll) : mk()[0];
    const mixed = mixDissolveFrames(fromFg, toFg, w);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mixed, 0, 0, VW, VH);
    return;
  }
  const mixed = mixDissolveFrames(
    fgLayer(fromStageId, scroll),
    fgLayer(toStageId, scroll),
    w,
  );
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(mixed, 0, 0, VW, VH);
}

function composeStageBackground(
  g: CanvasRenderingContext2D,
  stageId: number,
  progress: number,
  scroll: number,
): void {
  if (stageId === 1) {
    const fog = fog1(scroll);
    const layers = [
      sky1(),
      sun1(),
      clouds1(scroll),
      mid1(scroll),
      fog.back,
      hero1(progress),
      fog.front,
      props1(placedPropSlots(1, progress, scroll)),
    ];
    for (const layer of layers) g.drawImage(layer, 0, 0, VW, VH);
    return;
  }
  if (stageId === 2) {
    const layers = [
      sky2(progress),
      sun2(progress),
      clouds2(scroll, progress),
      mid2(scroll, progress),
      hero2(progress),
      props2(placedPropSlots(2, progress, scroll), progress >= 0.6),
    ];
    for (const layer of layers) g.drawImage(layer, 0, 0, VW, VH);
    return;
  }
  if (stageId === 3) {
    composeStage3(g, progress, scroll, placedPropSlots(3, progress, scroll));
    return;
  }
  if (stageId === 4) {
    composeStage4(g, progress, scroll);
    return;
  }
  if (stageId === 8) {
    composeStage8(g, progress, scroll);
    return;
  }
  if (stageId === 5) {
    composeStage05(g, progress, scroll, VW, VH);
    return;
  }
  if (stageId === 6) {
    stage06.composeBackground(g, progress, scroll);
    return;
  }
  if (stageId === 7) {
    composeStage07(g, progress, scroll);
    return;
  }
  if (stageId === 9) {
    composeStage09(g, progress, scroll);
    return;
  }
  if (stageId === STAGE10_ID) {
    composeStage10Background(g, progress, scroll, VW, VH);
    return;
  }
  if (stageId === 11) {
    s11.composeBackground(g, progress, scroll);
    return;
  }
  if (stageId === S12_ID) {
    composeS12Background(g, progress, scroll);
  }
}

function composeForegroundStrip(
  g: CanvasRenderingContext2D,
  stageId: number,
  scroll: number,
): void {
  if (stageId === 1) {
    g.drawImage(fg1(), 0, 0, VW, VH);
    return;
  }
  if (stageId === 2) {
    g.drawImage(fg2(scroll), 0, 0, VW, VH);
    return;
  }
  if (stageId === 3) {
    composeFg3(g, scroll);
    return;
  }
  if (stageId === 11) {
    s11.composeForeground(g);
    return;
  }
  if (stageId === 4) {
    composeFg4(g, scroll);
    return;
  }
  if (stageId === 8) {
    composeFg8(g, scroll);
    return;
  }
  if (stageId === 5) {
    composeStage05Foreground(g, scroll, VW, VH);
    return;
  }
  if (stageId === 6) {
    stage06.composeForeground(g, scroll);
    return;
  }
  if (stageId === 7) {
    composeStage07Fg(g, scroll);
    return;
  }
  if (stageId === 9) {
    composeForeground09(g, scroll);
    return;
  }
  if (stageId === STAGE10_ID) {
    composeStage10Foreground(g, scroll, VW, VH);
    return;
  }
  if (stageId === S12_ID) {
    composeS12Foreground(g, scroll);
  }
}

export function drawStageBackground(
  ctx: CanvasRenderingContext2D,
  stageId: number,
  progress: number,
  scrollX: number,
): void {
  if (!isPixelStage(stageId)) return;
  const scroll = quantize(scrollX);
  const key = frameCacheKey(stageId, progress, scrollX);
  ctx.imageSmoothingEnabled = false;
  if (bgFrameCache !== null && bgFrameCache.key === key) {
    ctx.drawImage(bgFrameCache.canvas, 0, 0);
    return;
  }
  const canvas = bgFrameCache?.canvas ?? makeViewCanvas()[0];
  const g = canvas.getContext("2d");
  if (!g) throw new Error("2d context unavailable");
  g.clearRect(0, 0, VW, VH);
  composeStageBackground(g, stageId, progress, scroll);
  bgFrameCache = { key, canvas };
  ctx.drawImage(canvas, 0, 0);
}

export function drawForegroundStrip(
  ctx: CanvasRenderingContext2D,
  stageId: number,
  scrollX: number,
  progress = 0,
): void {
  if (!isPixelStage(stageId)) return;
  const scroll = quantize(scrollX);
  const key = frameCacheKey(stageId, progress, scrollX);
  ctx.imageSmoothingEnabled = false;
  if (fgFrameCache !== null && fgFrameCache.key === key) {
    ctx.drawImage(fgFrameCache.canvas, 0, 0);
    return;
  }
  const canvas = fgFrameCache?.canvas ?? makeViewCanvas()[0];
  const g = canvas.getContext("2d");
  if (!g) throw new Error("2d context unavailable");
  g.clearRect(0, 0, VW, VH);
  composeForegroundStrip(g, stageId, scroll);
  fgFrameCache = { key, canvas };
  ctx.drawImage(canvas, 0, 0);
}
