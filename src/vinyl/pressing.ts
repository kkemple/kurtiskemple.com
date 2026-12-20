/**
 * What a record's Discogs format line says about the object itself: how many
 * discs, what size and speed, its weight, and what the vinyl looks like. The
 * deck draws the disc from this, and the sleeve's back lists it.
 */

export interface Pressing {
  /** Discs in the sleeve. */
  discs: number;
  /** Diameter in inches. */
  size: 7 | 10 | 12;
  rpm: 33 | 45;
  /** "180 g", or null when the line doesn't say. */
  weight: string | null;
  gatefold: boolean;
  etched: boolean;
  singleSided: boolean;
  limited: boolean;
  picture: boolean;
  /** The vinyl's main colour as hex, or null for classic black. */
  color: string | null;
  /** A second colour for splatter, marble and swirl. */
  second: string | null;
  /** How the colour is laid down. */
  finish: "solid" | "clear" | "splatter" | "marble";
  /** The colour as Discogs words it ("Orange Translucent"), for the sleeve's back. */
  colorName: string | null;
}

/** Colour words, most specific first. Values are tuned to read as vinyl, not as the word's CSS colour. */
const COLORS: [RegExp, string][] = [
  [/\blight blue\b/, "#8ccbea"],
  [/\bolive green\b/, "#7b8a3c"],
  [/\bghostly green\b/, "#b7e2c3"],
  [/\brust\b/, "#b4552e"],
  [/\bcustard\b/, "#f0d68a"],
  [/\blavender\b/, "#c8b4ea"],
  [/\bcandy cane\b/, "#d8323f"],
  [/\bpurple\b/, "#6d3c9e"],
  [/\borange\b/, "#f08b2f"],
  [/\byellow\b/, "#f4cd3c"],
  [/\bcyan\b/, "#43c6d6"],
  [/\bblue\b/, "#2f6ed2"],
  [/\bgreen\b/, "#3e9856"],
  [/\bred\b/, "#cf3434"],
  [/\bwhite\b/, "#f3f0e8"],
  [/\bblack\b/, "#141418"],
];

function colorIn(text: string): string | null {
  for (const [re, hex] of COLORS) if (re.test(text)) return hex;
  return null;
}

export function parsePressing(format: string, detail: string): Pressing {
  const lower = detail.toLowerCase();
  const discs = Number(/^(\d+)\s*[×x]/.exec(format)?.[1] ?? /^(\d+)\s*x\s+vinyl/i.exec(detail)?.[1] ?? 1);
  const size = /7″|7"/.test(format + detail) ? 7 : /10″|10"/.test(format + detail) ? 10 : 12;
  const weight = /\b(1[0-9]0)\s*(?:g|gm|gram)\b/i.exec(detail);

  // The colour lives in one comma-separated part of the line. "Cyan Sticker" is the packaging, not the vinyl.
  let colorName: string | null = null;
  let color: string | null = null;
  let second: string | null = null;
  let finish: Pressing["finish"] = "solid";
  for (const raw of detail.split(/,\s*/)) {
    const part = raw.toLowerCase();
    if (/sticker|pressing|inner sleeve/.test(part)) continue;
    const clear = /\bclear\b|translucent|transparent/.test(part);
    const [main, rest = ""] = part.split(/\s+(?:w\/|&)\s+/);
    const c = colorIn(main);
    if (!c && !clear) continue;
    // "White All Media" means the disc is white; "Black" alone only confirms the default.
    colorName = raw.replace(/\s+all media$/i, "").replace(/\s+vinyl$/i, "").trim();
    color = c === "#141418" ? null : c;
    second = colorIn(rest);
    if (/splatter/.test(part)) finish = "splatter";
    else if (/marble|swirl|smoke|candy cane/.test(part)) finish = "marble";
    else if (clear) finish = "clear";
    if (/smoke/.test(part) && !second) second = "#2a2432";
    if (/candy cane/.test(part)) second = "#f3f0e8";
    if (/\b(?:red|blue|green|purple)\b.*\bmarble\b/.test(part) && !second) second = "#141418";
    if (c === "#141418" && !clear && finish === "solid") colorName = null;
    break;
  }

  return {
    discs: Math.max(1, Math.min(6, discs)),
    size,
    rpm: /45 rpm/i.test(detail) ? 45 : 33,
    weight: weight ? `${weight[1]} g` : null,
    gatefold: /gatefold/.test(lower),
    etched: /\betched\b/.test(lower),
    singleSided: /single sided/.test(lower),
    limited: /limited edition|numbered/.test(lower),
    picture: /picture disc/.test(lower),
    color,
    second,
    finish,
    colorName,
  };
}

/** Short tags for the sleeve's back, in the order a collector reads them. */
export function pressingTags(p: Pressing): string[] {
  const tags: string[] = [];
  if (p.picture) tags.push("Picture disc");
  if (p.colorName) tags.push(p.colorName);
  if (p.weight) tags.push(p.weight);
  if (p.gatefold) tags.push("Gatefold");
  if (p.etched) tags.push("Etched");
  if (p.singleSided) tags.push("Single-sided");
  if (p.rpm === 45) tags.push("45 RPM");
  if (p.limited) tags.push("Limited");
  return tags;
}
