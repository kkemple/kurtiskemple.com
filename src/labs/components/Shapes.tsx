/** A drawing from src/desktop/shared/shapes.ts, as React SVG elements. */
import type { Shape } from "../../desktop/shared/shapes";

// stroke-width becomes strokeWidth; aria- and data- attributes keep their dashes.
const props = (a: Shape["a"]) =>
  Object.fromEntries(Object.entries(a).map(([k, v]) => [/^(aria|data)-/.test(k) ? k : k.replace(/-(\w)/g, (_, c: string) => c.toUpperCase()), v]));

export function Shapes({ shapes }: { shapes: Shape[] }) {
  return shapes.map((s, i) => {
    const Tag = s.el;
    return Tag === "text" ? <text key={i} {...props(s.a)}>{s.text}</text> : <Tag key={i} {...props(s.a)} />;
  });
}
