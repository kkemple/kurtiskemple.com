/**
 * The Vinyl app's pure helpers: filing, formats, the day's record, and the
 * turntable's geometry. Nothing here touches the page.
 */
import type { VinylRecord } from "./data";

export type View = "crate" | "wall" | "list";
export type Phase = "idle" | "dropping" | "playing" | "paused" | "runout";
export type Stream = "none" | "wait" | "spotify" | "surface";
export type Sort = "title" | "artist";

export const SORTS: [Sort, string][] = [
  ["title", "By title"],
  ["artist", "By artist"],
];

export const FORMATS: [string, string][] = [
  ["all", "All formats"],
  ["lp", "LP"],
  ["2lp", "2×LP"],
  ["3lp", "3×LP and up"],
  ["small", "Singles and EPs"],
];
/** How far Page Up and Page Down flip through the crate. */
export const PAGE = 8;
/** The fallback's preview length, as long as Spotify's. */
export const PREVIEW_MS = 30000;

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’.,]/g, "")
    .trim();
export const sortName = (s: string) => norm(s).replace(/^the /, "");

export const LETTERS = "#ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** What a record is filed by: its title without a leading "The", or its artist as the collection files them ("The" included). */
const fileKey = (r: VinylRecord, sort: Sort) => (sort === "title" ? sortName(r.title) : norm(r.artist)).replace(/[^a-z0-9]/g, "");
/** The divider a record files under: the first letter it's filed by, or # for numbers. */
export function letterOf(r: VinylRecord, sort: Sort) {
  const c = fileKey(r, sort).charAt(0).toUpperCase();
  return c >= "A" && c <= "Z" ? c : "#";
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
/** Every record in filing order. By artist is the collection's own order; by title sorts the titles, numbers first. */
export function filed(R: VinylRecord[], sort: Sort) {
  const all = R.map((_, i) => i);
  if (sort === "artist") return all;
  const key = R.map((r) => fileKey(r, "title"));
  return all.sort((a, b) => {
    const na = /^[0-9]/.test(key[a]),
      nb = /^[0-9]/.test(key[b]);
    return na !== nb ? (na ? -1 : 1) : collator.compare(key[a], key[b]) || a - b;
  });
}

export function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** The same record all day for everyone, picked from those that can play. */
export function dayPick(R: VinylRecord[]) {
  const playable = R.map((r, i) => (r.spotify && r.cover ? i : -1)).filter((i) => i >= 0);
  const day = Math.floor(Date.now() / 864e5);
  return playable[Math.floor(seeded(String(day))() * playable.length)] ?? 0;
}

export function formatOf(r: VinylRecord) {
  if (r.press.size < 12 || /single|EP/.test(r.format)) return "small";
  if (r.press.discs >= 3) return "3lp";
  if (r.press.discs === 2) return "2lp";
  return "lp";
}

/** The records that match a search and a format, in filing order. */
export function matching(R: VinylRecord[], q: string, fmt: string, sort: Sort) {
  const n = norm(q);
  return filed(R, sort).filter((i) => {
    const r = R[i];
    return (fmt === "all" || formatOf(r) === fmt) && (!n || norm(`${r.artist} ${r.title}`).includes(n));
  });
}

export const yearText = (r: VinylRecord) => (r.year ? String(r.year) : "");
export const metaLine = (r: VinylRecord) => [yearText(r), r.format].filter(Boolean).join(" · ");
export const rpmText = (r: VinylRecord) => (r.press.rpm === 45 ? "45 RPM" : "33⅓ RPM");

export const clockText = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export const PLAY_LABEL: Record<Phase, string> = { idle: "Play", dropping: "Cueing…", playing: "Pause", paused: "Resume", runout: "Play again" };

/* Geometry of the turntable, in the stage's units: 100 wide, 62.5 tall. */
export const PIVOT = [94, 7] as const;
export const SPINDLE = [66, 31.25] as const;
export const ARM = 42;

export const discRadius = (r: VinylRecord) => (25 * r.press.size) / 12;
export const labelRadius = (r: VinylRecord) => discRadius(r) * (r.press.size === 12 ? 0.34 : 0.44);

/** How far the arm turns from rest for the stylus to sit at radius r on the disc. */
export function armAngle(r: number) {
  const dx = PIVOT[0] - SPINDLE[0],
    dy = PIVOT[1] - SPINDLE[1];
  const k = (r * r - dx * dx - dy * dy - ARM * ARM) / (2 * ARM);
  const phi = Math.atan2(dy, dx) + Math.acos(Math.max(-1, Math.min(1, k / Math.hypot(dx, dy))));
  return (phi * 180) / Math.PI - 90;
}

/** The arm's angle for a record at a point in its preview: from the lead-in to the run-out. */
export function armAt(r: VinylRecord, progress: number) {
  const lead = discRadius(r) - 1.3,
    out = labelRadius(r) + 1.6;
  return armAngle(lead + (out - lead) * Math.min(1, progress));
}

/** What the vinyl looks like: its colour, finish or picture. */
export function discFace(r: VinylRecord) {
  const p = r.press;
  if (p.picture && r.cover) return `center / cover no-repeat url("${r.cover}")`;
  const base = p.color ?? (p.finish === "clear" ? "#dfe6ea" : "#141418");
  const rand = seeded(r.id);
  if (p.finish === "clear") return `color-mix(in oklab, ${base} ${p.color ? 62 : 34}%, transparent)`;
  if (p.finish === "splatter") {
    const ink = p.second ?? (base === "#141418" ? "#f3f0e8" : "#141418");
    const spots = Array.from({ length: 34 }, () => {
      const a = rand() * Math.PI * 2,
        d = 22 + rand() * 26,
        s = 0.6 + rand() ** 2 * 3.2;
      const x = 50 + Math.cos(a) * d,
        y = 50 + Math.sin(a) * d;
      return `radial-gradient(circle at ${x.toFixed(1)}% ${y.toFixed(1)}%, ${ink} 0 ${s.toFixed(2)}%, transparent ${(s + 0.5).toFixed(2)}%)`;
    });
    return `${spots.join(",")}, ${base}`;
  }
  if (p.finish === "marble") {
    const other = p.second ?? "#141418";
    let at = rand() * 30;
    const stops: string[] = [];
    while (at < 360) {
      const w = 14 + rand() * 40;
      stops.push(`${base} ${at.toFixed(0)}deg`, `color-mix(in oklab, ${base}, ${other} ${(40 + rand() * 60).toFixed(0)}%) ${(at + w * 0.45).toFixed(0)}deg`, `${base} ${(at + w).toFixed(0)}deg`);
      at += w + rand() * 30;
    }
    const swirl = `conic-gradient(from ${(rand() * 360).toFixed(0)}deg at ${(42 + rand() * 16).toFixed(0)}% ${(42 + rand() * 16).toFixed(0)}%, ${stops.join(",")}, ${base} 360deg)`;
    const veil = `radial-gradient(circle, transparent 30%, color-mix(in oklab, ${other} 35%, transparent) 62%, transparent 75%)`;
    return `${veil}, ${swirl}`;
  }
  return base;
}
