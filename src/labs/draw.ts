/** Small drawing helpers the live experiments share. */
export type Pen = CanvasRenderingContext2D;

export const tau = Math.PI * 2;
export const wrap = (n: number) => n - Math.floor(n);
export const clamp = (n: number) => Math.max(0, Math.min(n, 1));

/** A seeded generator, so a print comes out the same every time. */
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function dot(ctx: Pen, x: number, y: number, size: number, ink: string) {
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, tau);
  ctx.fill();
}

export function glow(ctx: Pen, x: number, y: number, radius: number, color: string) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, color);
  light.addColorStop(0.29, color + "66");
  light.addColorStop(1, color + "00");
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** Download a file the page made: a data or blob URL, under a name. */
export function download(href: string, name: string) {
  const file = document.createElement("a");
  file.download = name;
  file.href = href;
  file.click();
  if (href.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(href), 4000);
}
