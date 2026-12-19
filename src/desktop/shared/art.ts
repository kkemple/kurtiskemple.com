/** The desktop's icon artwork and small glyphs, as SVG markup. */

export const svg = (inside: string, view = "0 0 24 24") =>
  `<svg aria-hidden="true" viewBox="${view}" fill="none" stroke="currentColor" stroke-width="1.6">${inside}</svg>`;

const arrows = {
  r: "M3 12h18m-8-8 8 8-8 8",
  l: "M21 12H3m8-8-8 8 8 8",
  up: "M5 19 19 5M5 5h14v14",
  x: "M5 5l14 14M19 5 5 19",
  d: "M12 3v18m8-8-8 8-8-8",
  plus: "M12 3v18M3 12h18",
  pause: "M9 5v14M15 5v14",
  play: "M6 4l13 8-13 8z",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
};
export type IconName = keyof typeof arrows;
export const icon = (key: IconName = "r") => `<span class="icon">${svg(`<path d="${arrows[key]}"/>`)}</span>`;

const glyphs = {
  search: "M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Z",
  shelf: "M3 4h4v16H3zM8 6h4v14H8zm6 0 4-1 4 14-4 1z",
  bookmark: "M5 3h14v18l-7-5-7 5z",
  check: "m4 12 5 5L20 6",
  pause: "M8 5v14m8-14v14",
  reading: "M2 5q5-2 10 1 5-3 10-1v15q-5-2-10 1-5-3-10-1ZM12 6v15",
  page: "M5 2h10l4 4v16H5ZM14 2v5h5M8 11h8m-8 4h8m-8 4h5",
  folder: "M2 5h8l3 3h9v11H2ZM2 10h20",
  disc: "M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM5 12q1-6 7-7m7 7q-1 6-7 7",
  rows: "M4 5h16M4 12h16M4 19h16",
  next: "m9 5 7 7-7 7",
  minus: "M4 12h16",
  plus: "M4 12h16M12 4v16",
  star: "M12 2l3 6.6 7.4.8-5.5 5 1.6 7.1L12 18l-6.5 3.5 1.6-7.1-5.5-5 7.4-.8z",
};
export type GlyphName = keyof typeof glyphs;
export const glyph = (name: GlyphName) =>
  `<span class="miniGlyph">${svg(`<path stroke-linecap="round" stroke-linejoin="round" d="${glyphs[name]}"/>`)}</span>`;

export const rowsIcon = svg('<path d="M3 5h18M3 12h18M3 19h18"/>');
export const sliderIcon = svg(
  '<path d="M2 7h5m4 0h11M2 17h11m4 0h5"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
);
export const searchIcon = svg('<circle cx="10" cy="10" r="6.6"/><path d="m15 15 6 6" stroke-width="2.2"/>');

const art = (inner: string) =>
  `<svg viewBox="0 0 32 32" fill="none" stroke="#22223d" stroke-width="1.25" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

export const mac = art(
  '<path fill="#ddd6bc" d="M6 2h20v23H6zM5 26h22v4H5z"/><rect x="8" y="4" width="16" height="14" rx="2.5" fill="#94e1d0"/><path d="M13 8v3m6-3v3m-6 2q3 4 6 0m-3 9h7M9 22h2"/>',
);
export const fileArt = art('<path fill="#fff" d="M6 2h13l7 7v21H6z"/><path d="M19 2v7h7m-16 4h12m-12 4h12m-12 4h8"/>');

export const writingArt = art(
  '<path fill="#fca758" d="M2 6h10l3 3h15v18H2z"/><path fill="#fffef7" d="M6 4h15l5 5v14H6z"/><path d="M21 4v5h5M8 8h9M8 11h13"/><path fill="#ffdc55" d="M1 13h12l2-2h16l-2 16H3z"/><path stroke="#fff5b8" d="M4 15h9l3-2h12"/><path d="M7 24h6"/>',
);
export const photoArt = art(
  '<g transform="rotate(9 17 14)"><path fill="#e2d9f6" d="M6 3h22v24H6z"/></g><g transform="rotate(-9 15 16)"><path fill="#fff9e9" d="M4 6h22v23H4z"/><path fill="#95daf8" d="M6 8h18v16H6z"/><circle fill="#ffde58" cx="19" cy="12" r="2.2"/><path fill="#59b89c" d="m6 19 5-6 6 7 3-4 4 4v4H6z"/><path d="M10 26h10"/></g>',
);
export const researchArt = art(
  [0, 60, 120]
    .map((a) => `<ellipse stroke-width="1.8" transform="rotate(${a} 16 16)" cx="16" cy="16" rx="15" ry="6"/>`)
    .join("") +
    '<circle cx="16" cy="16" r="4" fill="#ffe773"/><circle cx="23" cy="4" r="2.8" fill="#fa877e"/><circle cx="4" cy="19" r="2" fill="#92eee4"/>',
);
export const bookArt = art(
  '<path fill="#f87959" d="m4 7 17-5 6 3v22L10 31l-6-3z"/><path fill="#fff8df" d="m4 7 17-5 6 3-17 5z"/><path d="M10 10v21m4-2V9m3 4 7-2m-7 6 7-2"/><path stroke="#ffdd72" d="m6 11 2 1m-2 12 2 1"/>',
);
export const scienceArt = art(
  '<path d="M4 3h21l3 3v24H4z" fill="#275bc4"/><path stroke="#98bdf8" stroke-width=".6" d="M6 8h20M6 13h20M6 18h20M6 23h20M10 5v22M16 5v22M22 5v22"/><g transform="rotate(-26 16 16)" stroke="#e7f5ff"><ellipse cx="16" cy="16" rx="10" ry="6"/><ellipse cx="16" cy="16" rx="5" ry="2.7"/><path d="M8 13q3 0 3 4M19 14q1-4 4-2M15 19v3M7 18l5-1" stroke-width=".85"/></g><path stroke="#c9ff7f" d="m17 27 10-14 2 2-10 13-3 1z" fill="#d2ff82"/>',
);
export const savedArt = art(
  '<path fill="#c0a5eb" d="M3 3h23l3 3v23H3z"/><path fill="#eee" d="M9 3h13v9H9z"/><path fill="#22223d" d="M17 3h3v7h-3z"/><path fill="#fffcde" d="M7 17h18v12H7z"/><path d="M10 20h12m-12 4h8"/>',
);
export const libraryArt = art(
  '<path fill="#665f88" d="M2 26h28v4H2z"/><path fill="#ffaa80" d="M3 4h7v22H3z"/><path fill="#ffe57f" d="M10 7h6v19h-6z"/><path fill="#87d9bf" d="m16 6 7-2 6 20-7 2z"/><path d="M3 9h7M3 22h7m0-11h6m-6 11h6m1-12 7-2m-3 14 7-2"/><path stroke="#fff7db" d="M5 12v7m8-5v5m8-7 2 7"/>',
);
export const vinylArt = art(
  '<path fill="#f794b0" d="M1 4h24v24H1z"/><path d="m3 24 10-16 9 16z" stroke="#fff9db"/><circle cx="18" cy="16" r="13" fill="#292844"/><circle cx="18" cy="16" r="9.5" stroke="#5d5b7d"/><path d="m8.5 12 4-5 3.3 4.5L12 15zm19 8-4 5-3-4 3-4z" fill="#bcadf0" stroke="none"/><circle cx="18" cy="16" r="5" fill="#ffb87e"/><circle cx="18" cy="16" r="1.2" fill="#fffbed"/>',
);
export const labsArt = art(
  '<path fill="#e8eeff" d="M11 2h10v3h-2v7l10 14q1 3-3 3H6q-4 0-3-3l10-14V5h-2Z"/><path fill="#6ed6b2" d="M9 19q4-3 8-1t6 0l6 8q1 3-3 3H6q-4 0-3-3Z"/><path d="M13 5h6m-6 4h3m-3 3h3"/><circle cx="13" cy="23" r="2" fill="#ffdc70"/><circle cx="21" cy="25" r="1" fill="white"/><circle cx="25" cy="8" r="2" fill="#94ede0"/><circle cx="28" cy="3" r="1" fill="#ffcf71"/>',
);
export const gamesArt = art(
  '<path d="M16 9V5q0-2 3-2h4"/><path fill="#9fe3ec" d="M8 9h16q5 0 6 7l1 7q0 5-4 5-3 0-5-4l-1-2H11l-1 2q-2 4-5 4-4 0-4-5l1-7q1-7 6-7z"/><path fill="#22223d" stroke="none" d="M8 14h2v3h3v2h-3v3H8v-3H5v-2h3z"/><circle cx="22" cy="16" r="1.8" fill="#f7afca"/><circle cx="25.5" cy="19.5" r="1.8" fill="#ffe682"/><path d="M14 13h4"/>',
);
export const soundArt = art(
  '<rect fill="#efadcd" x="2" y="4" width="28" height="24" rx="3"/><rect fill="#282744" x="5" y="7" width="22" height="14"/><path stroke="#95ebcb" d="M6 15h4l3-5 4 9 4-6 2 2h3"/><path d="M6 24h8m6 0h2m2 0h2"/>',
);

/** A record without a cover photo gets a line-pattern sleeve drawn from its place in the crate. */
export function sleeveLines(n: number) {
  let paths = "";
  for (let i = 0; i < 25; i++) {
    const a = i / 24;
    let d = "";
    for (let j = 0; j <= 144; j++) {
      const t = (j * Math.PI) / 72;
      const x =
        110 +
        Math.cos(t * (1 + (n % 3)) + a * (n % 2 ? 1.8 : 0.85)) * ((n % 2 ? 40 : 72) + a * 28) +
        11 * Math.cos(3 * t + a * 3);
      const y = 95 + Math.sin(t * (2 + (n % 4)) + 0.2 * n) * (33 + 49 * a) + 8 * Math.cos(t * 3 - a * 2);
      d += (j ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }
    paths += `<path stroke-width="1.25" d="${d}"/>`;
  }
  return svg(paths, "0 0 220 190");
}
