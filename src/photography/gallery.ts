/**
 * Photography, as the desktop (src/desktop/app.js) sees it. The view is one
 * element with one list of photographs (src/components/desktop/views/
 * Gallery.astro); this switches it between Grid, Table and Map, and moves
 * each photograph from where it was to where it goes.
 */
import { createTable, type Table } from "./table";
import { createWindows, type PhotoWindows } from "./windows";
import { photoMode, type PhotoMode } from "./views";

/** A photograph on screen: its center, its width and its angle. */
interface Pose {
  x: number;
  y: number;
  width: number;
  angle: number;
}

interface Gallery {
  root: HTMLElement;
  sheet: HTMLElement;
  links: HTMLAnchorElement[];
  table: Table;
  windows: PhotoWindows;
  mode: PhotoMode;
  place: string;
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let gallery: Gallery | null = null;
let before: Map<HTMLElement, Pose> | null = null;
let sheetScroll = 0;

const find = <T extends HTMLElement>(root: ParentNode, selector: string) => root.querySelector<T>(selector)!;
const printOf = (link: HTMLElement) => find(link, ".negative");

/** Attach to the view the first time it is shown. */
function attach(root: HTMLElement): Gallery {
  const sheet = find(root, ".photoSheet");
  const links = [...root.querySelectorAll<HTMLAnchorElement>(".frameLink")];
  const hint = find(root, ".photoHint");
  const instructions = hint.textContent;
  const table = createTable(find(root, ".photoStage"), links, (link) => {
    hint.textContent = link ? [titleOf(link), link.dataset.place].join(", ") : instructions;
  });
  // A view loses its scroll position while another is in the window.
  sheet.addEventListener("scroll", () => (sheetScroll = sheet.scrollTop), { passive: true });
  return {
    root,
    sheet,
    links,
    table,
    windows: createWindows(root),
    mode: root.dataset.view as PhotoMode,
    place: find(root, '.photoPin[aria-pressed="true"]').dataset.place!,
  };
}

export const titleOf = (link: HTMLElement) => find(link, ".filmTitle > span").textContent!;

/** Where the photographs that can be seen are now. */
function poses({ root, links, table, mode }: Gallery): Map<HTMLElement, Pose> {
  const view = find(root, ".photoStage").getBoundingClientRect();
  const found = new Map<HTMLElement, Pose>();
  for (const link of links) {
    if (link.hidden) continue;
    const print = printOf(link);
    const box = print.getBoundingClientRect();
    if (!box.width || box.bottom < Math.max(0, view.top) || box.top > innerHeight) continue;
    const { angle, scale } = mode === "table" ? table.turn(link) : { angle: 0, scale: 1 };
    found.set(link, { x: box.x + box.width / 2, y: box.y + box.height / 2, width: print.offsetWidth * scale, angle });
  }
  return found;
}

/** Note where the photographs are, before the desktop scrolls or changes the view. */
export function leavingView() {
  before = gallery?.root.isConnected && !reducedMotion.matches ? poses(gallery) : null;
}

/** Start each photograph where it was, and let it move to its new place. */
function glide(g: Gallery, from: Map<HTMLElement, Pose>) {
  const timing = { duration: 380, easing: "cubic-bezier(.3, 0, .1, 1)" };
  for (const [link, to] of poses(g)) {
    const print = printOf(link);
    for (const animation of print.getAnimations()) animation.cancel();
    const start = from.get(link);
    if (!start) {
      print.animate({ opacity: [0, 1] }, timing);
      continue;
    }
    // The print's own frame may be turned and scaled, on the table.
    const { angle, scale } = g.mode === "table" ? g.table.turn(link) : { angle: 0, scale: 1 };
    const turn = (-angle * Math.PI) / 180;
    const dx = (start.x - to.x) / scale;
    const dy = (start.y - to.y) / scale;
    const x = dx * Math.cos(turn) - dy * Math.sin(turn);
    const y = dx * Math.sin(turn) + dy * Math.cos(turn);
    print.animate(
      { transform: [`translate(${x}px, ${y}px) rotate(${start.angle - angle}deg) scale(${start.width / to.width})`, "none"] },
      timing,
    );
  }
}

/** Show the view in a mode. The desktop calls this whenever one of its addresses opens. */
export function showGallery(root: HTMLElement, mode: PhotoMode) {
  const first = gallery?.root !== root;
  if (first) gallery = attach(root);
  const g = gallery!;
  const from = before;
  before = null;
  if (!first && g.mode === mode) {
    g.sheet.scrollTop = sheetScroll;
    return;
  }
  if (g.mode === "table") g.table.leave();
  g.mode = mode;
  root.dataset.view = mode;
  for (const link of root.querySelectorAll<HTMLElement>(".photoViews a")) {
    if (photoMode(link.dataset.action!) === mode) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  for (const part of root.querySelectorAll<HTMLElement>(".photoHint, .printKeys")) part.hidden = mode !== "table";
  for (const part of root.querySelectorAll<HTMLElement>(".photoMap, .photoPlace")) part.hidden = mode !== "map";
  filter(g);
  if (mode === "table") g.table.enter();
  if (!reducedMotion.matches && (from || mode === "table")) glide(g, from ?? new Map());
}

/** The map shows one place's photographs; the other views show them all. */
function filter({ links, sheet, mode, place }: Gallery) {
  for (const link of links) link.hidden = mode === "map" && link.dataset.pin !== place;
  sheet.scrollTop = 0;
}

/** Choose a place on the map. */
export function showPlace(name: string) {
  const g = gallery;
  if (!g || g.place === name) return;
  g.place = name;
  for (const pin of g.root.querySelectorAll<HTMLElement>(".photoPin")) pin.setAttribute("aria-pressed", String(pin.dataset.place === name));
  const count = document.createElement("small");
  count.textContent = String(g.links.filter((link) => link.dataset.pin === name).length);
  find(g.root, ".photoPlace").replaceChildren(name + " ", count);
  if (g.mode === "map") filter(g);
}

/** Toss, Stack and Red light. */
export function arrangePrints(how: string) {
  if (!gallery) return;
  if (how === "toss") gallery.table.toss();
  if (how === "stack") gallery.table.stack();
  if (how === "light") {
    const on = gallery.table.light();
    find(gallery.root, '[data-action="prints:light"]').setAttribute("aria-pressed", String(on));
  }
}

export const openPhoto = (link: HTMLAnchorElement, src: string) => gallery?.windows.open(link, titleOf(link), src);
/** Close the front photograph. False when none is open. */
export const closePhoto = () => gallery?.windows.closeFront() ?? false;
export const closePhotos = () => gallery?.windows.closeAll();
