import { scrollForParallaxBand, type ParallaxMotionBand } from "../palette";
import { bayer, mk, wrap, type PixelCanvas } from "../pixel";
import { milePost } from "../scenery-props";

/**
 * What background.ts needs from a stage. The layers are art-sized (ART_W x
 * ART_H) and are only used by the dissolve between stages; the compose
 * functions draw the normal frame at view size.
 *
 * A returned layer may be a canvas the stage reuses on its next call, so
 * draw it before asking the same stage for that layer again.
 */
export interface StageArt {
  sky(p: number, scroll: number): PixelCanvas;
  mid(p: number, scroll: number): PixelCanvas;
  hero(p: number): PixelCanvas;
  props(p: number, scroll: number): PixelCanvas;
  fg(scroll: number): PixelCanvas;
  composeBackground(g: CanvasRenderingContext2D, p: number, scroll: number): void;
  composeForeground(g: CanvasRenderingContext2D, scroll: number): void;
}

export type Bounds = { x0: number; y0: number; x1: number; y1: number };

export function boxesOverlap(a: Bounds, b: Bounds): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

/** Scroll offset of a layer in art pixels, wrapped to `loop`. */
export function parallaxOffset(
  scroll: number,
  parallax: number,
  band: ParallaxMotionBand,
  loop: number,
): number {
  const s = scrollForParallaxBand(scroll, band);
  return wrap(Math.round((s * parallax) / 2), loop);
}

export function stackArt(layers: readonly PixelCanvas[]): PixelCanvas {
  const [c, g] = mk();
  for (const layer of layers) g.drawImage(layer, 0, 0);
  return c;
}

const milePostArt = new Map<number, PixelCanvas>();

/** Mile post art by number, built once. Shared: never draw onto it. */
export function milePostCached(n: number): PixelCanvas {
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


/**
 * Mix two full-width layers row by row: row y comes from `b` when
 * bayer(0, y) < w. Same pixels as mixDither on ART_W-wide canvases, without
 * reading pixels back. Returns `a` or `b` itself when one side wins every row.
 */
export function mixRows(a: PixelCanvas, b: PixelCanvas, w: number): PixelCanvas {
  const fromB = [0, 1, 2, 3].map((r) => bayer(0, r) < w);
  if (fromB.every((v) => !v)) return a;
  if (fromB.every((v) => v)) return b;
  const [c, g] = mk(a.width, a.height);
  for (let y = 0; y < a.height; y += 1) {
    const src = fromB[y & 3] ? b : a;
    g.drawImage(src, 0, y, a.width, 1, 0, y, a.width, 1);
  }
  return c;
}
