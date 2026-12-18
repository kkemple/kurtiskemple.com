/**
 * The wallpaper, painted once at build time.
 *
 * wallpaper.js holds the scene: drawScene() paints it with fillRect and
 * vertical linear gradients only. Here it runs against a small raster that
 * implements exactly those calls, so the build writes the same pixels a
 * browser canvas would, as images the page shows with CSS before any script
 * runs. The scene is laid out for the viewport's shape, so each time of day
 * is painted for a range of shapes and CSS picks the nearest.
 */
import { createHash } from "node:crypto";
import sharp from "sharp";
import sceneSource from "./wallpaper.js?raw";
import themes from "./data/themes.json";

type Theme = (typeof themes)[number];
type Gradient = { kind: "gradient"; y0: number; y1: number; stops: [number, RGBA][] };
type RGBA = [number, number, number, number];

/** Viewport shapes (width ÷ height), widest first. */
export const shapes = [2.4, 2, 1.78, 1.6, 1.42, 1.25, 1, 0.75, 0.6, 0.5, 0.42] as const;
export const themeNames = ["sunset", "daylight", "after-dark"] as const;

function color(hex: string): RGBA {
  let h = hex.replace("#", "");
  if (h.length <= 4) h = [...h].map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) throw new Error("Wallpaper color not understood: " + hex);
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
}

/** The 2D context calls drawScene makes, painting into an RGBA buffer. */
class Raster {
  readonly data: Uint8ClampedArray;
  fillStyle: string | Gradient = "#000";
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8ClampedArray(width * height * 4);
  }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number) {
    if (x0 !== x1) throw new Error("Wallpaper gradients are vertical");
    const g: Gradient = { kind: "gradient", y0, y1, stops: [] };
    return Object.assign(g, {
      addColorStop: (offset: number, c: string) => void g.stops.push([offset, color(c)]),
    });
  }
  private at(y: number): RGBA {
    const style = this.fillStyle;
    if (typeof style === "string") return color(style);
    const { y0, y1, stops } = style;
    const t = Math.min(1, Math.max(0, (y + 0.5 - y0) / (y1 - y0)));
    let i = 1;
    while (i < stops.length - 1 && stops[i][0] < t) i++;
    const [o0, a] = stops[i - 1],
      [o1, b] = stops[i];
    const k = o1 === o0 ? 1 : Math.min(1, Math.max(0, (t - o0) / (o1 - o0)));
    return [0, 1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * k) as RGBA;
  }
  fillRect(x: number, y: number, w: number, h: number) {
    const left = Math.max(0, x),
      right = Math.min(this.width, x + w),
      top = Math.max(0, y),
      bottom = Math.min(this.height, y + h);
    for (let row = top; row < bottom; row++) {
      const [r, g, b, a] = this.at(row);
      for (let col = left; col < right; col++) {
        const p = (row * this.width + col) * 4,
          d = this.data;
        d[p] = r * a + d[p] * (1 - a);
        d[p + 1] = g * a + d[p + 1] * (1 - a);
        d[p + 2] = b * a + d[p + 2] * (1 - a);
        d[p + 3] = 255;
      }
    }
  }
}

type Scene = (cv: { width: number; height: number; getContext(): Raster }, mode: number, w: number, h: number) => void;
const drawScene = new Function("SOURCE", sceneSource + "\nreturn drawScene;")({ themes }) as Scene;

/** Paints one time of day for one viewport shape, as drawScene sizes it. */
export function paint(mode: number, shape: number) {
  // drawScene paints at half the viewport width, between 420 and 960 pixels.
  const viewW = shape >= 1 ? 1440 : 390,
    viewH = Math.round(viewW / shape);
  let raster: Raster | undefined;
  const cv = {
    width: 0,
    height: 0,
    getContext() {
      return (raster ??= new Raster(cv.width, cv.height));
    },
  };
  drawScene(cv, mode, viewW, viewH);
  if (!raster) throw new Error("drawScene painted nothing");
  return raster;
}

export const fileName = (mode: number, shape: number) => `${themeNames[mode]}-${String(shape).replace(".", "_")}.png`;

export async function encode(mode: number, shape: number) {
  const r = paint(mode, shape);
  return sharp(Buffer.from(r.data.buffer), { raw: { width: r.width, height: r.height, channels: 4 } })
    .removeAlpha()
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
}

export const version = createHash("sha256")
  .update(sceneSource + JSON.stringify(themes))
  .digest("hex")
  .slice(0, 10);

/**
 * CSS that shows the wallpaper for the theme on <html data-sky> and the
 * viewport's shape. Each shape covers the viewports nearest to it.
 */
export function wallpaperCss(selector: string) {
  const url = (mode: number, shape: number) => `url(/wallpaper/${fileName(mode, shape)}?v=${version})`;
  // Equal specificity throughout, so the viewport's shape decides between rules.
  const sky = [':where(:root:not([data-sky="1"],[data-sky="2"]))', ':where(:root[data-sky="1"])', ':where(:root[data-sky="2"])'];
  const rules: string[] = [];
  shapes.forEach((shape, i) => {
    // Viewports at least as wide as the midpoint to the next narrower shape.
    const next = shapes[i + 1];
    const min = next ? Math.sqrt(shape * next) : 0;
    const query = min ? `@media (min-aspect-ratio: ${Math.round(min * 1000)}/1000)` : "";
    const body = themeNames
      .map((_, mode) => `${sky[mode]} ${selector}{background-image:${url(mode, shape)}}`)
      .join("");
    // Later rules win, so the widest shapes come last.
    rules.unshift(query ? `${query}{${body}}` : body);
  });
  return (
    `${selector}{background-color:${themes[0].sky[0]};background-size:100% 100%;background-repeat:no-repeat;image-rendering:pixelated}` +
    rules.join("")
  );
}

export type { Theme };
