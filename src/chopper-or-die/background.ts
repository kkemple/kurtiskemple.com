import { DISSOLVE_DURATION_S, dissolveDurationS, reducedMotion } from "./palette";
import { mixDither, mk, quantize, type PixelCanvas } from "./pixel";
import { VIEW_H as VH, VIEW_W as VW } from "./constants";
import type { StageArt } from "./stages/common";
import { art as s01 } from "./stages/s01";
import { art as s02 } from "./stages/s02";
import { art as s03 } from "./stages/s03";
import { art as s04 } from "./stages/s04";
import { art as s05 } from "./stages/s05";
import { art as s06 } from "./stages/s06";
import { art as s07 } from "./stages/s07";
import { art as s08 } from "./stages/s08";
import { art as s09 } from "./stages/s09";
import { art as s10 } from "./stages/s10";
import { art as s11 } from "./stages/s11";
import { art as s12 } from "./stages/s12";

const STAGES: ReadonlyMap<number, StageArt> = new Map([
  [1, s01],
  [2, s02],
  [3, s03],
  [4, s04],
  [5, s05],
  [6, s06],
  [7, s07],
  [8, s08],
  [9, s09],
  [10, s10],
  [11, s11],
  [12, s12],
]);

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

type DissolveLayer = "sky" | "mid" | "hero" | "props";

function stageLayer(
  stage: StageArt,
  layer: DissolveLayer,
  progress: number,
  scroll: number,
): PixelCanvas {
  if (layer === "hero") return stage.hero(progress);
  return stage[layer](progress, scroll);
}

function rasterStageBackground(
  stage: StageArt,
  progress: number,
  scrollX: number,
): PixelCanvas {
  const [canvas, g] = makeViewCanvas();
  stage.composeBackground(g, progress, quantize(scrollX));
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
  const from = STAGES.get(fromStageId);
  const to = STAGES.get(toStageId);
  ctx.imageSmoothingEnabled = false;
  if (!from || !to) {
    const w = dissolveLayerWeight(
      dissolveTime,
      DISSOLVE_LAYER_START_S.sky,
      dissolveShort,
    );
    const fromCanvas = from
      ? rasterStageBackground(from, fromProgress, scrollX)
      : mk(VW, VH)[0];
    const toCanvas = to
      ? rasterStageBackground(to, toProgress, scrollX)
      : mk(VW, VH)[0];
    ctx.drawImage(mixDissolveFrames(fromCanvas, toCanvas, w), 0, 0);
    return;
  }
  // Layers hand over one after another, back to front, then the road.
  const [canvas, g] = makeViewCanvas();
  const order: readonly DissolveLayer[] = ["sky", "mid", "hero", "props"];
  for (const layer of order) {
    const w = dissolveLayerWeight(
      dissolveTime,
      DISSOLVE_LAYER_START_S[layer],
      dissolveShort,
    );
    const fromL = stageLayer(from, layer, fromProgress, scroll);
    const toL = stageLayer(to, layer, toProgress, scroll);
    g.drawImage(mixDissolveFrames(fromL, toL, w), 0, 0, VW, VH);
  }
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
  const from = STAGES.get(fromStageId);
  const to = STAGES.get(toStageId);
  if (!from && !to) return;
  const w = dissolveLayerWeight(
    dissolveTime,
    DISSOLVE_LAYER_START_S.road,
    dissolveShort,
  );
  const fromFg = from ? from.fg(scroll) : mk()[0];
  const toFg = to ? to.fg(scroll) : mk()[0];
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(mixDissolveFrames(fromFg, toFg, w), 0, 0, VW, VH);
}

export function drawStageBackground(
  ctx: CanvasRenderingContext2D,
  stageId: number,
  progress: number,
  scrollX: number,
): void {
  const stage = STAGES.get(stageId);
  if (!stage) return;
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
  stage.composeBackground(g, progress, quantize(scrollX));
  bgFrameCache = { key, canvas };
  ctx.drawImage(canvas, 0, 0);
}

export function drawForegroundStrip(
  ctx: CanvasRenderingContext2D,
  stageId: number,
  scrollX: number,
  progress = 0,
): void {
  const stage = STAGES.get(stageId);
  if (!stage) return;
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
  stage.composeForeground(g, quantize(scrollX));
  fgFrameCache = { key, canvas };
  ctx.drawImage(canvas, 0, 0);
}
