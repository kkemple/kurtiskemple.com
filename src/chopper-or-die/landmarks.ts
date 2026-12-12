import { INK, S1, S2, WHITE, YELLOW } from "./palette";
import {
  hash,
  line,
  mk,
  outline,
  pxl,
  rect,
  text,
  textWidth,
  type PixelCanvas,
  bayer,
} from "./pixel";

export const GG_W = 180;
export const GG_H = 75;

export function goldenGate(): PixelCanvas {
  const [solid, g] = mk(GG_W + 2, GG_H + 2);
  g.translate(1, 1);
  const towerX = [31, 149];
  const deckY = 51;
  for (const tx of towerX) {
    const legs = [tx - 8, tx + 4];
    for (const lx of legs) {
      rect(g, lx, 3, 4, GG_H - 3, S1.gg);
      rect(g, lx, 3, 1, GG_H - 3, S1.ggLight);
      rect(g, lx + 3, 3, 1, GG_H - 3, S1.ggShadow);
    }
    rect(g, tx - 10, 0, 20, 4, S1.gg);
    rect(g, tx - 10, 0, 20, 1, S1.gg);
    rect(g, tx - 10, 3, 20, 1, S1.ggShadow);
    for (const by of [10, 22, 35, 46, 62]) {
      rect(g, tx - 4, by, 8, 3, S1.gg);
      rect(g, tx - 4, by, 8, 1, S1.ggLight);
      rect(g, tx - 4, by + 2, 8, 1, S1.ggShadow);
    }
    const braceRows = [
      [13, 22],
      [25, 35],
      [38, 46],
      [49, 62],
    ];
    for (const pair of braceRows) {
      const a = pair[0]!;
      const b = pair[1]!;
      if (b - a < 4) continue;
      line(g, tx - 4, a, tx + 3, b - 1, S1.ggShadow);
      line(g, tx + 3, a, tx - 4, b - 1, S1.ggShadow);
    }
    rect(g, tx - 11, GG_H - 5, 22, 5, S1.ggShadow);
    rect(g, tx - 11, GG_H - 5, 22, 1, S1.gg);
  }
  rect(g, 0, deckY, GG_W, 3, S1.gg);
  rect(g, 0, deckY + 3, GG_W, 1, S1.ggShadow);
  for (let x = 0; x < GG_W; x += 6) {
    line(g, x, deckY + 4, x + 3, deckY + 8, S1.gg);
    line(g, x + 3, deckY + 8, x + 6, deckY + 4, S1.gg);
  }
  rect(g, 0, deckY + 9, GG_W, 1, S1.ggShadow);
  rect(g, 0, deckY + 4, 7, 14, S1.ggShadow);
  rect(g, 0, deckY + 4, 7, 1, S1.gg);
  rect(g, GG_W - 7, deckY + 4, 7, 14, S1.ggShadow);
  rect(g, GG_W - 7, deckY + 4, 7, 1, S1.gg);
  outline(solid, S1.ggShadow);

  const [res, r] = mk(GG_W + 2, GG_H + 2);
  r.drawImage(solid, 0, 0);
  const cable = (x: number, cy: number) => {
    rect(r, x + 1, cy + 1, 1, 2, S1.gg);
    pxl(r, x + 1, cy, S1.gg);
  };
  const hanger = (x: number, cy: number) =>
    line(r, x + 1, cy + 3, x + 1, deckY, S1.gg);
  const topY = 4;
  const sag = deckY - 5;
  for (let x = towerX[0]!; x <= towerX[1]!; x += 1) {
    const u = (x - 90) / 59;
    const cy = Math.round(sag - (sag - topY) * u * u);
    cable(x, cy);
    if ((x - towerX[0]!) % 5 === 0) hanger(x, cy);
  }
  for (const trip of [
    [0, towerX[0]!, 1],
    [towerX[1]!, GG_W - 1, -1],
  ] as const) {
    const a = trip[0];
    const b = trip[1];
    const dir = trip[2];
    for (let x = a; x <= b; x += 1) {
      const t = dir === 1 ? (b - x) / (b - a) : (x - a) / (b - a);
      const cy = Math.round(
        topY + (deckY - 3 - topY) * (1 - t) + 4 * t * (1 - t),
      );
      cable(x, cy);
      if ((x - a) % 5 === 0) hanger(x, cy);
    }
  }
  return res;
}

export function bayBridge(): PixelCanvas {
  const W = 120;
  const H = 45;
  const [c, g] = mk(W + 2, H + 2);
  g.translate(1, 1);
  const hi = S1.bayFar;
  const mid = S1.bay;
  const dk = S1.bayDeep;
  rect(g, 0, 34, W, 3, mid);
  rect(g, 0, 34, W, 1, hi);
  for (let x = 0; x < W; x += 4) {
    line(g, x, 37, x + 2, 40, dk);
    line(g, x + 2, 40, x + 4, 37, dk);
  }
  rect(g, 0, 40, W, 1, dk);
  for (const tx of [14, 54]) {
    rect(g, tx - 2, 6, 5, 28, mid);
    rect(g, tx - 2, 6, 1, 28, hi);
    rect(g, tx + 2, 6, 1, 28, dk);
    for (const by of [10, 18, 26]) rect(g, tx - 2, by, 5, 1, dk);
    rect(g, tx - 3, 4, 7, 3, dk);
  }
  const catenary = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    sagAmt: number,
  ) => {
    for (let x = x0; x <= x1; x += 1) {
      const t = (x - x0) / (x1 - x0);
      const y = y0 + (y1 - y0) * t + sagAmt * 4 * t * (1 - t);
      pxl(g, x, y, hi);
      pxl(g, x, y + 1, mid);
      if ((x - x0) % 4 === 0) line(g, x, y + 2, x, 33, dk);
    }
  };
  catenary(14, 54, 6, 6, 21);
  catenary(0, 14, 30, 6, 2);
  catenary(54, 72, 6, 30, 2);
  rect(g, 70, 18, 8, 16, dk);
  rect(g, 70, 18, 8, 1, mid);
  const peak = 10;
  for (let x = 78; x <= 118; x += 1) {
    const u = x <= 98 ? (x - 78) / 20 : (118 - x) / 20;
    const y = 33 - (33 - peak) * u;
    rect(g, x, y, 1, 2, mid);
    pxl(g, x, y, hi);
    if ((x - 78) % 4 === 0) line(g, x, y + 2, x, 33, dk);
    if ((x - 78) % 8 === 0 && x < 118) {
      line(g, x, 33, Math.min(118, x + 4), y + (x < 98 ? -3 : 3), dk);
    }
  }
  for (const px of [14, 54, 74, 98, 116]) rect(g, px - 1, 41, 3, 4, dk);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return outline(c, dk);
}

function lerpTable(tbl: readonly (readonly [number, number])[], x: number): number {
  for (let i = 0; i + 1 < tbl.length; i += 1) {
    const a = tbl[i]!;
    const b = tbl[i + 1]!;
    const [x0, y0] = a;
    const [x1, y1] = b;
    if (x >= x0 && x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return 0;
}

export const DN_W = 150;
export const DN_H = 60;
const DN_PROFILE: readonly (readonly [number, number])[] = [
  [0, 4],
  [14, 16],
  [28, 36],
  [42, 58],
  [50, 50],
  [56, 52],
  [66, 38],
  [76, 30],
  [86, 34],
  [96, 46],
  [108, 50],
  [116, 42],
  [128, 26],
  [140, 12],
  [149, 4],
];

export function donnerSummit(): PixelCanvas {
  const [c, g] = mk(DN_W, DN_H);
  const h: number[] = [];
  for (let x = 0; x < DN_W; x += 1) {
    h.push(Math.round(lerpTable(DN_PROFILE, x) + (hash(x * 1.7) - 0.5) * 2.2));
  }
  for (let x = 0; x < DN_W; x += 1) {
    const top = DN_H - h[x]!;
    const slope = h[Math.min(DN_W - 1, x + 2)]! - h[Math.max(0, x - 2)]!;
    const lit = slope >= 0;
    const capDepth = Math.max(
      0,
      (h[x]! - 20) * 0.62 + (hash(x * 0.37) - 0.5) * 5,
    );
    for (let y = top; y < DN_H; y += 1) {
      const d = y - top;
      let col: string = lit ? S2.granite : S2.graniteShadow;
      if (d < capDepth - 1) col = lit ? S2.snow : S2.snowShadow;
      else if (d < capDepth + 1 && bayer(x, y) < 0.5) {
        col = lit ? S2.snow : S2.snowShadow;
      }
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
    if (hash(x * 3.3 + 1) > 0.78 && h[x]! > 26) {
      const y0 = top + Math.round(capDepth);
      const len = 5 + Math.floor(hash(x) * 8);
      for (let y = y0; y < Math.min(DN_H - 14, y0 + len); y += 1) {
        pxl(g, x, y, S2.graniteShadow);
      }
    }
  }
  const treeTop = (x: number, base: number, ph: number) => {
    const d = Math.abs(((x + ph) % 7) - 3);
    return base - (3 - d) * 2 - (hash(x * 2.1 + ph) > 0.8 ? 4 : 0);
  };
  for (let x = 0; x < DN_W; x += 1) {
    const base = DN_H - 20;
    const t = Math.min(treeTop(x, base, 0), DN_H - 4);
    for (let y = t; y < DN_H; y += 1) {
      g.fillStyle = y < t + 2 ? S2.pineFar : S2.pineDark;
      g.fillRect(x, y, 1, 1);
    }
    const t2 = treeTop(x, DN_H - 12, 3);
    for (let y = t2; y < DN_H; y += 1) {
      g.fillStyle = y < t2 + 2 ? S2.pine : S2.pineDark;
      g.fillRect(x, y, 1, 1);
    }
  }
  return outline(c, S2.graniteShadow);
}

export const RN_W = 100;
export const RN_H = 55;

export function renoArch(): PixelCanvas {
  const [c, g] = mk(RN_W, RN_H);
  const edge = S2.neon;
  const panel = S2.duskTop;
  const cx = RN_W / 2;
  const topPts: number[] = [];
  for (let x = 0; x < RN_W; x += 1) {
    const u = (x - cx + 0.5) / (RN_W / 2);
    topPts.push(Math.round(6 + 14 * u * u));
  }
  for (let x = 0; x < RN_W; x += 1) {
    const top = topPts[x]!;
    for (let y = top; y < 32; y += 1) {
      g.fillStyle = panel;
      g.fillRect(x, y, 1, 1);
    }
    g.fillStyle = edge;
    g.fillRect(x, top, 1, 2);
    g.fillRect(x, 31, 1, 1);
  }
  rect(g, 0, topPts[0]!, 2, 32 - topPts[0]!, edge);
  rect(g, RN_W - 2, topPts[RN_W - 1]!, 2, 32 - topPts[RN_W - 1]!, edge);
  for (const lx of [4, RN_W - 12]) {
    rect(g, lx, 32, 8, RN_H - 32, panel);
    rect(g, lx, 32, 2, RN_H - 32, edge);
    rect(g, lx + 6, 32, 2, RN_H - 32, edge);
    for (let y = 36; y < RN_H - 2; y += 6) pxl(g, lx + 3, y, YELLOW);
  }
  for (let x = 2; x < RN_W - 2; x += 5) pxl(g, x, topPts[x]! + 3, YELLOW);
  for (let x = 4; x < RN_W - 4; x += 5) pxl(g, x, 28, WHITE);
  text(g, "RENO", Math.round((RN_W - textWidth("RENO")) / 2), 17, YELLOW);
  return outline(c, S2.duskTop);
}

export function renoSkyline(width = 240, seedShift = 0): PixelCanvas {
  const [c, g] = mk(width, 60);
  let x = 0;
  let i = 0;
  while (x < width) {
    const bw = 12 + Math.floor(hash(i + seedShift) * 14);
    const bh = 16 + Math.floor(hash(i * 3.1 + seedShift) * 38);
    rect(g, x, 60 - bh, bw, bh, INK);
    for (let wy = 60 - bh + 3; wy < 58; wy += 4) {
      for (let wx = x + 2; wx < x + bw - 2; wx += 3) {
        const r = hash(wx * 7.7 + wy * 1.3);
        if (r > 0.55) {
          pxl(g, wx, wy, r > 0.9 ? S2.neon : r > 0.75 ? WHITE : YELLOW);
        }
      }
    }
    if (bh > 40) rect(g, x + Math.floor(bw / 2), 60 - bh - 4, 1, 4, INK);
    x += bw + (hash(i * 5) > 0.7 ? 2 : 0);
    i += 1;
  }
  return c;
}
