import type { Beat, Chapter } from "./storyboard";

export type Mode = "full" | "skim";

export interface Nav {
  mode: Mode;
  beatId: number;
  invalid: boolean;
}

export function parseLocation(
  loc: Location,
  beats: readonly Beat[],
  skim: readonly number[],
  chapters: readonly Chapter[],
): Nav {
  const mode: Mode =
    new URLSearchParams(loc.search).get("mode") === "skim" ? "skim" : "full";
  const raw = decodeURIComponent(loc.hash.replace(/^#/, ""));
  let id: number | null = null;
  const match = /^beat=(.+)$/.exec(raw);
  if (match) {
    const value = match[1] ?? "";
    if (/^\d+$/.test(value)) {
      id = Number(value);
    } else {
      id = beats.find((beat) => beat.slug === value)?.id ?? null;
    }
  } else if (raw) {
    const chapter = chapters.find((item) => item.slug === raw);
    id = chapter ? beats[chapter.startBeat]?.id ?? null : null;
  }
  const first = mode === "skim" ? skim[0] ?? beats[0]?.id ?? 1 : beats[0]?.id ?? 1;
  if (raw && (id === null || !beats.some((beat) => beat.id === id))) {
    return { mode, beatId: first, invalid: true };
  }
  if (id === null) return { mode, beatId: first, invalid: false };
  if (mode === "skim" && !skim.includes(id)) {
    return { mode: "full", beatId: id, invalid: false };
  }
  return { mode, beatId: id, invalid: false };
}

export function canonicalPath(mode: Mode, beatId: number, loc: Location): string {
  const url = new URL(loc.href);
  if (mode === "skim") url.searchParams.set("mode", "skim");
  else url.searchParams.delete("mode");
  url.hash = `beat=${beatId}`;
  return `${url.pathname}${url.search}${url.hash}`;
}
