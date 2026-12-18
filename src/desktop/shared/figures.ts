/**
 * The Science figures: torus knots, Lissajous curves and the Möbius strip,
 * projected to SVG. Astro draws each figure's first view at build time with
 * these functions, and the desktop redraws with the same functions as it
 * rotates or a slider moves.
 */
import plates from "../data/science.json";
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
export const figureNumbers = ["01", "03", "04"];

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
    yaw: [0.45, 0.35, -0.74][n],
    pitch: [0.66, 0.44, 0.62][n],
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
  const mesh = (paths: string[]) => paths.map((d, i) => line(d, white, [0.78, 0.92, 1.03][i], [0.25, 0.56, 0.94][i]));
  function ribbon(fn: (t: number) => Point, n: number, limit = tau, width = 2.75) {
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
    const tip = fn((phase % 1) * limit);
    out.push(dot(tip, 6, navy), dot(tip, 4.8), dot(tip, 2, white));
    return out;
  }

  const d: Shape[] = detail ? [...guides] : [];
  let legend = "",
    remark = "",
    caption = "";
  const meshLines = ["", "", ""];
  const [a, b] = params;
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

/** A slider's reading: a label for the first control when the plate names its values. */
export function paramLabel(plate: number, index: number, value: number) {
  const labels = (plates[plate] as { labels?: string[] }).labels;
  return labels && !index ? labels[value] : String(value) + (plate === 1 && index ? "°" : "");
}
