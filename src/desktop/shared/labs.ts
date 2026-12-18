/**
 * The Labs plots: standing-wave nodal lines and Maurer roses, as shapes in a
 * 400 × 400 SVG (./shapes.ts). Astro renders them into the page; the desktop
 * redraws the same elements as the sliders move.
 */
import labs from "../data/labs.json";
import presets from "../data/lab-presets.json";
import type { Shape } from "./shapes";

export const labsData = labs;
export const labPresets = presets as number[][][];
export const labDefaults = (n: number) => labs[n].params.map((p) => p[3] as number);

export interface LabPlot {
  /** Attributes of the <svg>: what it is called, or that it is decoration. */
  svg: Record<string, string>;
  shapes: Shape[];
}

export function plotLab(n: number, args: number[], size = 125): LabPlot {
  let d = "";
  if (n === 0) {
    const [a, b, r] = args,
      m = size,
      step = 340 / m;
    const val: number[] = [];
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= m; i++) {
        const x = (Math.PI * i) / m,
          y = (Math.PI * j) / m;
        val.push(Math.sin(a * x) * Math.sin(b * y) + (r / 100) * Math.sin(b * x) * Math.sin(a * y));
      }
    if (a === b && r === -100)
      return {
        svg: { "aria-label": "Zero displacement" },
        shapes: [
          {
            el: "text",
            a: { fill: "#a5f8ca", x: 200, y: 205, "font-size": 17, "text-anchor": "middle" },
            text: "The modes cancel everywhere",
          },
        ],
      };
    for (let y = 0; y < m; y++)
      for (let x = 0; x < m; x++) {
        const i = y * (m + 1) + x,
          pts = [
            [x, y],
            [x + 1, y],
            [x + 1, y + 1],
            [x, y + 1],
          ],
          v = [val[i], val[i + 1], val[i + m + 2], val[i + m + 1]],
          hits: string[] = [];
        for (let j = 0; j < 4; j++) {
          const k = (j + 1) % 4;
          if (v[j] > 0 === v[k] > 0) continue;
          const f = v[j] / (v[j] - v[k]);
          hits.push(pts[j].map((z, l) => (30 + step * (z + f * (pts[k][l] - z))).toFixed(2)).join(" "));
        }
        if (hits.length === 4 && v.reduce((s, t) => s + t, 0) > 0 === v[0] > 0) hits.unshift(hits.pop()!);
        for (let j = 0; j < hits.length; j += 2) d += "M" + hits[j] + "L" + hits[j + 1];
      }
    d += "M30 30H370V370H30Z";
  } else {
    for (let j = 0; j <= 360; j++) {
      const a = (j * args[1] * Math.PI) / 180,
        r = 174 * Math.sin(a * args[0]);
      d += (j ? "L" : "M") + (200 + r * Math.cos(a)).toFixed(2) + " " + (200 - r * Math.sin(a)).toFixed(2);
    }
  }
  return {
    svg: { "aria-hidden": "true" },
    shapes: [
      {
        el: "path",
        a: {
          fill: "none",
          stroke: n ? "#ffd995" : "#afffc6",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          "stroke-width": n ? 0.85 : 1.7,
          d,
        },
      },
    ],
  };
}

/** A downloaded plot: drawn finer, 1200 px square, on its colored ground. */
export const labDownload = (n: number, args: number[]) => ({
  plot: plotLab(n, args, 200),
  ground: n ? "#462345" : "#14463f",
});
