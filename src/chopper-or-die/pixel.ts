import { ART_H, ART_W, INK } from "./palette";

export type PixelCanvas = HTMLCanvasElement;

export function mk(w = ART_W, h = ART_H): [PixelCanvas, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("2d context unavailable");
  g.imageSmoothingEnabled = false;
  return [c, g];
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function bayer(x: number, y: number): number {
  return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
}

export function rect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
): void {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function pxl(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  c: string,
): void {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), 1, 1);
}

export function line(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  c: string,
): void {
  let ax = Math.round(x0);
  let ay = Math.round(y0);
  const bx = Math.round(x1);
  const by = Math.round(y1);
  const dx = Math.abs(bx - ax);
  const dy = -Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1;
  const sy = ay < by ? 1 : -1;
  let err = dx + dy;
  g.fillStyle = c;
  for (;;) {
    g.fillRect(ax, ay, 1, 1);
    if (ax === bx && ay === by) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      ax += sx;
    }
    if (e2 <= dx) {
      err += dx;
      ay += sy;
    }
  }
}

export function poly(
  g: CanvasRenderingContext2D,
  pts: readonly (readonly [number, number])[],
  c: string,
): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of pts) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  g.fillStyle = c;
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y += 1) {
    const yc = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (!a || !b) continue;
      const [xa, ya] = a;
      const [xb, yb] = b;
      if ((ya <= yc && yb > yc) || (yb <= yc && ya > yc)) {
        xs.push(xa + ((yc - ya) / (yb - ya)) * (xb - xa));
      }
    }
    xs.sort((left, right) => left - right);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = Math.round(xs[i]!);
      const x1 = Math.round(xs[i + 1]!);
      if (x1 > x0) g.fillRect(x0, y, x1 - x0, 1);
    }
  }
}

export function disc(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  c: string,
): void {
  g.fillStyle = c;
  for (let y = -r; y <= r; y += 1) {
    const w = Math.floor(Math.sqrt(r * r - y * y + 0.5));
    g.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2 + 1, 1);
  }
}

export function dither(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c1: string | null,
  c2: string | null,
  t0: number,
  t1: number,
  axis: "x" | "y" = "y",
): void {
  const seamH = axis === "y" && w === ART_W && x === 0;
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const u = axis === "y" ? (j + 0.5) / h : (i + 0.5) / w;
      const t = t0 + (t1 - t0) * u;
      const bx = seamH ? 0 : wrap(x + i, ART_W);
      const c = bayer(seamH ? 0 : bx, y + j) < t ? c2 : c1;
      if (c) {
        g.fillStyle = c;
        g.fillRect(x + i, y + j, 1, 1);
      }
    }
  }
}

export function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function wrap(x: number, w: number): number {
  return ((x % w) + w) % w;
}

export function smooth(a: number, b: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function outline(canvas: PixelCanvas, color: string): PixelCanvas {
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("2d context unavailable");
  const { width: w, height: h } = canvas;
  const src = g.getImageData(0, 0, w, h);
  const dst = g.getImageData(0, 0, w, h);
  const r = parseInt(color.slice(1, 3), 16);
  const gg = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  const wrapX = w === ART_W;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      if (src.data[i + 3] !== 0) continue;
      const xl = wrapX ? (x + w - 1) % w : x - 1;
      const xr = wrapX ? (x + 1) % w : x + 1;
      const n =
        ((wrapX || x > 0) && src.data[(y * w + xl) * 4 + 3]! > 0) ||
        ((wrapX || x < w - 1) && src.data[(y * w + xr) * 4 + 3]! > 0) ||
        (y > 0 && src.data[i - w * 4 + 3]! > 0) ||
        (y < h - 1 && src.data[i + w * 4 + 3]! > 0);
      if (n) {
        dst.data[i] = r;
        dst.data[i + 1] = gg;
        dst.data[i + 2] = b;
        dst.data[i + 3] = 255;
      }
    }
  }
  g.putImageData(dst, 0, 0);
  return canvas;
}

export function mixDither(a: PixelCanvas, b: PixelCanvas, w: number): PixelCanvas {
  const [c, g] = mk(a.width, a.height);
  if (w <= 0) {
    g.drawImage(a, 0, 0);
    return c;
  }
  if (w >= 1) {
    g.drawImage(b, 0, 0);
    return c;
  }
  const ga = a.getContext("2d", { willReadFrequently: true });
  const gb = b.getContext("2d", { willReadFrequently: true });
  if (!ga || !gb) throw new Error("2d context unavailable");
  const ia = ga.getImageData(0, 0, a.width, a.height);
  const ib = gb.getImageData(0, 0, b.width, b.height);
  const out = g.createImageData(a.width, a.height);
  const seamH = a.width === ART_W;
  for (let y = 0; y < a.height; y += 1) {
    for (let x = 0; x < a.width; x += 1) {
      const i = (y * a.width + x) * 4;
      const s = bayer(seamH ? 0 : x, y) < w ? ib : ia;
      out.data[i] = s.data[i]!;
      out.data[i + 1] = s.data[i + 1]!;
      out.data[i + 2] = s.data[i + 2]!;
      out.data[i + 3] = s.data[i + 3]!;
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}

export function blit(
  g: CanvasRenderingContext2D,
  src: CanvasImageSource,
  x: number,
  y: number,
): void {
  g.drawImage(src, Math.round(x), Math.round(y));
}

const GLYPHS: Record<string, readonly string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10001", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "/": ["00001", "00010", "00100", "01000", "10000", "00000", "00000"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
};

const GLYPH_W = 6;

export function textWidth(str: string): number {
  return Math.max(0, str.length * GLYPH_W - 1);
}

function drawGlyph(
  g: CanvasRenderingContext2D,
  ch: string,
  x: number,
  y: number,
  fill: string,
): void {
  const rows = GLYPHS[ch] ?? GLYPHS[" "]!;
  for (let row = 0; row < rows.length; row += 1) {
    const bits = rows[row]!;
    for (let col = 0; col < bits.length; col += 1) {
      if (bits[col] === "1") pxl(g, x + col, y + row, fill);
    }
  }
}

export function text(
  g: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  fill: string,
  edge?: string,
): void {
  const upper = str.toUpperCase();
  if (edge) {
    for (let i = 0; i < upper.length; i += 1) {
      const ch = upper[i]!;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          drawGlyph(g, ch, x + i * GLYPH_W + dx, y + dy, edge);
        }
      }
    }
  }
  for (let i = 0; i < upper.length; i += 1) {
    drawGlyph(g, upper[i]!, x + i * GLYPH_W, y, fill);
  }
}

export function propCanvas(
  w: number,
  h: number,
  fn: (g: CanvasRenderingContext2D) => void,
  edge: string | null = INK,
): PixelCanvas {
  const [c, g] = mk(w + 2, h + 2);
  g.translate(1, 1);
  fn(g);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (edge) outline(c, edge);
  return c;
}

export function quantize(v: number): number {
  return Math.floor(v / 2) * 2;
}
