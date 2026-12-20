/**
 * The crate: a coverflow. The record in front faces you; the rest turn away
 * and stack on either side. Drag or flick it, scroll it, or use the keys; the
 * letter tabs along its back jump to an artist.
 *
 * One motion value, the crate's position counted in records, moves every
 * cover. Each cover works out its own turn from it, so moving the crate
 * renders nothing: React renders only when the crate passes a record. Only the
 * covers near the front are in the page, and those just beyond are fetched and
 * decoded before they come into view.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type AnimationPlaybackControls, type MotionValue } from "motion/react";
import type { VinylRecord } from "../data";
import { LETTERS, PAGE, letterOf, sortName, yearText, type Sort } from "../lib";
import { lift, pull, setFront, tick, toggle } from "../state/actions";
import { store, useVinyl } from "../state/store";
import { Jacket } from "./Jacket";

/** Covers in the page on each side of the front one. */
const WINDOW = 7;
/** Covers fetched and decoded ahead on each side. */
const AHEAD = 12;

/*
 * The covers' geometry, in cover widths and degrees. Each cover sits PITCH
 * from the next and turns further the further it is from the front, up to
 * TURN, where it stops turning and the stack only recedes.
 */
const PITCH = 0.36;
const TURN = 62;
/** How far a cover slides back toward the front as it turns, at full turn. */
const PULL = 0.38;
const DEPTH = 160;

/** How far through its turn a cover is, -1 to 1. */
const turnOf = (c: number) => Math.max(-1, Math.min(1, c * PITCH));
const xOf = (c: number) => `${((c * PITCH - PULL * turnOf(c)) * 100).toFixed(3)}%`;

/** Settling on a record after a key or a click: quick, and no overshoot. */
const SETTLE = { type: "spring", stiffness: 260, damping: 34, restDelta: 0.001 } as const;
/** How far a flick coasts, in records per record-a-second of speed: a scroll view's deceleration (0.998 a millisecond). */
const PROJECT = 0.998 / (1 - 0.998) / 1000;
/** Following a scroll: close behind it. */
const FOLLOW = { type: "spring", stiffness: 700, damping: 70, restDelta: 0.001 } as const;

export function Crate() {
  return (
    <div className="vnlRolo">
      <LetterTabs />
      <Coverflow />
      <Caption />
    </div>
  );
}

/* The covers */

function Coverflow() {
  const R = useVinyl((s) => s.R);
  const ids = useVinyl((s) => s.ids);
  const front = useVinyl((s) => s.front);
  const current = useVinyl((s) => s.current);
  const reduced = useReducedMotion();
  const at = ids.indexOf(front);
  const n = ids.length;

  const pos = useMotionValue(Math.max(0, at));
  const [center, setCenter] = useState(Math.max(0, at));
  const crate = useRef<HTMLDivElement>(null);
  /** The record the crate is turning to on a command, while it turns. Passing others on the way doesn't make them the front. */
  const driving = useRef<number | null>(null);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const seen = useRef({ ids, center: Math.max(0, at) });

  const stop = useCallback(() => {
    anim.current?.stop();
    anim.current = null;
    driving.current = null;
  }, []);

  // Passing a record: the flick of its sleeve, and, when the hand is turning the crate, it comes to the front.
  useMotionValueEvent(pos, "change", (p) => {
    const k = Math.max(0, Math.min(seen.current.ids.length - 1, Math.round(p)));
    if (k === seen.current.center) return;
    seen.current.center = k;
    setCenter(k);
    tick();
    if (driving.current == null) setFront(seen.current.ids[k]);
  });

  // A changed list: stand at the front record at once.
  useLayoutEffect(() => {
    if (seen.current.ids === ids) return;
    stop();
    const k = Math.max(0, at);
    seen.current = { ids, center: k };
    setCenter(k);
    pos.jump(k);
  }, [ids, at, pos, stop]);

  // The front record changed from outside the crate's own turning (a key, a tab, Dig): turn to it.
  useLayoutEffect(() => {
    if (at < 0 || seen.current.ids !== ids) return;
    if (driving.current === at) return;
    // Passing it while turning by hand made it the front: the crate is already there.
    if (driving.current == null && Math.round(pos.get()) === at) return;
    if (reduced) {
      stop();
      pos.jump(at);
      return;
    }
    anim.current?.stop();
    driving.current = at;
    const mine = (anim.current = animate(pos, at, SETTLE));
    void mine.finished.then(() => {
      if (anim.current === mine) {
        anim.current = null;
        driving.current = null;
      }
    });
  }, [at, ids, pos, reduced, stop]);

  useEffect(() => stop, [stop]);

  /* Dragging and flicking */
  const drag = useRef<{ id: number; x0: number; y0: number; p0: number; unit: number; moved: boolean; trail: { t: number; p: number }[] } | null>(null);

  const rubber = (p: number) => {
    const max = seen.current.ids.length - 1;
    if (p < 0) return -(1 - 1 / (1 - p * 0.6)) / 0.6;
    if (p > max) return max + (1 - 1 / (1 + (p - max) * 0.6)) / 0.6;
    return p;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button) return;
    const card = crate.current?.querySelector<HTMLElement>(".vnlCard");
    const unit = (card?.offsetWidth || 280) * 0.42;
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, p0: 0, unit, moved: false, trail: [] };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) {
      const dx = e.clientX - d.x0,
        dy = e.clientY - d.y0;
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      // Up and down is the page scrolling, not the crate.
      if (Math.abs(dy) > Math.abs(dx)) {
        drag.current = null;
        return;
      }
      // The hand takes the crate from wherever it is, turning or not.
      stop();
      d.moved = true;
      d.x0 = e.clientX;
      d.p0 = pos.get();
      d.trail.push({ t: e.timeStamp, p: d.p0 });
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.classList.add("dragging");
    }
    const p = rubber(d.p0 - (e.clientX - d.x0) / d.unit);
    pos.set(p);
    d.trail.push({ t: e.timeStamp, p });
    while (d.trail.length > 2 && e.timeStamp - d.trail[0].t > 100) d.trail.shift();
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    e.currentTarget.classList.remove("dragging");
    const ids = seen.current.ids;
    if (!d.moved) {
      // A tap: the front cover goes on the deck; one beside it comes to the front.
      const k = Number((e.target as Element).closest<HTMLElement>("[data-k]")?.dataset.k);
      if (Number.isNaN(k)) return;
      if (ids[k] === store.get().front) pull(ids[k], true);
      else {
        tick(true);
        setFront(ids[k]);
      }
      return;
    }
    const first = d.trail[0],
      last = d.trail[d.trail.length - 1];
    const dt = (last.t - first.t) / 1000;
    const velocity = dt > 0 && e.timeStamp - last.t < 60 ? Math.max(-40, Math.min(40, (last.p - first.p) / dt)) : 0;
    // Where the flick would coast to, as a scroll view decelerates, rounded to a record; the crate springs there carrying the flick's speed.
    const k = Math.max(0, Math.min(ids.length - 1, Math.round(pos.get() + (reduced ? 0 : velocity * PROJECT))));
    const mine = (anim.current = animate(pos, k, { ...SETTLE, velocity: reduced ? 0 : velocity }));
    void mine.finished.then(() => {
      if (anim.current === mine) anim.current = null;
    });
  };

  const onPointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    e.currentTarget.classList.remove("dragging");
    anim.current = animate(pos, Math.max(0, Math.min(seen.current.ids.length - 1, Math.round(pos.get()))), SETTLE);
  };

  /* Scrolling: the crate follows the wheel or trackpad, and settles on a record when the gesture ends. */
  useEffect(() => {
    const el = crate.current;
    if (!el) return;
    let target = 0,
      last = 0,
      gap = 0,
      origin = 0,
      timer = 0;
    /** Scrolled pixels to a record: a mouse wheel's notch turns one. */
    const UNIT = 100;
    const settle = () => {
      timer = 0;
      const max = seen.current.ids.length - 1;
      const dir = Math.sign(target - origin);
      // Leaning the way it was going: a short, slow scroll still turns one record.
      const k = Math.max(0, Math.min(max, dir > 0 ? Math.ceil(target - 0.2) : dir < 0 ? Math.floor(target + 0.2) : Math.round(target)));
      const mine = (anim.current = animate(pos, k, SETTLE));
      void mine.finished.then(() => {
        if (anim.current === mine) anim.current = null;
      });
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!d) return;
      e.preventDefault();
      const px = e.deltaMode === 1 ? d * 40 : e.deltaMode === 2 ? d * 800 : d;
      const max = seen.current.ids.length - 1;
      if (!timer) {
        driving.current = null;
        origin = target = Math.round(pos.get());
        gap = 0;
      } else gap = e.timeStamp - last;
      last = e.timeStamp;
      target = Math.max(-0.3, Math.min(max + 0.3, target + px / UNIT));
      anim.current?.stop();
      if (reduced) pos.jump(Math.max(0, Math.min(max, Math.round(target))));
      else anim.current = animate(pos, target, FOLLOW);
      clearTimeout(timer);
      // The gesture has ended when the events stop for longer than their rhythm.
      timer = window.setTimeout(settle, gap ? Math.min(1000, Math.max(100, Math.ceil(gap / 10) * 24)) : 260);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      clearTimeout(timer);
    };
  }, [pos, reduced]);

  /* Keys */
  const typed = useRef({ text: "", at: 0 });
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const s = store.get();
    const at = s.ids.indexOf(s.front);
    if (e.shiftKey && e.key.startsWith("Arrow")) {
      e.preventDefault();
      tick(true);
      const to = jumpLetter(s.R, s.ids, s.front, e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1, s.sort);
      if (to != null) setFront(to);
      return;
    }
    const moves: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, PageDown: PAGE, PageUp: -PAGE, Home: -1e4, End: 1e4 };
    if (e.key in moves) {
      e.preventDefault();
      if (at < 0) return;
      tick(true);
      setFront(s.ids[Math.max(0, Math.min(s.ids.length - 1, at + moves[e.key]))]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (s.front === s.current) toggle();
      else pull(s.front, false);
    } else if (e.key === "Escape" && s.phase !== "idle") {
      e.preventDefault();
      e.stopPropagation();
      lift();
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      // Typing jumps to an artist or a title.
      e.preventDefault();
      const t = typed.current;
      t.text = e.timeStamp - t.at > 800 ? e.key.toLowerCase() : t.text + e.key.toLowerCase();
      t.at = e.timeStamp;
      const order = [...s.ids.slice(at + (t.text.length === 1 ? 1 : 0)), ...s.ids.slice(0, at + 1)];
      const hit = order.find((i) => sortName(s.R[i].artist).startsWith(t.text) || sortName(s.R[i].title).startsWith(t.text));
      if (hit != null) setFront(hit);
    }
  };

  // Fetch and decode the covers just beyond the window, nearest first, so they are ready before they turn into view.
  useEffect(() => {
    for (let d = 0; d <= AHEAD; d++) for (const k of d ? [center + d, center - d] : [center]) if (ids[k] != null) warm(R[ids[k]].cover);
  }, [center, ids, R]);

  const lo = Math.max(0, center - WINDOW),
    hi = Math.min(n - 1, center + WINDOW);
  const covers = [];
  for (let k = lo; k <= hi; k++) {
    const i = ids[k];
    // Keyed by its place too: a cover's turn is worked out from its place, so a new place is a new cover.
    covers.push(<Cover key={`${i}@${k}`} r={R[i]} i={i} k={k} n={n} pos={pos} selected={i === front} on={i === current} />);
  }

  return (
    <div
      ref={crate}
      className="vnlCrate"
      role="listbox"
      tabIndex={0}
      aria-label="Crate of records. Arrow keys flip through it, typing jumps to an artist, Enter pulls one."
      aria-activedescendant={at >= 0 ? `vnl-o-${front}` : undefined}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onDragStart={(e) => e.preventDefault()}
    >
      <div className="vnlStack">{covers}</div>
    </div>
  );
}

const warmed = new Set<string>();
function warm(src: string | undefined) {
  if (!src || warmed.has(src)) return;
  warmed.add(src);
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  void img.decode().catch(() => warmed.delete(src));
}

interface CoverProps {
  r: VinylRecord;
  i: number;
  /** Its place in the crate as filtered. */
  k: number;
  n: number;
  pos: MotionValue<number>;
  selected: boolean;
  on: boolean;
}

const Cover = memo(function Cover({ r, i, k, n, pos, selected, on }: CoverProps) {
  const c = useTransform(pos, (p) => k - p);
  const x = useTransform(c, xOf);
  const z = useTransform(c, (c) => -DEPTH * Math.abs(turnOf(c)));
  const rotateY = useTransform(c, (c) => -TURN * turnOf(c));
  const shade = useTransform(c, (c) => 0.38 * Math.abs(turnOf(c)));
  return (
    <motion.div
      className={on ? "vnlCard on" : "vnlCard"}
      role="option"
      id={`vnl-o-${i}`}
      data-k={k}
      aria-selected={selected}
      aria-posinset={k + 1}
      aria-setsize={n}
      aria-label={`${r.title}, ${r.artist}`}
      style={{ x, z, rotateY }}
    >
      <Jacket r={r} i={i} loading="eager" priority={selected ? "high" : "auto"} />
      <motion.i className="vnlShade" style={{ opacity: shade }} />
    </motion.div>
  );
});

/* The letter tabs */

/** The first record filed under L, or under the next letter that has any. */
function firstAt(R: VinylRecord[], ids: number[], L: string, sort: Sort) {
  for (let k = LETTERS.indexOf(L); k < LETTERS.length; k++) {
    const hit = ids.find((i) => letterOf(R[i], sort) === LETTERS[k]);
    if (hit != null) return hit;
  }
  return ids[ids.length - 1];
}

/** Shift and an arrow: to the next divider, or back to the start of this one (then the one before). */
function jumpLetter(R: VinylRecord[], ids: number[], front: number, dir: 1 | -1, sort: Sort) {
  if (!ids.length) return null;
  const at = ids.indexOf(front);
  const L = letterOf(R[front], sort);
  let p = at;
  if (dir > 0) while (p < ids.length - 1 && letterOf(R[ids[p]], sort) === L) p++;
  else {
    const start = ids.findIndex((i) => letterOf(R[i], sort) === L);
    p = start < at ? start : Math.max(0, start - 1);
    if (p !== start) {
      const prevL = letterOf(R[ids[p]], sort);
      p = ids.findIndex((i) => letterOf(R[i], sort) === prevL);
    }
  }
  return ids[p] === front ? null : ids[p];
}

/**
 * The dividers: a tab for each letter along the back of the crate, as in a
 * record shop's bin. A tab lands on the first record filed under it; a letter
 * with none lands on the next one that has some. Drag along the tabs to riffle.
 * One tab stop: the arrows move between the tabs, Enter or Space files through.
 */
function LetterTabs() {
  const R = useVinyl((s) => s.R);
  const ids = useVinyl((s) => s.ids);
  const sort = useVinyl((s) => s.sort);
  const onL = useVinyl((s) => (s.ids.includes(s.front) ? letterOf(s.R[s.front], s.sort) : ""));
  const have = useMemo(() => new Set(ids.map((i) => letterOf(R[i], sort))), [ids, R, sort]);
  const [focusL, setFocusL] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const scrub = useRef<string | null>(null);
  const roving = focusL ?? (onL || LETTERS[0]);

  const jumpTo = (L: string) => {
    const s = store.get();
    const i = firstAt(s.R, s.ids, L, s.sort);
    if (i != null && i !== s.front) setFront(i);
  };
  const under = (cx: number) => {
    const b = bar.current!.getBoundingClientRect();
    return LETTERS[Math.max(0, Math.min(LETTERS.length - 1, Math.floor(((cx - b.left) / b.width) * LETTERS.length)))];
  };

  useEffect(() => {
    if (focusL) bar.current?.querySelector<HTMLElement>(`[data-l="${focusL}"]`)?.focus();
  }, [focusL]);

  return (
    <div
      ref={bar}
      className="vnlIndex"
      role="toolbar"
      aria-label="Jump to a letter"
      onPointerDown={(e) => {
        if (e.button) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.classList.add("scrub");
        scrub.current = under(e.clientX);
        tick(true);
        jumpTo(scrub.current);
      }}
      onPointerMove={(e) => {
        if (scrub.current == null) return;
        const L = under(e.clientX);
        if (L === scrub.current) return;
        scrub.current = L;
        tick(true);
        jumpTo(L);
      }}
      onPointerUp={(e) => {
        scrub.current = null;
        e.currentTarget.classList.remove("scrub");
      }}
      onPointerCancel={(e) => {
        scrub.current = null;
        e.currentTarget.classList.remove("scrub");
      }}
      onKeyDown={(e) => {
        const L = (e.target as HTMLElement).dataset.l;
        if (!L) return;
        const k = LETTERS.indexOf(L);
        const to = ({ ArrowLeft: k - 1, ArrowRight: k + 1, Home: 0, End: LETTERS.length - 1 } as Record<string, number>)[e.key];
        if (to != null) {
          e.preventDefault();
          setFocusL(LETTERS[Math.max(0, Math.min(LETTERS.length - 1, to))]);
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          jumpTo(L);
        }
      }}
      onFocus={(e) => setFocusL((e.target as HTMLElement).dataset.l ?? null)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusL(null);
      }}
    >
      {[...LETTERS].map((L) => (
        <button
          key={L}
          type="button"
          data-l={L}
          tabIndex={L === roving ? 0 : -1}
          className={[have.has(L) ? "" : "none", L === onL ? "on" : ""].filter(Boolean).join(" ") || undefined}
          aria-current={L === onL ? true : undefined}
          aria-label={L === "#" ? "Numbers and symbols" : L}
        >
          {L}
        </button>
      ))}
    </div>
  );
}

/* The front record's name, under the crate */

function Caption() {
  const r = useVinyl((s) => s.R[s.front]);
  const pos = useVinyl((s) => s.ids.indexOf(s.front));
  const n = useVinyl((s) => s.ids.length);
  return (
    <div className="vnlCaption" aria-hidden="true">
      <b>{r.title}</b>
      <span>{[r.artist, yearText(r)].filter(Boolean).join(" · ")}</span>
      <small>{`${pos + 1} / ${n}`}</small>
    </div>
  );
}
