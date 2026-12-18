import {
  ART_HORIZON,
  ART_W,
  heroCenterX,
  INK,
  PAPER,
  PARALLAX,
  S2,
  STATE_CROSSING_S2,
} from "../palette";
import { cachedLayer, tiledLayer } from "../layer-cache";
import {
  DN_H,
  DN_W,
  donnerSummit,
  renoArch,
  renoSkyline,
  RN_H,
  RN_W,
} from "../landmarks";
import {
  billboard,
  cablePole,
  gasSign,
  lampPost,
  oakTree,
  pineTree,
  sign,
  snowPole,
  victorians,
} from "../scenery-props";
import {
  bayer,
  blit,
  disc,
  dither,
  hash,
  mixDither,
  mk,
  outline,
  pxl,
  rect,
  smooth,
  textWidth,
  wrap,
  type PixelCanvas,
} from "../pixel";
import { VIEW_H as VH, VIEW_W as VW } from "../constants";
import {
  boxesOverlap,
  milePostCached,
  parallaxOffset,
  stackArt,
  type Bounds,
  type StageArt,
} from "./common";

// Stage 2: Sierra Nevada to Reno.

const HORIZON = ART_HORIZON;
const CLOUD_LOOP = ART_W;

type PropSlot = readonly [string, number];

function fg2(scroll: number): PixelCanvas {
  const [c, g] = mk();
  g.drawImage(cachedLayer("s2:fg", buildFg2), 0, 0);
  // Mile posts count up as they pass, so they are placed per frame.
  const loop = 160;
  const off = parallaxOffset(scroll, PARALLAX.fg, "gameplay", loop);
  for (let x = 24 - off; x < ART_W; x += loop) {
    blit(g, milePostCached(203 + Math.floor((x + off) / loop)), x, 255);
  }
  return c;
}

function buildFg2(): PixelCanvas {
  const [c, g] = mk();
  rect(g, 0, 250, ART_W, 20, S2.snowShadow);
  rect(g, 0, 250, ART_W, 1, INK);
  for (let x = 0; x < ART_W; x += 1) {
    const u = (x / ART_W) * Math.PI * 2;
    const h =
      3 +
      Math.round(
        2 * Math.sin(u * 4) + 1.5 * Math.sin(u * 9) + Math.sin(u * 13),
      );
    rect(g, x, 251, 1, h, S2.snow);
  }
  return c;
}

function sky2(p: number): PixelCanvas {
  const dusk = smooth(0.85, STATE_CROSSING_S2, p) >= 0.5;
  return cachedLayer(dusk ? "s2:sky:dusk" : "s2:sky:day", () =>
    buildSky2(dusk),
  );
}

function buildSky2(dusk: boolean): PixelCanvas {
  const pick = (a: string, b: string) => (dusk ? b : a);
  const [c, g] = mk();
  const top = pick(S2.skyTop, S2.duskTop);
  const mid = pick(S2.skyMid, S2.duskMid);
  const low = pick(S2.skyLow, S2.duskLow);
  rect(g, 0, 0, ART_W, 20, top);
  dither(g, 0, 20, ART_W, 8, top, mid, 0, 1);
  rect(g, 0, 28, ART_W, 22, mid);
  dither(g, 0, 50, ART_W, 8, mid, low, 0, 1);
  rect(g, 0, 58, ART_W, 74, low);
  return c;
}

function sun2(p: number): PixelCanvas {
  const dusk = p >= 0.9;
  return cachedLayer(dusk ? "s2:sun:dusk" : "s2:sun:day", () =>
    buildSun2(dusk),
  );
}

function buildSun2(dusk: boolean): PixelCanvas {
  const [c, g] = mk();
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
  if (p >= 0.9) return cachedLayer("s2:clouds:none", () => mk()[0]);
  const off = parallaxOffset(scroll, PARALLAX.clouds, "far", CLOUD_LOOP);
  return tiledLayer("s2:clouds", off, buildClouds2);
}

function buildClouds2(off: number): PixelCanvas {
  const [c, g] = mk();
  const cloud = (x0: number, y0: number, w: number) => {
    rect(g, x0 + 4, y0 + 4, w - 8, 3, S2.snow);
    rect(g, x0 + 8, y0, w - 18, 4, S2.snow);
    rect(g, x0, y0 + 6, w, 2, S2.snowShadow);
    rect(g, x0 + 4, y0 + 6, w - 8, 1, S2.snowShadow);
  };
  for (let k = -1; k < 3; k += 1) {
    const x0 = k * CLOUD_LOOP - off;
    cloud(x0 + 56, 14, 44);
    cloud(x0 + 268, 30, 36);
  }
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
      const toothU = u * teeth + seed * 0.9;
      const s = 0.5 + 0.5 * Math.sin(toothU);
      top -=
        s * 6 +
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
    off: off + 140,
    base: 116,
    amp: 20,
    harm: [0.28, 0.14],
    colTop: S2.pine,
    colBody: S2.pine,
    seed: 3,
  });
  return c;
}

/** Foothill shrubs sit at fixed screen columns, so they go on per frame. */
function foothillShrubs(g: CanvasRenderingContext2D, off: number): void {
  for (let x = 4; x < ART_W - 4; x += 23) {
    const u = ((wrap(x + off + 140, ART_W) / ART_W) * Math.PI * 2);
    const top = Math.round(
      116 - 20 * (0.5 + 0.28 * Math.sin(u + 3) + 0.14 * Math.sin(u * 3 + 4)),
    );
    if (hash(wrap(x, ART_W)) > 0.35) {
      rect(g, x, top + 4, 3, 3, S2.pineDark);
      pxl(g, x + 1, top + 4, S2.pineFar);
    }
  }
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
      const slope =
        tops[wrap(x + 2, ART_W)]! - tops[wrap(x - 2, ART_W)]!;
      const lit = slope <= 0;
      const cap =
        Math.max(
          0,
          (snowDepth * (base - top)) / amp / 1.2 -
            2 +
            (hash(wrap(x + o, ART_W) * 0.4 + seed) - 0.5) * 3,
        );
      for (let y = top; y < 132; y += 1) {
        const d = y - top;
        let col: string = lit ? S2.granite : S2.graniteShadow;
        if (d < cap) col = lit ? S2.snow : S2.snowShadow;
        else if (d < cap + 2 && bayer(0, y) < 0.5) {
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
  return c;
}

function mid2(scroll: number, p: number): PixelCanvas {
  const off = parallaxOffset(scroll, PARALLAX.mid, "mid", ART_W);
  const t1 = smooth(0.225, 0.275, p);
  const t2 = smooth(0.575, 0.625, p);
  const t3 = smooth(0.85, STATE_CROSSING_S2, p);
  // Each ridge set slides as one tile. A set fully covered by a later one
  // is skipped, which draws the same pixels as mixing in at weight 1.
  let out: PixelCanvas | null = null;
  if (t1 < 1) {
    out = tiledLayer("s2:mid:foothills", off, foothills);
    const g = out.getContext("2d");
    if (!g) throw new Error("2d context unavailable");
    foothillShrubs(g, off);
  }
  const mixIn = (layer: PixelCanvas, t: number): void => {
    if (t <= 0) return;
    out = out === null || t >= 1 ? layer : mixDither(out, layer, t);
  };
  if (t2 < 1) mixIn(tiledLayer("s2:mid:pines", off, pineRidges), t1);
  if (t3 < 1) mixIn(tiledLayer("s2:mid:snow", off, snowRidges), t2);
  if (t3 > 0) {
    const dusk = tiledLayer("s2:mid:dusk", off, duskRidges);
    const g = dusk.getContext("2d");
    if (!g) throw new Error("2d context unavailable");
    g.drawImage(cachedLayer("s2:mid:reno", buildRenoSkylineLayer), 0, 0);
    mixIn(dusk, t3);
  }
  return out ?? mk()[0];
}

function buildRenoSkylineLayer(): PixelCanvas {
  const [c, g] = mk();
  blit(g, renoSkyline(236, 3), 236, 132 - 60);
  return c;
}

function lake2(): PixelCanvas {
  return cachedLayer("s2:lake", buildLake2);
}

function buildLake2(): PixelCanvas {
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

function renoArchLetterBounds(progress: number): Bounds {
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

function hero2(p: number): PixelCanvas {
  const [c, g] = mk();
  const donner = p <= 0.9;
  if (donner) {
    const img = cachedLayer("s2:donner", donnerSummit);
    const cx = heroCenterX(300, p) / 2;
    blit(g, img, Math.round(cx - DN_W / 2), HORIZON - 12 - DN_H + 12);
    if (p >= 0.2 && p <= 0.8) blit(g, lake2(), 0, 0);
  }
  if (p >= 0.8) {
    const img = cachedLayer("s2:reno", renoArch);
    const cx = archCx(p) / 2;
    blit(g, img, Math.round(cx - RN_W / 2), HORIZON - RN_H);
  }
  return c;
}

const propArt = new Map<string, PixelCanvas | undefined>();

/** Prop art by kind and snow, built once. Shared: never draw onto it. */
function propImage(kind: string, snowy = false): PixelCanvas | undefined {
  const key = `${kind}:${snowy}`;
  if (!propArt.has(key)) propArt.set(key, buildPropImage(kind, snowy));
  return propArt.get(key);
}

function buildPropImage(kind: string, snowy: boolean): PixelCanvas | undefined {
  if (kind === "bb") return billboard();
  if (kind === "lamp") return lampPost();
  if (kind === "pole") return cablePole();
  if (kind === "vic") return victorians();
  if (kind === "sf") return sign(["SAN", "FRANCISCO"]);
  if (kind === "pine") return pineTree(snowy);
  if (kind === "oak") return oakTree();
  if (kind === "spole") return snowPole(snowy);
  if (kind === "gas") return gasSign();
  if (kind === "chain") return sign(["CHAIN", "CONTROL"]);
  if (kind === "donner") return sign(["DONNER SUMMIT", "7200 FT"]);
  if (kind === "nv") return sign(["WELCOME TO", "NEVADA"], PAPER);
  return undefined;
}

const FRAME_PROPS = {
  p10: [["oak", 20], ["bb", 120], ["oak", 232], ["pine", 330], ["oak", 400]],
  p40: [["pine", 12], ["bb", 90], ["pine", 190], ["pine", 330], ["pine", 440]],
  p50: [["pine", 8], ["bb", 22], ["gas", 380], ["pine", 440]],
  p70: [["pine", 2], ["pine", 168], ["chain", 200], ["bb", 276], ["donner", 366]],
  p85: [["pine", 8], ["chain", 340], ["bb", 52], ["pine", 450], ["donner", 458]],
  p94: [["pine", 150], ["bb", 174], ["nv", 262], ["pine", 452]],
} as const satisfies Record<string, readonly PropSlot[]>;

function propsForStage2(p: number): readonly PropSlot[] {
  if (p < 0.25) return FRAME_PROPS.p10;
  if (p < 0.55) return FRAME_PROPS.p40;
  if (p < 0.65) return FRAME_PROPS.p50;
  if (p < 0.85) return FRAME_PROPS.p70;
  if (p < STATE_CROSSING_S2) return FRAME_PROPS.p85;
  return FRAME_PROPS.p94;
}

function propBounds(slot: PropSlot, snowy: boolean): Bounds | null {
  const [kind, x] = slot;
  const img = propImage(kind, snowy);
  if (!img) return null;
  const y0 = HORIZON - img.height + 1;
  return { x0: x, y0, x1: x + img.width, y1: y0 + img.height };
}

/** Prop slots this frame, minus any that would cover the RENO letters. */
function placedPropSlots(p: number, scroll: number): readonly PropSlot[] {
  const off = parallaxOffset(scroll, PARALLAX.props, "gameplay", ART_W);
  const slots = propsForStage2(p).map(
    ([kind, x]) => [kind, wrap(x - off, ART_W)] as const,
  );
  if (p < 0.85 || p > 0.93) return slots;
  const exclude = renoArchLetterBounds(p);
  const snowy = p >= 0.6;
  return slots.filter((slot) => {
    const b = propBounds(slot, snowy);
    return b === null || !boxesOverlap(b, exclude);
  });
}

function props2(slots: readonly PropSlot[], snowy: boolean): PixelCanvas {
  const [c, g] = mk();
  for (const slot of slots) {
    const kind = slot[0];
    const x = slot[1];
    const img = propImage(kind, snowy);
    if (!img) continue;
    blit(
      g,
      img,
      x,
      HORIZON - img.height + (kind === "pine" || kind === "oak" ? 1 : 0),
    );
  }
  return c;
}

export const art: StageArt = {
  sky: (p, scroll) => stackArt([sky2(p), sun2(p), clouds2(scroll, p)]),
  mid: (p, scroll) => mid2(scroll, p),
  hero: hero2,
  props: (p, scroll) => props2(placedPropSlots(p, scroll), p >= 0.6),
  fg: fg2,
  composeBackground(g, p, scroll) {
    const layers = [
      sky2(p),
      sun2(p),
      clouds2(scroll, p),
      mid2(scroll, p),
      hero2(p),
      props2(placedPropSlots(p, scroll), p >= 0.6),
    ];
    for (const layer of layers) g.drawImage(layer, 0, 0, VW, VH);
  },
  composeForeground(g, scroll) {
    g.drawImage(fg2(scroll), 0, 0, VW, VH);
  },
};
