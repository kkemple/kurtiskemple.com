/**
 * The Vinyl app's data, built once at build time: each record with the
 * colours of its own cover and what its pressing looks like.
 *
 * Colours come from the cover photo: k-means on a 48×48 thumbnail in OKLab,
 * then roles picked from the clusters. Most of the collection's covers are
 * black, white or grey, so a record keeps a separate accent when it has one.
 */
import { parsePressing, pressingTags, type Pressing } from "./pressing";

export interface VinylPalette {
  /** The cover's largest colour. */
  base: string;
  /** Its strongest colour with some area, or the base when it has none. */
  accent: string;
  /** The centre label's paper and type. */
  label: string;
  labelInk: string;
}

export interface VinylRecord {
  artist: string;
  title: string;
  year: number | null;
  format: string;
  detail: string;
  cover: string;
  discogs: string;
  /** The Spotify album id, or "" when there is none. */
  spotify: string;
  id: string;
  pal: VinylPalette;
  press: Pressing;
  tags: string[];
  /** Place on the colour wall: reds through violets, then light to dark neutrals. */
  wall: number;
}

export interface VinylSource {
  id: string;
  artist: string;
  title: string;
  year: number | null;
  format: string;
  formatDetail: string;
  discogsUrl?: string;
  spotifyUrl?: string;
  cover?: { src: string } | null;
}

type Lab = [number, number, number];
const INK = "#22223d";
const CREAM = "#fffbed";

const lin = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function toLab(r: number, g: number, b: number): Lab {
  [r, g, b] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function toRgb([L, a, b]: Lab): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** Hex for an OKLCH colour, with chroma reduced until it fits sRGB. */
function hex(L: number, C: number, h: number): string {
  for (let c = C; c >= 0; c -= 0.005) {
    const rad = (h * Math.PI) / 180;
    const rgb = toRgb([L, c * Math.cos(rad), c * Math.sin(rad)]);
    if (rgb.every((v) => v >= -0.5 && v <= 255.5) || c < 0.005)
      return "#" + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
  }
  return INK;
}

function luminance(h: string) {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

interface Cluster {
  L: number;
  C: number;
  h: number;
  share: number;
}

async function clusters(file: string): Promise<Cluster[]> {
  const sharp = (await import("sharp")).default;
  const { data } = await sharp(file).resize(48, 48, { fit: "cover" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px: Lab[] = [];
  for (let i = 0; i < data.length; i += 3) px.push(toLab(data[i], data[i + 1], data[i + 2]));
  const k = 5;
  // Seeds at even positions keep the result the same on every build.
  let centers: Lab[] = Array.from({ length: k }, (_, j) => px[Math.floor((j * px.length) / k)]);
  const owner = new Array<number>(px.length).fill(0);
  let counts = new Array<number>(k).fill(0);
  for (let it = 0; it < 12; it++) {
    px.forEach((p, i) => {
      let best = 0,
        bestD = Infinity;
      centers.forEach((c, j) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < bestD) [best, bestD] = [j, d];
      });
      owner[i] = best;
    });
    const sums = centers.map(() => [0, 0, 0, 0]);
    px.forEach((p, i) => {
      const s = sums[owner[i]];
      s[0] += p[0];
      s[1] += p[1];
      s[2] += p[2];
      s[3]++;
    });
    centers = sums.map((s, j) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : centers[j]));
    counts = sums.map((s) => s[3]);
  }
  return centers
    .map(([L, a, b], j) => ({ L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360, share: counts[j] / px.length }))
    .filter((c) => c.share > 0)
    .sort((p, q) => q.share - p.share);
}

function palette(cl: Cluster[]): VinylPalette & { band: number; key: number } {
  const base = cl[0];
  const strong = cl.filter((c) => c.share >= 0.05 && c.C >= 0.06).sort((p, q) => q.C * Math.sqrt(q.share) - p.C * Math.sqrt(p.share))[0];
  const accent = strong ?? base;
  // A label has to read on a black disc, so very dark colours are lifted.
  const label = hex(Math.max(0.42, Math.min(0.9, accent.L)), accent.C, accent.h);
  return {
    base: hex(base.L, base.C, base.h),
    accent: hex(accent.L, accent.C, accent.h),
    label,
    labelInk: contrast(label, INK) >= contrast(label, CREAM) ? INK : CREAM,
    band: strong ? 0 : base.L < 0.22 ? 2 : 1,
    key: strong ? (strong.h - 20 + 360) % 360 : -base.L,
  };
}

/** The fallback for a record without a cover photo: one of the desktop's paints. */
const PAPERS = ["#ffb17f", "#8fdac5", "#f7afca", "#c5b4f6", "#ffe682"];

export async function vinylRecords(source: VinylSource[]): Promise<VinylRecord[]> {
  const { join } = await import("node:path");
  const { existsSync } = await import("node:fs");
  const built = await Promise.all(
    source.map(async (r, i) => {
      const cover = r.cover?.src && existsSync(join(process.cwd(), "public", r.cover.src)) ? r.cover.src : "";
      const paper = PAPERS[i % PAPERS.length];
      const pal = cover
        ? palette(await clusters(join(process.cwd(), "public", cover)))
        : { base: paper, accent: paper, label: paper, labelInk: INK, band: 0, key: 400 + i };
      const press = parsePressing(r.format, r.formatDetail);
      const record: VinylRecord = {
        artist: r.artist,
        title: r.title,
        year: r.year ?? null,
        format: r.format,
        detail: r.formatDetail,
        cover,
        discogs: r.discogsUrl ?? "",
        spotify: /open\.spotify\.com\/album\/([A-Za-z0-9]+)/.exec(r.spotifyUrl ?? "")?.[1] ?? "",
        id: r.id,
        pal: { base: pal.base, accent: pal.accent, label: pal.label, labelInk: pal.labelInk },
        press,
        tags: pressingTags(press),
        wall: 0,
      };
      return { record, band: pal.band, key: pal.key };
    }),
  );
  [...built]
    .sort((p, q) => p.band - q.band || p.key - q.key)
    .forEach((b, rank) => (b.record.wall = rank));
  return built.map((b) => b.record);
}
