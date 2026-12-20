/**
 * The Vinyl app's state: one store, changed only through its reducer and read
 * in components with useSyncExternalStore. The preview's progress changes
 * every frame, so it is a motion value instead: the arm, the clock and the
 * bars follow it without rendering.
 */
import { useSyncExternalStore } from "react";
import { motionValue } from "motion/react";
import type { VinylRecord } from "../data";
import { matching, type Phase, type Sort, type Stream, type View } from "../lib";

export interface VinylState {
  R: VinylRecord[];
  /** Whether the room has been shown yet: it is built the first time. */
  shown: boolean;
  q: string;
  fmt: string;
  /** How the crate and the list are filed. */
  sort: Sort;
  view: View;
  /** The records that match the search and format, in filing order. */
  ids: number[];
  /** The record in front of the crate. */
  front: number;
  /** The record on the deck. */
  current: number;
  flipped: boolean;
  phase: Phase;
  stream: Stream;
  /** The preview's length in ms: Spotify's when it reports one. */
  duration: number;
  /** What the room last announced, for the live region. */
  status: string;
  /** Spotify's player couldn't be reached on the last try. */
  failed: boolean;
  /** Counts the times the room has been put in a view, so what follows its place can look again. */
  seat: number;
}

export type Action =
  | { type: "init"; R: VinylRecord[]; current: number }
  | { type: "show"; pick?: number; status: string }
  | { type: "search"; q: string }
  | { type: "format"; fmt: string }
  | { type: "sort"; sort: Sort }
  | { type: "clear" }
  | { type: "view"; view: View }
  | { type: "front"; i: number }
  | { type: "load"; i: number }
  | { type: "flip" }
  | { type: "playback"; phase: Phase; stream?: Stream; duration?: number }
  | { type: "say"; text: string }
  | { type: "spotify"; failed: boolean };

export const initial: VinylState = {
  R: [],
  shown: false,
  q: "",
  fmt: "all",
  sort: "title",
  view: "crate",
  ids: [],
  front: 0,
  current: 0,
  flipped: false,
  phase: "idle",
  stream: "none",
  duration: 30000,
  status: "",
  failed: false,
  seat: 0,
};

/** Filter again; the front record stays if it still matches, else the one on the deck, else the first. */
function refilter(s: VinylState): VinylState {
  const ids = matching(s.R, s.q, s.fmt, s.sort);
  const front = ids.includes(s.front) ? s.front : ids.includes(s.current) ? s.current : (ids[0] ?? s.front);
  return { ...s, ids, front };
}

export function reducer(s: VinylState, a: Action): VinylState {
  switch (a.type) {
    case "init":
      return refilter({ ...s, R: a.R, current: a.current, front: a.current });
    case "show": {
      const pick = a.pick != null && a.pick >= 0 && a.pick < s.R.length ? a.pick : null;
      let n = { ...s, seat: s.seat + 1 };
      if (pick != null && pick !== s.current) n = { ...n, current: pick, front: pick, flipped: false };
      else if (pick != null && !s.shown) n = { ...n, front: pick };
      if (!s.shown) n = { ...refilter(n), shown: true, status: a.status };
      return n;
    }
    case "search":
      return a.q === s.q ? s : refilter({ ...s, q: a.q });
    case "format":
      return a.fmt === s.fmt ? s : refilter({ ...s, fmt: a.fmt });
    case "sort":
      return a.sort === s.sort ? s : refilter({ ...s, sort: a.sort });
    case "clear":
      return refilter({ ...s, q: "", fmt: "all" });
    case "view":
      return a.view === s.view ? s : { ...s, view: a.view };
    case "front":
      return a.i === s.front ? s : { ...s, front: a.i };
    case "load":
      return { ...s, current: a.i, front: s.ids.includes(a.i) ? a.i : s.front, flipped: false };
    case "flip":
      return { ...s, flipped: !s.flipped };
    case "playback":
      return { ...s, phase: a.phase, stream: a.stream ?? s.stream, duration: a.duration ?? s.duration };
    case "say":
      return { ...s, status: a.text };
    case "spotify":
      return a.failed === s.failed ? s : { ...s, failed: a.failed };
  }
}

type Listener = () => void;
let state = initial;
const listeners = new Set<Listener>();

export const store = {
  get: () => state,
  dispatch(a: Action) {
    const next = reducer(state, a);
    if (next === state) return;
    state = next;
    for (const l of listeners) l();
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

/** Read a slice of the state. The selector must return a primitive or a reference the state already holds. */
export function useVinyl<T>(select: (s: VinylState) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => select(state),
    () => select(initial),
  );
}

/** How far through the preview the needle is, 0 to 1. */
export const progress = motionValue(0);
