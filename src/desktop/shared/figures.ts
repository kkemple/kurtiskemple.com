/**
 * The Figures: torus knots, Lissajous curves, the Möbius strip and the rest of
 * figures.json, projected to SVG. Astro draws each figure's first view at
 * build time with these functions, and the desktop redraws with the same
 * functions as it rotates or a slider moves.
 */
import plates from "../data/figures.json";
import type { Shape } from "./shapes";

export type Plate = (typeof plates)[number];
export interface FigureState {
  params: number[];
  yaw: number;
  pitch: number;
  phase: number;
  detail: boolean;
}

export const figurePlates = plates;
export const figureNumbers = plates.map((p) => p.number);

const { sin, cos, PI } = Math;
const tau = PI * 2;
const roll = -0.31;
const projectionScale = 1;
const white = "#f3f8ff",
  ice = "#a2cfff",
  green = "#d3ff86",
  navy = "#123990";
const fmt = (x: number) => Math.round(x * 10) / 10;
const bound = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi));
type Point = number[];
const XY = (p: Point) => fmt(p[0]) + " " + fmt(p[1]);

export function figureDefaults(n: number): FigureState {
  return {
    params: plates[n].params.map((p) => p[4] as number),
    yaw: plates[n].view[0],
    pitch: plates[n].view[1],
    phase: 0.087,
    detail: true,
  };
}

const line = (d: string, color = white, w = 1, o = 1, dash = ""): Shape => ({
  el: "path",
  a: {
    d,
    fill: "none",
    stroke: color,
    "stroke-width": w,
    "stroke-linecap": "round",
    opacity: o,
    ...(dash ? { "stroke-dasharray": dash } : {}),
  },
});
const ring = (x: number, y: number, r: number, color: string, w = 1, opacity = 0.6, dash = ""): Shape => ({
  el: "circle",
  a: {
    cx: fmt(x),
    cy: fmt(y),
    r: fmt(r),
    stroke: color,
    "stroke-width": w,
    fill: "none",
    opacity,
    "stroke-dasharray": dash,
  },
});
const dot = (p: Point, r = 3, color = green): Shape => ({
  el: "circle",
  a: { cx: fmt(p[0]), cy: fmt(p[1]), r, fill: color },
});
const label = (p: Point, str: string, align = "middle", color = green, sz = 13): Shape => ({
  el: "text",
  a: {
    x: fmt(p[0]),
    y: fmt(p[1]),
    "text-anchor": align,
    fill: color,
    stroke: navy,
    "stroke-width": 3,
    "paint-order": "stroke",
    "font-family": "Menlo,monospace",
    "font-size": sz,
  },
  text: str,
});

const guides = (() => {
  let d = "";
  for (let i = 0; i < 120; i++) {
    const a = (i * tau) / 120,
      r = i % 10 === 0 ? 210 : i % 5 === 0 ? 214 : 217;
    d += "M" + XY([r * cos(a), r * sin(a)]) + "L" + XY([221 * cos(a), 221 * sin(a)]);
  }
  const marks = [
    [247, 4],
    [0, 242],
    [-243, 4],
    [0, -231],
  ];
  return [
    line(d, ice, 0.85, 0.74),
    ring(0, 0, 215, ice, 0.67, 0.5, "2 5"),
    ring(0, 0, 152, ice, 0.75, 0.34, "5 5"),
    line("M-298 0H298M0 -228V228", ice, 0.7, 0.55, "8 5 2 5"),
    line("M-5 0h10M0 -5v10", white, 1.5),
    ...marks.map((m, i) => label(m, i * 90 + "°", "middle", ice, 10)),
  ];
})();

/** One figure for a plate and a view: its shapes and its captions. */
export function diagram(plate: number, state: FigureState) {
  const { params, yaw, pitch, phase, detail } = state;
  function viewPoint(x: number, y: number, z: number): Point {
    const u = x * cos(yaw) - y * sin(yaw),
      v = x * sin(yaw) + y * cos(yaw),
      b = v * sin(pitch) - z * cos(pitch);
    return [
      projectionScale * (u * cos(roll) - b * sin(roll)),
      projectionScale * (u * sin(roll) + b * cos(roll)),
      v * cos(pitch) + z * sin(pitch),
    ];
  }
  function trace(fn: (t: number) => Point, n: number, from = 0, to = tau) {
    let d = "";
    for (let j = 0; j <= n; j++) d += (j ? "L" : "M") + XY(fn(from + (j * (to - from)) / n));
    return d;
  }
  function projected(fn: (t: number) => Point, n: number, paths: string[], a = 0, b = tau) {
    let prev = fn(a),
      last = -1;
    for (let k = 1; k <= n; k++) {
      const p = fn(a + ((b - a) * k) / n),
        slot = p[2] < -45 ? 0 : p[2] < 35 ? 1 : 2;
      paths[slot] += (last === slot ? "" : "M" + XY(prev)) + "L" + XY(p);
      last = slot;
      prev = p;
    }
  }
  const mesh = (paths: string[], color = white, fade = 1) =>
    paths.map((d, i) => line(d, color, [0.78, 0.92, 1.03][i], [0.25, 0.56, 0.94][i] * fade));
  const slots = () => ["", "", ""];
  function ribbon(fn: (t: number) => Point, n: number, limit = tau, width = 2.75, tipAt = phase % 1) {
    const edges: { d: string; z: number }[] = [],
      len = limit / n;
    for (let j = 0; j < n; j++) {
      const a = fn(j * len),
        b = fn((j + 1) * len);
      edges.push({
        d:
          "M" +
          XY([a[0] - 0.033 * (b[0] - a[0]), a[1] - 0.033 * (b[1] - a[1])]) +
          "L" +
          XY([b[0] + 0.033 * (b[0] - a[0]), b[1] + 0.033 * (b[1] - a[1])]),
        z: (a[2] + b[2]) / 2,
      });
    }
    const out: Shape[] = [];
    for (let part = 0; part < 16; part++) {
      const d = edges
        .filter((e) => bound(Math.floor(((e.z + 236) / 472) * 16), 0, 15) === part)
        .map((e) => e.d)
        .join("");
      if (d) out.push(line(d, navy, width + 1.75, 0.82), line(d, green, width, 0.72 + (0.28 * part) / 15));
    }
    const tip = fn(tipAt * limit);
    out.push(dot(tip, 6, navy), dot(tip, 4.8), dot(tip, 2, white));
    return out;
  }

  const d: Shape[] = detail ? [...guides] : [];
  let legend = "",
    remark = "",
    caption = "";
  const meshLines = ["", "", ""];
  const [a, b] = params;
  const slug = plates[plate].slug;
  if (slug in more) {
    const fig = more[slug as keyof typeof more]({ a, b, phase, detail, viewPoint, projected, mesh, slots, ribbon });
    d.push(...fig.shapes);
    return { shapes: d, legend: fig.legend, caption: fig.caption, remark: fig.remark };
  }
  if (plate === 0) {
    const [p, q] = [
      [2, 3],
      [2, 5],
      [3, 4],
      [3, 7],
    ][a];
    const R = 150;
    const torus = (u: number, v: number) => {
      const rr = R + b * cos(v);
      return viewPoint(rr * cos(u), rr * sin(u), b * sin(v));
    };
    for (let i = 0; i < 50; i++) projected((t) => torus((tau * i) / 50, t), 44, meshLines);
    for (let i = 0; i < 22; i++) projected((t) => torus(t, (tau * i) / 22), 104, meshLines);
    d.push(...mesh(meshLines), ...ribbon((t) => torus(t * p, t * q), 540));
    if (detail) {
      const a1 = viewPoint(R * cos(yaw), -R * sin(yaw), 0),
        b1 = viewPoint((R + b) * cos(yaw), -(R + b) * sin(yaw), 0);
      d.push(
        line("M0 0L" + XY(b1), green, 1.2),
        dot([0, 0], 2.5),
        dot(a1, 3),
        dot(b1, 3),
        label([a1[0] * 0.47, a1[1] * 0.47 - 7], "R"),
        label([(b1[0] + a1[0]) / 2, (b1[1] + a1[1]) / 2 - 8], "r"),
      );
    }
    legend = "R = 150 \u00a0 r = " + b;
    caption = "T(" + p + ", " + q + ")";
    remark = ["Trefoil knot", "Cinquefoil knot", "T(3, 4) torus knot", "T(3, 7) torus knot"][a];
  } else if (plate === 1) {
    const f = [
        [1, 2, 3],
        [2, 3, 5],
        [3, 4, 7],
        [5, 7, 9],
      ][a],
      fn = (t: number) => viewPoint(132 * sin(f[0] * t + (b * PI) / 180), 132 * sin(f[1] * t), 132 * cos(f[2] * t));
    if (detail)
      for (let i = 0; i < 3; i++) {
        const index = [0, 1, 2].filter((v) => v !== i);
        for (const sign of [-1, 1])
          for (const sign2 of [-1, 1]) {
            const p = [0, 0, 0];
            p[index[0]] = sign * 132;
            p[index[1]] = sign2 * 132;
            p[i] = -132;
            const x = viewPoint(p[0], p[1], p[2]);
            p[i] = 132;
            d.push(line("M" + XY(x) + "L" + XY(viewPoint(p[0], p[1], p[2])), ice, 0.8, 0.67, "4 3"));
          }
      }
    for (let i = 0; i < 6; i++)
      d.push(
        line(
          trace(
          (t) => viewPoint(132 * sin(f[0] * t + ((b - i * 4 - 4) * PI) / 180), 132 * sin(f[1] * t), 132 * cos(f[2] * t)),
            480,
          ),
          white,
          0.95,
          0.68 - i * 0.085,
        ),
      );
    d.push(...ribbon(fn, 660));
    legend = "δ = " + b + "°";
    caption = f.join(" ∶ ");
    remark = "Harmonic projection";
  } else {
    const strip = (t: number, v: number) =>
      viewPoint((150 + v * cos((a * t) / 2)) * cos(t), (150 + v * cos((a * t) / 2)) * sin(t), v * sin((a * t) / 2));
    for (let i = 0; i < 80; i++) projected((v) => strip((i * tau) / 80, v), 8, meshLines, -b, b);
    for (let i = 1; i < 22; i++) projected((t) => strip(t, -b + (2 * b * i) / 22), 144, meshLines);
    d.push(...mesh(meshLines), ...ribbon((t) => strip(t, b), 576, 2 * tau));
    legend = "−" + b + " ≤ v ≤ " + b;
    caption = "n = " + a;
    remark = "One continuous edge";
  }
  return { shapes: d, legend, caption, remark };
}

/** The figure's SVG box. A download adds its size and the blue ground. */
export const figureView = "-312 -250 624 500";
export const figureScale = "scale(" + Math.min(1, 1.035 / projectionScale) + ")";
export const figureDownload = { width: 1872, height: 1500, ground: "#123990" };

/** A slider's reading: a label for the first control when the plate names its values, else the value and its unit. */
export function paramLabel(plate: number, index: number, value: number) {
  const { labels, units } = plates[plate] as { labels?: string[]; units?: string[] };
  return labels && !index ? labels[value] : String(value) + (units?.[index] ?? "");
}

/* The later figures. Each gets the sliders' values and the drawing tools of
   diagram(), and returns its shapes and captions. */
interface Tools {
  a: number;
  b: number;
  phase: number;
  detail: boolean;
  viewPoint: (x: number, y: number, z: number) => Point;
  projected: (fn: (t: number) => Point, n: number, paths: string[], a?: number, b?: number) => void;
  mesh: (paths: string[], color?: string, fade?: number) => Shape[];
  slots: () => string[];
  ribbon: (fn: (t: number) => Point, n: number, limit?: number, width?: number, tipAt?: number) => Shape[];
}
interface Drawn {
  shapes: Shape[];
  caption: string;
  legend: string;
  remark: string;
}

/** The longest distance from the origin among points: for scaling a figure to the frame. */
function reach(points: Iterable<number[]>) {
  let m = 0;
  for (const p of points) m = Math.max(m, Math.hypot(p[0], p[1], p[2]));
  return m;
}

// Klein bottle: the classic bottle, a centre curve C(u) plus a tube T(u, v).
function kleinCentre(u: number) {
  const c = cos(u),
    s = sin(u);
  return [(-2 / 15) * c * (-30 * s + 90 * c ** 4 * s - 60 * c ** 6 * s), (-1 / 15) * s * (-60 * s), 0];
}
function kleinTube(u: number, v: number) {
  const c = cos(u),
    s = sin(u);
  const ky = 3 - 3 * c ** 2 - 48 * c ** 4 + 48 * c ** 6 + 5 * c * s - 5 * c ** 3 * s - 80 * c ** 5 * s + 80 * c ** 7 * s;
  return [(-2 / 15) * c * (3 + 5 * c * s) * cos(v), (-1 / 15) * s * ky * cos(v), (2 / 15) * (3 + 5 * c * s) * sin(v)];
}
const klein = (() => {
  const raw = (u: number, v: number, w: number) => {
    const c = kleinCentre(u),
      t = kleinTube(u, v);
    return [c[0] + w * t[0], c[1] + w * t[1], t[2] * w];
  };
  // Centre and scale it once, at the widest tube, so the slider only changes the tube.
  const pts: number[][] = [];
  for (let i = 0; i <= 60; i++) for (let j = 0; j < 24; j++) pts.push(raw((PI * i) / 60, (tau * j) / 24, 1.6));
  const lo = [0, 1].map((k) => Math.min(...pts.map((p) => p[k]))),
    hi = [0, 1].map((k) => Math.max(...pts.map((p) => p[k])));
  const mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2];
  const scale = 380 / Math.max(hi[0] - lo[0], hi[1] - lo[1]);
  // Bottle x and y become the drawing's x and its upright z; the tube's z is the depth.
  return (u: number, v: number, w: number) => {
    const p = raw(u, v, w);
    return [(p[0] - mid[0]) * scale, p[2] * scale, -(p[1] - mid[1]) * scale];
  };
})();

// Lorenz attractor: one path per ρ, integrated once and kept.
const lorenzPaths = new Map<number, number[][]>();
function lorenzPath(rho: number) {
  let path = lorenzPaths.get(rho);
  if (path) return path;
  const sigma = 10,
    beta = 8 / 3,
    dt = 0.01;
  const f = ([x, y, z]: number[]) => [sigma * (y - x), x * (rho - z) - y, x * y - beta * z];
  let p = [1, 1, 1];
  const raw: number[][] = [];
  // The first 1500 steps carry the path from its start onto the attractor: run them, keep none.
  for (let i = 0; i < 6500; i++) {
    const k1 = f(p),
      k2 = f(p.map((v, j) => v + (dt / 2) * k1[j])),
      k3 = f(p.map((v, j) => v + (dt / 2) * k2[j])),
      k4 = f(p.map((v, j) => v + dt * k3[j]));
    p = p.map((v, j) => v + (dt / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
    if (i >= 1500) raw.push(p);
  }
  const lo = [0, 1, 2].map((k) => Math.min(...raw.map((q) => q[k]))),
    hi = [0, 1, 2].map((k) => Math.max(...raw.map((q) => q[k])));
  const mid = lo.map((l, k) => (l + hi[k]) / 2);
  const scale = 340 / Math.max(...hi.map((h, k) => h - lo[k]));
  path = raw.map((q) => q.map((v, k) => (v - mid[k]) * scale));
  lorenzPaths.set(rho, path);
  return path;
}

const plural = (n: number, word: string) => n + " " + word + (n === 1 ? "" : "s");

/** Pₗᵐ(x), up to sign and scale: enough for the shape of a harmonic. */
function legendre(l: number, m: number, x: number) {
  let pmm = 1;
  const root = Math.sqrt(Math.max(0, 1 - x * x));
  for (let i = 1; i <= m; i++) pmm *= (2 * i - 1) * root;
  if (l === m) return pmm;
  let pm1 = x * (2 * m + 1) * pmm;
  if (l === m + 1) return pm1;
  let pl = 0;
  for (let k = m + 2; k <= l; k++) {
    pl = (x * (2 * k - 1) * pm1 - (k + m - 1) * pmm) / (k - m);
    pmm = pm1;
    pm1 = pl;
  }
  return pl;
}

const more: Record<string, (t: Tools) => Drawn> = {
  "klein-bottle"({ a, b, detail, viewPoint, projected, mesh, slots, ribbon }) {
    const w = a / 100;
    // The halves on either side of the plane of symmetry move apart.
    const at = (u: number, v: number, top = sin(v) >= -1e-9) => {
      const p = klein(u, v, w);
      return viewPoint(p[0], p[1] + (top ? b : -b), p[2]);
    };
    const paths = slots();
    for (let i = 0; i < 28; i++) {
      const v = (tau * (i + 0.5)) / 28;
      projected((u) => at(u, v), 160, paths, 0, PI);
    }
    for (let i = 0; i <= 64; i++) {
      const u = (PI * i) / 64;
      projected((v) => at(u, v, true), 28, paths, 0, PI);
      projected((v) => at(u, v, false), 28, paths, PI, tau);
    }
    // The cut: v = 0 then v = π, which close into one edge after two laps.
    const edge = (t: number) => (t <= PI ? at(t, 0, true) : at(t - PI, PI, true));
    const shapes = [...mesh(paths), ...ribbon(edge, 520)];
    if (detail && b > 4) {
      const lower = slots();
      projected((t) => (t <= PI ? at(t, 0, false) : at(t - PI, PI, false)), 260, lower);
      shapes.push(...mesh(lower, green, 0.55));
    }
    return {
      shapes,
      caption: b ? "Two Möbius strips" : "w = " + a + "%",
      legend: "s = " + b,
      remark: b ? "Cut in half" : "No inside, no outside",
    };
  },

  "hopf-fibration"({ a, b, phase, detail, viewPoint, projected, mesh, slots, ribbon }) {
    const fibre = (eta: number, phi: number) => (t: number) => {
      const c = cos(eta / 2),
        s = sin(eta / 2);
      const k = 1 / (1 - s * sin(t + phi));
      return [c * cos(t) * k, c * sin(t) * k, s * cos(t + phi) * k];
    };
    const eta = (a * PI) / 180;
    const far = reach(Array.from({ length: 64 }, (_, i) => fibre(eta, 0)((tau * i) / 64)));
    const scale = 190 / far;
    const at = (eta: number, phi: number) => (t: number) => {
      const p = fibre(eta, phi)(t);
      return viewPoint(p[0] * scale, p[1] * scale, p[2] * scale);
    };
    const outer = slots(),
      inner = slots();
    // Playing turns every fibre along its torus, one fibre's spacing a cycle.
    const flow = (tau * (phase - 0.087)) / b;
    for (let i = 0; i < b; i++) projected(at(eta, (tau * i) / b + flow), 96, outer);
    for (const share of [2 / 3, 1 / 3]) {
      const count = Math.ceil(b / 2);
      for (let i = 0; i < count; i++) projected(at(eta * share, (tau * (i + 0.5)) / count - flow), 72, inner);
    }
    const shapes = [...mesh(inner, ice, 0.7), ...mesh(outer)];
    if (detail) {
      shapes.push(line(trace((t) => at(0, 0)(t), 96), ice, 1, 0.7, "4 4"));
      const top = viewPoint(0, 0, 230),
        bottom = viewPoint(0, 0, -230);
      shapes.push(line("M" + XY(top) + "L" + XY(bottom), ice, 0.9, 0.6, "8 5 2 5"));
    }
    shapes.push(...ribbon(at(eta, flow), 260));
    return { shapes, caption: b + " fibres", legend: "η = " + a + "°", remark: "Every circle links every other" };

    function trace(fn: (t: number) => Point, n: number) {
      let d = "";
      for (let j = 0; j <= n; j++) d += (j ? "L" : "M") + XY(fn((j * tau) / n));
      return d;
    }
  },

  "lorenz-attractor"({ a, b, phase, viewPoint, projected, mesh, slots, ribbon }) {
    const path = lorenzPath(a);
    const last = Math.max(60, Math.round(((path.length - 1) * b) / 100));
    const at = (i: number) => {
      const p = path[Math.round(i)];
      return viewPoint(p[0], p[1], p[2]);
    };
    const paths = slots();
    projected(at, last, paths, 0, last);
    // A comet runs along the drawn path; at rest it sits at the end.
    const run = (0.913 + phase) % 1,
      tip = Math.round((run < 1e-6 ? 1 : run) * last),
      from = Math.max(0, tip - 320);
    const shapes = [...mesh(paths, white, 0.85), ...ribbon((t) => at(from + (tip - from) * t), Math.max(8, tip - from), 1, 2.2, 1)];
    return {
      shapes,
      caption: "σ = 10 · β = 8/3",
      legend: "ρ = " + a,
      remark: a < 24.74 ? "Settles into one centre" : "Strange attractor",
    };
  },

  "ruled-hyperboloid"({ a, b, detail, viewPoint, projected, mesh, slots, ribbon }) {
    const R = 145,
      h = 140,
      twist = (a * PI) / 180;
    const rule = (theta: number, turn: number) => (t: number) =>
      viewPoint(
        R * ((1 - t) * cos(theta) + t * cos(theta + turn)),
        R * ((1 - t) * sin(theta) + t * sin(theta + turn)),
        -h + 2 * h * t,
      );
    const first = slots(),
      second = slots();
    for (let i = 0; i < b; i++) {
      projected(rule((tau * i) / b, twist), 10, first, 0, 1);
      if (twist) projected(rule((tau * (i + 0.5)) / b, -twist), 10, second, 0, 1);
    }
    for (const z of [-h, h]) projected((t) => viewPoint(R * cos(t), R * sin(t), z), 96, first);
    const waist = R * cos(twist / 2);
    const shapes = [...mesh(second, ice, 0.6), ...mesh(first)];
    if (detail) {
      const top = viewPoint(0, 0, h + 40),
        bottom = viewPoint(0, 0, -h - 40);
      shapes.push(line("M" + XY(top) + "L" + XY(bottom), ice, 0.9, 0.6, "8 5 2 5"));
    }
    shapes.push(...ribbon((t) => viewPoint(waist * cos(t + twist / 2), waist * sin(t + twist / 2), 0), 160));
    return {
      shapes,
      caption: a ? "Doubly ruled" : "Cylinder",
      legend: "waist = " + Math.round(waist) + " of " + R,
      remark: b + " lines each way",
    };
  },

  "helicoid-catenoid"({ a, b, viewPoint, projected, mesh, slots, ribbon }) {
    const alpha = (a * PI) / 180,
      V = b / 100,
      S = 54;
    const at = (u: number, v: number) =>
      viewPoint(
        S * (cos(alpha) * Math.sinh(v) * sin(u) + sin(alpha) * Math.cosh(v) * cos(u)),
        S * (-cos(alpha) * Math.sinh(v) * cos(u) + sin(alpha) * Math.cosh(v) * sin(u)),
        S * (u * cos(alpha) + v * sin(alpha)),
      );
    const paths = slots();
    for (let i = 0; i <= 20; i++) {
      const v = -V + (2 * V * i) / 20;
      projected((u) => at(u, v), 144, paths, -PI, PI);
    }
    for (let i = 0; i <= 56; i++) {
      const u = -PI + (tau * i) / 56;
      projected((v) => at(u, v), 24, paths, -V, V);
    }
    return {
      shapes: [...mesh(paths), ...ribbon((t) => at(t - PI, V), 220)],
      caption: a === 0 ? "Helicoid" : a === 90 ? "Catenoid" : "α = " + a + "°",
      legend: "|v| ≤ " + V.toFixed(2),
      remark: "Bending without stretching",
    };
  },

  "spherical-harmonics"({ a, b, phase, viewPoint, projected }) {
    const l = a,
      m = Math.min(b, l);
    const P = (theta: number) => legendre(l, m, cos(theta));
    let peak = 0;
    for (let i = 0; i <= 96; i++) peak = Math.max(peak, Math.abs(P((PI * i) / 96)));
    // The sphere bulges where Y is positive and dents where it is negative; playing sets it vibrating.
    const R = 158,
      swing = 0.3 * cos(tau * (phase - 0.087)),
      Y = (theta: number, phi: number) => (P(theta) / peak) * cos(m * phi);
    const at = (theta: number, phi: number): [Point, number] => {
      const y = Y(theta, phi) * swing,
        r = R * (1 + y);
      return [viewPoint(r * sin(theta) * cos(phi), r * sin(theta) * sin(phi), r * cos(theta)), y];
    };
    const out = ["", "", ""],
      dent = ["", "", ""];
    const draw = (fn: (t: number) => [Point, number], n: number, from: number, to: number) => {
      let [prev] = fn(from),
        last = "";
      for (let k = 1; k <= n; k++) {
        const t = from + ((to - from) * k) / n,
          [p] = fn(t),
          [, y] = fn(t - (to - from) / n / 2);
        const slot = p[2] < -45 ? 0 : p[2] < 35 ? 1 : 2,
          set = y >= 0 ? out : dent,
          key = (y >= 0 ? "+" : "-") + slot;
        set[slot] += (last === key ? "" : "M" + XY(prev)) + "L" + XY(p);
        last = key;
        prev = p;
      }
    };
    for (let i = 0; i < 36; i++) {
      const phi = (tau * i) / 36;
      draw((t) => at(t, phi), 96, 0, PI);
    }
    for (let i = 1; i < 24; i++) {
      const theta = (PI * i) / 24;
      draw((t) => at(theta, t), 160, 0, tau);
    }
    // The nodal lines, where Y = 0, never move: l − m rings and m great circles through the poles.
    const nodes = ["", "", ""];
    const still = (x: number, y: number, z: number) => viewPoint(R * x, R * y, R * z);
    for (let i = 0; i < 400; i++) {
      let lo = (PI * i) / 400,
        hi = (PI * (i + 1)) / 400;
      if (P(lo) * P(hi) >= 0 || P(hi) === 0) continue;
      for (let k = 0; k < 40; k++) {
        const mid = (lo + hi) / 2;
        if (P(lo) * P(mid) <= 0) hi = mid;
        else lo = mid;
      }
      const theta = (lo + hi) / 2;
      if (theta < 1e-3 || theta > PI - 1e-3) continue;
      projected((t) => still(sin(theta) * cos(t), sin(theta) * sin(t), cos(theta)), 160, nodes);
    }
    for (let i = 0; i < m; i++) {
      const phi = (PI * (i + 0.5)) / m;
      projected((t) => still(sin(t) * cos(phi), sin(t) * sin(phi), cos(t)), 160, nodes);
    }
    const shade = (paths: string[], color: string, fade: number) =>
      paths.map((d, i) => line(d, color, [0.78, 0.92, 1.03][i], [0.25, 0.56, 0.94][i] * fade));
    const nodal = nodes.flatMap((d, i) => [
      line(d, navy, [2.4, 3.2, 4.2][i], [0.3, 0.6, 0.82][i]),
      line(d, green, [1.2, 1.8, 2.6][i], [0.4, 0.72, 1][i]),
    ]);
    return {
      shapes: [...shade(dent, ice, 0.8), ...shade(out, white, 1), ...nodal],
      caption: "Y(" + l + ", " + m + ")",
      legend: "l = " + l + " · m = " + m + (b > l ? " (m ≤ l)" : ""),
      remark: plural(l - m, "nodal ring") + " · " + plural(m, "nodal circle") + " through the poles",
    };
  },

  loxodrome({ a, b, viewPoint, projected, mesh, slots, ribbon }) {
    const R = 175,
      beta = (a * PI) / 180,
      limit = (b * PI) / 180;
    const on = (lat: number, lon: number) => viewPoint(R * cos(lat) * cos(lon), R * cos(lat) * sin(lon), R * sin(lat));
    const paths = slots();
    for (let i = -5; i <= 5; i++) projected((t) => on((i * PI) / 12, t), 96, paths);
    for (let i = 0; i < 12; i++) projected((t) => on(t, (i * PI) / 6), 48, paths, -PI / 2, PI / 2);
    const lon = (lat: number) => Math.tan(beta) * Math.log(Math.tan(PI / 4 + lat / 2));
    const turns = (2 * lon(limit)) / tau;
    const route = (t: number) => {
      const lat = -limit + (2 * limit * t) / tau;
      return on(lat, lon(lat));
    };
    return {
      shapes: [...mesh(paths, ice, 0.85), ...ribbon(route, Math.round(bound(turns * 90, 300, 2600)))],
      caption: "β = " + a + "°",
      legend: turns.toFixed(1) + " turns to ±" + b + "°",
      remark: "Never reaches the pole",
    };
  },

  seashell({ a, b, viewPoint, projected, mesh, slots, ribbon }) {
    const k = a / 100,
      H = (1.8 * b) / 100;
    const shrink = Math.exp(-tau * k);
    const r = ((1 - shrink) / (1 + shrink)) * 1.12;
    const T = Math.log(60) / k;
    const raw = (t: number, s: number) => {
      const g = Math.exp(k * t);
      return [g * (cos(t) + r * cos(s) * cos(t)), g * (sin(t) + r * cos(s) * sin(t)), g * (-H + r * sin(s))];
    };
    const sample: number[][] = [];
    for (let i = 0; i <= 40; i++) for (let j = 0; j < 12; j++) sample.push(raw(-T + (T * i) / 40, (tau * j) / 12));
    const lo = [0, 1, 2].map((q) => Math.min(...sample.map((p) => p[q]))),
      hi = [0, 1, 2].map((q) => Math.max(...sample.map((p) => p[q])));
    const mid = lo.map((v, q) => (v + hi[q]) / 2);
    const scale = 380 / Math.max(...hi.map((v, q) => v - lo[q]));
    const at = (t: number, s: number) => {
      const p = raw(t, s);
      return viewPoint((p[0] - mid[0]) * scale, (p[1] - mid[1]) * scale, (p[2] - mid[2]) * scale);
    };
    const paths = slots();
    const rings = Math.round((T / tau) * 18);
    for (let i = 0; i <= rings; i++) {
      const t = -T + (T * i) / rings;
      projected((s) => at(t, s), 28, paths);
    }
    for (let j = 0; j < 10; j++) projected((t) => at(t, (tau * j) / 10), Math.round((T / tau) * 70), paths, -T, 0);
    return {
      shapes: [...mesh(paths), ...ribbon((t) => at(-T + (T * t) / tau, 0), Math.round((T / tau) * 110))],
      caption: "×" + (1 / shrink).toFixed(1) + " a turn",
      legend: "k = " + k.toFixed(2) + " · h = " + H.toFixed(2),
      remark: b ? "A rising spire" : "A flat coil",
    };
  },
};
