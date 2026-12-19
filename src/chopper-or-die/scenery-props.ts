import { INK, PAPER, PINK, S1, S2, WHITE, YELLOW } from "./palette";
import {
  disc,
  dither,
  line,
  mk,
  poly,
  propCanvas,
  rect,
  text,
  textWidth,
  type PixelCanvas,
} from "./pixel";
import type { Ad, GasBrand } from "./ads";

const DEFAULT_AD: Ad = {
  lines: ["CHOPPER", "OR DIE!!"],
  face: YELLOW,
  headline: PINK,
  ink: INK,
};

/** Relative luminance of a "#rrggbb" colour, 0 (black) to 1 (white). */
function luminance(hex: string): number {
  const lin = (i: number): number => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(1) + 0.7152 * lin(3) + 0.0722 * lin(5);
}

/** Widest a billboard face gets, so a long line can't make a wall of sign. */
export const BILLBOARD_MAX_W = 96;

/**
 * A roadside billboard on two posts. A light headline is outlined in ink
 * (a dark one would fill in, so it stays plain), the other lines are plain,
 * and the face widens for long lines.
 */
export function billboard(ad: Ad = DEFAULT_AD): PixelCanvas {
  const lines = ad.lines;
  const widest = Math.max(...lines.map(textWidth));
  const w = Math.min(BILLBOARD_MAX_W, Math.max(72, widest + 12));
  const pitch = lines.length > 2 ? 9 : 12;
  const h = lines.length > 2 ? 33 : 31;
  const post = 14;
  const block = 7 + (lines.length - 1) * pitch;
  const top = Math.round((h - block) / 2);
  const outline = luminance(ad.headline) > 0.2 ? INK : undefined;
  return propCanvas(
    w,
    h + post,
    (g) => {
      rect(g, Math.round(w * 0.2), h, 3, post, INK);
      rect(g, Math.round(w * 0.76), h, 3, post, INK);
      rect(g, 0, 0, w, h, INK);
      rect(g, 2, 2, w - 4, h - 4, ad.face);
      lines.forEach((line, i) => {
        const x = Math.round((w - textWidth(line)) / 2);
        const y = top + i * pitch;
        if (i === 0) text(g, line, x, y, ad.headline, outline);
        else text(g, line, x, y, ad.ink);
      });
    },
    null,
  );
}

export function sign(
  lines: readonly string[],
  face = WHITE,
  edge = INK,
  posts = 10,
): PixelCanvas {
  const tw = Math.max(...lines.map(textWidth));
  const w = tw + 8;
  const h = lines.length * 10 + 4;
  return propCanvas(
    w,
    h + posts,
    (g) => {
      rect(g, Math.round(w * 0.2), h, 3, posts, INK);
      rect(g, Math.round(w * 0.8) - 3, h, 3, posts, INK);
      rect(g, 0, 0, w, h, INK);
      rect(g, 1, 1, w - 2, h - 2, face);
      lines.forEach((s, i) => {
        text(
          g,
          s,
          Math.round((w - textWidth(s)) / 2),
          3 + i * 10,
          edge === INK ? INK : edge,
          edge === INK ? undefined : INK,
        );
      });
    },
    null,
  );
}

export function lampPost(): PixelCanvas {
  return propCanvas(
    14,
    44,
    (g) => {
      rect(g, 5, 8, 3, 36, INK);
      rect(g, 3, 40, 7, 4, INK);
      rect(g, 4, 6, 6, 2, INK);
      rect(g, 2, 0, 10, 6, YELLOW);
      rect(g, 2, 5, 10, 1, INK);
    },
    INK,
  );
}

export function cablePole(): PixelCanvas {
  return propCanvas(
    22,
    52,
    (g) => {
      rect(g, 9, 4, 4, 48, INK);
      rect(g, 10, 6, 2, 44, S1.gg);
      rect(g, 0, 8, 22, 3, INK);
      rect(g, 0, 8, 22, 1, S1.ggLight);
      rect(g, 7, 0, 8, 5, S1.gg);
      rect(g, 7, 4, 8, 1, S1.ggShadow);
    },
    INK,
  );
}

export function victorians(): PixelCanvas {
  const cols = [S1.vicA, S1.vicB, S1.vicC];
  const [c, g] = mk(86, 50);
  cols.forEach((col, i) => {
    const x = 1 + i * 28;
    const body = propCanvas(
      26,
      38,
      (h) => {
        rect(h, 0, 12, 26, 26, col);
        rect(h, 0, 12, 26, 1, WHITE);
        poly(h, [
          [0, 12],
          [13, 0],
          [26, 12],
        ], S1.bayDeep);
        rect(h, 5, 6, 3, 1, S1.hills);
        for (let r = 0; r < 2; r += 1) {
          for (let q = 0; q < 2; q += 1) {
            rect(h, 4 + q * 12, 16 + r * 11, 6, 8, INK);
            rect(h, 5 + q * 12, 17 + r * 11, 4, 6, i === 1 ? WHITE : PAPER);
            rect(h, 4 + q * 12, 24 + r * 11, 6, 1, WHITE);
          }
        }
        rect(h, 10, 29, 6, 9, INK);
        rect(h, 11, 30, 4, 8, S1.bayDeep);
      },
      INK,
    );
    g.drawImage(body, x, 10);
  });
  return c;
}

export function pineTree(snowy: boolean): PixelCanvas {
  const w = 24;
  const h = 44;
  return propCanvas(
    w,
    h,
    (g) => {
      rect(g, 10, h - 8, 4, 8, INK);
      const tiers: readonly (readonly [number, number, number])[] = [
        [h - 8, 24, 16],
        [h - 20, 20, 14],
        [h - 32, 14, 12],
      ];
      tiers.forEach(([base, tw, th], i) => {
        const cx = 12;
        poly(
          g,
          [
            [cx - tw / 2, base],
            [cx, base - th],
            [cx + tw / 2, base],
          ],
          S2.pineDark,
        );
        poly(
          g,
          [
            [cx - tw / 2, base],
            [cx, base - th],
            [cx, base],
          ],
          S2.pine,
        );
        line(g, cx - tw / 2 + 1, base - 1, cx, base - th + 1, S2.pineFar);
        if (snowy) {
          const t = base - th;
          poly(
            g,
            [
              [cx - 4 - i, t + 6],
              [cx, t],
              [cx + 4 + i, t + 6],
            ],
            S2.snow,
          );
          dither(g, cx - 5 - i, t + 6, 11 + 2 * i, 2, null, S2.snow, 0.2, 0.7);
        }
      });
    },
    INK,
  );
}

export function oakTree(): PixelCanvas {
  return propCanvas(
    30,
    34,
    (g) => {
      rect(g, 13, 22, 4, 12, INK);
      disc(g, 15, 14, 12, S2.pine);
      disc(g, 12, 11, 8, S2.pineFar);
      dither(g, 4, 18, 24, 6, null, S2.pineDark, 0, 1);
    },
    INK,
  );
}

export function snowPole(snowy: boolean): PixelCanvas {
  return propCanvas(
    6,
    34,
    (g) => {
      rect(g, 1, 0, 4, 34, S2.gold);
      for (let y = 4; y < 34; y += 8) rect(g, 1, y, 4, 4, INK);
      if (snowy) {
        rect(g, 0, 0, 6, 3, S2.snow);
        rect(g, 1, 3, 4, 1, S2.snowShadow);
      }
    },
    INK,
  );
}

/** A gas station's sign on its pole: the brand, and today's price. */
export function gasSign(brand: GasBrand): PixelCanvas {
  const w = Math.max(textWidth(brand.name), textWidth(brand.price)) + 8;
  const h = 26;
  const pole = 22;
  return propCanvas(
    w,
    h + pole,
    (g) => {
      rect(g, Math.round(w / 2) - 2, h, 4, pole, INK);
      rect(g, 0, 0, w, h, INK);
      rect(g, 1, 1, w - 2, 12, brand.face);
      rect(g, 1, 14, w - 2, 11, WHITE);
      text(g, brand.name, Math.round((w - textWidth(brand.name)) / 2), 3, brand.ink);
      text(g, brand.price, Math.round((w - textWidth(brand.price)) / 2), 16, INK);
    },
    null,
  );
}

export function milePost(n: number): PixelCanvas {
  return propCanvas(
    28,
    14,
    (g) => {
      rect(g, 0, 0, 28, 14, INK);
      rect(g, 1, 1, 26, 12, WHITE);
      text(g, String(n), 2, 3, INK);
    },
    null,
  );
}
