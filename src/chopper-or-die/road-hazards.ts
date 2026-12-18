import { mk, type PixelCanvas } from "./pixel";

/*
 * Pothole and oil slick sprites, built once as pixel art at the background's
 * half resolution and drawn at 2x. Each comes in a few variants so a road
 * full of them doesn't look stamped; an entity keeps its variant for life.
 */

const VARIANTS = 3;

const POTHOLE = {
  w: 34,
  h: 16,
  lipLight: "#a3a7b0",
  lipMid: "#6d717b",
  dirt: "#6a4630",
  dirtDark: "#3e2a1c",
  holeMid: "#1f2026",
  holeDeep: "#0c0d10",
  puddle: "#2e4a6a",
  glint: "#bcd8f5",
};

const OIL = {
  w: 40,
  h: 15,
  base: "#0a0b12",
  rim: "#262a40",
  // Thin-film colours, centre outwards.
  sheen: ["#6c4aa8", "#3a7fb0", "#3aa58a", "#b8a640"],
  highlight: "#ffffff",
};

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Grid = (string | null)[][];

function grid(w: number, h: number): Grid {
  return Array.from({ length: h }, () => new Array<string | null>(w).fill(null));
}

/** Outline every empty pixel that touches a filled one (4-neighbour). */
function outline(cells: Grid, color: string): void {
  const h = cells.length;
  const w = cells[0]?.length ?? 0;
  const edge: [number, number][] = [];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (cells[y]?.[x] != null) continue;
      const near =
        cells[y - 1]?.[x] != null ||
        cells[y + 1]?.[x] != null ||
        cells[y]?.[x - 1] != null ||
        cells[y]?.[x + 1] != null;
      if (near) edge.push([x, y]);
    }
  }
  for (const [x, y] of edge) {
    const row = cells[y];
    if (row !== undefined) row[x] = color;
  }
}

function paint(cells: Grid): PixelCanvas {
  const h = cells.length;
  const w = cells[0]?.length ?? 0;
  const [canvas, g] = mk(w, h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const color = cells[y]?.[x];
      if (color == null) continue;
      g.fillStyle = color;
      g.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

/** A wobble around 1 so outlines come out ragged rather than elliptical. */
function wobble(rand: () => number, amount: number): (angle: number) => number {
  const phases = [rand(), rand(), rand()].map((p) => p * Math.PI * 2);
  return (angle) =>
    1 +
    amount *
      (0.5 * Math.sin(3 * angle + (phases[0] ?? 0)) +
        0.32 * Math.sin(5 * angle + (phases[1] ?? 0)) +
        0.22 * Math.sin(9 * angle + (phases[2] ?? 0)));
}

function buildPothole(variant: number, ink: string): PixelCanvas {
  const P = POTHOLE;
  const rand = rng(1301 + variant * 7919);
  const cells = grid(P.w, P.h);
  const cx = P.w / 2;
  const cy = P.h / 2 + 0.5;
  const rx = P.w / 2 - 2;
  const ry = P.h / 2 - 2;
  const edge = wobble(rand, 0.16);
  const lipNoise = rand() * Math.PI * 2;
  const puddleX = (rand() - 0.5) * 0.4;
  for (let y = 0; y < P.h; y += 1) {
    for (let x = 0; x < P.w; x += 1) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const r = edge(angle);
      const row = cells[y];
      if (row === undefined || d > r) continue;
      // The asphalt lip is seen edge-on at the far side (thin) and from above
      // at the near side (thick), and breaks unevenly all round.
      const inner = r * ((dy < 0 ? 0.88 : 0.76) + 0.07 * Math.sin(7 * angle + lipNoise));
      if (d > inner) {
        const speck = rand() < 0.18;
        row[x] = dy < 0 || speck ? P.lipMid : P.lipLight;
        continue;
      }
      const hx = dx / (inner / r);
      const hy = dy / (inner / r);
      if (hy < -0.5) {
        // A strip of the far wall, the only wall seen from the road.
        row[x] = hy < -0.75 ? P.dirt : P.dirtDark;
      } else if (Math.hypot((hx - puddleX) / 0.6, (hy - 0.42) / 0.24) <= 1) {
        row[x] = P.puddle;
      } else {
        row[x] = hy > 0.3 ? P.holeDeep : P.holeMid;
      }
    }
  }
  // Light on the puddle's far edge.
  const gy = Math.round(cy + 0.32 * ry);
  const gx = Math.round(cx + (puddleX - 0.25) * rx);
  for (const x of [gx, gx + 1]) {
    const glintRow = cells[gy];
    if (glintRow?.[x] === P.puddle) glintRow[x] = P.glint;
  }
  outline(cells, ink);
  // Cracks running out from the rim, and a couple of loose chunks.
  for (let crack = 0; crack < 3; crack += 1) {
    const angle = rand() * Math.PI * 2;
    let px = cx + Math.cos(angle) * rx * 1.02;
    let py = cy + Math.sin(angle) * ry * 1.02;
    const steps = 2 + Math.floor(rand() * 3);
    for (let step = 0; step < steps; step += 1) {
      px += Math.cos(angle) + (rand() - 0.5);
      py += Math.sin(angle) * 0.6 + (rand() - 0.5) * 0.6;
      const row = cells[Math.round(py)];
      const ix = Math.round(px);
      if (row !== undefined && ix >= 0 && ix < P.w && row[ix] == null) row[ix] = ink;
    }
  }
  for (let chunk = 0; chunk < 2; chunk += 1) {
    const angle = rand() * Math.PI * 2;
    const ix = Math.round(cx + Math.cos(angle) * (rx + 2));
    const iy = Math.round(cy + Math.sin(angle) * (ry + 1.5));
    const row = cells[iy];
    if (row !== undefined && ix >= 0 && ix < P.w && row[ix] == null) row[ix] = P.lipLight;
  }
  return paint(cells);
}

function buildOil(variant: number, ink: string): PixelCanvas {
  const O = OIL;
  const rand = rng(7703 + variant * 104729);
  const cells = grid(O.w, O.h);
  const cx = O.w / 2;
  const cy = O.h / 2;
  // A main pool plus a few lobes where the oil ran.
  const blobs = [
    { x: cx, y: cy, rx: O.w / 2 - 5, ry: O.h / 2 - 2.5 },
    { x: 6 + rand() * 3, y: cy + 1 + rand(), rx: 4 + rand() * 1.5, ry: 2.6 },
    { x: O.w - 7 - rand() * 3, y: cy - 1 + rand(), rx: 4.5 + rand() * 1.5, ry: 2.8 },
    { x: cx - 4 + rand() * 8, y: cy - 2.5, rx: 4, ry: 2.2 },
  ];
  const edge = wobble(rand, 0.08);
  const main = blobs[0] ?? { x: cx, y: cy, rx: 1, ry: 1 };
  const shine = {
    x: main.x - 5 + rand() * 4,
    y: main.y - 0.5,
    rx: main.rx * 0.55,
    ry: main.ry * 0.65,
  };
  const swirl = rand() * Math.PI * 2;
  for (let y = 0; y < O.h; y += 1) {
    for (let x = 0; x < O.w; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      let inside = false;
      let nearEdge = true;
      for (const blob of blobs) {
        const dx = (px - blob.x) / blob.rx;
        const dy = (py - blob.y) / blob.ry;
        const d = Math.hypot(dx, dy) / edge(Math.atan2(dy, dx));
        if (d <= 1) inside = true;
        if (d <= 0.72) nearEdge = false;
      }
      const row = cells[y];
      if (row === undefined || !inside) continue;
      const sx = (px - shine.x) / shine.rx;
      const sy = (py - shine.y) / shine.ry;
      if (Math.hypot(sx, sy) < 1) {
        // Swirled thin-film streaks with black between them, not rings.
        const t = sx * 1.1 + sy * 0.6 + 0.35 * Math.sin(3 * sy + 2 * sx + swirl);
        const band = Math.floor((t + 1.5) * 2.2);
        const color = O.sheen[band % (O.sheen.length + 2)];
        row[x] = color ?? O.base;
      } else {
        row[x] = nearEdge ? O.rim : O.base;
      }
    }
  }
  // Specular streak across the top of the pool.
  const hy = Math.round(main.y - main.ry * 0.55);
  const hx = Math.round(main.x + main.rx * 0.25);
  for (const [x, y] of [[hx, hy], [hx + 1, hy], [hx + 2, hy], [hx - 2, hy + 1]] as const) {
    const row = cells[y];
    if (row?.[x] != null) row[x] = O.highlight;
  }
  // Drips beside the pool.
  for (let drop = 0; drop < 2; drop += 1) {
    const ix = Math.round(drop === 0 ? 2 + rand() * 2 : O.w - 3 - rand() * 2);
    const iy = Math.round(cy + (rand() - 0.2) * 4);
    const row = cells[iy];
    if (row !== undefined && row[ix] == null) row[ix] = O.base;
  }
  outline(cells, ink);
  return paint(cells);
}

// At most 2 types x 3 variants x 2 outline colours, so no eviction needed.
const sprites = new Map<string, PixelCanvas>();
const variants = new WeakMap<object, number>();

function variantOf(entity: object): number {
  let variant = variants.get(entity);
  if (variant === undefined) {
    variant = Math.floor(Math.random() * VARIANTS);
    variants.set(entity, variant);
  }
  return variant;
}

/**
 * Draw a pothole or oil slick centred on (0, 4) of the current transform, the
 * spot the old ellipses sat on, so hit boxes still match what's drawn.
 */
export function drawRoadHazard(
  ctx: CanvasRenderingContext2D,
  entity: object,
  type: "pothole" | "oil",
  ink: string,
): void {
  const variant = variantOf(entity);
  const key = `${type}:${variant}:${ink}`;
  let sprite = sprites.get(key);
  if (sprite === undefined) {
    sprite = type === "pothole" ? buildPothole(variant, ink) : buildOil(variant, ink);
    sprites.set(key, sprite);
  }
  const smoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, -sprite.width, 4 - sprite.height, sprite.width * 2, sprite.height * 2);
  ctx.imageSmoothingEnabled = smoothing;
}
