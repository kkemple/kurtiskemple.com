/**
 * Orbital Dust: orbits of the Peter de Jong map, inked onto paper. Position
 * is a phase, 0 to 1, that swings each study's coefficients and view.
 */
import { clamp, random, tau, type Pen } from "../draw";
import type { Instrument } from "../player";
import { studies } from "./dust-studies";

function smooth(t: number) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}

// Keep the paper and density buffers around between frames. Only the orbit moves.
// With a trail (0 to 1), each frame keeps that share of the ink already laid
// down, so a light pass builds up the density of a full one while the orbit
// drifts. A jump in phase or a new study starts the sheet clean.
export function dustRenderer(n: number, batches: number, trail = 0) {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = n;
  const ink = sheet.getContext("2d")!;
  const image = ink.createImageData(n, n);
  const pixel = image.data;
  const count = new Float32Array(n * n);
  const hue = new Float32Array(n * n);
  const paper = new Uint8ClampedArray(pixel.length);
  const grain = random(7441);
  for (let j = 0; j < n * n; j++) {
    const x = (j % n) / n - 0.5,
      y = Math.floor(j / n) / n - 0.5;
    const shade = 1.47 * (x * x + y * y);
    const noise = (grain() + grain() + grain() - 1.5) * 7.24;
    paper[4 * j] = 254 - 14 * shade + noise;
    paper[4 * j + 1] = 245 - 18 * shade + noise;
    paper[4 * j + 2] = 224 - 20 * shade + noise;
    paper[4 * j + 3] = 255;
  }

  function add(i: number, weight: number, balance: number) {
    count[i] += weight;
    hue[i] += weight * balance;
  }

  let laid = 0,
    last = { study: -1, phase: 0, base: "" };

  return (ctx: Pen, study: number, base: number[], phase: number) => {
    const key = base.join();
    const drift = Math.abs(phase - last.phase);
    const keep = study === last.study && key === last.base && Math.min(drift, 1 - drift) < 0.02 ? trail : 0;
    last = { study, phase, base: key };
    if (keep) {
      for (let j = 0; j < count.length; j++) {
        count[j] *= keep;
        hue[j] *= keep;
      }
    } else {
      count.fill(0);
      hue.fill(0);
    }
    laid = laid * keep + 1;
    const s = studies[study],
      p = phase * tau;
    const shift = [Math.sin(p), Math.cos(p + 0.3), Math.sin(p + 0.46), Math.cos(p)];
    const [a, b, c, d] = base.map((v, i) => v + s.amplitude[i] * shift[i]);
    const scale = (s.scale * n) / 1080;
    const angle = s.angle + s.swing * Math.sin(p);
    const co = scale * Math.cos(angle),
      si = scale * Math.sin(angle);
    const mx = n / 2 - scale * s.x,
      my = n / 2 - scale * s.y;
    const seed = random(1765);
    const warmup = study === 1 ? 768 : 72;
    const length = 2048;
    for (let k = 0; k < batches; k++) {
      let x = 4 * seed() - 2,
        y = 4 * seed() - 2;
      for (let t = -warmup; t < length; t++) {
        const prevX = x,
          prevY = y;
        x = Math.sin(a * prevY) - Math.cos(b * prevX);
        y = Math.sin(c * prevX) - Math.cos(d * prevY);
        if (t < 0) continue;
        if (t === 0 && Math.abs(x - prevX) + Math.abs(y - prevY) < 1e-6) break;
        const u = mx + co * x + si * y,
          v = my + si * x - co * y;
        if (u < 0 || u >= n - 1 || v < 0 || v >= n - 1) continue;
        const ix = Math.floor(u),
          iy = Math.floor(v);
        const i = iy * n + ix,
          r = u - ix,
          q = v - iy,
          h = prevX * 0.25 + 0.5;
        add(i, (1 - r) * (1 - q), h);
        add(i + 1, r * (1 - q), h);
        add(i + n, (1 - r) * q, h);
        add(i + n + 1, r * q, h);
      }
    }
    // Denser regions approach midnight blue. Elsewhere the previous x coordinate
    // determines how much vermilion or indigo lands in each pixel.
    const exposure = (s.ink * scale * scale * 83) / (length * batches * laid);
    pixel.set(paper);
    for (let j = 0; j < count.length; j++) {
      if (!count[j]) continue;
      const v = count[j] * exposure;
      const h = smooth((hue[j] / count[j] - 0.32) * 3.06);
      const dark = smooth((v - 5) / 29);
      const white = (1 - dark) / (1 + 0.505 * v),
        color = 1 - dark - white;
      const i = j * 4;
      pixel[i] = paper[i] * white + (193 - 182 * h) * color + 9 * dark;
      pixel[i + 1] = paper[i + 1] * white + (46 - 5 * h) * color + 16 * dark;
      pixel[i + 2] = paper[i + 2] * white + (18 + 74 * h) * color + 31 * dark;
    }
    ink.putImageData(image, 0, 0);
    ctx.drawImage(sheet, 0, 0, 800, 800);
  };
}

export type DustModel = Instrument & { study: number; coefficients: number[] };

export function createDust(): DustModel {
  let still: ReturnType<typeof dustRenderer> | undefined;
  let fast: ReturnType<typeof dustRenderer> | undefined;
  const model: DustModel = {
    position: studies[0].phase,
    rate: 0.1,
    loop: true,
    end: 1,
    study: 0,
    coefficients: [...studies[0].base],
    seekText: () => Math.round(model.position * 100) + "%",
    draw(ctx, moving) {
      // While it moves, a quarter of the points a frame, with a trail of the
      // frames before, at the full print's resolution; the full print at rest.
      const paint = moving ? (fast ??= dustRenderer(800, 128, 0.75)) : (still ??= dustRenderer(800, 512));
      paint(ctx, model.study, model.coefficients, model.position);
      return "Study " + (model.study + 1) + " / " + studies.length + " · " + studies[model.study].name;
    },
  };
  return model;
}
