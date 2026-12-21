/**
 * Two Beats a Second: two nearby tones and the interference field of two
 * sources. Position is in seconds; the picture repeats every two.
 */
import { dot, tau, type Pen } from "../draw";
import type { Instrument } from "../player";

export function tones(sr: number, base: number, gap: number) {
  const buffer = new Float32Array(sr);
  for (let i = 0; i < sr; i++) {
    const t = (i * tau) / sr;
    buffer[i] = 0.18 * (Math.sin(base * t) + Math.sin((base + gap) * t));
  }
  return buffer;
}

// Cache the radial phase of each source. At the midpoint the slow interference
// envelope is exactly the envelope of the two oscillators heard in both ears.
export function interference(ctx: Pen) {
  const n = 400;
  const off = document.createElement("canvas");
  off.width = off.height = n;
  const field = off.getContext("2d")!;
  const image = field.createImageData(n, n);
  const data = image.data;
  const values = new Float32Array(n * n * 5);
  let last = 0;
  return (t: number, base: number, gap: number) => {
    if (base !== last) {
      const k = 0.42 * Math.sqrt(base / 220);
      for (let j = 0; j < n * n; j++) {
        const x = (j % n) - 200,
          y = ((j / n) | 0) - 200;
        const a = k * Math.hypot(x + 40, y + 13),
          b = k * Math.hypot(x - 40, y - 13);
        const i = j * 5;
        values[i] = Math.sin(a);
        values[i + 1] = Math.cos(a);
        values[i + 2] = Math.sin(b);
        values[i + 3] = Math.cos(b);
        values[i + 4] = Math.max(0, Math.min(1, (181 - Math.hypot(x, y)) / 11));
      }
      last = base;
    }
    const phase = Math.PI * gap * t;
    const c = Math.cos(phase),
      s = Math.sin(phase);
    for (let j = 0; j < n * n; j++) {
      const i = j * 5,
        offset = j * 4;
      const a = (1 + values[i] * c + values[i + 1] * s) * 0.5;
      const b = (1 + values[i + 2] * c - values[i + 3] * s) * 0.5;
      const x = a * a * a,
        y = b * b * b,
        interference = x * y,
        alpha = values[i + 4];
      data[offset] = 17 + alpha * (35 + 164 * x + 63 * y + 180 * interference);
      data[offset + 1] = 8 + alpha * (6 + 48 * x + 94 * y + 194 * interference);
      data[offset + 2] = 24 + alpha * (22 + 46 * x + 183 * y + 117 * interference);
      data[offset + 3] = 255;
    }
    field.putImageData(image, 0, 0);
    ctx.drawImage(off, 0, -18, 800, 800);
    ctx.fillStyle = "#110818";
    ctx.fillRect(0, 780, 800, 20);
    ctx.strokeStyle = "#f9b9ba94";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(400, 382, 360, 0, tau);
    ctx.stroke();
    for (let i = -40; i <= 40; i++) {
      const x = 400 + 7 * i;
      const height = 1 + 17 * Math.cos(phase + (Math.PI * gap * i) / 80) ** 2;
      ctx.fillStyle = i < 0 ? "#ffae9b" : "#abcaff";
      ctx.fillRect(x - 1.5, 769 - height, 3, 2 * height);
    }
    dot(ctx, 400, 769, 4, "#fff3d5");
    return base + " + " + (base + gap) + " Hz · " + gap + (gap === 1 ? " beat/s" : " beats/s");
  };
}

export type BeatsModel = Instrument & { base: number; gap: number };

export function createBeats(base: number, gap: number, volume: number): BeatsModel {
  let paint: ReturnType<typeof interference> | undefined;
  const model: BeatsModel = {
    position: 0,
    end: 2,
    loop: true,
    rate: 1,
    volume,
    base,
    gap,
    sound: (sr) => tones(sr, model.base, model.gap),
    draw: (ctx) => (paint ??= interference(ctx))(model.position, model.base, model.gap),
  };
  return model;
}
