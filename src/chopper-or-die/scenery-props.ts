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

export function billboard(): PixelCanvas {
  const w = 72;
  const h = 31;
  const post = 14;
  return propCanvas(
    w,
    h + post,
    (g) => {
      rect(g, 14, h, 3, post, INK);
      rect(g, w - 17, h, 3, post, INK);
      rect(g, 0, 0, w, h, INK);
      rect(g, 2, 2, w - 4, h - 4, YELLOW);
      text(g, "CHOPPER", 8, 5, PINK, INK);
      text(g, "OR DIE!!", 4, 17, INK);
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

export function gasSign(): PixelCanvas {
  return propCanvas(
    40,
    44,
    (g) => {
      rect(g, 18, 18, 4, 26, INK);
      rect(g, 0, 0, 40, 18, INK);
      rect(g, 1, 1, 38, 16, WHITE);
      text(g, "GAS", 8, 5, INK);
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

export function gasAheadSign(label: string): PixelCanvas {
  const tw = textWidth(label);
  const w = tw + 10;
  const h = 18;
  return propCanvas(
    w,
    h,
    (g) => {
      rect(g, 0, 0, w, h, INK);
      rect(g, 1, 1, w - 2, h - 2, YELLOW);
      text(g, label, 5, 5, INK);
    },
    null,
  );
}
