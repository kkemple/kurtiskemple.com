/**
 * The Vinyl app: a listening room. A turntable on one side, the collection
 * on the other, browsed as a crate, a wall of colour or a plain list.
 *
 * The room is built once and moved into whichever view shows it (the crate
 * at /vinyl/ and each record's own address), so what is on the deck carries
 * over. The desktop's small Vinyl window becomes a now-playing stand while
 * the needle is down.
 */
import type { VinylRecord } from "./data";
import * as deck from "./deck";
import Swiper from "swiper";
import { EffectCoverflow, FreeMode, Mousewheel } from "swiper/modules";
import "swiper/css";
import "swiper/css/effect-coverflow";
import "swiper/css/free-mode";

type View = "crate" | "wall" | "list";
type Phase = "idle" | "dropping" | "playing" | "paused" | "runout";

const FORMATS: [string, string][] = [
  ["all", "All formats"],
  ["lp", "LP"],
  ["2lp", "2×LP"],
  ["3lp", "3×LP and up"],
  ["small", "Singles and EPs"],
];
/** Records shown in depth on each side of the one in front. */
const DEPTH = 8;
/** The fallback's preview length, as long as Spotify's. */
const PREVIEW_MS = 30000;

let R: VinylRecord[] = [];
let address: (i: number | null) => void = () => {};

const st = {
  q: "",
  fmt: "all",
  view: "crate" as View,
  ids: [] as number[],
  /** The record in front of the crate. */
  front: 0,
  /** The record on the deck. */
  current: 0,
  flipped: false,
  phase: "idle" as Phase,
  stream: "none" as "none" | "wait" | "spotify" | "surface",
  progress: 0,
  /** The preview's length in ms: Spotify's when it reports one. */
  duration: 30000,
};

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’.,]/g, "")
    .trim();
const sortName = (s: string) => norm(s).replace(/^the /, "");
const LETTERS = "#ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** The divider a record files under, as the crate is filed: its artist's first letter ("The" included), or # for numbers. */
const letterOf = (i: number) => {
  const c = norm(R[i].artist).replace(/[^a-z0-9]/g, "").charAt(0).toUpperCase();
  return c >= "A" && c <= "Z" ? c : "#";
};

function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** The same record all day for everyone, picked from those that can play. */
function dayPick() {
  const playable = R.map((r, i) => (r.spotify && r.cover ? i : -1)).filter((i) => i >= 0);
  const day = Math.floor(Date.now() / 864e5);
  return playable[Math.floor(seeded(String(day))() * playable.length)] ?? 0;
}

function formatOf(r: VinylRecord) {
  if (r.press.size < 12 || /single|EP/.test(r.format)) return "small";
  if (r.press.discs >= 3) return "3lp";
  if (r.press.discs === 2) return "2lp";
  return "lp";
}

const yearText = (r: VinylRecord) => (r.year ? String(r.year) : "");
const metaLine = (r: VinylRecord) => [yearText(r), r.format].filter(Boolean).join(" · ");

const ICON = {
  prev: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h2v12H3zM14 2v12L6 8z"/></svg>`,
  next: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 2h2v12h-2zM2 2v12l8-6z"/></svg>`,
  stop: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h10v10H3z"/></svg>`,
};
const clockText = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/* Geometry of the turntable, in the stage's units: 100 wide, 62.5 tall. */
const PIVOT = [94, 7] as const;
const SPINDLE = [66, 31.25] as const;
const ARM = 42;

function discRadius(r: VinylRecord) {
  return (25 * r.press.size) / 12;
}
function labelRadius(r: VinylRecord) {
  return discRadius(r) * (r.press.size === 12 ? 0.34 : 0.44);
}
/** How far the arm turns from rest for the stylus to sit at radius r on the disc. */
function armAngle(r: number) {
  const dx = PIVOT[0] - SPINDLE[0],
    dy = PIVOT[1] - SPINDLE[1];
  const k = (r * r - dx * dx - dy * dy - ARM * ARM) / (2 * ARM);
  const phi = Math.atan2(dy, dx) + Math.acos(Math.max(-1, Math.min(1, k / Math.hypot(dx, dy))));
  return (phi * 180) / Math.PI - 90;
}

/** What the vinyl looks like: its colour, finish or picture. */
function discFace(r: VinylRecord) {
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

/* The room's elements, built once. */
let room: HTMLElement | null = null;
const el = {} as {
  stage: HTMLElement;
  disc: HTMLElement;
  face: HTMLElement;
  label: HTMLElement;
  ring: SVGTextPathElement;
  speed: SVGTextElement;
  sleeve: HTMLElement;
  front: HTMLElement;
  back: HTMLElement;
  arm: SVGGElement;
  artist: HTMLElement;
  title: HTMLElement;
  meta: HTMLElement;
  tags: HTMLElement;
  play: HTMLButtonElement;
  playText: HTMLElement;
  lift: HTMLButtonElement;
  time: HTMLElement;
  bar: HTMLElement;
  slotNote: HTMLElement;
  flip: HTMLButtonElement;
  status: HTMLElement;
  slot: HTMLElement;
  q: HTMLInputElement;
  fmt: HTMLSelectElement;
  tabs: HTMLButtonElement[];
  count: HTMLElement;
  crate: HTMLElement;
  index: HTMLElement;
  stack: HTMLElement;
  rolo: HTMLElement;
  capTitle: HTMLElement;
  capArtist: HTMLElement;
  capPos: HTMLElement;
  wall: HTMLElement;
  list: HTMLElement;
  none: HTMLElement;
  options: HTMLElement[];
  tiles: HTMLElement[];
  rows: HTMLElement[];
};

function jacket(r: VinylRecord, i: number, eager = false) {
  return r.cover
    ? `<img src="${r.cover}" alt="" ${eager ? "" : 'loading="lazy"'} decoding="async" draggable="false">`
    : `<span class="vnlPlain" style="--paper:${r.pal.base}"><b>${esc(r.title)}</b><small>${esc(r.artist)}</small><i data-n="${i % 5}"></i></span>`;
}

function build() {
  room = document.createElement("div");
  room.className = "vnlRoom";
  room.innerHTML = `
  <section class="vnlDeck" aria-label="Turntable">
    <div class="vnlStage">
      <div class="vnlPlinth"></div>
      <div class="vnlMat"></div>
      <div class="vnlDisc"><div class="vnlFace"></div><div class="vnlGrooves"></div>
        <div class="vnlLabel"><svg viewBox="0 0 100 100" aria-hidden="true"><defs><path id="vnlRing" d="M50,50 m-35,0 a35,35 0 1,1 70,0 a35,35 0 1,1 -70,0"/></defs>
          <text class="vnlRingText"><textPath href="#vnlRing"></textPath></text><text class="vnlSpeed" x="50" y="72" text-anchor="middle"></text></svg><i></i></div>
      </div>
      <div class="vnlSheen"></div>
      <div class="vnlSleeve"><div class="vnlSide vnlFront"></div><div class="vnlSide vnlBack"></div></div>
      <svg class="vnlArm" viewBox="0 0 100 62.5" aria-hidden="true">
        <circle class="vnlArmBase" cx="${PIVOT[0]}" cy="${PIVOT[1]}" r="4.6"/>
        <circle class="vnlArmRest" cx="${PIVOT[0]}" cy="${PIVOT[1] + ARM - 1}" r="1.4"/>
        <g class="vnlArmG">
          <rect class="vnlWeight" x="${PIVOT[0] - 2.4}" y="${PIVOT[1] - 6.5}" width="4.8" height="5" rx="1"/>
          <line class="vnlTube" x1="${PIVOT[0]}" y1="${PIVOT[1]}" x2="${PIVOT[0]}" y2="${PIVOT[1] + ARM - 5}"/>
          <rect class="vnlHead" x="${PIVOT[0] - 1.9}" y="${PIVOT[1] + ARM - 5.5}" width="3.8" height="6" rx=".7"/>
          <circle class="vnlPivotCap" cx="${PIVOT[0]}" cy="${PIVOT[1]}" r="1.8"/>
        </g>
      </svg>
    </div>
    <button type="button" class="vnlFlip" aria-pressed="false">Flip the sleeve</button>
    <div class="vnlInfo">
      <p class="vnlArtist"></p>
      <h3 class="vnlTitle"></h3>
      <p class="vnlMeta"></p>
      <ul class="vnlTags"></ul>
    </div>
    <div class="vnlTransport">
      <button type="button" class="vnlKey vnlPrev" aria-label="Previous record" title="Previous record">${ICON.prev}</button>
      <button type="button" class="vnlBtn vnlPlay"><span class="vnlPlayIcon" aria-hidden="true"></span><span class="vnlPlayText"></span></button>
      <button type="button" class="vnlKey vnlNext" aria-label="Next record" title="Next record">${ICON.next}</button>
      <button type="button" class="vnlKey vnlLift" aria-label="Lift the needle" title="Lift the needle" disabled>${ICON.stop}</button>
      <span class="vnlTime" aria-hidden="true"></span>
    </div>
    <div class="vnlBar" aria-hidden="true"><i></i></div>
    <p class="vnlStatus" role="status"></p>
    <div class="vnlSlot"><p></p></div>
  </section>
  <section class="vnlBrowse" aria-label="The collection">
    <div class="vnlTools">
      <label class="vnlFind"><span class="vnlHide">Search records</span><input type="search" placeholder="Artist or album" autocomplete="off"></label>
      <select aria-label="Format">${FORMATS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select>
      <button type="button" class="vnlBtn vnlDig" title="Pull a record at random">Dig</button>
    </div>
    <div class="vnlTabs" role="group" aria-label="Browse as">
      <button type="button" data-view="crate">Crate</button><button type="button" data-view="wall">Colour wall</button><button type="button" data-view="list">List</button>
    </div>
    <p class="vnlCount" role="status"></p>
    <div class="vnlRolo">
      <div class="vnlIndex" role="toolbar" aria-label="Jump to a letter"></div>
      <div class="vnlCrate swiper" role="listbox" tabindex="0" aria-label="Crate of records. Arrow keys flip through it, typing jumps to an artist, Enter pulls one.">
        <div class="vnlStack swiper-wrapper"></div>
      </div>
      <div class="vnlCaption" aria-hidden="true"><b></b><span></span><small></small></div>
    </div>
    <div class="vnlWall" hidden></div>
    <ol class="vnlList" hidden></ol>
    <p class="vnlNone" hidden>No records match. <button type="button" class="vnlBtn">Clear the search</button></p>
  </section>`;
  const q = <T extends Element = HTMLElement>(s: string) => room!.querySelector(s) as unknown as T;
  Object.assign(el, {
    stage: q(".vnlStage"),
    disc: q(".vnlDisc"),
    face: q(".vnlFace"),
    label: q(".vnlLabel"),
    ring: q("textPath"),
    speed: q(".vnlSpeed"),
    sleeve: q(".vnlSleeve"),
    front: q(".vnlFront"),
    back: q(".vnlBack"),
    arm: q(".vnlArmG"),
    artist: q(".vnlArtist"),
    title: q(".vnlTitle"),
    meta: q(".vnlMeta"),
    tags: q(".vnlTags"),
    play: q(".vnlPlay"),
    playText: q(".vnlPlayText"),
    lift: q(".vnlLift"),
    time: q(".vnlTime"),
    bar: q(".vnlBar i"),
    slotNote: q(".vnlSlot p"),
    flip: q(".vnlFlip"),
    status: q(".vnlStatus"),
    slot: q(".vnlSlot"),
    q: q(".vnlFind input"),
    fmt: q(".vnlTools select"),
    tabs: [...room.querySelectorAll<HTMLButtonElement>(".vnlTabs button")],
    count: q(".vnlCount"),
    crate: q(".vnlCrate"),
    index: q(".vnlIndex"),
    stack: q(".vnlStack"),
    rolo: q(".vnlRolo"),
    capTitle: q(".vnlCaption b"),
    capArtist: q(".vnlCaption span"),
    capPos: q(".vnlCaption small"),
    wall: q(".vnlWall"),
    list: q(".vnlList"),
    none: q(".vnlNone"),
  });

  el.stack.innerHTML = R.map(
    (r, i) => `<div class="vnlCard swiper-slide" role="option" id="vnl-o-${i}" data-i="${i}" aria-selected="false" aria-label="${esc(`${r.title}, ${r.artist}`)}">${jacket(r, i)}</div>`,
  ).join("");
  el.options = [...el.stack.children] as HTMLElement[];
  const byWall = R.map((_, i) => i).sort((a, b) => R[a].wall - R[b].wall);
  el.wall.innerHTML = byWall
    .map((i) => `<button type="button" class="vnlTile" data-i="${i}" style="--c:${R[i].pal.accent}" title="${esc(`${R[i].title} — ${R[i].artist}`)}">${jacket(R[i], i)}<span class="vnlHide">${esc(`${R[i].title}, ${R[i].artist}`)}</span></button>`)
    .join("");
  el.tiles = [...el.wall.children] as HTMLElement[];
  el.list.innerHTML = R.map(
    (r, i) =>
      `<li data-i="${i}"><button type="button" data-i="${i}"><span class="vnlListArt">${jacket(r, i)}</span><b>${esc(r.title)}</b><span>${esc(r.artist)}</span><small>${esc(metaLine(r))}</small></button></li>`,
  ).join("");
  el.rows = [...el.list.children] as HTMLElement[];

  el.play.onclick = toggle;
  el.lift.onclick = () => lift();
  room.querySelector<HTMLButtonElement>(".vnlPrev")!.onclick = () => skip(-1);
  room.querySelector<HTMLButtonElement>(".vnlNext")!.onclick = () => skip(1);

  el.flip.onclick = () => flip();
  el.sleeve.onclick = (e) => {
    if (!(e.target as Element).closest("a")) flip();
  };
  el.q.oninput = () => {
    st.q = el.q.value;
    filter();
  };
  el.fmt.onchange = () => {
    st.fmt = el.fmt.value;
    filter();
  };
  room.querySelector<HTMLButtonElement>(".vnlNone button")!.onclick = () => {
    st.q = el.q.value = "";
    st.fmt = el.fmt.value = "all";
    filter();
    el.q.focus();
  };
  room.querySelector<HTMLButtonElement>(".vnlDig")!.onclick = dig;
  for (const t of el.tabs) t.onclick = () => setView(t.dataset.view as View);
  el.wall.onclick = el.list.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLElement>("button[data-i]");
    if (b) pull(Number(b.dataset.i), true);
  };
  crateInput();
  indexInput();
}

/* Browsing */

function filter() {
  const q = norm(st.q);
  st.ids = R.map((_, i) => i).filter((i) => {
    const r = R[i];
    return (st.fmt === "all" || formatOf(r) === st.fmt) && (!q || norm(`${r.artist} ${r.title}`).includes(q));
  });
  const shown = new Set(st.ids);
  el.tiles.forEach((t) => (t.hidden = !shown.has(Number(t.dataset.i))));
  el.rows.forEach((r, i) => (r.hidden = !shown.has(i)));
  if (!shown.has(st.front)) st.front = st.ids.includes(st.current) ? st.current : (st.ids[0] ?? st.front);
  const n = st.ids.length;
  el.count.textContent = n === R.length ? `${n} records` : `${n} of ${R.length} records`;
  el.none.hidden = n > 0;
  buildIndex();
  paintBrowse();
  jumpCrate();
}

function setView(v: View) {
  st.view = v;
  paintBrowse();
}

function paintBrowse() {
  const empty = !st.ids.length;
  const wasHidden = el.rolo.hidden;
  el.rolo.hidden = el.crate.hidden = st.view !== "crate" || empty;
  el.wall.hidden = st.view !== "wall" || empty;
  el.list.hidden = st.view !== "list" || empty;
  for (const t of el.tabs) t.setAttribute("aria-pressed", String(t.dataset.view === st.view));
  for (const t of el.tiles) t.classList.toggle("on", Number(t.dataset.i) === st.current);
  el.rows.forEach((r, i) => r.classList.toggle("on", i === st.current));
  if (wasHidden && !el.rolo.hidden) jumpCrate();
  else paintCrate();
}

/*
 * The crate is a coverflow (Swiper's coverflow effect): the record in front
 * faces you and the rest turn away and stack on either side. Swipe, drag or
 * scroll through it; a flick coasts and settles on a record.
 */
let flow: Swiper | null = null;
let lastTick = 0;
/** Set while the crate lays itself out again, so the index it passes through isn't taken as a turn. */
let quiet = false;

/** Covers beside the front turn to one angle and stack, rather than turning further the further out they are. */
const sat = (c: number) => Math.max(-1, Math.min(1, c));

function makeFlow() {
  flow = new Swiper(el.crate, {
    modules: [EffectCoverflow, FreeMode, Mousewheel],
    effect: "coverflow",
    centeredSlides: true,
    slidesPerView: "auto",
    grabCursor: true,
    watchSlidesProgress: true,
    speed: reduced() ? 0 : 380,
    slideToClickedSlide: false,
    preventClicks: true,
    coverflowEffect: { rotate: 62, stretch: "38%", depth: 160, scale: 1, modifier: sat as unknown as number, slideShadows: true },
    freeMode: { enabled: true, sticky: true, momentumRatio: 0.6, momentumVelocityRatio: 0.8, momentumBounce: false },
    mousewheel: { enabled: true, sensitivity: 0.8, releaseOnEdges: false },
    on: {
      beforeInit(s) {
        spacing(s);
      },
      // A resize (the crate shown again, the window changed) re-seats Swiper on its own index, which can be stale: put st.front back.
      beforeResize(s) {
        quiet = true;
        spacing(s);
      },
      resize(s) {
        const at = st.ids.indexOf(st.front);
        if (at >= 0 && s.slides.length === st.ids.length && s.activeIndex !== at) s.slideTo(at, 0);
        quiet = false;
      },
      activeIndexChange(s) {
        if (quiet) return;
        const i = st.ids[s.activeIndex];
        if (i == null || i === st.front) return;
        st.front = i;
        tick();
        paintFront();
      },
      click(s) {
        const k = s.clickedIndex;
        if (k == null || k < 0) return;
        const i = st.ids[k];
        if (i === st.front) pull(i, true);
        else s.slideTo(k);
      },
    },
  });
}

/** The covers in the stacks overlap: each sits a little over a third of a cover from the next. */
function spacing(s: Swiper) {
  const w = el.options.find((o) => o.isConnected)?.offsetWidth || 0;
  s.params.spaceBetween = -Math.round(w * 0.64);
}

/** The soft flick of a cover going past, kept out from under Spotify. */
function tick(allowStart = false) {
  const now = performance.now();
  if (now - lastTick < 28 || ((st.stream === "spotify" || st.stream === "wait") && st.phase !== "idle" && st.phase !== "paused")) return;
  lastTick = now;
  deck.flick(allowStart);
}

/** Mark the record in front: its name under the crate, its letter, and the listbox's active option. */
function paintFront() {
  const at = st.ids.indexOf(st.front);
  st.ids.forEach((i) => el.options[i].classList.toggle("on", i === st.current));
  for (const o of el.options) o.setAttribute("aria-selected", String(Number(o.dataset.i) === st.front));
  paintIndex();
  if (at < 0) {
    el.crate.removeAttribute("aria-activedescendant");
    return;
  }
  el.crate.setAttribute("aria-activedescendant", `vnl-o-${st.front}`);
  const r = R[st.front];
  el.capTitle.textContent = r.title;
  el.capArtist.textContent = [r.artist, yearText(r)].filter(Boolean).join(" · ");
  el.capPos.textContent = `${at + 1} / ${st.ids.length}`;
}

/** Turn the crate to st.front: the desktop's and the room's way to move it. */
function paintCrate(speed?: number) {
  paintFront();
  const at = st.ids.indexOf(st.front);
  // Until the crate has laid out a changed list (jumpCrate), its slides don't match st.ids.
  if (!flow || at < 0 || el.crate.hidden || flow.slides.length !== st.ids.length) return;
  if (flow.activeIndex !== at || Math.abs(flow.translate - flow.snapGrid[at] * -1) > 1) flow.slideTo(at, reduced() ? 0 : speed);
}

/** The crate's list changed (or it was just shown): lay out the records that match and stand at the front one. */
function jumpCrate() {
  el.stack.replaceChildren(...st.ids.map((i) => el.options[i]));
  quiet = true;
  if (!flow) {
    if (el.crate.hidden) {
      quiet = false;
      return paintFront();
    }
    makeFlow();
  } else flow.update();
  paintCrate(0);
  quiet = false;
}

function step(n: number) {
  const at = st.ids.indexOf(st.front);
  if (at < 0) return;
  const next = st.ids[Math.max(0, Math.min(st.ids.length - 1, at + n))];
  if (next === st.front) return;
  st.front = next;
  paintCrate();
}

/*
 * The dividers: a tab for each letter along the back of the crate, as in a
 * record shop's bin. A tab lands on the first record filed under it; a letter
 * with none lands on the next one that has some. Drag along the tabs to riffle.
 */
function buildIndex() {
  const have = new Set(st.ids.map(letterOf));
  el.index.innerHTML = [...LETTERS]
    .map((L) => `<button type="button" data-l="${L}" tabindex="-1"${have.has(L) ? "" : ' class="none"'} aria-label="${L === "#" ? "Numbers and symbols" : L}">${L}</button>`)
    .join("");
  paintIndex();
}

function paintIndex() {
  const at = st.ids.includes(st.front) ? letterOf(st.front) : "";
  const tabs = el.index.children as HTMLCollectionOf<HTMLElement>;
  let roving = false;
  for (const t of tabs) {
    const on = t.dataset.l === at;
    t.classList.toggle("on", on);
    if (on) t.setAttribute("aria-current", "true");
    else t.removeAttribute("aria-current");
    if (!el.index.contains(document.activeElement)) t.tabIndex = on ? 0 : -1;
    if (t.tabIndex === 0) roving = true;
  }
  if (!roving && tabs[0]) tabs[0].tabIndex = 0;
}

/** The first record filed under L, or under the next letter that has any. */
function firstAt(L: string) {
  for (let k = LETTERS.indexOf(L); k < LETTERS.length; k++) {
    const hit = st.ids.find((i) => letterOf(i) === LETTERS[k]);
    if (hit != null) return hit;
  }
  return st.ids[st.ids.length - 1];
}

function jumpTo(L: string) {
  const i = firstAt(L);
  if (i == null || i === st.front) return;
  st.front = i;
  paintCrate();
}

/** Shift and an arrow: to the next divider, or back to the start of this one (then the one before). */
function jumpLetter(dir: 1 | -1) {
  if (!st.ids.length) return;
  const at = st.ids.indexOf(st.front);
  const L = letterOf(st.front);
  let p = at;
  if (dir > 0) while (p < st.ids.length - 1 && letterOf(st.ids[p]) === L) p++;
  else {
    const start = st.ids.findIndex((i) => letterOf(i) === L);
    p = start < at ? start : Math.max(0, start - 1);
    if (p !== start) {
      const prevL = letterOf(st.ids[p]);
      p = st.ids.findIndex((i) => letterOf(i) === prevL);
    }
  }
  if (st.ids[p] === st.front) return;
  st.front = st.ids[p];
  paintCrate();
}

function indexInput() {
  const x = el.index;
  let scrub = false;
  const under = (cx: number) => {
    const b = x.getBoundingClientRect();
    const k = Math.max(0, Math.min(LETTERS.length - 1, Math.floor(((cx - b.left) / b.width) * LETTERS.length)));
    return LETTERS[k];
  };
  let lastL = "";
  x.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    e.preventDefault();
    scrub = true;
    x.setPointerCapture(e.pointerId);
    x.classList.add("scrub");
    lastL = under(e.clientX);
    tick(true);
    jumpTo(lastL);
  });
  x.addEventListener("pointermove", (e) => {
    if (!scrub) return;
    const L = under(e.clientX);
    if (L === lastL) return;
    lastL = L;
    tick(true);
    jumpTo(L);
  });
  const stop = () => {
    scrub = false;
    x.classList.remove("scrub");
  };
  x.addEventListener("pointerup", stop);
  x.addEventListener("pointercancel", stop);
  // A toolbar: one tab stop, arrows move between the tabs, Enter or Space files through.
  x.addEventListener("keydown", (e) => {
    const tabs = [...x.children] as HTMLElement[];
    const k = tabs.indexOf(document.activeElement as HTMLElement);
    if (k < 0) return;
    const to = { ArrowLeft: k - 1, ArrowRight: k + 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to != null) {
      e.preventDefault();
      const t = tabs[Math.max(0, Math.min(tabs.length - 1, to))];
      tabs[k].tabIndex = -1;
      t.tabIndex = 0;
      t.focus();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      jumpTo(tabs[k].dataset.l!);
    }
  });
}

function crateInput() {
  const c = el.crate;
  let typed = "",
    typedAt = 0;
  c.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.shiftKey && e.key.startsWith("Arrow")) {
      e.preventDefault();
      tick(true);
      jumpLetter(e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1);
      return;
    }
    const moves: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, PageDown: DEPTH, PageUp: -DEPTH, Home: -1e4, End: 1e4 };
    if (e.key in moves) {
      e.preventDefault();
      tick(true);
      step(moves[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (st.front === st.current) toggle();
      else pull(st.front, false);
    } else if (e.key === "Escape" && st.phase !== "idle") {
      e.preventDefault();
      e.stopPropagation();
      lift();
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      e.preventDefault();
      typed = e.timeStamp - typedAt > 800 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
      typedAt = e.timeStamp;
      const at = st.ids.indexOf(st.front);
      const order = [...st.ids.slice(at + (typed.length === 1 ? 1 : 0)), ...st.ids.slice(0, at + 1)];
      const hit = order.find((i) => sortName(R[i].artist).startsWith(typed) || sortName(R[i].title).startsWith(typed));
      if (hit != null) {
        st.front = hit;
        paintCrate();
      }
    }
  });
}

function dig() {
  const pool = st.ids.length ? st.ids : R.map((_, i) => i);
  const others = pool.filter((i) => i !== st.current);
  const i = (others.length ? others : pool)[Math.floor(Math.random() * (others.length || pool.length))];
  st.front = i;
  pull(i, true);
}

/* The deck */

function pull(i: number, fromPointer: boolean) {
  if (i === st.current) {
    if (st.phase === "idle" || st.phase === "paused" || st.phase === "runout") toggle();
    return;
  }
  // Picking another record while one plays keeps the music going.
  const keepPlaying = st.phase === "playing" || st.phase === "dropping";
  if (st.phase !== "idle") lift(true);
  st.current = i;
  st.front = st.ids.includes(i) ? i : st.front;
  st.flipped = false;
  paintDeck();
  paintBrowse();
  address(i);
  if (keepPlaying) drop();
  else {
    say(`On the deck: ${R[i].title} by ${R[i].artist}.`);
    cue();
  }
  const top = el.stage.getBoundingClientRect();
  if (fromPointer && (top.bottom < 0 || top.top > innerHeight - 80))
    el.stage.scrollIntoView({ block: "nearest", behavior: reduced() ? "instant" : "smooth" });
}

/** Previous or next record in the crate as it is filtered. */
function skip(dir: 1 | -1) {
  const list = st.ids.length ? st.ids : R.map((_, i) => i);
  const at = list.indexOf(st.current);
  const i = list[(at < 0 ? (dir > 0 ? 0 : list.length - 1) : at + dir + list.length) % list.length];
  st.front = i;
  pull(i, false);
}

function flip() {
  st.flipped = !st.flipped;
  el.sleeve.classList.toggle("flipped", st.flipped);
  el.flip.setAttribute("aria-pressed", String(st.flipped));
}

function say(text: string) {
  el.status.textContent = text;
}

function paintDeck() {
  const r = R[st.current];
  const R0 = discRadius(r);
  el.stage.style.setProperty("--r", String(R0));
  el.stage.style.setProperty("--lab", String(labelRadius(r) / R0));
  el.disc.classList.toggle("picture", r.press.picture && !!r.cover);
  el.disc.classList.toggle("clear", r.press.finish === "clear");
  el.face.style.background = discFace(r);
  el.label.style.setProperty("--label", r.pal.label);
  el.label.style.setProperty("--labelInk", r.pal.labelInk);
  el.ring.textContent = `${r.artist} · ${r.title} · `.toUpperCase().slice(0, 64);
  el.speed.textContent = r.press.rpm === 45 ? "45 RPM" : "33⅓ RPM";
  el.front.innerHTML = jacket(r, st.current, true);
  el.back.innerHTML = `<div class="vnlBackIn" style="--c:${r.pal.accent}">
      <b>${esc(r.title)}</b><span>${esc(r.artist)}</span>
      <dl><dt>Pressing</dt><dd>${esc(r.detail || r.format)}</dd>${r.year ? `<dt>Year</dt><dd>${r.year}</dd>` : ""}</dl>
      <p class="vnlRefs">${r.discogs ? `<a href="${esc(r.discogs)}" target="_blank" rel="noopener">Discogs ↗</a>` : ""}${r.spotify ? `<a href="https://open.spotify.com/album/${r.spotify}" target="_blank" rel="noopener">Spotify ↗</a>` : ""}</p>
    </div>`;
  el.sleeve.classList.toggle("flipped", st.flipped);
  el.flip.setAttribute("aria-pressed", String(st.flipped));
  el.stage.style.setProperty("--accent", r.pal.accent);
  el.artist.textContent = r.artist;
  el.title.textContent = r.title;
  el.meta.textContent = metaLine(r);
  el.tags.innerHTML = [r.press.rpm === 45 ? "45 RPM" : "", ...r.tags.filter((t) => t !== "45 RPM")]
    .filter(Boolean)
    .map((t) => `<li>${esc(t)}</li>`)
    .join("");
  if (spin && st.phase === "idle") {
    spin.cancel();
    spin = null;
  }
  paintArm();
  paintPlay();
}

function paintArm() {
  const r = R[st.current];
  const lead = discRadius(r) - 1.3,
    out = labelRadius(r) + 1.6;
  const angle = st.phase === "idle" ? 0 : armAngle(lead + (out - lead) * Math.min(1, st.progress));
  el.arm.style.transform = `rotate(${angle.toFixed(2)}deg)`;
  el.arm.classList.toggle("tracking", st.phase === "playing" || st.phase === "paused");
}

function paintPlay() {
  const r = R[st.current];
  const label = { idle: "Play", dropping: "Cueing…", playing: "Pause", paused: "Resume", runout: "Play again" }[st.phase];
  el.playText.textContent = label;
  el.play.dataset.state = st.phase;
  el.play.setAttribute("aria-busy", String(st.phase === "dropping"));
  el.lift.disabled = st.phase === "idle";
  room?.classList.toggle("live", st.phase !== "idle");
  document.querySelector("main")?.toggleAttribute("data-vinyl-live", st.phase !== "idle");
  const failed = deck.spotifyFailed();
  el.slot.classList.toggle("empty", !r.spotify || failed || st.stream === "surface");
  el.slotNote.textContent = !r.spotify
    ? "This record isn’t on Spotify. Play gives you the surface noise; the sleeve’s back links to Discogs."
    : failed || st.stream === "surface"
      ? "Spotify’s player didn’t load. Play gives you the surface noise; the sleeve’s back links to the album."
      : "Loading Spotify’s player…";
  paintTime();
  paintMini();
}

function paintTime() {
  const p = Math.min(1, st.progress);
  el.time.textContent = st.phase === "idle" ? clockText(st.duration) : `${clockText(p * st.duration)} / ${clockText(st.duration)}`;
  el.bar.style.width = `${(p * 100).toFixed(2)}%`;
}

/* Spin: the platter takes a moment to reach speed and to stop. */
let spin: Animation | null = null;
let spinRaf = 0;
function setSpin(on: boolean) {
  if (reduced()) return;
  const r = R[st.current];
  if (!spin) {
    if (!on) return;
    spin = el.disc.animate([{ transform: "rotate(0turn)" }, { transform: "rotate(1turn)" }], { duration: r.press.rpm === 45 ? 1333 : 1800, iterations: Infinity });
    spin.playbackRate = 0;
  }
  const a = spin;
  const from = a.playbackRate,
    to = on ? 1 : 0,
    t0 = performance.now(),
    span = on ? 900 : 1600;
  cancelAnimationFrame(spinRaf);
  const tick = (t: number) => {
    const k = Math.min(1, (t - t0) / span);
    a.playbackRate = from + (to - from) * (on ? 1 - (1 - k) ** 2 : k * (2 - k));
    if (k < 1) spinRaf = requestAnimationFrame(tick);
  };
  spinRaf = requestAnimationFrame(tick);
}

let token = 0;
let timers: number[] = [];
let clock = 0;
const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

/** The one play control: play, pause, resume, or play again. */
function toggle() {
  if (st.phase === "idle" || st.phase === "runout") drop();
  else if (st.phase === "paused") resume();
  else if (st.phase === "playing") pause();
  else lift();
}

/** Load the record into Spotify's player without playing, so a click plays at once. */
function cue() {
  const r = R[st.current];
  watchHost();
  if (!r.spotify) return;
  void deck.spotifyCue(r.spotify, false).then(() => paintPlay());
}

function drop() {
  const r = R[st.current];
  if (st.phase !== "idle") lift(true);
  const mine = ++token;
  window.dispatchEvent(new CustomEvent("kk:audio", { detail: { who: "vinyl" } }));
  st.phase = "dropping";
  st.progress = 0;
  st.duration = PREVIEW_MS;
  st.stream = r.spotify && !deck.spotifyFailed() ? "wait" : "surface";
  setSpin(true);
  paintArm();
  paintPlay();
  watchHost();
  say(`Cueing ${r.title}…`);
  if (st.stream === "surface") {
    later(() => token === mine && deck.needleDrop(), reduced() ? 0 : 650);
    return later(() => token === mine && surface(r.spotify ? "Spotify’s player didn’t load, so here’s the surface noise." : "Not on Spotify, so here’s the surface noise."), 700);
  }
  void deck.spotifyPlay(r.spotify).then((ok) => {
    if (token !== mine) return;
    if (!ok) {
      deck.needleDrop();
      return surface("Spotify’s player didn’t load, so here’s the surface noise.");
    }
    later(() => {
      if (token === mine && st.stream === "wait") say("Press play on the Spotify player to start the preview.");
    }, 3500);
  });
}

/** No stream: the needle rides the groove for a preview's length over surface noise. */
function surface(message: string) {
  st.stream = "surface";
  st.phase = "playing";
  deck.surfaceOnly();
  say(message);
  paintPlay();
  runClock();
}

function runClock() {
  const mine = token,
    t0 = performance.now() - st.progress * st.duration;
  cancelAnimationFrame(clock);
  const tick = (t: number) => {
    if (token !== mine || st.phase !== "playing") return;
    st.progress = (t - t0) / st.duration;
    paintArm();
    paintTime();
    paintMini();
    if (st.progress >= 1) runout();
    else clock = requestAnimationFrame(tick);
  };
  clock = requestAnimationFrame(tick);
}

function pause() {
  if (st.phase !== "playing") return;
  if (st.stream === "spotify") deck.spotifyPause();
  cancelAnimationFrame(clock);
  paused("Paused.");
}

/** A paused deck is quiet: the platter stops and the needle stays where it was. */
function paused(message: string) {
  st.phase = "paused";
  deck.surfaceOff();
  setSpin(false);
  say(message);
  paintArm();
  paintPlay();
}

function resume() {
  window.dispatchEvent(new CustomEvent("kk:audio", { detail: { who: "vinyl" } }));
  st.phase = "playing";
  setSpin(true);
  if (st.stream === "spotify") {
    deck.spotifyResume();
    deck.duck();
  } else {
    deck.surfaceOnly();
    runClock();
  }
  say(`Playing ${R[st.current].title}.`);
  paintArm();
  paintPlay();
}

function runout() {
  const r = R[st.current];
  const mine = token;
  cancelAnimationFrame(clock);
  st.phase = "runout";
  st.progress = 1;
  setSpin(true);
  paintArm();
  deck.runout(r.press.rpm);
  say("That’s the end of the preview. Play it again, or pick another record.");
  paintPlay();
  later(() => token === mine && lift(), 14000);
}

function lift(quiet = false) {
  if (st.phase === "idle") return;
  ++token;
  timers.forEach(clearTimeout);
  timers = [];
  cancelAnimationFrame(clock);
  if (quiet) deck.surfaceOff();
  else deck.needleLift();
  if (st.stream === "spotify" || st.stream === "wait") deck.spotifyPause();
  st.phase = "idle";
  st.stream = "none";
  st.progress = 0;
  setSpin(false);
  paintArm();
  paintPlay();
  if (!quiet) say("Needle up.");
}

deck.onPlayback((u) => {
  const r = R[st.current];
  if (st.stream === "surface" || !r || deck.spotifyLoaded() !== r.spotify) return;
  if (u.duration) st.duration = u.duration;
  if (!u.isPaused) {
    if (st.phase !== "playing" || st.stream !== "spotify") {
      // Started here or from the embed's own button: either way the needle is down.
      if (st.phase === "idle" || st.phase === "runout") {
        ++token;
        timers.forEach(clearTimeout);
        timers = [];
        window.dispatchEvent(new CustomEvent("kk:audio", { detail: { who: "vinyl" } }));
      }
      st.stream = "spotify";
      st.phase = "playing";
      deck.duck();
      setSpin(true);
      say(`Playing a preview of ${r.title}.`);
      paintPlay();
    }
  } else if (st.phase === "idle") {
    return;
  } else if (u.duration && u.position >= u.duration - 600) {
    if (st.phase !== "runout") runout();
    return;
  } else if (st.stream === "spotify" && st.phase === "playing") {
    paused("Paused.");
  }
  if (u.duration && st.phase !== "runout") {
    st.progress = u.position / u.duration;
    paintArm();
    paintTime();
    paintMini();
  }
});

/* The Spotify player floats over the deck's slot, or the small window's when the app is shrunk. */
let hostRaf = 0;
let lost = 0;
function visibleSlot(): HTMLElement | null {
  const slots = [el.slot, mini?.slot].filter(Boolean) as HTMLElement[];
  return (
    slots.find((s) => {
      if (s.hidden || !s.isConnected || s.classList.contains("empty")) return false;
      const w = s.closest<HTMLElement>(".win");
      return !!w && !w.hidden && s.getClientRects().length > 0;
    }) ?? null
  );
}
function watchHost() {
  cancelAnimationFrame(hostRaf);
  lost = 0;
  const host = deck.playerHost();
  const frame = () => {
    const sounding = st.stream === "spotify" || st.stream === "wait";
    const slot = R[st.current].spotify && st.stream !== "surface" ? visibleSlot() : null;
    if (!slot) {
      host.hidden = true;
      // Spotify's player has to stay in sight while it plays: out of sight, it pauses.
      if (sounding && st.phase !== "paused" && st.phase !== "idle") {
        if (++lost > 20) pause();
        hostRaf = requestAnimationFrame(frame);
      }
      return;
    }
    lost = 0;
    const win = slot.closest<HTMLElement>(".win")!;
    const space = host.offsetParent?.getBoundingClientRect() ?? new DOMRect();
    const s = slot.getBoundingClientRect();
    const clip = (win.querySelector(".content") ?? win).getBoundingClientRect();
    host.hidden = false;
    Object.assign(host.style, {
      left: `${s.left - space.left}px`,
      top: `${s.top - space.top}px`,
      width: `${s.width}px`,
      height: `${s.height}px`,
      zIndex: getComputedStyle(win).zIndex,
      clipPath: `inset(${Math.max(0, clip.top - s.top)}px ${Math.max(0, s.right - clip.right)}px ${Math.max(0, s.bottom - clip.bottom)}px ${Math.max(0, clip.left - s.left)}px)`,
    });
    hostRaf = requestAnimationFrame(frame);
  };
  hostRaf = requestAnimationFrame(frame);
}

/* The small window: the now-playing stand. */
let mini: { root: HTMLElement; idle: HTMLElement; stand: HTMLElement; disc: HTMLElement; title: HTMLElement; artist: HTMLElement; bar: HTMLElement; slot: HTMLElement; note: HTMLElement; time: HTMLElement; play: HTMLButtonElement } | null = null;

export function mountVinylMini(root: HTMLElement | null) {
  if (!root) return;
  const stand = document.createElement("div");
  stand.className = "vnlMini";
  stand.hidden = true;
  stand.innerHTML = `<div class="vnlMiniTop"><span class="vnlMiniDisc"><i></i></span><div><small>Now spinning</small><strong></strong><span></span></div></div>
    <div class="vnlMiniBar" aria-hidden="true"><i></i></div>
    <p class="vnlMiniNote"><span></span><span class="vnlMiniTime"></span></p>
    <div class="vnlMiniSlot"></div>
    <div class="vnlMiniBtns"><button type="button" class="vnlBtn vnlMiniPlay"></button><button type="button" class="vnlKey" aria-label="Next record" title="Next record">${ICON.next}</button><a href="/vinyl/" data-action="vinyl" class="vnlBtn">Open the deck</a></div>`;
  root.append(stand);
  mini = {
    root,
    idle: root.querySelector(".waxAnchor")!,
    stand,
    disc: stand.querySelector(".vnlMiniDisc")!,
    title: stand.querySelector("strong")!,
    artist: stand.querySelector(".vnlMiniTop div > span")!,
    bar: stand.querySelector(".vnlMiniBar i")!,
    slot: stand.querySelector(".vnlMiniSlot")!,
    note: stand.querySelector(".vnlMiniNote span")!,
    time: stand.querySelector(".vnlMiniTime")!,
    play: stand.querySelector(".vnlMiniPlay")!,
  };
  mini.play.onclick = toggle;
  stand.querySelector<HTMLButtonElement>(".vnlKey")!.onclick = () => skip(1);
  paintMini();
}

function paintMini() {
  if (!mini || !R.length) return;
  const live = st.phase !== "idle";
  const r = R[st.current];
  mini.idle.hidden = live;
  mini.stand.hidden = !live;
  if (!live) return;
  mini.title.textContent = r.title;
  mini.artist.textContent = r.artist;
  mini.disc.style.setProperty("--label", r.pal.label);
  mini.disc.style.setProperty("--face", r.press.color ?? "#141418");
  mini.disc.style.setProperty("--turn", r.press.rpm === 45 ? "1.333s" : "1.8s");
  mini.disc.classList.toggle("spinning", st.phase === "playing" || st.phase === "dropping");
  mini.disc.querySelector("i")!.style.backgroundImage = r.cover ? `url("${r.cover}")` : "none";
  mini.bar.style.width = `${(Math.min(1, st.progress) * 100).toFixed(1)}%`;
  mini.slot.hidden = !(r.spotify && st.stream !== "surface");
  mini.slot.classList.toggle("empty", mini.slot.hidden);
  mini.note.textContent = st.phase === "runout" ? "End of the preview" : st.stream === "surface" ? "Surface noise only" : st.stream === "wait" ? "Cueing…" : st.phase === "paused" ? "Paused" : "Spotify preview";
  mini.time.textContent = `${clockText(Math.min(1, st.progress) * st.duration)} / ${clockText(st.duration)}`;
  mini.play.textContent = { idle: "Play", dropping: "Cueing…", playing: "Pause", paused: "Resume", runout: "Play again" }[st.phase];
}

/* The desktop's hooks */

export function initVinyl(records: VinylRecord[], onAddress: (i: number | null) => void) {
  R = records;
  address = onAddress;
  st.current = st.front = dayPick();
  st.ids = R.map((_, i) => i);
  window.addEventListener("kk:audio", (e) => {
    if ((e as CustomEvent).detail?.who !== "vinyl") lift(true);
  });
  paintMini();
}

/** Show the room in a view. pick is the record whose address was opened. */
export function mountVinyl(node: HTMLElement, pick?: number) {
  const slot = node.querySelector<HTMLElement>("[data-vinyl]");
  if (!slot || !R.length) return;
  const first = !room;
  if (first) build();
  for (const s of node.querySelectorAll<HTMLElement>(".vnlServer")) s.hidden = true;
  if (room!.parentElement !== slot) slot.replaceChildren(room!);
  if (pick != null && pick >= 0 && pick < R.length && pick !== st.current) {
    if (st.phase !== "idle") lift(true);
    st.current = st.front = pick;
    st.flipped = false;
  } else if (pick != null && first) st.front = pick;
  if (first) {
    el.q.value = st.q;
    el.fmt.value = st.fmt;
    filter();
    say(pick == null ? `Record of the day: ${R[st.current].title}. Press Play, or dig through the crate.` : "");
  } else paintBrowse();
  paintDeck();
  if (st.phase === "idle") cue();
  else watchHost();
}

export function stopVinyl() {
  lift(true);
}
