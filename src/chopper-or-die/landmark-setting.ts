import { bayer, hash, mk, outline, pxl, rect, type PixelCanvas } from "./pixel";

/**
 * Puts a landmark image into its surroundings, so it stands on land (and
 * over water) rather than floating on the horizon: a shore at each side
 * that rises out of the horizon, the ground down to the road top, the
 * water under a span, the piers rising out of it on footings, and the
 * road carried off each end of a deck and down onto the land.
 *
 * The result is laid out symmetrically: `side` columns of land, the image,
 * then `side` more. Its bottom row is the road top; the image's bottom row
 * (less `sink`) sits on the horizon, `ground` rows higher.
 */

/** [x, height above the horizon]; heights are eased between points. */
export type HillPoint = readonly [x: number, h: number];

export interface LandColors {
  light: string;
  main: string;
  shade: string;
  edge: string;
  /** Tree clumps on the slopes, if any, and how often (0-1) on each side. */
  trees?: string;
  treeChance?: readonly [left: number, right: number];
  /** Snow on the land above this height, if any. */
  snowAbove?: number;
  snow?: string;
  snowShade?: string;
}

export interface WaterSpec {
  /** Height of the water surface above the horizon. */
  h: number;
  /** How far past the image's edges the water reaches (the land covers it). */
  reach: number;
  top: string;
  main: string;
  deep: string;
  fleck: string;
  /** Footings at the surface, centred on these image columns. */
  footings?: readonly number[];
  footingW?: number;
  footing?: string;
  footingLight?: string;
  foam?: string;
}

export interface DeckStyle {
  edge: string;
  shadow: string;
  /** Zigzag truss under the deck: colour, period and depth in pixels. */
  truss?: string;
  trussPeriod?: number;
  trussDepth?: number;
  pier: string;
  pierShade: string;
  /** Columns between piers. */
  pierGap: number;
}

export type ApproachMode =
  /** At deck height on a viaduct until the land is that high, then on the
   * hillside, following the land down. */
  | { kind: "hill"; viaductUntil: number }
  /** A straight ramp from deck height down to the land over `length`. */
  | { kind: "ramp"; length: number }
  /** No road on this side (a tunnel, say). */
  | { kind: "none" };

export interface ApproachSpec {
  /** Height of the deck top above the horizon at the image's edges. */
  deckH: number;
  deck: DeckStyle;
  road: string;
  rail: string;
  left: ApproachMode;
  right: ApproachMode;
}

/** The far side of a gorge, seen under a span between its walls. */
export interface BackdropSpec {
  /** Height of its (ragged, wooded) top above the horizon. */
  h: number;
  top: string;
  main: string;
  shade: string;
}

export interface SettingSpec {
  img: PixelCanvas;
  /** Rows of the image that are below the horizon (0: bottom row on it). */
  sink?: number;
  /** Extra rows above the image, for land taller than it. */
  headroom?: number;
  side: number;
  ground: number;
  /** Left shore, x from the setting's left edge. */
  left: readonly HillPoint[];
  /** Right shore, x from the image's right edge (0) outward. */
  right: readonly HillPoint[];
  land: LandColors;
  water?: WaterSpec;
  approach?: ApproachSpec;
  backdrop?: BackdropSpec;
}

export interface Setting {
  canvas: PixelCanvas;
  /** Where the image sits in the setting. */
  imgX: number;
  imgY: number;
}

export function hillHeight(points: readonly HillPoint[], x: number): number {
  if (points.length === 0) return 0;
  if (x <= points[0]![0]) return points[0]![1];
  for (let i = 1; i < points.length; i += 1) {
    const [x1, h1] = points[i]!;
    const [x0, h0] = points[i - 1]!;
    if (x <= x1) {
      const t = x1 === x0 ? 1 : (x - x0) / (x1 - x0);
      return h0 + (h1 - h0) * (0.5 - 0.5 * Math.cos(Math.PI * t));
    }
  }
  return points[points.length - 1]![1];
}

export function buildSetting(spec: SettingSpec): Setting {
  const { img, side, ground, land, water, approach } = spec;
  const sink = spec.sink ?? 0;
  const W = img.width + side * 2;
  const horizon = (spec.headroom ?? 0) + img.height - sink;
  const H = horizon + ground;
  const imgX = side;
  const imgEnd = side + img.width;
  const [c, g] = mk(W, H);

  const hill = (x: number): number => {
    if (x < imgX + img.width / 2) return hillHeight(spec.left, x);
    return hillHeight(spec.right, x - imgEnd);
  };

  const paintWater = (x: number, from: number): void => {
    if (!water) return;
    const surface = horizon - water.h;
    for (let y = Math.max(from, surface); y < H; y += 1) {
      const deep = bayer(x, y) < (y - surface) / Math.max(1, H - surface);
      pxl(g, x, y, y === surface ? water.top : deep ? water.deep : water.main);
    }
  };

  if (spec.backdrop) {
    const back = spec.backdrop;
    for (let x = imgX; x < imgEnd; x += 1) {
      const top = horizon - back.h + Math.round(hash(x * 0.9 + 2) * 3);
      for (let y = top; y < H; y += 1) {
        const lit = y === top;
        const shade = bayer(x, y) < (y - top) / Math.max(1, H - top) - 0.2;
        pxl(g, x, y, lit ? back.top : shade ? back.shade : back.main);
      }
    }
  }

  if (water) {
    const surface = horizon - water.h;
    for (let x = Math.max(0, imgX - water.reach); x < Math.min(W, imgEnd + water.reach); x += 1) {
      paintWater(x, surface);
      if (hash(x * 3.1 + 7) > 0.8 && water.h > 3) {
        pxl(g, x, surface + 2 + Math.floor(hash(x) * Math.max(1, water.h - 2)), water.fleck);
      }
    }
  }

  const [landCanvas, lg] = mk(W, H);
  for (let x = 0; x < W; x += 1) {
    const h = Math.round(hill(x));
    if (h <= 0) continue;
    const top = horizon - h;
    for (let y = top; y < H; y += 1) {
      const depth = (y - top) / Math.max(1, H - top);
      let col = land.main;
      const snowy =
        land.snowAbove !== undefined &&
        horizon - y > land.snowAbove + Math.round(hash(x * 0.7) * 4);
      if (snowy) col = y === top || bayer(x, y) > 0.3 ? (land.snow ?? land.light) : (land.snowShade ?? land.light);
      else if (y === top) col = land.light;
      else if (bayer(x, y) < depth * 0.7 - 0.15) col = land.shade;
      pxl(lg, x, y, col);
    }
  }
  if (land.trees) {
    const [cl, cr] = land.treeChance ?? [0.6, 0.6];
    for (let x = 3; x < W - 3; x += 1) {
      const h = Math.round(hill(x));
      if (h < 5) continue;
      if (land.snowAbove !== undefined && h > land.snowAbove - 4) continue;
      const chance = x < imgX + img.width / 2 ? cl : cr;
      if (hash(x * 1.7 + 5) < chance) {
        const top = horizon - h;
        rect(lg, x, top - 1, 2, 3, land.trees);
        pxl(lg, x, top - 2, land.trees);
      }
    }
  }
  outline(landCanvas, land.edge);
  g.drawImage(landCanvas, 0, 0);

  if (approach) drawApproach(g, approach, hill, horizon, imgX, imgEnd, W);

  g.drawImage(img, imgX, horizon - img.height + sink);

  if (water) {
    const surface = horizon - water.h;
    // Under the surface the piers are under water: the water goes back over
    // the image, and footings sit at the surface with foam round them.
    for (let x = imgX; x < imgEnd; x += 1) paintWater(x, surface + 3);
    const fw = water.footingW ?? 12;
    for (const fx0 of water.footings ?? []) {
      const fx = imgX + fx0 - Math.floor(fw / 2);
      rect(g, fx, surface - 1, fw, 4, water.footing ?? water.deep);
      rect(g, fx, surface - 1, fw, 1, water.footingLight ?? water.top);
      rect(g, fx + 1, surface + 3, fw - 2, 1, water.deep);
      if (water.foam) {
        for (const dx of [-2, -1, fw, fw + 1]) pxl(g, fx + dx, surface + 1, water.foam);
        pxl(g, fx - 1, surface + 2, water.foam);
        pxl(g, fx + fw, surface + 2, water.foam);
      }
    }
  }

  return { canvas: c, imgX, imgY: horizon - img.height + sink };
}

function drawApproach(
  g: CanvasRenderingContext2D,
  spec: ApproachSpec,
  hill: (x: number) => number,
  horizon: number,
  imgX: number,
  imgEnd: number,
  W: number,
): void {
  const { deckH, deck } = spec;
  const roadAt = (x: number, mode: ApproachMode, fromEdge: number): { h: number; viaduct: boolean } | null => {
    const ground = hill(x);
    if (mode.kind === "none") return null;
    if (mode.kind === "ramp") {
      const t = Math.min(1, fromEdge / mode.length);
      const h = deckH + (Math.max(1, ground - 1) - deckH) * t;
      return { h, viaduct: h > ground + 1 };
    }
    if (ground >= deckH) return { h: deckH, viaduct: false };
    if (fromEdge < mode.viaductUntil) return { h: deckH, viaduct: true };
    return { h: Math.max(1, ground - 1), viaduct: false };
  };
  const draw = (x: number, mode: ApproachMode, fromEdge: number): void => {
    const at = roadAt(x, mode, fromEdge);
    if (at === null) return;
    const y = horizon - Math.round(at.h);
    if (at.viaduct) {
      rect(g, x, y, 1, 3, deck.edge);
      pxl(g, x, y + 3, deck.shadow);
      let bottom = y + 4;
      if (deck.truss) {
        const period = deck.trussPeriod ?? 6;
        const depth = deck.trussDepth ?? 4;
        const m = ((x - imgX) % period + period) % period;
        const half = period / 2;
        const zig = m <= half ? Math.round((m * depth) / half) : depth - Math.round(((m - half) * depth) / half);
        pxl(g, x, y + 4 + zig, deck.truss);
        pxl(g, x, y + 5 + depth, deck.shadow);
        bottom = y + 6 + depth;
      }
      if (fromEdge % deck.pierGap === Math.floor(deck.pierGap / 2)) {
        const groundY = horizon - Math.max(0, Math.round(hill(x)));
        if (groundY > bottom) {
          rect(g, x - 1, bottom, 3, groundY - bottom, deck.pier);
          rect(g, x + 1, bottom, 1, groundY - bottom, deck.pierShade);
        }
      }
      return;
    }
    pxl(g, x, y - 1, spec.rail);
    rect(g, x, y, 1, 2, spec.road);
  };
  for (let x = imgX + 1; x >= 1; x -= 1) draw(x, spec.left, imgX - x);
  for (let x = imgEnd - 2; x < W - 1; x += 1) draw(x, spec.right, x - (imgEnd - 1));
}

/**
 * The hero window [p0, p1] for an image widened by its setting: centred at
 * the same stage progress as before and crossing at the same speed.
 */
export function widenedWindow(
  p0: number,
  p1: number,
  oldWidthCanvas: number,
  newWidthCanvas: number,
): readonly [number, number] {
  const mid = (p0 + p1) / 2;
  const half = ((p1 - p0) / 2) * ((960 + newWidthCanvas) / (960 + oldWidthCanvas));
  return [mid - half, mid + half];
}
