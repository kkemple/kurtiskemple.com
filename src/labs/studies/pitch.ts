/**
 * Pitch Clock: a Shepard–Risset glissando, drawn as a spiral that climbs one
 * octave a lap. Position is measured in octaves, 0 to 4.
 */
import { dot, glow, tau, wrap, type Pen } from "../draw";
import type { Instrument } from "../player";

const notes = ["A", "A♯", "B", "C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯"];
const colors = ["#53ebce", "#ffe08a", "#ff856d", "#c771f8", "#60a4ff"];

/** The note nearest an octave position, and its frequency. */
export const pitchName = (q: number) => {
  const n = Math.round(q * 12);
  return notes[n % 12] + (2 + Math.floor((n + 9) / 12)) + " · " + Math.round(110 * 2 ** q) + " Hz";
};

// Integrate the changing frequency, then fold a chirp into octave-long sections.
// The end of every partial continues as the next partial at the loop boundary.
export function glissando(sr: number, seconds: number, solo: boolean) {
  const size = sr * seconds;
  const out = new Float32Array(solo ? 4 * size : size);
  const factor = (tau * seconds) / Math.LN2;
  for (let i = 0; i < size; i++) {
    const q = i / size;
    let f = 27.5 * 2 ** q;
    for (let j = 0; j < 8; j++, f *= 2) {
      const u = q + j;
      if (solo) {
        if (j < 2 || j >= 6) continue;
        const t = (u - 2) * seconds;
        out[(j - 2) * size + i] = 0.28 * Math.sin(factor * f) * Math.min(1, 80 * t, 80 * (4 * seconds - t));
      } else {
        const gain = Math.sin((Math.PI * u) / 8) ** 2.7 * Math.exp(-0.19 * (u - 4));
        out[i] += 0.17 * gain * Math.sin(factor * f);
      }
    }
  }
  return out;
}

const xy = (q: number, r = 33 + q * 68) => [400 + Math.sin(q * tau) * r, 400 - Math.cos(q * tau) * r] as const;

export function drawClock(ctx: Pen, q: number) {
  const sector = Math.round(q * 12) % 12;
  const color = colors[Math.min(3, Math.floor(q))];
  ctx.fillStyle = "#060918";
  ctx.fillRect(0, 0, 800, 800);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#e8dfc785";
  ctx.beginPath();
  ctx.arc(400, 400, 315, 0, tau);
  for (let i = 0; i < 120; i++) {
    ctx.moveTo(...xy(i / 120, i % 10 ? 310 : 300));
    ctx.lineTo(...xy(i / 120, 317));
  }
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "34px Helvetica Neue, sans-serif";
  notes.forEach((note, k) => {
    const [x, y] = xy(k / 12, 358);
    if (k === sector) {
      glow(ctx, x, y, 40, color);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 34, 0, tau);
      ctx.stroke();
    }
    ctx.fillStyle = k === sector ? "#fff" : "#d8d7dd";
    ctx.fillText(note, x, y + 1);
  });

  const gradient = ctx.createRadialGradient(400, 400, 33, 400, 400, 305);
  colors.forEach((c, i) => gradient.addColorStop(i / 4, c));
  const track = (limit: number, delta: number, width: number, alpha: number) => {
    ctx.beginPath();
    for (let i = 0; i <= Math.ceil(limit * 260); i++) {
      const u = Math.min(limit, i / 260);
      const r = 33 + u * 68 + delta * (1 + 0.48 * Math.cos(2 * tau * u - q * tau));
      ctx.lineTo(...xy(u, r));
    }
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.strokeStyle = gradient;
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  track(4, 0, 1.6, 0.34);
  for (let i = -7; i <= 7; i++) track(q, i * 1.5, 2.8, 0.13 - 0.013 * Math.abs(i));
  track(q, 0, 2.8, 1);
  for (let i = 0; i <= 48; i++) dot(ctx, ...xy(i / 12), i % 12 ? 2.8 : 4.2, "#ffeadb");
  ctx.beginPath();
  ctx.moveTo(400, 400);
  ctx.lineTo(...xy(q, 315));
  ctx.strokeStyle = "#fffae7b0";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let j = 0; j < 4; j++) dot(ctx, ...xy(j + wrap(q)), 4, "#fff9db");
  dot(ctx, 400, 400, 5, "#fff");
  dot(ctx, ...xy(q, 315), 6, color);
  const [x, y] = xy(q);
  glow(ctx, x, y, 54, color);
  dot(ctx, x, y, 10, "white");
  ctx.beginPath();
  ctx.arc(x, y, 17, 0, tau);
  ctx.strokeStyle = "#fff";
  ctx.stroke();
  return pitchName(q);
}

export type PitchModel = Instrument & { solo: boolean };

/** seconds: per octave. volume: 0 to 1. */
export function createPitch(seconds: number, volume: number): PitchModel {
  const model: PitchModel = {
    position: 0,
    end: 4,
    rate: 1 / seconds,
    volume,
    loop: true,
    solo: false,
    sound: (sr) => glissando(sr, Math.round(1 / model.rate), model.solo),
    seekText: () => pitchName(model.position),
    draw: (ctx) => drawClock(ctx, model.position),
  };
  return model;
}
