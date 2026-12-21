/**
 * React's view of the groovebox store (./store): the state, the clock's
 * position, flashes when something sounds, and knob-like controls.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { getServerState, getState, steps, subscribe, type GrooveState, type StepEvent } from "./store";

/** The groovebox's state. Renders with the demo song on the server and while hydrating. */
export function useGroove(): GrooveState {
  return useSyncExternalStore(subscribe, getState, getServerState);
}

const stopped: StepEvent = { step: -1, pattern: -1, played: [] };
/** The step the clock is on (-1 when stopped). Changes a few times a second while playing. */
export function usePlayhead(): StepEvent {
  const [at, setAt] = useState(stopped);
  useEffect(() => steps.on((e) => setAt(e.step < 0 ? stopped : e)), []);
  return at;
}

/**
 * Flash an element: restart its CSS animation on [data-hit]. An attribute
 * React does not render, so a re-render cannot cut a flash short.
 */
export function flashElement(el: HTMLElement | null | undefined) {
  if (!el) return;
  el.removeAttribute("data-hit");
  void el.offsetWidth;
  el.setAttribute("data-hit", "");
}

/** A ref and a function that flashes the element it is on. */
export function useFlash<T extends HTMLElement>(): [RefObject<T | null>, () => void] {
  const ref = useRef<T>(null);
  const flash = useCallback(() => flashElement(ref.current), []);
  return [ref, flash];
}

interface DialOptions {
  /** Names the control, so a run of edits to it undoes as one. */
  name: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number, key: string) => void;
  onReset?: () => void;
}

/**
 * A knob-like control: drag up and down (Shift for fine), scroll, or use
 * the keys a slider uses. Double-click resets it. Spread the result onto
 * the element with role="slider".
 */
export function useDial<T extends HTMLElement>({ name, value, min, max, onChange, onReset }: DialOptions) {
  const ref = useRef<T>(null);
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const drag = useRef<{ y: number; v: number; key: string; id: number } | null>(null);
  const range = max - min;

  // Wheel needs a listener that is not passive, to keep the page from scrolling.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const key = "wheel:" + name;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      latest.current.onChange(latest.current.value - Math.sign(e.deltaY) * Math.max(1, range / 50), key);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [name, range]);

  const end = (e: PointerEvent) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };
  return {
    ref,
    onPointerDown(e: PointerEvent<T>) {
      e.preventDefault();
      e.currentTarget.focus({ preventScroll: true });
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { y: e.clientY, v: latest.current.value, key: `drag:${name}:${e.timeStamp}`, id: e.pointerId };
    },
    onPointerMove(e: PointerEvent<T>) {
      const d = drag.current;
      if (!d || e.pointerId !== d.id) return;
      const per = e.shiftKey ? 900 : 180;
      onChange(d.v + ((d.y - e.clientY) / per) * range, d.key);
    },
    onPointerUp: end,
    onPointerCancel: end,
    onKeyDown(e: KeyboardEvent<T>) {
      const step = Math.max(1, range / 100) * (e.shiftKey ? 10 : 1);
      const big = Math.max(1, range / 10);
      const keys: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: big, PageDown: -big };
      let v: number | null = null;
      if (e.key in keys) v = value + keys[e.key];
      else if (e.key === "Home") v = min;
      else if (e.key === "End") v = max;
      if (v == null) return;
      e.preventDefault();
      e.stopPropagation();
      onChange(v, "key:" + name);
    },
    onDoubleClick: onReset,
  };
}
