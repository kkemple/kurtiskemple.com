/**
 * The Vinyl app's effects: things React doesn't draw, kept in step with the
 * state.
 */
import { useEffect, useLayoutEffect, useRef, type DependencyList, type RefObject } from "react";
import { useReducedMotion, type MotionValue } from "motion/react";
import * as deck from "./deck";
import { pause } from "./state/actions";
import { places } from "./state/places";
import { store, useVinyl } from "./state/store";

/** Paint a motion value into the page directly, every time it changes, without rendering. */
export function usePaint<T>(mv: MotionValue<T>, paint: (v: T) => void, deps: DependencyList) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    paint(mv.get());
    return mv.on("change", paint);
  }, [mv, ...deps]);
}

/**
 * The platter takes a moment to reach speed and to stop. One animation per
 * record: a new record, put on while the platter is still, starts from rest.
 */
export function useSpin(disc: RefObject<HTMLElement | null>, on: boolean, period: number, record: number) {
  const anim = useRef<Animation | null>(null);
  const onRef = useRef(on);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    onRef.current = on;
  });

  useEffect(() => {
    if (onRef.current) return;
    anim.current?.cancel();
    anim.current = null;
  }, [record]);

  useEffect(() => {
    const el = disc.current;
    if (reduced || !el) return;
    if (!anim.current) {
      if (!on) return;
      anim.current = el.animate([{ transform: "rotate(0turn)" }, { transform: "rotate(1turn)" }], { duration: period, iterations: Infinity });
      anim.current.playbackRate = 0;
    }
    const a = anim.current;
    const from = a.playbackRate,
      to = on ? 1 : 0,
      t0 = performance.now(),
      span = on ? 900 : 1600;
    let raf = 0;
    const frame = (t: number) => {
      const k = Math.min(1, (t - t0) / span);
      a.playbackRate = from + (to - from) * (on ? 1 - (1 - k) ** 2 : k * (2 - k));
      if (k < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // The period is read when the animation starts: a record keeps its speed until it stops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, reduced, disc]);

  useEffect(
    () => () => {
      anim.current?.cancel();
      anim.current = null;
    },
    [],
  );
}

/** The slot that can show Spotify's player now: in a window that's open, and not marked empty. */
function visibleSlot(): HTMLElement | null {
  for (const s of [places.deckSlot, places.miniSlot]) {
    if (!s || s.hidden || !s.isConnected || s.classList.contains("empty")) continue;
    const w = s.closest<HTMLElement>(".win");
    if (w && !w.hidden && s.getClientRects().length > 0) return s;
  }
  return null;
}

/**
 * Spotify's player floats over the deck's slot, or the small window's when
 * the app is shrunk, clipped to its window. It has to stay in sight while it
 * plays: out of sight for a moment, the deck pauses.
 */
export function useSpotifyHost() {
  const shown = useVinyl((s) => s.shown);
  const current = useVinyl((s) => s.current);
  const stream = useVinyl((s) => s.stream);
  const phase = useVinyl((s) => s.phase);
  const seat = useVinyl((s) => s.seat);

  useEffect(() => {
    if (!shown) return;
    const host = deck.playerHost();
    let raf = 0,
      lost = 0;
    const frame = () => {
      const s = store.get();
      const sounding = s.stream === "spotify" || s.stream === "wait";
      const slot = s.R[s.current].spotify && s.stream !== "surface" ? visibleSlot() : null;
      if (!slot) {
        host.hidden = true;
        if (sounding && s.phase !== "paused" && s.phase !== "idle") {
          if (++lost > 20) pause();
          raf = requestAnimationFrame(frame);
        }
        return;
      }
      lost = 0;
      const win = slot.closest<HTMLElement>(".win")!;
      const space = host.offsetParent?.getBoundingClientRect() ?? new DOMRect();
      const r = slot.getBoundingClientRect();
      const clip = (win.querySelector(".content") ?? win).getBoundingClientRect();
      host.hidden = false;
      Object.assign(host.style, {
        left: `${r.left - space.left}px`,
        top: `${r.top - space.top}px`,
        width: `${r.width}px`,
        height: `${r.height}px`,
        zIndex: win.style.zIndex || getComputedStyle(win).zIndex,
        clipPath: `inset(${Math.max(0, clip.top - r.top)}px ${Math.max(0, r.right - clip.right)}px ${Math.max(0, r.bottom - clip.bottom)}px ${Math.max(0, clip.left - r.left)}px)`,
      });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [shown, current, stream, phase, seat]);
}
