/**
 * The desktop's windows, apps and menus: one description that Astro renders
 * from and the window manager in app.js runs on.
 */
import {
  bookArt,
  fileArt,
  gamesArt,
  labsArt,
  libraryArt,
  mac,
  photoArt,
  researchArt,
  savedArt,
  scienceArt,
  soundArt,
  vinylArt,
  writingArt,
} from "./art";

/** Preview windows, in page order, and their titles. */
export const previewNames = {
  hello: "Read Me",
  science: "Figures",
  photo: "Photography",
  notes: "Writing",
  music: "Groovebox",
  library: "Library",
  vinyl: "Vinyl",
  labs: "Labs",
  research: "Research",
  games: "Games",
} as const;
export type PreviewId = keyof typeof previewNames;
export const previewIds = Object.keys(previewNames) as PreviewId[];
/** The paint each preview shows in the dock (the window's own --paint in desktop.css). */
export const previewPaint: Record<PreviewId, string> = {
  hello: "var(--peach)",
  science: "#a6d1fc",
  photo: "var(--mint)",
  notes: "var(--lilac)",
  music: "var(--pink)",
  library: "#f8d287",
  vinyl: "var(--vinyl)",
  labs: "#a1e4b0",
  research: "#f9da8b",
  games: "#9fe3ec",
};
/** The app each preview opens full screen. */
export const sections = {
  hello: "about",
  notes: "archive",
  photo: "gallery",
  music: "groovebox",
  library: "library",
  science: "figures",
  labs: "labs",
  vinyl: "vinyl",
  research: "research",
  games: "games",
} as const;
export const extraIds = ["library", "vinyl", "labs", "research", "games"];
/** The windows a fresh desktop opens with. The rest open from their icons, the menus or the dock. */
export const startOpen: PreviewId[] = ["hello", "notes", "photo", "research", "games", "music"];

/** Apps: [name, paint, glyph, x %, y %, width %, height %]. */
export const apps = {
  archive: ["Writing", "#cbb9ff", writingArt, 11.8, 5.2, 72, 88],
  gallery: ["Photography", "#8fdac5", photoArt, 17.3, 4, 74, 89],
  library: ["Library", "#f8d287", libraryArt, 9.8, 7.2, 74.5, 88],
  vinyl: ["Vinyl", "var(--vinyl)", vinylArt, 21, 8.4, 68, 87],
  groovebox: ["Groovebox", "#f7afca", soundArt, 25, 12, 63, 78],
  figures: ["Figures", "#a4d0ff", scienceArt, 14.8, 3, 75, 92],
  labs: ["Labs", "#ace8af", labsArt, 12, 9.8, 70, 84],
  games: ["Games", "#9fe3ec", gamesArt, 16, 7, 66, 84],
  about: ["My story", "#ffb17f", mac, 20, 6, 61, 87],
  research: ["Research", "#f9da8b", researchArt, 18, 6, 62, 85],
  book: ["Effective DevRel", "#ffa07c", bookArt, 23, 9, 57, 83],
  help: ["Help", "#fbe58b", fileArt, 27, 9, 52, 80],
} as const satisfies Record<string, readonly [string, string, string, number, number, number, number]>;
export type AppId = keyof typeof apps;
export const appIds = Object.keys(apps) as AppId[];
export const appStyle = (id: AppId) => {
  const [, paint, , x, y, w, h] = apps[id];
  return `--paint:${paint};--appX:${x}%;--appY:${y}%;--wide:${w}%;--high:${h}%`;
};

/** A view's title, by the first part of its code. */
export const viewTitles: Record<string, string> = {
  archive: "Writing",
  bookmarks: "Bookmarks",
  gallery: "Photography",
  photoTable: "Photography",
  photoMap: "Photography",
  library: "Library",
  volume: "Library",
  vinyl: "Vinyl",
  record: "Vinyl",
  figures: "Figures",
  figure: "Figures",
  labs: "Labs",
  experiment: "Labs",
  games: "Games",
  groovebox: "Groovebox",
  picture: "Photograph",
  read: "Reader",
  about: "My story",
  research: "Research",
  book: "Effective DevRel",
  help: "Help",
};
/** Views that sit under another: their back button returns to it. */
export const parentView: Record<string, string> = {
  read: "archive",
  volume: "library",
  picture: "gallery",
  figure: "figures",
  record: "vinyl",
  experiment: "labs",
};
/** Addresses that show another view in a different state: they share its element. */
const sameView: Record<string, string> = { bookmarks: "archive", photoTable: "gallery", photoMap: "gallery" };
export const viewKey = (code: string) => sameView[code] ?? code;
export const appFor = (code: string): AppId => {
  const kind = viewKey(code.split(":")[0]);
  return (parentView[kind] || kind) as AppId;
};

/** Desktop icons: the left column, then the right. */
export const folderIcons = [
  ["Writing", "archive", writingArt],
  ["Photography", "gallery", photoArt],
  ["Research", "research", researchArt],
  ["My book", "book", bookArt],
  ["Figures", "figures", scienceArt],
  ["Saved", "bookmarks", savedArt],
] as const;
export const sideIcons = [
  ["Figures", "figures", scienceArt, "scienceShortcut"],
  ["Library", "library", libraryArt, ""],
  ["Vinyl", "vinyl", vinylArt, ""],
  ["Groovebox", "groovebox", soundArt, ""],
  ["Labs", "labs", labsArt, ""],
  ["Games", "games", gamesArt, ""],
] as const;

/** Menus in the top bar. A target is a view code, an external link key or a desktop action. */
export const fileMenu: [string, string][] = [
  ["My story", "about"],
  ["Writing", "archive"],
  ["Photography", "gallery"],
  ["Library", "library"],
  ["Vinyl", "vinyl"],
  ["Groovebox", "groovebox"],
  ["Figures", "figures"],
  ["Labs", "labs"],
  ["Games", "games"],
  ["Research", "research"],
  ["Effective DevRel", "book"],
  ["Bookmarks", "bookmarks"],
];
export const menus: Record<string, [string, string][]> = {
  File: fileMenu,
  View: [
    ["Sunset", "theme:0"],
    ["Daylight", "theme:1"],
    ["After dark", "theme:2"],
    ["Show desktop", "clear"],
    ["Reset layout", "reset"],
  ],
  // The Window menu lists windows in their reading order, not the dock's.
  Window: (["hello", "photo", "notes", "research", "music", "science", "library", "vinyl", "labs", "games"] as const).map((id) => [previewNames[id], "open:" + id]),
  Help: [
    ["Using this site", "help"],
    ["My story", "about"],
    ["LinkedIn ↗", "work"],
    ["Science & Mathematics ↗", "scienceSite"],
  ],
  Menu: [...fileMenu, ["Change wallpaper", "cycle"], ["Reset layout", "reset"], ["Help", "help"]],
};
export const menuNames = ["File", "View", "Window", "Help", "Menu"];

/** Stacking order on a fresh desktop, bottom first: the apps, then the previews. */
export const initialOrder = [
  ...appIds.map((id) => "app-" + id),
  "games",
  "library",
  "photo",
  "vinyl",
  "notes",
  "labs",
  "science",
  "research",
  "music",
  "hello",
];
