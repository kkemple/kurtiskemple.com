/**
 * Builds the `SOURCE` object that the desktop (src/desktop/app.js) reads.
 *
 * Everything that has a home in this repository comes from there: the blog
 * collection, the library, the vinyl crate and the photographs. The remaining
 * pieces (science plates, labs, Sound Lab studies, wallpapers, links) are the
 * hand-tuned values from the Personal Computer VIII handoff in ./data.
 */
import { getCollection } from "astro:content";
import { getImage } from "astro:assets";
import { compareByDate, isPublishedPost } from "../blog";
import { blogCategories } from "../content.config";
import books from "../data/library-books.json";
import vinyl from "../data/vinyl-records.json";
import { photographs } from "../data/photography";
import briefs from "./data/current-reading.json";
import episode from "./data/episode.json";
import labPresets from "./data/lab-presets.json";
import labs from "./data/labs.json";
import links from "./data/links.json";
import photoOrder from "./data/photo-order.json";
import science from "./data/science.json";
import soundLab from "./data/sound-lab.json";
import themes from "./data/themes.json";
import { desktopRoutes, routeMap } from "./routes";
import { vinylRecords, type VinylSource } from "../vinyl/data";

/** Words per minute used for the reading-time estimate shown in Writing. */
const READING_RATE = 220;

/** Paper and print colors for the vinyl sleeves, taken from the palette. */
const SLEEVE_INKS: readonly [string, string][] = [
  ["#ffb17f", "#22223d"],
  ["#8fdac5", "#22223d"],
  ["#f7afca", "#22223d"],
  ["#c5b4f6", "#22223d"],
  ["#ffe682", "#22223d"],
  ["#22223d", "#ffe682"],
  ["#6f379c", "#fffbed"],
];

export function readingMinutes(body: string | undefined): number {
  const text = (body ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
  const words = text.match(/[A-Za-z0-9’']+/g)?.length ?? 0;
  return Math.max(1, Math.round(words / READING_RATE));
}

function isoDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

async function webp(src: string, width: number, height: number, maxEdge: number) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  const image = await getImage({
    src,
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    format: "webp",
    quality: 80,
  });
  return image.src;
}

async function photoImages() {
  const sharp = (await import("sharp")).default;
  const { join } = await import("node:path");
  return Promise.all(
    photographs.map(async (photo) => {
      const src = `/images/photography/${photo.file}`;
      const meta = await sharp(join(process.cwd(), "public", src)).metadata();
      return webp(src, meta.width ?? 1680, meta.height ?? 1680, 1680);
    }),
  );
}

async function buildBase() {
  const entries = (await getCollection("blog", ({ data }) => isPublishedPost(data))).sort(
    compareByDate,
  );
  const posts = entries.map((entry) => ({
    slug: entry.id,
    title: entry.data.title,
    cat: entry.data.category,
    date: isoDay(entry.data.pubDate),
    min: readingMinutes(entry.body),
    description: entry.data.description,
  }));
  const featured = entries
    .map((entry, i) => (entry.data.featured ? i : -1))
    .filter((i) => i >= 0)
    .slice(0, 3);
  const bySlug = (slug: string) => posts.findIndex((post) => post.slug === slug);

  const photoSrcs = await photoImages();
  const images: Record<number, string> = { 0: "/images/profile-pc/kurtis-kemple.webp" };
  const descriptions: Record<string, string> = {};
  photographs.forEach((photo, i) => {
    images[i + 1] = photoSrcs[i];
    descriptions[photo.title] = photo.alt;
  });
  if ([...photoOrder].sort((a, b) => a - b).join() !== photographs.map((_, i) => i + 1).join()) {
    throw new Error("photo-order.json must list each photograph exactly once.");
  }

  const records = vinyl.map((record, i) => {
    const [paper, ink] = SLEEVE_INKS[i % SLEEVE_INKS.length];
    return [
      record.artist,
      record.title,
      record.year,
      record.format,
      record.formatDetail,
      paper,
      ink,
      record.cover?.src ?? "",
      record.discogsUrl ?? "",
      record.spotifyUrl ?? "",
      record.id,
    ] as const;
  });

  return {
    data: {
      posts,
      pics: ["Kurtis Kemple", ...photographs.map((photo) => photo.title)],
      category: [...blogCategories],
    },
    images,
    descriptions,
    featured,
    order: photoOrder,
    books,
    briefs,
    records,
    vinyl: await vinylRecords(vinyl as VinylSource[]),
    tunes: soundLab.map((t) => [t.title, t.p, t.q, t.notes, t.stepSeconds]),
    intervals: soundLab.map((t) => t.interval),
    themes,
    links: { ...links, archive: "/blog", photos: "/photography" },
    episode: { ...episode, src: "/images/profile-pc/that-wasnt-the-plan.webp" },
    labs,
    presets: labPresets,
    science,
    essays: { metrics: bySlug("developer-advocates-guide-to-metrics-and-reporting") },
  };
}

export type DesktopData = Awaited<ReturnType<typeof buildBase>>;

let built: Promise<DesktopData & { routes: Record<string, string> }> | undefined;

/** The desktop's data, built once per build and shared by every page. */
export function buildSource() {
  built ??= buildBase().then((base) => ({ ...base, routes: routeMap(desktopRoutes(base)) }));
  return built;
}

/** The data as a JavaScript module, which src/desktop/app.js imports. */
export async function sourceModule(): Promise<string> {
  return "export default " + JSON.stringify(await buildSource()) + ";";
}
