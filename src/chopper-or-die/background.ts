import {
  ART_H,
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
  YELLOW,
} from "./palette";
import * as stage06 from "./stage06-rockies";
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
  wrappingLayerCanvas3,
  wrappingLayers3,
} from "./stage03-basin";
import {
  buffaloBillIdentifyingBox,
  composeStage07,
  composeStage07Fg,
  FRAME_PROPS_S7,
  hero7,
  mid7,
  placedPropSlots7,
  propImage7,
  propSlotDrawBounds7,
  props7,
  propsSlots7,
  skyStack7,
  STAGE07_WRAP_LAYERS,
  wrappingLayer7,
  type Stage07WrapLayer,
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
  STAGE05_WRAP_LAYERS,
  wrappingLayer5,
  type Stage05WrapLayer,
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
  wrappingLayer4,
  wrappingLayers4,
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
  WRAP_LAYERS_S8,
  wrappingLayer8,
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
  wrappingLayer09,
  WRAP_LAYERS_S9,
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
  wrappingLayerCanvas10,
  wrappingLayers10,
  type WrapLayerName as Stage10WrapLayerName,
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
  wrappingLayerCanvas12,
  wrappingLayers12,
  type WrapLayerName as S12WrapLayerName,
} from "./stages/s12";

const HORIZON = ART_HORIZON;

type PropSlot = readonly [string, number] | readonly [string, number, unknown];

function bayer2(x: number, y: number): number {
  return bayer(x, y);
}

function sealWrapEdges(canvas: PixelCanvas): void {
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return;
  const { width: w, height: h } = canvas;
  if (w < 2 || h < 1) return;
  const left = g.getImageData(0, 0, 1, h);
  g.putImageData(left, w - 1, 0);
}

const CLOUD_LOOP = ART_W;

const WRAP_LAYER_PROGRESS = [0.25, 0.4, 0.6, 0.9] as const;

type LayerBuildOpts = { seal?: boolean; offOverride?: number };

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

function sky1(opts?: LayerBuildOpts): PixelCanvas {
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
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function sun1(): PixelCanvas {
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

function clouds1(scroll: number, opts?: LayerBuildOpts): PixelCanvas {
  const [c, g] = mk();
  const off = layerOff(scroll, PARALLAX.clouds, "far", CLOUD_LOOP, opts);
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    dither(g, x0 + 42, 34, 120, 5, null, S1.fog, 0, 0.7, "x");
    dither(g, x0 + 113, 44, 90, 3, null, S1.fog, 0.1, 0.8, "x");
    dither(g, x0 + 282, 30, 100, 4, null, S1.fog, 0, 0.6, "x");
    dither(g, x0 + 338, 52, 70, 3, null, S1.fog, 0.1, 0.7, "x");
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function fog1(
  scroll: number,
  opts?: LayerBuildOpts,
): { back: PixelCanvas; front: PixelCanvas } {
  const [back, b] = mk();
  const [front, f] = mk();
  const off = layerOff(scroll, PARALLAX.fog, "far", ART_W, opts);
  const edge = (x: number, k: number) => {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    return (
      2.5 * Math.sin(u * k + k) + 1.5 * Math.sin(u * (k + 3) + k + 3)
    );
  };
  let seamE2 = 0;
  let seamE3 = 0;
  let seamE4 = 0;
  for (let x = 0; x < ART_W; x += 1) {
    let e2 = edge(x, 2);
    let e3 = edge(x, 3);
    let e4 = edge(x, 4);
    if (x === 0) {
      seamE2 = e2;
      seamE3 = e3;
      seamE4 = e4;
    } else if (x === ART_W - 1) {
      e2 = seamE2;
      e3 = seamE3;
      e4 = seamE4;
    }
    const top = 86 + e2;
    const bot = 111 + e3;
    for (let y = Math.floor(top - 6); y < Math.ceil(bot + 6); y += 1) {
      let a = 1;
      if (y < top) a = 1 - (top - y) / 6;
      if (y > bot) a = 1 - (y - bot) / 6;
      if (a > 0 && (a >= 1 || bayer2(0, y) < a)) pxl(b, x, y, S1.fog);
    }
    const ft = 78 + e4;
    const frontThr =
      0.18 +
      0.1 * Math.sin((wrap(x + off, ART_W) / ART_W) * Math.PI * 2);
    for (let y = Math.floor(ft - 1); y < ft + 3; y += 1) {
      if (bayer2(0, y) < frontThr) pxl(f, x, y, S1.fog);
    }
  }
  if (opts?.seal !== false) {
    sealWrapEdges(back);
    sealWrapEdges(front);
  }
  return { back, front };
}

function mid1(scroll: number, opts?: LayerBuildOpts): PixelCanvas {
  const [c, g] = mk();
  const off = layerOff(scroll, PARALLAX.mid, "mid", ART_W, opts);
  const top = (px: number, base: number, amp: number) => {
    const u = (wrap(px + off, ART_W) / ART_W) * Math.PI * 2;
    return (
      base -
      amp *
        (0.5 +
          0.28 * Math.sin(u + 0.6) +
          0.18 * Math.sin(u * 3 + 2) +
          0.12 * Math.sin(u * 7 + 1))
    );
  };
  for (let x = 0; x < ART_W; x += 1) {
    const t1 = Math.round(top(x, 120, 8));
    const t2 = Math.round(top(wrap(x + 97, ART_W), 128, 8));
    for (let y = t1; y < 132; y += 1) pxl(g, x, y, S1.haze);
    for (let y = t2; y < 132; y += 1) pxl(g, x, y, S1.hills);
    if (x > 0 && x < ART_W - 1 && hash(wrap(x, ART_W) * 1.3 + 4) > 0.82) {
      pxl(g, x, t2 + 1, S1.haze);
    }
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

type Bounds = { x0: number; y0: number; x1: number; y1: number };

function boxesOverlap(a: Bounds, b: Bounds): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

function clipBoundsToArt(box: Bounds): Bounds | null {
  const x0 = Math.max(0, box.x0);
  const y0 = Math.max(0, box.y0);
  const x1 = Math.min(ART_W, box.x1);
  const y1 = Math.min(ART_H, box.y1);
  if (x1 <= x0 || y1 <= y0) return null;
  return { x0, y0, x1, y1 };
}

function propImage(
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

function props1(slots: readonly PropSlot[], opts?: LayerBuildOpts): PixelCanvas {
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
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function fg1(opts?: LayerBuildOpts): PixelCanvas {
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
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function fg2(scroll: number, opts?: LayerBuildOpts): PixelCanvas {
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
  const loop = 160;
  const off = layerOff(scroll, PARALLAX.fg, "gameplay", loop, opts);
  for (let x = 24 - off; x < ART_W; x += loop) {
    blit(g, milePost(203 + Math.floor((x + off) / loop)), x, 255);
  }
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function sky2(p: number, opts?: LayerBuildOpts): PixelCanvas {
  const w = smooth(0.85, STATE_CROSSING_S2, p);
  const pick = (a: string, b: string) => (w >= 0.5 ? b : a);
  const [c, g] = mk();
  const top = pick(S2.skyTop, S2.duskTop);
  const mid = pick(S2.skyMid, S2.duskMid);
  const low = pick(S2.skyLow, S2.duskLow);
  rect(g, 0, 0, ART_W, 20, top);
  dither(g, 0, 20, ART_W, 8, top, mid, 0, 1);
  rect(g, 0, 28, ART_W, 22, mid);
  dither(g, 0, 50, ART_W, 8, mid, low, 0, 1);
  rect(g, 0, 58, ART_W, 74, low);
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function sun2(p: number): PixelCanvas {
  const [c, g] = mk();
  const dusk = p >= 0.9;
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

function clouds2(scroll: number, p: number, opts?: LayerBuildOpts): PixelCanvas {
  const [c, g] = mk();
  if (p >= 0.9) return c;
  const off = layerOff(scroll, PARALLAX.clouds, "far", CLOUD_LOOP, opts);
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
  if (opts?.seal !== false) sealWrapEdges(c);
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
  let seamTop = 0;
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
    if (x === 0) seamTop = top;
    else if (x === ART_W - 1) top = seamTop;
    for (let y = top; y < depth; y += 1) {
      g.fillStyle = y < top + 2 ? colTop : colBody;
      g.fillRect(x, y, 1, 1);
    }
    if (colEdge) pxl(g, x, top - 1, colEdge);
  }
}

function foothills(off: number, opts?: LayerBuildOpts): PixelCanvas {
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
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function pineRidges(off: number, opts?: LayerBuildOpts): PixelCanvas {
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
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function snowRidges(off: number, opts?: LayerBuildOpts): PixelCanvas {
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
    tops[ART_W - 1] = tops[0]!;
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
            (hash(wrap(x, ART_W) * 0.4 + seed) - 0.5) * 3,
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
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function duskRidges(off: number, opts?: LayerBuildOpts): PixelCanvas {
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
  if (opts?.seal !== false) sealWrapEdges(c);
  return c;
}

function mid2(scroll: number, p: number, opts?: LayerBuildOpts): PixelCanvas {
  const off = layerOff(scroll, PARALLAX.mid, "mid", ART_W, opts);
  const t1 = smooth(0.225, 0.275, p);
  const t2 = smooth(0.575, 0.625, p);
  const t3 = smooth(0.85, STATE_CROSSING_S2, p);
  let out = foothills(off, { seal: false });
  if (t1 > 0) out = mixDither(out, pineRidges(off, { seal: false }), t1);
  if (t2 > 0) out = mixDither(out, snowRidges(off, { seal: false }), t2);
  if (t3 > 0) {
    const d = duskRidges(off, { seal: false });
    const [dd, g] = mk();
    g.drawImage(d, 0, 0);
    const sky = renoSkyline(236, 3);
    blit(g, sky, 236, 132 - 60);
    out = mixDither(out, dd, t3);
  }
  if (opts?.seal !== false) sealWrapEdges(out);
  return out;
}

function lake2(): PixelCanvas {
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
    const bb = bayBridge();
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

function props2(
  slots: readonly PropSlot[],
  snowy: boolean,
  opts?: LayerBuildOpts,
): PixelCanvas {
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
  if (opts?.seal !== false) sealWrapEdges(c);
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

function measurePlacedPropsExcludeOverlap(
  stageId: number,
  progress: number,
  scroll = 0,
): number {
  const snowy = stageId === 2 && progress >= 0.6;
  const exclude = stageExcludeBounds(stageId, progress);
  if (!exclude) return 0;
  const clipped = clipBoundsToArt(exclude);
  if (!clipped) return 0;
  const slots = placedPropSlots(stageId, progress, scroll);
  if (slots.length === 0) return 0;
  let hit = 0;
  for (const slot of slots) {
    if (propSlotIntersectsExclude(stageId, slot, clipped, snowy)) hit += 1;
  }
  return hit / slots.length;
}

function parseYellow(rgb: readonly [number, number, number]): boolean {
  const yr = parseInt(YELLOW.slice(1, 3), 16);
  const yg = parseInt(YELLOW.slice(3, 5), 16);
  const yb = parseInt(YELLOW.slice(5, 7), 16);
  const dr = Math.abs(rgb[0] - yr);
  const dg = Math.abs(rgb[1] - yg);
  const db = Math.abs(rgb[2] - yb);
  return dr <= 24 && dg <= 24 && db <= 24;
}

function renoYellowSampleBox(progress: number): Bounds {
  const outer = renoArchLetterBounds(progress);
  return {
    x0: outer.x0,
    y0: outer.y0 + 2,
    x1: outer.x1,
    y1: outer.y0 + 10,
  };
}

function countYellowInBox(canvas: PixelCanvas, box: Bounds): number {
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return 0;
  const x0 = Math.max(0, Math.floor(box.x0));
  const y0 = Math.max(0, Math.floor(box.y0));
  const x1 = Math.min(ART_W, Math.ceil(box.x1));
  const y1 = Math.min(ART_H, Math.ceil(box.y1));
  if (x1 <= x0 || y1 <= y0) return 0;
  const data = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  let yellow = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 200) continue;
    if (parseYellow([data[i]!, data[i + 1]!, data[i + 2]!])) yellow += 1;
  }
  return yellow;
}

export function measureRenoYellowVisibilityMin(): number {
  const samples = [0.85, 0.86, 0.88, 0.9, 0.92, 0.93] as const;
  const period = wrapLayerScrollPeriod("props");
  const scrolls = [0, 40, 120, 200, period * 0.25, period * 0.5, period * 0.75, period];
  let min = 1;
  for (const p of samples) {
    const box = renoYellowSampleBox(p);
    const [heroOnly, hg] = mk();
    hg.drawImage(hero2(p), 0, 0);
    const baseline = countYellowInBox(heroOnly, box);
    if (baseline < 1) continue;
    for (const scroll of scrolls) {
      const [scene, sg] = mk();
      sg.drawImage(hero2(p), 0, 0);
      sg.drawImage(props2(placedPropSlots(2, p, scroll), p >= 0.6), 0, 0);
      const kept = countYellowInBox(scene, box);
      min = Math.min(min, kept / baseline);
    }
  }
  return min;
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

type WrapLayerName = "sky" | "clouds" | "fog" | "mid" | "fg" | "props" | S12WrapLayerName;

function edgeColumnMismatchFrac(canvas: PixelCanvas): number {
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("2d context unavailable");
  const { width: w, height: h } = canvas;
  if (w < 2 || h < 1) return 1;
  const left = g.getImageData(0, 0, 1, h).data;
  const right = g.getImageData(w - 1, 0, 1, h).data;
  let edgeBad = 0;
  for (let y = 0; y < h; y += 1) {
    const i = y * 4;
    const dr = Math.abs(left[i]! - right[i]!);
    const dg = Math.abs(left[i + 1]! - right[i + 1]!);
    const db = Math.abs(left[i + 2]! - right[i + 2]!);
    const da = Math.abs(left[i + 3]! - right[i + 3]!);
    if (dr > 8 || dg > 8 || db > 8 || da > 8) edgeBad += 1;
  }
  return edgeBad / h;
}

function scrollCycleMismatchFrac(
  a: PixelCanvas,
  b: PixelCanvas,
): number {
  const ga = a.getContext("2d", { willReadFrequently: true });
  const gb = b.getContext("2d", { willReadFrequently: true });
  if (!ga || !gb) throw new Error("2d context unavailable");
  const ia = ga.getImageData(0, 0, a.width, a.height).data;
  const ib = gb.getImageData(0, 0, b.width, b.height).data;
  let cycleBad = 0;
  const n = Math.min(ia.length, ib.length) / 4;
  for (let p = 0; p < n; p += 1) {
    const i = p * 4;
    if (
      Math.abs(ia[i]! - ib[i]!) > 8 ||
      Math.abs(ia[i + 1]! - ib[i + 1]!) > 8 ||
      Math.abs(ia[i + 2]! - ib[i + 2]!) > 8 ||
      Math.abs(ia[i + 3]! - ib[i + 3]!) > 8
    ) {
      cycleBad += 1;
    }
  }
  return cycleBad / n;
}

function wrappingLayersForStage(stageId: number): readonly WrapLayerName[] {
  if (stageId === 1) return ["sky", "clouds", "fog", "mid", "fg", "props"];
  if (stageId === 2) return ["sky", "clouds", "mid", "fg", "props"];
  if (stageId === 3) return wrappingLayers3();
  if (stageId === 4) return [...wrappingLayers4()];
  if (stageId === 8) return [...WRAP_LAYERS_S8];
  if (stageId === 5) return STAGE05_WRAP_LAYERS as readonly WrapLayerName[];
  if (stageId === 6) return [...stage06.WRAP_LAYERS_S6];
  if (stageId === 7) return [...STAGE07_WRAP_LAYERS];
  if (stageId === 9) return [...WRAP_LAYERS_S9];
  if (stageId === STAGE10_ID) {
    return wrappingLayers10() as readonly WrapLayerName[];
  }
  if (stageId === 11) return [...s11.WRAP_LAYERS];
  if (stageId === S12_ID) return wrappingLayers12();
  return [];
}

function wrappingLayerCanvas(
  stageId: number,
  layer: WrapLayerName,
  progress: number,
  scroll: number,
  seal = true,
  offOverride?: number,
): PixelCanvas {
  const opts: LayerBuildOpts = { seal };
  if (offOverride !== undefined) opts.offOverride = offOverride;
  if (stageId === 1) {
    if (layer === "sky") return sky1(opts);
    if (layer === "clouds") return clouds1(scroll, opts);
    if (layer === "fog") return fog1(scroll, opts).back;
    if (layer === "mid") return mid1(scroll, opts);
    if (layer === "fg") return fg1(opts);
    if (layer === "props") {
      return props1(placedPropSlots(1, progress, scroll), opts);
    }
  }
  if (stageId === 2) {
    if (layer === "sky") return sky2(progress, opts);
    if (layer === "clouds") return clouds2(scroll, progress, opts);
    if (layer === "mid") return mid2(scroll, progress, opts);
    if (layer === "fg") return fg2(scroll, opts);
    if (layer === "props") {
      return props2(
        placedPropSlots(2, progress, scroll),
        progress >= 0.6,
        opts,
      );
    }
  }
  if (stageId === 3) {
    return wrappingLayerCanvas3(
      layer,
      progress,
      scroll,
      seal,
      offOverride,
      layer === "props" ? placedPropSlots(3, progress, scroll) : undefined,
    );
  }
  if (stageId === 4) {
    if (
      layer === "sky" ||
      layer === "clouds" ||
      layer === "mid" ||
      layer === "fg" ||
      layer === "props"
    ) {
      return wrappingLayer4(layer, progress, scroll, seal, offOverride);
    }
  }
  if (stageId === 8) {
    if (
      layer === "sky" ||
      layer === "clouds" ||
      layer === "mid" ||
      layer === "fg" ||
      layer === "props"
    ) {
      return wrappingLayer8(layer, progress, scroll, seal, offOverride);
    }
  }
  if (stageId === 5) {
    return wrappingLayer5(
      layer as Stage05WrapLayer,
      progress,
      scroll,
      seal,
      offOverride,
    );
  }
  if (stageId === S12_ID) {
    return wrappingLayerCanvas12(
      layer as S12WrapLayerName,
      progress,
      scroll,
      seal,
      offOverride,
    );
  }
  if (stageId === 11) {
    return s11.wrappingLayerCanvas(
      layer as s11.WrapLayerName,
      progress,
      scroll,
      seal,
      offOverride,
    );
  }
  if (stageId === STAGE10_ID) {
    return wrappingLayerCanvas10(
      layer as Stage10WrapLayerName,
      progress,
      scroll,
      seal,
      offOverride,
    );
  }
  if (stageId === 7) {
    return wrappingLayer7(
      layer as Stage07WrapLayer,
      progress,
      scroll,
      seal,
      offOverride,
    );
  }
  if (stageId === 6) {
    return stage06.wrappingLayer(layer, progress, scroll, opts);
  }
  if (stageId === 9) {
    if (
      layer === "sky" ||
      layer === "clouds" ||
      layer === "mid" ||
      layer === "fg" ||
      layer === "props"
    ) {
      return wrappingLayer09(layer, progress, scroll, opts);
    }
  }
  return mk()[0];
}

function wrapLayerParallax(layer: WrapLayerName): number {
  if (layer === "fg") return PARALLAX.fg;
  if (layer === "props") return PARALLAX.props;
  if (layer === "mid") return PARALLAX.mid;
  if (layer === "clouds") return PARALLAX.clouds;
  if (layer === "fog") return PARALLAX.fog;
  return 0;
}

function wrapLayerBand(layer: WrapLayerName): "far" | "mid" | "gameplay" {
  if (layer === "fg" || layer === "props") return "gameplay";
  if (layer === "mid") return "mid";
  return "far";
}

function wrapLayerLoop(layer: WrapLayerName): number {
  if (layer === "clouds") return CLOUD_LOOP;
  if (layer === "fg") return 160;
  return ART_W;
}

function wrapLayerScrollPeriod(layer: WrapLayerName): number {
  const parallax = wrapLayerParallax(layer);
  if (parallax === 0) return 0;
  return (ART_W * 2) / parallax;
}

function columnPairMismatchFrac(
  canvas: PixelCanvas,
  x0: number,
  x1: number,
): number {
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("2d context unavailable");
  const { width: w, height: h } = canvas;
  if (w < 2 || h < 1) return 1;
  const a = g.getImageData(wrap(x0, w), 0, 1, h).data;
  const b = g.getImageData(wrap(x1, w), 0, 1, h).data;
  let bad = 0;
  for (let y = 0; y < h; y += 1) {
    const i = y * 4;
    if (
      Math.abs(a[i]! - b[i]!) > 8 ||
      Math.abs(a[i + 1]! - b[i + 1]!) > 8 ||
      Math.abs(a[i + 2]! - b[i + 2]!) > 8 ||
      Math.abs(a[i + 3]! - b[i + 3]!) > 8
    ) {
      bad += 1;
    }
  }
  return bad / h;
}

function wrapPositionSeamFrac(canvas: PixelCanvas, off: number): number {
  const seamX = wrap(-Math.round(off), ART_W);
  return columnPairMismatchFrac(canvas, seamX - 1, seamX);
}

function measureLayerWrapSeamParts(
  stageId: number,
  layer: WrapLayerName,
  progress: number,
  scroll: number,
  seal: boolean,
): { seam: number; period: number } {
  let seamWorst = 0;
  let periodWorst = 0;
  const period = wrapLayerScrollPeriod(layer);
  const parallax = wrapLayerParallax(layer);
  const band = wrapLayerBand(layer);
  const loop = wrapLayerLoop(layer);
  const scrollBases =
    period > 0 ? [scroll, scroll + 17, scroll + 97, scroll + period * 0.35] : [scroll];
  for (const base of scrollBases) {
    const canvas = wrappingLayerCanvas(stageId, layer, progress, base, seal);
    if (layer !== "props") {
      if (parallax > 0) {
        const off = parallaxOffset(base, parallax, band, loop);
        const seam = wrapPositionSeamFrac(canvas, off);
        let adj = 0;
        for (const x of [16, 48, 96, 160, 240, 320, 400] as const) {
          adj = Math.max(adj, columnPairMismatchFrac(canvas, x, x + 1));
        }
        seamWorst = Math.max(seamWorst, Math.max(0, seam - adj));
        seamWorst = Math.max(seamWorst, edgeColumnMismatchFrac(canvas));
      } else {
        seamWorst = Math.max(seamWorst, edgeColumnMismatchFrac(canvas));
      }
    }
    if (period > 0) {
      const a = wrappingLayerCanvas(stageId, layer, progress, base, seal);
      const b = wrappingLayerCanvas(
        stageId,
        layer,
        progress,
        base + period,
        seal,
      );
      periodWorst = Math.max(periodWorst, scrollCycleMismatchFrac(a, b));
      const atZero = wrappingLayerCanvas(
        stageId,
        layer,
        progress,
        base,
        seal,
        0,
      );
      const atPeriod = wrappingLayerCanvas(
        stageId,
        layer,
        progress,
        base,
        seal,
        ART_W,
      );
      periodWorst = Math.max(
        periodWorst,
        scrollCycleMismatchFrac(atZero, atPeriod),
      );
    }
  }
  return { seam: seamWorst, period: periodWorst };
}

function measureLayerWrapSeamInner(
  stageId: number,
  layer: WrapLayerName,
  progress: number,
  scroll: number,
  seal: boolean,
): number {
  const parts = measureLayerWrapSeamParts(stageId, layer, progress, scroll, seal);
  return Math.max(parts.seam, parts.period);
}

export function measureLayerWrapSeam(
  stageId: number,
  layer: WrapLayerName,
  progress: number,
  scroll = 0,
): number {
  return measureLayerWrapSeamInner(stageId, layer, progress, scroll, true);
}

export function measureLayerWrapSeamPreSeal(
  stageId: number,
  layer: WrapLayerName,
  progress: number,
  scroll = 0,
): number {
  return measureLayerWrapSeamInner(stageId, layer, progress, scroll, false);
}

export function measureLayerWrapSeamPartsPreSeal(
  stageId: number,
  layer: WrapLayerName,
  progress: number,
  scroll = 0,
): { seam: number; period: number } {
  return measureLayerWrapSeamParts(stageId, layer, progress, scroll, false);
}

export function measureParallaxLayerDelta(
  stageId: number,
  layer: "clouds" | "mid",
  progress: number,
  scrollA: number,
  scrollB: number,
): number {
  const a = wrappingLayerCanvas(stageId, layer, progress, scrollA, true);
  const b = wrappingLayerCanvas(stageId, layer, progress, scrollB, true);
  return scrollCycleMismatchFrac(a, b);
}

function measureGoldenGatePropOcclusionAt(
  progress: number,
  scroll = 0,
): number {
  const box = clipBoundsToArt(goldenGateIdentifyingBox(progress));
  if (!box) return 0;
  const x0 = Math.floor(box.x0);
  const y0 = Math.floor(box.y0);
  const x1 = Math.ceil(box.x1);
  const y1 = Math.ceil(box.y1);
  const w = x1 - x0;
  const h = y1 - y0;
  const [, g] = mk();
  g.drawImage(hero1(progress), 0, 0);
  const hero = g.getImageData(x0, y0, w, h).data;
  g.drawImage(props1(placedPropSlots(1, progress, scroll)), 0, 0);
  const both = g.getImageData(x0, y0, w, h).data;
  let bridgePx = 0;
  let occluded = 0;
  for (let i = 0; i < hero.length; i += 4) {
    if (hero[i + 3]! < 32) continue;
    bridgePx += 1;
    if (both[i + 3]! < 32) continue;
    const dr = Math.abs(hero[i]! - both[i]!);
    const dg = Math.abs(hero[i + 1]! - both[i + 1]!);
    const db = Math.abs(hero[i + 2]! - both[i + 2]!);
    if (dr + dg + db > 24) occluded += 1;
  }
  return bridgePx > 0 ? occluded / bridgePx : 0;
}

export function measureGoldenGatePropOcclusionMax(): number {
  const period = wrapLayerScrollPeriod("props");
  const scrolls = [0, 40, 120, 200, period * 0.25, period * 0.5, period * 0.75, period];
  const progresses = [0.2, 0.25, 0.3, 0.364, 0.4, 0.45, 0.5, 0.55, 0.6, 0.7] as const;
  let worst = 0;
  for (const p of progresses) {
    for (const scroll of scrolls) {
      worst = Math.max(worst, measureGoldenGatePropOcclusionAt(p, scroll));
    }
  }
  return worst;
}

export function measurePlacedPropsExcludeOverlapMax(): number {
  const period = wrapLayerScrollPeriod("props");
  const scrolls = [0, 40, 120, 200, period * 0.25, period * 0.5, period];
  let worst = 0;
  for (const p of WRAP_LAYER_PROGRESS) {
    for (const scroll of scrolls) {
      worst = Math.max(worst, measurePlacedPropsExcludeOverlap(1, p, scroll));
      worst = Math.max(worst, measurePlacedPropsExcludeOverlap(2, p, scroll));
      worst = Math.max(worst, measurePlacedPropsExcludeOverlap(3, p, scroll));
    }
  }
  for (const p of [0.7, 0.8, 0.9, 0.95] as const) {
    for (const scroll of scrolls) {
      worst = Math.max(worst, measurePlacedPropsExcludeOverlap(3, p, scroll));
    }
  }
  return worst;
}

export function measurePropsWrapOutOfRange(
  stageId: number,
  progress: number,
): number {
  const period = wrapLayerScrollPeriod("props");
  const scrolls = [0, 40, 120, 200, period * 0.25, period * 0.5, period * 0.75, period];
  let worst = 0;
  for (const scroll of scrolls) {
    const slots = propsForStage(stageId, progress, scroll);
    if (slots.length === 0) continue;
    let bad = 0;
    for (const slot of slots) {
      const x = slot[1];
      if (!(x >= 0 && x < ART_W)) bad += 1;
    }
    worst = Math.max(worst, bad / slots.length);
  }
  return worst;
}

export function measureWrapSeamMismatch(
  stageId: number,
  progress?: number,
): number {
  const progressSamples =
    progress === undefined ? WRAP_LAYER_PROGRESS : [progress];
  let worst = 0;
  for (const p of progressSamples) {
    for (const layer of wrappingLayersForStage(stageId)) {
      worst = Math.max(worst, measureLayerWrapSeamPreSeal(stageId, layer, p, 0));
    }
  }
  return worst;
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
  if (stageId === 4) return wrappingLayer4("fg", 0, scroll);
  if (stageId === 8) return wrappingLayer8("fg", 0, scroll);
  if (stageId === 5) return fg5(scroll);
  if (stageId === 6) return stage06.fgLayer(scroll);
  if (stageId === 7) return wrappingLayer7("fg", 0, scroll);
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
  const [canvas, g] = makeViewCanvas();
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
  const [canvas, g] = makeViewCanvas();
  composeForegroundStrip(g, stageId, scroll);
  fgFrameCache = { key, canvas };
  ctx.drawImage(canvas, 0, 0);
}
