import { ART_W } from "./palette";
import { mk, wrap, type PixelCanvas } from "./pixel";

/*
 * Background layers used to be repainted pixel by pixel on every frame, even
 * though most of them never change, or only slide sideways as the road
 * scrolls. These helpers build a layer once and reuse it.
 *
 * A key must name every input that changes the layer's pixels, apart from the
 * scroll offset given to tiledLayer: the stage, the layer, and any choice made
 * from progress (a dusk flag, a palette, a crossfade weight bucket). Two
 * different layers must never share a key.
 */

const MAX_TILES = 160;
const tiles = new Map<string, PixelCanvas>();
const views = new Map<string, PixelCanvas>();

function remember(key: string, build: () => PixelCanvas): PixelCanvas {
  const hit = tiles.get(key);
  if (hit !== undefined) {
    // Keep recently used tiles at the end so the oldest is evicted first.
    tiles.delete(key);
    tiles.set(key, hit);
    return hit;
  }
  const tile = build();
  tiles.set(key, tile);
  if (tiles.size > MAX_TILES) {
    const oldest = tiles.keys().next().value;
    if (oldest !== undefined) tiles.delete(oldest);
  }
  return tile;
}

/**
 * A layer that does not move. Returned as built and shared between calls:
 * draw it, never draw onto it.
 */
export function cachedLayer(key: string, build: () => PixelCanvas): PixelCanvas {
  return remember(key, build);
}

/**
 * A layer that slides with the scroll: its pixels at offset `off` are its
 * pixels at a smaller offset moved left, wrapping every ART_W art pixels.
 * `build(buildOff)` draws the layer at offset `buildOff`, across the full
 * ART_W width, with content that repeats every ART_W pixels.
 *
 * `period` is how far the layer must move before it looks the same again
 * apart from the shift. Pass 4 for a layer that places a Bayer dither in
 * screen space (the 4x4 pattern stays put while the shapes move); a tile is
 * then built for each offset modulo 4, so the result matches building the
 * layer at `off` pixel for pixel. Pass 1 when the pixels move whole.
 *
 * The returned canvas is reused for this key on the next call, so draw it
 * before asking for the same key again.
 */
export function tiledLayer(
  key: string,
  off: number,
  build: (buildOff: number) => PixelCanvas,
  period: 1 | 4 = 1,
): PixelCanvas {
  const whole = wrap(Math.round(off), ART_W);
  const buildOff = whole % period;
  const tileKey = period === 1 ? key : `${key}@${buildOff}`;
  const tile = remember(tileKey, () => build(buildOff));
  let view = views.get(key);
  if (view === undefined) {
    view = mk(tile.width, tile.height)[0];
    views.set(key, view);
  }
  const g = view.getContext("2d");
  if (!g) throw new Error("2d context unavailable");
  g.clearRect(0, 0, view.width, view.height);
  const shift = whole - buildOff;
  g.drawImage(tile, -shift, 0);
  if (shift > 0) g.drawImage(tile, ART_W - shift, 0);
  return view;
}
