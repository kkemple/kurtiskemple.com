import {
  ART_HORIZON,
  ART_W,
  heroCenterX,
  INK,
  PAPER,
  PARALLAX,
  S1,
  S2,
  dissolveDurationS,
  reducedMotion,
  STATE_CROSSING_S2,
} from "./palette";
import {
  bayBridge,
  DN_H,
  DN_W,
  donnerSummit,
  GG_H,
  GG_W,
  goldenGate,
  renoArch,
  renoSkyline,
  RN_H,
  RN_W,
} from "./landmarks";
import {
  billboard,
  cablePole,
  gasSign,
  lampPost,
  milePost,
  oakTree,
  pineTree,
  sign,
  snowPole,
  victorians,
} from "./scenery-props";
import {
  blit,
  disc,
  dither,
  hash,
  mk,
  mixDither,
  outline,
  pxl,
  quantize,
  rect,
  smooth,
  wrap,
  textWidth,
  type PixelCanvas,
  bayer,
} from "./pixel";
import { VIEW_H as VH, VIEW_W as VW } from "./constants";

const HORIZON = ART_HORIZON;

type PropSlot = readonly [string, number] | readonly [string, number, unknown];

function bayer2(x: number, y: number): number {
  return bayer(x, y);
}

function sealWrapEdges(canvas: PixelCanvas): void {
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return;
  const { width: w, height: h } = canvas;
  if (w < 2 || h < 1) return;
  const left = g.getImageData(0, 0, 1, h);
  g.putImageData(left, w - 1, 0);
}

function mixDissolveFrames(
  from: PixelCanvas,
  to: PixelCanvas,
  weight: number,
): PixelCanvas {
  if (reducedMotion()) {
    const [c, g] = mk(from.width, from.height);
    g.drawImage(from, 0, 0);
    g.globalAlpha = Math.max(0, Math.min(1, weight));
    g.drawImage(to, 0, 0);
    g.globalAlpha = 1;
    return c;
  }
  return mixDither(from, to, weight);
}

function sky1(): PixelCanvas {
  const [c, g] = mk();
  const bands: readonly (readonly [number, number, string, string])[] = [
    [0, 16, S1.skyTop, S1.skyTop],
    [16, 24, S1.skyTop, S1.skyHigh],
    [24, 34, S1.skyHigh, S1.skyHigh],
    [34, 42, S1.skyHigh, S1.skyMid],
    [42, 60, S1.skyMid, S1.skyMid],
    [60, 68, S1.skyMid, S1.skyLow],
    [68, 132, S1.skyLow, S1.skyLow],
  ];
  for (const [y0, y1, a, b] of bands) {
    if (a === b) rect(g, 0, y0, ART_W, y1 - y0, a);
    else dither(g, 0, y0, ART_W, y1 - y0, a, b, 0, 1);
  }
  rect(g, 0, 98, ART_W, 8, S1.bayDeep);
  dither(g, 0, 106, ART_W, 4, S1.bayDeep, S1.bay, 0, 1);
  rect(g, 0, 110, ART_W, 4, S1.bay);
  dither(g, 0, 114, ART_W, 4, S1.bay, S1.bayFar, 0, 1);
  rect(g, 0, 118, ART_W, 14, S1.bayFar);
  for (let x = 0; x < ART_W; x += 1) {
    if (hash(x * 0.71) > 0.93) {
      rect(
        g,
        x,
        100 + Math.floor(hash(x) * 22),
        3 + Math.floor(hash(x * 2) * 3),
        1,
        hash(x) > 0.5 ? S1.skyLow : S1.bay,
      );
    }
  }
  sealWrapEdges(c);
  return c;
}

function sun1(): PixelCanvas {
  const [c, g] = mk();
  dither(g, 346, 46, 52, 52, null, PAPER, 0, 0);
  for (let y = -17; y <= 17; y += 1) {
    for (let x = -17; x <= 17; x += 1) {
      const d = Math.sqrt(x * x + y * y);
      if (
        d > 10 &&
        d <= 17 &&
        ((x + 372 + y + 74) & 1) === 0 &&
        ((x + 372) & 1) === 0
      ) {
        pxl(g, 372 + x, 74 + y, S1.skyHigh);
      }
    }
  }
  disc(g, 372, 74, 10, PAPER);
  return c;
}

function clouds1(scroll: number): PixelCanvas {
  const [c, g] = mk();
  const loop = 340;
  const off = wrap(Math.round((scroll * PARALLAX.clouds) / 2), loop);
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * loop - off;
    dither(g, x0 + 30, 34, 120, 5, null, S1.fog, 0, 0.7, "x");
    dither(g, x0 + 80, 44, 90, 3, null, S1.fog, 0.1, 0.8, "x");
    dither(g, x0 + 200, 30, 100, 4, null, S1.fog, 0, 0.6, "x");
    dither(g, x0 + 240, 52, 70, 3, null, S1.fog, 0.1, 0.7, "x");
  }
  sealWrapEdges(c);
  return c;
}

function fog1(scroll: number): { back: PixelCanvas; front: PixelCanvas } {
  const [back, b] = mk();
  const [front, f] = mk();
  const off = wrap(Math.round((scroll * PARALLAX.fog) / 2), ART_W);
  const edge = (x: number, k: number) =>
    2.5 * Math.sin(((x + off) / ART_W) * Math.PI * 2 * k + k) +
    1.5 * Math.sin(((x + off) / ART_W) * Math.PI * 2 * (k + 3));
  for (let x = 0; x < ART_W; x += 1) {
    const top = 86 + edge(x, 2);
    const bot = 111 + edge(x, 3);
    for (let y = Math.floor(top - 6); y < Math.ceil(bot + 6); y += 1) {
      let a = 1;
      if (y < top) a = 1 - (top - y) / 6;
      if (y > bot) a = 1 - (y - bot) / 6;
      if (a > 0 && (a >= 1 || bayer2(x, y) < a)) pxl(b, x, y, S1.fog);
    }
    const ft = 78 + edge(x, 4);
    for (let y = Math.floor(ft - 1); y < ft + 3; y += 1) {
      if (bayer2(x, y) < 0.18 + 0.1 * Math.sin((x + off) / 20)) {
        pxl(f, x, y, S1.fog);
      }
    }
  }
  sealWrapEdges(back);
  sealWrapEdges(front);
  return { back, front };
}

function mid1(scroll: number): PixelCanvas {
  const [c, g] = mk();
  const off = wrap(Math.round((scroll * PARALLAX.mid) / 2), ART_W);
  const top = (px: number, base: number, amp: number) => {
    const u = (wrap(px + off, ART_W) / ART_W) * Math.PI * 2;
    return (
      base -
      amp *
        (0.5 +
          0.28 * Math.sin(u + 0.6) +
          0.18 * Math.sin(u * 3 + 2) +
          0.12 * Math.sin(u * 7 + 1))
    );
  };
  for (let x = 0; x < ART_W; x += 1) {
    const t1 = Math.round(top(x, 120, 8));
    for (let y = t1; y < 132; y += 1) pxl(g, x, y, S1.haze);
    const t2 = Math.round(top(wrap(x + 97, ART_W), 128, 8));
    for (let y = t2; y < 132; y += 1) pxl(g, x, y, S1.hills);
    if (hash(wrap(x, ART_W) * 1.3 + 4) > 0.82) {
      pxl(g, x, t2 + 1, S1.haze);
    }
  }
  sealWrapEdges(c);
  return c;
}

function clearBox(
  canvas: PixelCanvas,
  box: { x0: number; y0: number; x1: number; y1: number },
): void {
  const g = canvas.getContext("2d");
  if (!g) return;
  const w = Math.max(0, box.x1 - box.x0);
  const h = Math.max(0, box.y1 - box.y0);
  if (w < 1 || h < 1) return;
  g.clearRect(box.x0, box.y0, w, h);
}

function props1(
  slots: readonly PropSlot[],
  exclude?: { x0: number; y0: number; x1: number; y1: number },
): PixelCanvas {
  const [c, g] = mk();
  const base = HORIZON;
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    let img: PixelCanvas | undefined;
    if (kind === "bb") img = billboard();
    else if (kind === "lamp") img = lampPost();
    else if (kind === "pole") img = cablePole();
    else if (kind === "vic") img = victorians();
    else if (kind === "sf") img = sign(["SAN", "FRANCISCO"]);
    if (!img) continue;
    const bottom = kind === "vic" ? 10 : 1;
    blit(g, img, x, base - img.height + bottom);
  }
  if (exclude) clearBox(c, exclude);
  sealWrapEdges(c);
  return c;
}

function fg1(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S1.road);
  rect(g, 0, 250, ART_W, 1, INK);
  rect(g, 0, 251, ART_W, 3, S1.fog);
  rect(g, 0, 254, ART_W, 1, INK);
  rect(g, 0, 255, ART_W, 15, S1.road);
  for (let x = 14; x < ART_W; x += 80) {
    rect(g, x, 256, 6, 12, INK);
    rect(g, x + 1, 257, 4, 2, S1.gg);
  }
  sealWrapEdges(c);
  return c;
}

function fg2(scroll: number): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S2.snowShadow);
  rect(g, 0, 250, ART_W, 1, INK);
  for (let x = 0; x < ART_W; x += 1) {
    const h = 3 + Math.round(2 * Math.sin(x / 9) + 1.5 * Math.sin(x / 4.1));
    rect(g, x, 251, 1, h, S2.snow);
  }
  const loop = 160;
  const off = wrap(Math.round((scroll * PARALLAX.fg) / 2), loop);
  for (let x = 24 - off; x < ART_W; x += loop) {
    blit(g, milePost(203 + Math.floor((x + off) / loop)), x, 255);
  }
  sealWrapEdges(c);
  return c;
}

function sky2(p: number): PixelCanvas {
  const w = smooth(0.85, STATE_CROSSING_S2, p);
  const pick = (a: string, b: string) => (w >= 0.5 ? b : a);
  const [c, g] = mk();
  const top = pick(S2.skyTop, S2.duskTop);
  const mid = pick(S2.skyMid, S2.duskMid);
  const low = pick(S2.skyLow, S2.duskLow);
  rect(g, 0, 0, ART_W, 20, top);
  dither(g, 0, 20, ART_W, 8, top, mid, 0, 1);
  rect(g, 0, 28, ART_W, 22, mid);
  dither(g, 0, 50, ART_W, 8, mid, low, 0, 1);
  rect(g, 0, 58, ART_W, 74, low);
  sealWrapEdges(c);
  return c;
}

function sun2(p: number): PixelCanvas {
  const [c, g] = mk();
  const dusk = p >= 0.9;
  if (dusk) {
    disc(g, 90, 112, 14, S2.gold);
    dither(g, 70, 90, 40, 40, null, S2.gold, 0, 0);
  } else {
    for (let y = -14; y <= 14; y += 1) {
      for (let x = -14; x <= 14; x += 1) {
        const d = Math.sqrt(x * x + y * y);
        if (d > 8 && d <= 14 && (x + y + 200) % 2 === 0 && (x + 200) % 2 === 0) {
          pxl(g, 100 + x, 36 + y, S2.snow);
        }
      }
    }
    disc(g, 100, 36, 8, S2.snow);
  }
  return c;
}

function clouds2(scroll: number, p: number): PixelCanvas {
  const [c, g] = mk();
  if (p >= 0.9) return c;
  const loop = 340;
  const off = wrap(Math.round((scroll * PARALLAX.clouds) / 2), loop);
  const cloud = (x0: number, y0: number, w: number) => {
    rect(g, x0 + 4, y0 + 4, w - 8, 3, S2.snow);
    rect(g, x0 + 8, y0, w - 18, 4, S2.snow);
    rect(g, x0, y0 + 6, w, 2, S2.snowShadow);
    rect(g, x0 + 4, y0 + 6, w - 8, 1, S2.snowShadow);
  };
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * loop - off;
    cloud(x0 + 40, 14, 44);
    cloud(x0 + 190, 30, 36);
  }
  sealWrapEdges(c);
  return c;
}

function ridge(
  g: CanvasRenderingContext2D,
  opts: {
    off: number;
    base: number;
    amp: number;
    harm: readonly number[];
    teeth?: number;
    colTop: string;
    colBody: string;
    colEdge?: string;
    seed?: number;
    depth?: number;
  },
): void {
  const {
    off,
    base,
    amp,
    harm,
    teeth,
    colTop,
    colBody,
    colEdge,
    seed = 0,
    depth = 132,
  } = opts;
  for (let x = 0; x < ART_W; x += 1) {
    const u = (wrap(x + off, ART_W) / ART_W) * Math.PI * 2;
    let h = 0.5;
    for (let k = 0; k < harm.length; k += 1) {
      h += harm[k]! * Math.sin(u * (k * 2 + 1) + seed + k);
    }
    let top = base - amp * h;
    if (teeth) {
      const d = Math.abs((wrap(x + off + seed * 3, teeth)) - teeth / 2);
      top -=
        (teeth / 2 - d) * 1.6 +
        (hash(wrap(x + off, ART_W) * 1.9 + seed) > 0.86 ? 4 : 0);
    }
    top = Math.round(top);
    for (let y = top; y < depth; y += 1) {
      g.fillStyle = y < top + 2 ? colTop : colBody;
      g.fillRect(x, y, 1, 1);
    }
    if (colEdge) pxl(g, x, top - 1, colEdge);
  }
}

function foothills(off: number): PixelCanvas {
  const [c, g] = mk();
  ridge(g, {
    off,
    base: 104,
    amp: 22,
    harm: [0.3, 0.12],
    colTop: S2.pineFar,
    colBody: S2.pineFar,
    seed: 1,
  });
  dither(g, 0, 112, ART_W, 10, null, S2.skyLow, 0.5, 0);
  ridge(g, {
    off: off * 1.0 + 140,
    base: 116,
    amp: 20,
    harm: [0.28, 0.14],
    colTop: S2.pine,
    colBody: S2.pine,
    seed: 3,
  });
  for (let x = 6; x < ART_W; x += 23) {
    const hx = wrap(x, ART_W);
    const u = ((hx + off + 140) / ART_W) * Math.PI * 2;
    const top = Math.round(
      116 - 20 * (0.5 + 0.28 * Math.sin(u + 3) + 0.14 * Math.sin(u * 3 + 4)),
    );
    if (hash(hx) > 0.35) {
      rect(g, hx, top + 4, 3, 3, S2.pineDark);
      pxl(g, hx + 1, top + 4, S2.pineFar);
    }
  }
  sealWrapEdges(c);
  return c;
}

function pineRidges(off: number): PixelCanvas {
  const [c, g] = mk();
  ridge(g, {
    off,
    base: 102,
    amp: 20,
    harm: [0.28, 0.14],
    teeth: 7,
    colTop: S2.pineFar,
    colBody: S2.pineFar,
    seed: 2,
  });
  ridge(g, {
    off: off + 70,
    base: 116,
    amp: 20,
    harm: [0.26, 0.14],
    teeth: 9,
    colTop: S2.pine,
    colBody: S2.pine,
    seed: 5,
  });
  ridge(g, {
    off: off * 1.0 + 200,
    base: 126,
    amp: 16,
    harm: [0.24, 0.12],
    teeth: 8,
    colTop: S2.pineDark,
    colBody: S2.pineDark,
    seed: 7,
  });
  sealWrapEdges(c);
  return c;
}

function snowRidges(off: number): PixelCanvas {
  const [c, g] = mk();
  const build = (
    o: number,
    base: number,
    amp: number,
    seed: number,
    snowDepth: number,
  ) => {
    const tops: number[] = [];
    for (let x = 0; x < ART_W; x += 1) {
      const u = (wrap(x + o, ART_W) / ART_W) * Math.PI * 2;
      const h =
        0.5 +
        0.3 * Math.sin(u + seed) +
        0.16 * Math.sin(u * 3 + seed) +
        0.1 * Math.sin(u * 7 + seed);
      tops.push(
        Math.round(
          base - amp * h + (hash(wrap(x + o, ART_W) * 0.9) - 0.5) * 2,
        ),
      );
    }
    for (let x = 0; x < ART_W; x += 1) {
      const top = tops[x]!;
      const slope = tops[Math.min(ART_W - 1, x + 2)]! - tops[Math.max(0, x - 2)]!;
      const lit = slope <= 0;
      const cap =
        Math.max(
          0,
          (snowDepth * (base - top)) / amp / 1.2 - 2 + (hash(x * 0.4 + seed) - 0.5) * 3,
        );
      for (let y = top; y < 132; y += 1) {
        const d = y - top;
        let col: string = lit ? S2.granite : S2.graniteShadow;
        if (d < cap) col = lit ? S2.snow : S2.snowShadow;
        else if (d < cap + 2 && bayer2(x, y) < 0.5) {
          col = lit ? S2.snow : S2.snowShadow;
        }
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
  };
  build(off, 100, 40, 1, 12);
  outline(c, S2.graniteShadow);
  const g2 = c.getContext("2d");
  if (!g2) throw new Error("2d context unavailable");
  const pinesBase = mk();
  ridge(pinesBase[1], {
    off: off + 120,
    base: 116,
    amp: 16,
    harm: [0.22, 0.12],
    teeth: 8,
    colTop: S2.pine,
    colBody: S2.pineDark,
    seed: 4,
  });
  g2.drawImage(pinesBase[0], 0, 0);
  sealWrapEdges(c);
  return c;
}

function duskRidges(off: number): PixelCanvas {
  const [c, g] = mk();
  ridge(g, {
    off,
    base: 104,
    amp: 24,
    harm: [0.28, 0.14],
    teeth: 8,
    colTop: S2.pineDark,
    colBody: S2.pineDark,
    seed: 6,
  });
  ridge(g, {
    off: off + 60,
    base: 120,
    amp: 18,
    harm: [0.24, 0.12],
    teeth: 9,
    colTop: S2.pineDark,
    colBody: INK,
    seed: 8,
  });
  sealWrapEdges(c);
  return c;
}

function mid2(scroll: number, p: number): PixelCanvas {
  const off = wrap(Math.round((scroll * PARALLAX.mid) / 2), ART_W);
  const t1 = smooth(0.225, 0.275, p);
  const t2 = smooth(0.575, 0.625, p);
  const t3 = smooth(0.85, STATE_CROSSING_S2, p);
  let out = foothills(off);
  if (t1 > 0) out = mixDither(out, pineRidges(off), t1);
  if (t2 > 0) out = mixDither(out, snowRidges(off), t2);
  if (t3 > 0) {
    const d = duskRidges(off);
    const [dd, g] = mk();
    g.drawImage(d, 0, 0);
    const sky = renoSkyline(236, 3);
    blit(g, sky, 236, 132 - 60);
    out = mixDither(out, dd, t3);
  }
  sealWrapEdges(out);
  return out;
}

function lake2(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 112, ART_W, 20, S2.lake);
  dither(g, 0, 112, ART_W, 3, S2.pineDark, S2.lake, 0, 1);
  for (let x = 0; x < ART_W; x += 1) {
    if (hash(x * 0.57 + 9) > 0.93) {
      rect(g, x, 117 + Math.floor(hash(x * 3) * 8), 4, 1, S2.skyLow);
    }
  }
  return c;
}

function archCx(p: number): number {
  return 960 + 100 - ((p - 0.8) / 0.18) * 1160;
}

export function goldenGateIdentifyingBox(progress: number): {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
} {
  const cx = Math.round(heroCenterX(360, progress) / 2);
  const x = Math.round(cx - GG_W / 2 - 1);
  const y = HORIZON - GG_H - 1;
  return { x0: x, y0: y, x1: x + GG_W + 2, y1: y + GG_H + 2 };
}

export function renoArchLetterBounds(progress: number): {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
} {
  const cx = Math.round(archCx(progress) / 2);
  const archX = Math.round(cx - RN_W / 2);
  const archY = HORIZON - RN_H;
  const tw = textWidth("RENO");
  const letterX0 = archX + Math.round((RN_W - tw) / 2) - 1;
  return {
    x0: letterX0,
    y0: archY + 15,
    x1: letterX0 + tw + 2,
    y1: archY + 25,
  };
}

function bayBridgeCx(p: number): number {
  return 960 + 120 - ((p - 0.55) / 0.4) * 1200;
}

function hero1(p: number): PixelCanvas {
  const [c, g] = mk();
  if (p >= 0.55) {
    const bb = bayBridge();
    blit(
      g,
      bb,
      Math.round(bayBridgeCx(p) / 2 - bb.width / 2),
      HORIZON - bb.height,
    );
  }
  const cx = heroCenterX(360, p) / 2;
  const img = goldenGateCached();
  blit(g, img, Math.round(cx - GG_W / 2 - 1), HORIZON - GG_H - 1);
  return c;
}

function hero2(p: number): PixelCanvas {
  const [c, g] = mk();
  const donner = p <= 0.9;
  if (donner) {
    const img = donnerCached();
    const cx = heroCenterX(300, p) / 2;
    blit(g, img, Math.round(cx - DN_W / 2), HORIZON - 12 - DN_H + 12);
    if (p >= 0.2 && p <= 0.8) blit(g, lake2(), 0, 0);
  }
  if (p >= 0.8) {
    const img = renoCached();
    const cx = archCx(p) / 2;
    blit(g, img, Math.round(cx - RN_W / 2), HORIZON - RN_H);
  }
  return c;
}

function props2(
  slots: readonly PropSlot[],
  snowy: boolean,
  exclude?: { x0: number; y0: number; x1: number; y1: number },
): PixelCanvas {
  const [c, g] = mk();
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    let img: PixelCanvas | undefined;
    if (kind === "bb") img = billboard();
    else if (kind === "pine") img = pineTree(snowy);
    else if (kind === "oak") img = oakTree();
    else if (kind === "spole") img = snowPole(snowy);
    else if (kind === "gas") img = gasSign();
    else if (kind === "chain") img = sign(["CHAIN", "CONTROL"]);
    else if (kind === "donner") img = sign(["DONNER SUMMIT", "7200 FT"]);
    else if (kind === "nv") img = sign(["WELCOME TO", "NEVADA"], PAPER);
    if (!img) continue;
    blit(
      g,
      img,
      x,
      HORIZON - img.height + (kind === "pine" || kind === "oak" ? 1 : 0),
    );
  }
  if (exclude) clearBox(c, exclude);
  sealWrapEdges(c);
  return c;
}

let ggCache: PixelCanvas | null = null;
let dnCache: PixelCanvas | null = null;
let rnCache: PixelCanvas | null = null;

function goldenGateCached(): PixelCanvas {
  if (!ggCache) ggCache = goldenGate();
  return ggCache;
}
function donnerCached(): PixelCanvas {
  if (!dnCache) dnCache = donnerSummit();
  return dnCache;
}
function renoCached(): PixelCanvas {
  if (!rnCache) rnCache = renoArch();
  return rnCache;
}

export const FRAME_PROPS = {
  s1: [["bb", 8], ["lamp", 300], ["vic", 392], ["pole", 448]] as const,
  s2: {
    p10: [["oak", 20], ["bb", 120], ["oak", 232], ["pine", 330], ["oak", 400]] as const,
    p40: [["pine", 12], ["bb", 90], ["pine", 190], ["pine", 330], ["pine", 440]] as const,
    p50: [["pine", 8], ["bb", 22], ["gas", 380], ["pine", 440]] as const,
    p70: [["pine", 2], ["pine", 168], ["chain", 200], ["bb", 276], ["donner", 366]] as const,
    p85: [["pine", 8], ["chain", 420], ["bb", 400], ["pine", 450], ["donner", 458]] as const,
    p94: [["pine", 150], ["bb", 174], ["nv", 262], ["pine", 452]] as const,
  },
};

function propsForStage2(p: number): readonly PropSlot[] {
  if (p < 0.25) return FRAME_PROPS.s2.p10;
  if (p < 0.55) return FRAME_PROPS.s2.p40;
  if (p < 0.65) return FRAME_PROPS.s2.p50;
  if (p < 0.85) return FRAME_PROPS.s2.p70;
  if (p < STATE_CROSSING_S2) return FRAME_PROPS.s2.p85;
  return FRAME_PROPS.s2.p94;
}

export function propsForStage(
  stageId: number,
  p: number,
  scroll: number,
): readonly PropSlot[] {
  if (stageId === 1) {
    const off = wrap(Math.round((scroll * PARALLAX.props) / 2), ART_W);
    return FRAME_PROPS.s1.map(([kind, x]) => [kind, wrap(x - off, ART_W)] as const);
  }
  const base = propsForStage2(p);
  const off = wrap(Math.round((scroll * PARALLAX.props) / 2), ART_W);
  return base.map((slot) => [slot[0], wrap(slot[1] - off, ART_W)] as const);
}

type FrameCache = {
  key: string;
  canvas: HTMLCanvasElement;
};

let bgFrameCache: FrameCache | null = null;
let fgFrameCache: FrameCache | null = null;

function frameCacheKey(
  stageId: number,
  progress: number,
  scrollX: number,
): string {
  return `${stageId}:${Math.round(progress * 100)}:${quantize(scrollX)}`;
}

function makeViewCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = VW;
  canvas.height = VH;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("2d context unavailable");
  g.imageSmoothingEnabled = false;
  return [canvas, g];
}

function stackArt(layers: readonly PixelCanvas[]): PixelCanvas {
  const [c, g] = mk();
  for (const layer of layers) g.drawImage(layer, 0, 0);
  return c;
}

function skyLayer(stageId: number, p: number, scroll: number): PixelCanvas {
  if (stageId === 1) {
    const fog = fog1(scroll);
    return stackArt([sky1(), sun1(), clouds1(scroll), fog.back]);
  }
  if (stageId === 2) {
    return stackArt([sky2(p), sun2(p), clouds2(scroll, p)]);
  }
  return mk()[0];
}

function midLayer(stageId: number, p: number, scroll: number): PixelCanvas {
  if (stageId === 1) return mid1(scroll);
  if (stageId === 2) return mid2(scroll, p);
  return mk()[0];
}

const WRAP_LAYER_PROGRESS = [0.25, 0.4, 0.6, 0.9] as const;

type WrapLayerName = "sky" | "clouds" | "fog" | "mid" | "fg" | "props";

function edgeColumnMismatchFrac(canvas: PixelCanvas): number {
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("2d context unavailable");
  const { width: w, height: h } = canvas;
  if (w < 2 || h < 1) return 1;
  const left = g.getImageData(0, 0, 1, h).data;
  const right = g.getImageData(w - 1, 0, 1, h).data;
  let edgeBad = 0;
  for (let y = 0; y < h; y += 1) {
    const i = y * 4;
    const dr = Math.abs(left[i]! - right[i]!);
    const dg = Math.abs(left[i + 1]! - right[i + 1]!);
    const db = Math.abs(left[i + 2]! - right[i + 2]!);
    const da = Math.abs(left[i + 3]! - right[i + 3]!);
    if (dr > 8 || dg > 8 || db > 8 || da > 8) edgeBad += 1;
  }
  return edgeBad / h;
}

function scrollCycleMismatchFrac(
  a: PixelCanvas,
  b: PixelCanvas,
): number {
  const ga = a.getContext("2d", { willReadFrequently: true });
  const gb = b.getContext("2d", { willReadFrequently: true });
  if (!ga || !gb) throw new Error("2d context unavailable");
  const ia = ga.getImageData(0, 0, a.width, a.height).data;
  const ib = gb.getImageData(0, 0, b.width, b.height).data;
  let cycleBad = 0;
  const n = Math.min(ia.length, ib.length) / 4;
  for (let p = 0; p < n; p += 1) {
    const i = p * 4;
    if (
      Math.abs(ia[i]! - ib[i]!) > 8 ||
      Math.abs(ia[i + 1]! - ib[i + 1]!) > 8 ||
      Math.abs(ia[i + 2]! - ib[i + 2]!) > 8 ||
      Math.abs(ia[i + 3]! - ib[i + 3]!) > 8
    ) {
      cycleBad += 1;
    }
  }
  return cycleBad / n;
}

function wrappingLayersForStage(stageId: number): readonly WrapLayerName[] {
  if (stageId === 1) return ["sky", "clouds", "fog", "mid", "fg", "props"];
  if (stageId === 2) return ["sky", "clouds", "mid", "fg", "props"];
  return [];
}

function wrappingLayerCanvas(
  stageId: number,
  layer: WrapLayerName,
  progress: number,
  scroll: number,
): PixelCanvas {
  if (stageId === 1) {
    if (layer === "sky") return sky1();
    if (layer === "clouds") return clouds1(scroll);
    if (layer === "fog") return fog1(scroll).back;
    if (layer === "mid") return mid1(scroll);
    if (layer === "fg") return fg1();
    if (layer === "props") {
      return props1(
        propsForStage(1, progress, scroll),
        goldenGateIdentifyingBox(progress),
      );
    }
  }
  if (stageId === 2) {
    if (layer === "sky") return sky2(progress);
    if (layer === "clouds") return clouds2(scroll, progress);
    if (layer === "mid") return mid2(scroll, progress);
    if (layer === "fg") return fg2(scroll);
    if (layer === "props") {
      const exclude =
        progress >= 0.85 && progress <= 0.93
          ? renoArchLetterBounds(progress)
          : undefined;
      return props2(
        propsForStage(2, progress, scroll),
        progress >= 0.6,
        exclude,
      );
    }
  }
  return mk()[0];
}

function wrapLayerScrollPeriod(layer: WrapLayerName): number {
  const parallax =
    layer === "fg"
      ? PARALLAX.fg
      : layer === "props"
        ? PARALLAX.props
        : layer === "mid"
          ? PARALLAX.mid
          : layer === "clouds"
            ? PARALLAX.clouds
            : layer === "fog"
              ? PARALLAX.fog
              : 0;
  if (parallax === 0) return 0;
  return (ART_W * 2) / parallax;
}

export function measureLayerWrapSeam(
  stageId: number,
  layer: WrapLayerName,
  progress: number,
  scroll = 0,
): number {
  let worst = 0;
  const period = wrapLayerScrollPeriod(layer);
  const scrollBases =
    period > 0 ? [scroll, scroll + 17, scroll + 97, scroll + period * 0.35] : [scroll];
  for (const base of scrollBases) {
    const canvas = wrappingLayerCanvas(stageId, layer, progress, base);
    worst = Math.max(worst, edgeColumnMismatchFrac(canvas));
    if (period > 0) {
      const a = wrappingLayerCanvas(stageId, layer, progress, base);
      const b = wrappingLayerCanvas(stageId, layer, progress, base + period);
      worst = Math.max(worst, scrollCycleMismatchFrac(a, b));
    }
  }
  return worst;
}

export function measurePropsWrapOutOfRange(
  stageId: number,
  progress: number,
): number {
  const period = wrapLayerScrollPeriod("props");
  const scrolls = [0, 40, 120, 200, period * 0.25, period * 0.5, period * 0.75, period];
  let worst = 0;
  for (const scroll of scrolls) {
    const slots = propsForStage(stageId, progress, scroll);
    if (slots.length === 0) continue;
    let bad = 0;
    for (const slot of slots) {
      const x = slot[1];
      if (!(x >= 0 && x < ART_W)) bad += 1;
    }
    worst = Math.max(worst, bad / slots.length);
  }
  return worst;
}

export function measureWrapSeamMismatch(
  stageId: number,
  progress?: number,
): number {
  const progressSamples =
    progress === undefined ? WRAP_LAYER_PROGRESS : [progress];
  let worst = 0;
  for (const p of progressSamples) {
    for (const layer of wrappingLayersForStage(stageId)) {
      worst = Math.max(worst, measureLayerWrapSeam(stageId, layer, p, 0));
    }
  }
  return worst;
}

function heroLayer(stageId: number, p: number): PixelCanvas {
  if (stageId === 1) return hero1(p);
  if (stageId === 2) return hero2(p);
  return mk()[0];
}

function propsLayer(stageId: number, p: number, scroll: number): PixelCanvas {
  if (stageId === 1) {
    const fog = fog1(scroll);
    return stackArt([
      fog.front,
      props1(propsForStage(1, p, scroll), goldenGateIdentifyingBox(p)),
    ]);
  }
  if (stageId === 2) {
    const exclude =
      p >= 0.85 && p <= 0.93 ? renoArchLetterBounds(p) : undefined;
    return props2(propsForStage(2, p, scroll), p >= 0.6, exclude);
  }
  return mk()[0];
}

function fgLayer(stageId: number, scroll: number): PixelCanvas {
  if (stageId === 1) return fg1();
  if (stageId === 2) return fg2(scroll);
  return mk()[0];
}

export const DISSOLVE_LAYER_START_S = {
  sky: 0,
  hero: 1,
  mid: 2,
  props: 3,
  road: 4,
} as const;

export function dissolveLayerWeight(dissolveTime: number, layerStartS: number): number {
  if (reducedMotion()) {
    const d = dissolveDurationS();
    return Math.min(1, Math.max(0, dissolveTime / d));
  }
  if (dissolveTime <= layerStartS) return 0;
  if (dissolveTime >= layerStartS + 4) return 1;
  return (dissolveTime - layerStartS) / 4;
}

function mixDissolveLayer(
  fromStageId: number,
  toStageId: number,
  fromProgress: number,
  toProgress: number,
  scroll: number,
  w: number,
  layer: "sky" | "mid" | "hero" | "props",
): PixelCanvas {
  const fromL =
    layer === "sky"
      ? skyLayer(fromStageId, fromProgress, scroll)
      : layer === "mid"
        ? midLayer(fromStageId, fromProgress, scroll)
        : layer === "hero"
          ? heroLayer(fromStageId, fromProgress)
          : propsLayer(fromStageId, fromProgress, scroll);
  const toL =
    layer === "sky"
      ? skyLayer(toStageId, toProgress, scroll)
      : layer === "mid"
        ? midLayer(toStageId, toProgress, scroll)
        : layer === "hero"
          ? heroLayer(toStageId, toProgress)
          : propsLayer(toStageId, toProgress, scroll);
  return mixDissolveFrames(fromL, toL, w);
}

function rasterStageBackground(
  stageId: number,
  progress: number,
  scrollX: number,
): PixelCanvas {
  const [canvas, g] = makeViewCanvas();
  composeStageBackground(g, stageId, progress, quantize(scrollX));
  return canvas;
}

export function drawStageDissolve(
  ctx: CanvasRenderingContext2D,
  fromStageId: number,
  toStageId: number,
  fromProgress: number,
  toProgress: number,
  dissolveTime: number,
  scrollX: number,
): void {
  const scroll = quantize(scrollX);
  const pixelStage = (id: number) => id === 1 || id === 2;
  if (!pixelStage(fromStageId) || !pixelStage(toStageId)) {
    const w = dissolveLayerWeight(dissolveTime, DISSOLVE_LAYER_START_S.sky);
    const fromCanvas = pixelStage(fromStageId)
      ? rasterStageBackground(fromStageId, fromProgress, scrollX)
      : mk(VW, VH)[0];
    const toCanvas = pixelStage(toStageId)
      ? rasterStageBackground(toStageId, toProgress, scrollX)
      : mk(VW, VH)[0];
    const mixed = mixDissolveFrames(fromCanvas, toCanvas, w);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mixed, 0, 0);
    return;
  }
  const wSky = dissolveLayerWeight(dissolveTime, DISSOLVE_LAYER_START_S.sky);
  const wHero = dissolveLayerWeight(dissolveTime, DISSOLVE_LAYER_START_S.hero);
  const wMid = dissolveLayerWeight(dissolveTime, DISSOLVE_LAYER_START_S.mid);
  const wProps = dissolveLayerWeight(dissolveTime, DISSOLVE_LAYER_START_S.props);
  const [canvas, g] = makeViewCanvas();
  g.drawImage(
    mixDissolveLayer(
      fromStageId,
      toStageId,
      fromProgress,
      toProgress,
      scroll,
      wSky,
      "sky",
    ),
    0,
    0,
    VW,
    VH,
  );
  g.drawImage(
    mixDissolveLayer(
      fromStageId,
      toStageId,
      fromProgress,
      toProgress,
      scroll,
      wMid,
      "mid",
    ),
    0,
    0,
    VW,
    VH,
  );
  g.drawImage(
    mixDissolveLayer(
      fromStageId,
      toStageId,
      fromProgress,
      toProgress,
      scroll,
      wHero,
      "hero",
    ),
    0,
    0,
    VW,
    VH,
  );
  g.drawImage(
    mixDissolveLayer(
      fromStageId,
      toStageId,
      fromProgress,
      toProgress,
      scroll,
      wProps,
      "props",
    ),
    0,
    0,
    VW,
    VH,
  );
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, 0, 0);
}

export function drawDissolveForegroundStrip(
  ctx: CanvasRenderingContext2D,
  fromStageId: number,
  toStageId: number,
  scrollX: number,
  dissolveTime: number,
): void {
  const scroll = quantize(scrollX);
  const pixelStage = (id: number) => id === 1 || id === 2;
  if (!pixelStage(fromStageId) && !pixelStage(toStageId)) return;
  const w = dissolveLayerWeight(dissolveTime, DISSOLVE_LAYER_START_S.road);
  if (!pixelStage(fromStageId) || !pixelStage(toStageId)) {
    const fromFg = pixelStage(fromStageId) ? fgLayer(fromStageId, scroll) : mk()[0];
    const toFg = pixelStage(toStageId) ? fgLayer(toStageId, scroll) : mk()[0];
    const mixed = mixDissolveFrames(fromFg, toFg, w);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mixed, 0, 0, VW, VH);
    return;
  }
  const mixed = mixDissolveFrames(
    fgLayer(fromStageId, scroll),
    fgLayer(toStageId, scroll),
    w,
  );
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(mixed, 0, 0, VW, VH);
}

function composeStageBackground(
  g: CanvasRenderingContext2D,
  stageId: number,
  progress: number,
  scroll: number,
): void {
  if (stageId === 1) {
    const fog = fog1(scroll);
    const layers = [
      sky1(),
      sun1(),
      clouds1(scroll),
      mid1(scroll),
      fog.back,
      hero1(progress),
      fog.front,
      props1(
        propsForStage(1, progress, scroll),
        goldenGateIdentifyingBox(progress),
      ),
    ];
    for (const layer of layers) g.drawImage(layer, 0, 0, VW, VH);
    return;
  }
  if (stageId === 2) {
    const renoExclude =
      progress >= 0.85 && progress <= 0.93
        ? renoArchLetterBounds(progress)
        : undefined;
    const layers = [
      sky2(progress),
      sun2(progress),
      clouds2(scroll, progress),
      mid2(scroll, progress),
      hero2(progress),
      props2(
        propsForStage(2, progress, scroll),
        progress >= 0.6,
        renoExclude,
      ),
    ];
    for (const layer of layers) g.drawImage(layer, 0, 0, VW, VH);
  }
}

function composeForegroundStrip(
  g: CanvasRenderingContext2D,
  stageId: number,
  scroll: number,
): void {
  if (stageId === 1) {
    g.drawImage(fg1(), 0, 0, VW, VH);
    return;
  }
  if (stageId === 2) {
    g.drawImage(fg2(scroll), 0, 0, VW, VH);
  }
}

export function drawStageBackground(
  ctx: CanvasRenderingContext2D,
  stageId: number,
  progress: number,
  scrollX: number,
): void {
  if (stageId !== 1 && stageId !== 2) return;
  const scroll = quantize(scrollX);
  const key = frameCacheKey(stageId, progress, scrollX);
  ctx.imageSmoothingEnabled = false;
  if (bgFrameCache !== null && bgFrameCache.key === key) {
    ctx.drawImage(bgFrameCache.canvas, 0, 0);
    return;
  }
  const [canvas, g] = makeViewCanvas();
  composeStageBackground(g, stageId, progress, scroll);
  bgFrameCache = { key, canvas };
  ctx.drawImage(canvas, 0, 0);
}

export function drawForegroundStrip(
  ctx: CanvasRenderingContext2D,
  stageId: number,
  scrollX: number,
  progress = 0,
): void {
  if (stageId !== 1 && stageId !== 2) return;
  const scroll = quantize(scrollX);
  const key = frameCacheKey(stageId, progress, scrollX);
  ctx.imageSmoothingEnabled = false;
  if (fgFrameCache !== null && fgFrameCache.key === key) {
    ctx.drawImage(fgFrameCache.canvas, 0, 0);
    return;
  }
  const [canvas, g] = makeViewCanvas();
  composeForegroundStrip(g, stageId, scroll);
  fgFrameCache = { key, canvas };
  ctx.drawImage(canvas, 0, 0);
}
