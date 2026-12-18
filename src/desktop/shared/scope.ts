/**
 * Sound Lab's oscilloscope and the player's waveform, as shapes (./shapes.ts)
 * in an SVG stretched to its box. Astro renders the first frame into the page
 * and the desktop redraws the same elements while a study plays.
 */
import type { Shape } from "./shapes";

const n = (v: number) => Math.round(v * 100) / 100;
const curve = (points: [number, number][], color: string, width: number): Shape => ({
  el: "path",
  a: {
    d: points.map(([x, y], i) => (i ? "L" : "M") + n(x) + " " + n(y)).join(""),
    fill: "none",
    stroke: color,
    "stroke-width": width,
  },
});

export const scopeSize = { width: 1200, height: 372 };

/** Sound Lab's display: two voices as waves, or one against the other (X / Y). */
export function scopeFrame(p: number, q: number, mode: "waves" | "xy", t: number): Shape[] {
  const { width: w, height: h } = scopeSize;
  let grid = "";
  for (let i = 0; i <= 32; i++) grid += `M${n((i * w) / 32)} 0L${n((i * w) / 32)} ${h}`;
  for (let i = 0; i <= 8; i++) grid += `M0 ${n((h * i) / 8)}L${w} ${n((h * i) / 8)}`;
  const shapes: Shape[] = [
    { el: "rect", a: { width: w, height: h, fill: "#232341" } },
    { el: "path", a: { d: grid, fill: "none", stroke: "#414063", "stroke-width": 1 } },
  ];
  if (mode === "xy") {
    const points: [number, number][] = [];
    for (let j = 0; j <= 1000; j++) {
      const a = (j / 1000) * Math.PI * 2;
      points.push([w * (0.5 + 0.39 * Math.sin(q * a)), h * (0.5 + 0.42 * Math.sin(p * a + 0.37))]);
    }
    shapes.push(curve(points, "#a7f6da", 3.4), {
      el: "circle",
      a: {
        cx: n(w * (0.5 + 0.39 * Math.sin(q * t * 0.001))),
        cy: n(h * (0.5 + 0.42 * Math.sin(p * t * 0.001 + 0.37))),
        r: 9,
        fill: "#ffa5c9",
      },
    });
    return shapes;
  }
  [p, q].forEach((f, j) => {
    const points: [number, number][] = [];
    for (let i = 0; i <= 640; i++)
      points.push([(i * w) / 640, h / 2 + h * 0.39 * Math.sin(f * ((i * Math.PI) / 320 - t * 0.00072))]);
    shapes.push(curve(points, ["#a7f6da", "#ffaece"][j], 4));
  });
  return shapes;
}

export const waveSize = { width: 340, height: 50 };

/** The player's small waveform on the desktop. */
export function waveFrame(p: number, q: number, t: number): Shape[] {
  return [
    { el: "rect", a: { width: 340, height: 50, fill: "#24233e" } },
    ...[p, q].map((f, k) => {
      const points: [number, number][] = [];
      for (let x = 0; x <= 340; x++) points.push([x, 25 + 16 * Math.sin(f * (x * 0.01848 - t * 0.001))]);
      return curve(points, ["#affde0", "#ffb4a4"][k], 2.5);
    }),
  ];
}
