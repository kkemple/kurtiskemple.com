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
  flip: HTMLButtonElement;
  status: HTMLElement;
  slot: HTMLElement;
  q: HTMLInputElement;
  fmt: HTMLSelectElement;
  tabs: HTMLButtonElement[];
  count: HTMLElement;
  crate: HTMLElement;
  stack: HTMLElement;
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
    <div class="vnlInfo">
      <p class="vnlArtist"></p>
      <h3 class="vnlTitle"></h3>
      <p class="vnlMeta"></p>
      <ul class="vnlTags"></ul>
    </div>
    <div class="vnlTransport">
      <button type="button" class="vnlBtn vnlPlay"></button>
      <button type="button" class="vnlBtn vnlFlip" aria-pressed="false">Flip the sleeve</button>
    </div>
    <p class="vnlStatus" role="status"></p>
    <div class="vnlSlot" hidden></div>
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
    <div class="vnlCrate" role="listbox" tabindex="0" aria-label="Crate of records. Arrow keys flip through it, Enter pulls one.">
      <div class="vnlStack"></div>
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
    flip: q(".vnlFlip"),
    status: q(".vnlStatus"),
    slot: q(".vnlSlot"),
    q: q(".vnlFind input"),
    fmt: q(".vnlTools select"),
    tabs: [...room.querySelectorAll<HTMLButtonElement>(".vnlTabs button")],
    count: q(".vnlCount"),
    crate: q(".vnlCrate"),
    stack: q(".vnlStack"),
    wall: q(".vnlWall"),
    list: q(".vnlList"),
    none: q(".vnlNone"),
  });

  el.stack.innerHTML = R.map(
    (r, i) => `<div class="vnlCard" role="option" id="vnl-o-${i}" data-i="${i}" aria-selected="false" aria-label="${esc(`${r.title}, ${r.artist}`)}">${jacket(r, i)}</div>`,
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

  el.play.onclick = () => (st.phase === "idle" ? drop() : lift());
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
}

/* Browsing */

function filter() {
  const q = norm(st.q);
  st.ids = R.map((_, i) => i).filter((i) => {
    const r = R[i];
    return (st.fmt === "all" || formatOf(r) === st.fmt) && (!q || norm(`${r.artist} ${r.title}`).includes(q));
  });
  const shown = new Set(st.ids);
  el.options.forEach((o, i) => (o.hidden = !shown.has(i)));
  el.tiles.forEach((t) => (t.hidden = !shown.has(Number(t.dataset.i))));
  el.rows.forEach((r, i) => (r.hidden = !shown.has(i)));
  if (!shown.has(st.front)) st.front = st.ids.includes(st.current) ? st.current : (st.ids[0] ?? st.front);
  const n = st.ids.length;
  el.count.textContent = n === R.length ? `${n} records` : `${n} of ${R.length} records`;
  el.none.hidden = n > 0;
  paintBrowse();
}

function setView(v: View) {
  st.view = v;
  paintBrowse();
}

function paintBrowse() {
  const empty = !st.ids.length;
  el.crate.hidden = st.view !== "crate" || empty;
  el.wall.hidden = st.view !== "wall" || empty;
  el.list.hidden = st.view !== "list" || empty;
  for (const t of el.tabs) t.setAttribute("aria-pressed", String(t.dataset.view === st.view));
  for (const t of el.tiles) t.classList.toggle("on", Number(t.dataset.i) === st.current);
  el.rows.forEach((r, i) => r.classList.toggle("on", i === st.current));
  paintCrate();
}

function paintCrate() {
  const at = st.ids.indexOf(st.front);
  st.ids.forEach((i, p) => {
    const o = el.options[i];
    const d = p - at;
    o.setAttribute("aria-selected", String(d === 0));
    o.classList.toggle("on", i === st.current);
    if (Math.abs(d) > DEPTH) {
      o.style.visibility = "hidden";
      o.style.transform = `translate3d(-50%, 0, -400px)`;
      return;
    }
    o.style.visibility = "";
    o.style.zIndex = String(100 - Math.abs(d) - (d < 0 ? 0 : 1));
    o.style.setProperty("--shade", String(d > 0 ? Math.min(0.7, d * 0.075) : d < 0 ? 0.25 + -d * 0.06 : 0));
    o.style.transform =
      d === 0
        ? `translate3d(-50%, -9%, 30px) rotateX(4deg)`
        : d > 0
          ? `translate3d(-50%, ${(-d * 4.6).toFixed(1)}%, ${-d * 24}px) rotateX(7deg)`
          : `translate3d(-50%, ${(-d * 1.2).toFixed(1)}%, ${46 - d * 4}px) rotateX(${(-52 + d * 2).toFixed(1)}deg)`;
  });
  if (at >= 0) el.crate.setAttribute("aria-activedescendant", `vnl-o-${st.front}`);
  else el.crate.removeAttribute("aria-activedescendant");
}

function step(n: number) {
  const at = st.ids.indexOf(st.front);
  if (at < 0) return;
  const next = st.ids[Math.max(0, Math.min(st.ids.length - 1, at + n))];
  if (next === st.front) return;
  st.front = next;
  paintCrate();
}

function crateInput() {
  const c = el.crate;
  let wheel = 0;
  c.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      wheel += (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 16 : 1);
      while (Math.abs(wheel) >= 40) {
        step(Math.sign(wheel));
        wheel -= Math.sign(wheel) * 40;
      }
    },
    { passive: false },
  );
  let drag: { y: number; last: number; moved: number; trail: [number, number][] } | null = null;
  let fling = 0;
  c.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    clearTimeout(fling);
    drag = { y: e.clientY, last: e.clientY, moved: 0, trail: [[e.timeStamp, e.clientY]] };
    c.setPointerCapture(e.pointerId);
  });
  c.addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.moved = Math.max(drag.moved, Math.abs(e.clientY - drag.y));
    drag.trail.push([e.timeStamp, e.clientY]);
    if (drag.trail.length > 6) drag.trail.shift();
    // Pulling down tips the front records toward you.
    const steps = Math.trunc((e.clientY - drag.last) / 26);
    if (steps) {
      step(steps);
      drag.last += steps * 26;
    }
  });
  const end = (e: PointerEvent) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.moved < 6) {
      const card = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest<HTMLElement>(".vnlCard");
      if (card) {
        const i = Number(card.dataset.i);
        if (i === st.front) pull(i, true);
        else {
          st.front = i;
          paintCrate();
        }
      }
      return;
    }
    const [t0, y0] = d.trail[0];
    const v = (e.clientY - y0) / Math.max(16, e.timeStamp - t0);
    let left = Math.round(Math.max(-14, Math.min(14, v * 9)));
    let wait = 40;
    const go = () => {
      if (!left) return;
      step(Math.sign(left));
      left -= Math.sign(left);
      wait *= 1.22;
      fling = window.setTimeout(go, wait);
    };
    if (!reduced()) go();
  };
  c.addEventListener("pointerup", end);
  c.addEventListener("pointercancel", () => (drag = null));

  let typed = "",
    typedAt = 0;
  c.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const moves: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, PageDown: DEPTH, PageUp: -DEPTH, Home: -1e4, End: 1e4 };
    if (e.key in moves) {
      e.preventDefault();
      step(moves[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (st.front === st.current && st.phase === "idle") drop();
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
    if (st.phase === "idle") drop();
    return;
  }
  if (st.phase !== "idle") lift(true);
  st.current = i;
  st.front = st.ids.includes(i) ? i : st.front;
  st.flipped = false;
  paintDeck();
  paintBrowse();
  address(i);
  say(`On the deck: ${R[i].title} by ${R[i].artist}.`);
  const top = el.stage.getBoundingClientRect();
  if (fromPointer && (top.bottom < 0 || top.top > innerHeight - 80))
    el.stage.scrollIntoView({ block: "nearest", behavior: reduced() ? "instant" : "smooth" });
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
  el.tags.innerHTML = [r.press.discs > 1 ? `${r.press.discs} discs` : "", r.press.rpm === 45 ? "45 RPM" : "", ...r.tags.filter((t) => t !== "45 RPM")]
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
  el.play.textContent = st.phase === "idle" ? "Drop the needle" : "Lift the needle";
  el.play.classList.toggle("down", st.phase !== "idle");
  el.slot.hidden = !(st.phase !== "idle" && R[st.current].spotify && st.stream !== "surface");
  room?.classList.toggle("live", st.phase !== "idle");
  document.querySelector("main")?.toggleAttribute("data-vinyl-live", st.phase !== "idle");
  paintMini();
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

function drop() {
  const r = R[st.current];
  const mine = ++token;
  window.dispatchEvent(new CustomEvent("kk:audio", { detail: { who: "vinyl" } }));
  st.phase = "dropping";
  st.progress = 0;
  st.stream = r.spotify ? "wait" : "surface";
  setSpin(true);
  paintArm();
  paintPlay();
  watchHost();
  say(`Cueing ${r.title}…`);
  later(() => token === mine && deck.needleDrop(), reduced() ? 0 : 650);
  if (!r.spotify) return later(() => token === mine && surface("This one isn’t on Spotify, so here’s the surface noise. The sleeve’s back links to Discogs."), 700);
  void deck.spotifyPlay(r.spotify).then((ok) => {
    if (token !== mine) return;
    if (!ok) return surface("Spotify didn’t load, so here’s the surface noise. The sleeve’s back links to the album.");
    later(() => {
      if (token === mine && st.stream === "wait") say("Press play on the Spotify player to hear the preview.");
    }, 4000);
  });
}

/** No stream: the needle rides the groove for a preview's length over surface noise. */
function surface(message: string) {
  st.stream = "surface";
  st.phase = "playing";
  deck.surfaceOnly();
  say(message);
  paintPlay();
  const mine = token,
    t0 = performance.now();
  const tick = (t: number) => {
    if (token !== mine) return;
    st.progress = (t - t0) / PREVIEW_MS;
    paintArm();
    paintMini();
    if (st.progress >= 1) runout();
    else clock = requestAnimationFrame(tick);
  };
  clock = requestAnimationFrame(tick);
}

function runout() {
  const r = R[st.current];
  const mine = token;
  st.phase = "runout";
  st.progress = 1;
  paintArm();
  deck.runout(r.press.rpm);
  say("The run-out groove. Lift the needle, or pull another record.");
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
  deck.spotifyPause();
  st.phase = "idle";
  st.stream = "none";
  st.progress = 0;
  setSpin(false);
  paintArm();
  paintPlay();
  if (!quiet) say("Needle up.");
}

deck.onPlayback((u) => {
  if (st.phase === "idle" || st.stream === "surface") return;
  if (!u.isPaused) {
    if (st.stream !== "spotify" || st.phase !== "playing") {
      st.stream = "spotify";
      st.phase = "playing";
      deck.duck();
      setSpin(true);
      say(`Playing a preview of ${R[st.current].title} from Spotify.`);
      paintPlay();
    }
  } else if (u.duration && u.position >= u.duration - 600) {
    if (st.phase !== "runout") runout();
    return;
  } else if (st.stream === "spotify" && st.phase === "playing") {
    st.phase = "paused";
    deck.surfaceOnly();
    say("Paused.");
    paintPlay();
  }
  if (u.duration) {
    st.progress = u.position / u.duration;
    paintArm();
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
      if (s.hidden || !s.isConnected) return false;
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
    const wanted = st.phase !== "idle" && st.stream !== "surface" && !!R[st.current].spotify;
    const slot = wanted ? visibleSlot() : null;
    if (!slot) {
      host.hidden = true;
      if (!wanted) return;
      // Spotify's player has to stay in sight while it plays.
      if (++lost > 20) return lift();
      hostRaf = requestAnimationFrame(frame);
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
let mini: { root: HTMLElement; idle: HTMLElement; stand: HTMLElement; disc: HTMLElement; title: HTMLElement; artist: HTMLElement; bar: HTMLElement; slot: HTMLElement; note: HTMLElement } | null = null;

export function mountVinylMini(root: HTMLElement | null) {
  if (!root) return;
  const stand = document.createElement("div");
  stand.className = "vnlMini";
  stand.hidden = true;
  stand.innerHTML = `<div class="vnlMiniTop"><span class="vnlMiniDisc"><i></i></span><div><small>Now spinning</small><strong></strong><span></span></div></div>
    <div class="vnlMiniBar" aria-hidden="true"><i></i></div>
    <p class="vnlMiniNote"></p>
    <div class="vnlMiniSlot"></div>
    <div class="vnlMiniBtns"><button type="button" class="vnlBtn">Lift the needle</button><a href="/vinyl/" data-action="vinyl" class="vnlBtn">Open the deck</a></div>`;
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
    note: stand.querySelector(".vnlMiniNote")!,
  };
  stand.querySelector("button")!.onclick = () => lift();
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
  mini.note.textContent = st.phase === "runout" ? "Run-out groove" : st.stream === "surface" ? "Surface noise only" : st.stream === "wait" ? "Cueing…" : st.phase === "paused" ? "Paused" : "Spotify preview";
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
    say(pick == null ? `Record of the day: ${R[st.current].title}. Drop the needle, or dig through the crate.` : "");
  } else paintBrowse();
  paintDeck();
  if (st.phase !== "idle") watchHost();
}

export function stopVinyl() {
  lift(true);
}
