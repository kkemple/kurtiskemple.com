/**
 * Builds the desktop into each page at build time.
 *
 * app.js runs here, in happy-dom, at the page's address: it lays out the
 * desktop and opens the view for that address, and the page ships the
 * result as its <main>. In the browser app.js adopts that markup instead of
 * building it again, so the first paint is already the finished desktop.
 *
 * Canvases have no pixels in happy-dom, so the 2D calls the live displays
 * make (lines, arcs, filled rectangles) are recorded as SVG and shipped as
 * the canvas's background: its first frame, until app.js draws over it.
 */
import { Window } from "happy-dom";
import appSource from "./app.js?raw";
import desktopCss from "./desktop.css?raw";
import { sourceScript } from "./source";

/** Records a canvas's 2D drawing as SVG. */
class Frame {
  fillStyle = "#000";
  strokeStyle = "#000";
  lineWidth = 1;
  private shapes: string[] = [];
  private path = "";
  constructor(private canvas: { width: number; height: number }) {}
  private n = (v: number) => String(Math.round(v * 100) / 100);
  fillRect(x: number, y: number, w: number, h: number) {
    if (x <= 0 && y <= 0 && x + w >= this.canvas.width && y + h >= this.canvas.height) this.shapes = [];
    this.shapes.push(
      `<rect x="${this.n(x)}" y="${this.n(y)}" width="${this.n(w)}" height="${this.n(h)}" fill="${this.fillStyle}"/>`,
    );
  }
  beginPath() {
    this.path = "";
  }
  moveTo(x: number, y: number) {
    this.path += `M${this.n(x)} ${this.n(y)}`;
  }
  lineTo(x: number, y: number) {
    this.path += `${this.path ? "L" : "M"}${this.n(x)} ${this.n(y)}`;
  }
  arc(x: number, y: number, r: number, start: number, end: number) {
    if (Math.abs(end - start) < Math.PI * 2 - 1e-9) throw new Error("Only full circles are recorded");
    this.path += `M${this.n(x - r)} ${this.n(y)}a${this.n(r)} ${this.n(r)} 0 1 0 ${this.n(2 * r)} 0a${this.n(r)} ${this.n(r)} 0 1 0 ${this.n(-2 * r)} 0`;
  }
  stroke() {
    if (this.path)
      this.shapes.push(
        `<path d="${this.path}" fill="none" stroke="${this.strokeStyle}" stroke-width="${this.lineWidth}" stroke-linejoin="miter" stroke-linecap="butt"/>`,
      );
  }
  fill() {
    if (this.path) this.shapes.push(`<path d="${this.path}" fill="${this.fillStyle}"/>`);
  }
  get drawn() {
    return this.shapes.length > 0;
  }
  svg() {
    const { width, height } = this.canvas;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${this.shapes.join("")}</svg>`;
  }
}

const unsupported = (name: string) => () => {
  throw new Error(`Prerender: canvas ${name} is not recorded`);
};

/**
 * The desktop's <main> markup for an address. `content` is placed in <main>
 * before app.js runs: an essay page passes its body there, which the reader
 * shows.
 */
export async function prerenderDesktop(path: string, content = ""): Promise<string> {
  const window = new Window({
    url: new URL(path, "https://kurtiskemple.com").href,
    width: 1440,
    height: 900,
    settings: {
      disableJavaScriptFileLoading: true,
      disableCSSFileLoading: true,
      disableIframePageLoading: true,
      navigation: { disableMainFrameNavigation: true, disableChildFrameNavigation: true },
    },
  });
  const errors: string[] = [];
  try {
    const document = window.document;
    document.write(
      `<!doctype html><html><head><style>${desktopCss}</style></head><body><main>${content}</main><dialog></dialog><div role="status" id="status"></div></body></html>`,
    );
    window.addEventListener("error", (e) => {
      const event = e as unknown as { error?: unknown; message?: string };
      errors.push(String(event.error ?? event.message));
    });
    const frames = new Map<object, Frame>();
    const Canvas = window.HTMLCanvasElement.prototype as unknown as { getContext: (kind: string) => unknown };
    Canvas.getContext = function (this: { width: number; height: number }, kind: string) {
      if (kind !== "2d") return null;
      let frame = frames.get(this);
      if (!frame) frames.set(this, (frame = new Frame(this)));
      return new Proxy(frame, {
        get: (target, key) =>
          key in target ? Reflect.get(target, key, target) : unsupported(String(key)),
      });
    };
    // Nothing animates and nothing loads while the page is built.
    Object.assign(window, {
      requestAnimationFrame: () => 0,
      cancelAnimationFrame: () => {},
      fetch: () => new Promise(() => {}),
    });
    window.eval(await sourceScript());
    window.eval(appSource);
    if (errors.length) throw new Error(errors.join("\n"));
    for (const [canvas, frame] of frames) {
      if (!frame.drawn) continue;
      const el = canvas as unknown as Element;
      el.setAttribute("data-frame", "");
      el.setAttribute(
        "style",
        `background-image:url("data:image/svg+xml,${encodeURIComponent(frame.svg())}")`,
      );
    }
    const main = document.querySelector("main")!;
    // Form controls keep their state in properties; the page needs it in markup.
    for (const select of main.querySelectorAll("select"))
      for (const option of select.querySelectorAll("option")) option.toggleAttribute("selected", option.selected);
    for (const input of main.querySelectorAll("input")) {
      if (input.type === "checkbox" || input.type === "radio") input.toggleAttribute("checked", input.checked);
      else input.setAttribute("value", input.value);
    }
    // The clock shows the visitor's time; the page fills it in before it paints.
    for (const time of main.querySelectorAll(".top time")) time.innerHTML = "";
    return main.innerHTML;
  } catch (error) {
    throw new Error(`Prerendering the desktop at ${path} failed: ${(error as Error).message}`);
  } finally {
    await window.happyDOM.abort();
    window.close();
  }
}
