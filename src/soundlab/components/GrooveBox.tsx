/**
 * Sound Lab, the groovebox: the island the Sound Lab view renders
 * (src/components/desktop/views/SoundLab.astro).
 *
 * Four machines share one clock and one row of sixteen steps. Pick a
 * machine, tap a pad to hear it and choose it, then light the steps where it
 * should play. Hold a step (or Shift-click it) and turn a knob to change that
 * knob for that step only. Hold an effect pad to bend everything while held.
 */
import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import { DEVICES, DEVICE_INFO } from "../song";
import { FX } from "../engine";
import { useGroove } from "../hooks";
import { fxHold, getState, openLinkedSong, pressPad, selectDevice, setLock, togglePlay, undoLast, warmUp } from "../store";
import { Body } from "./Body";
import { Display } from "./Display";
import { Steps } from "./Steps";
import { Transport } from "./Transport";
import { FX_KEYS, PAD_KEYS } from "./keys";

export default function GrooveBox() {
  const { device } = useGroove();
  const root = useRef<HTMLDivElement>(null);
  useKeys(root);
  useEffect(() => {
    warmUp();
    void openLinkedSong();
    const opened = () => void openLinkedSong();
    addEventListener("hashchange", opened);
    return () => removeEventListener("hashchange", opened);
  }, []);
  return (
    <div ref={root} className="gbx" data-device={device} style={{ "--paint": DEVICE_INFO[device].paint } as CSSProperties}>
      <Display />
      <Body />
      <Steps />
      <Transport />
    </div>
  );
}

/** A key by its place on the keyboard, or by its letter where the browser gives no code. */
const FALLBACK: Record<string, string> = Object.fromEntries([...PAD_KEYS, ...FX_KEYS].map((code) => [code.replace(/^(Key|Digit)/, "").toLowerCase(), code]));
const codeOf = (e: KeyboardEvent) => e.code || FALLBACK[e.key.toLowerCase()] || "";

/**
 * The computer keyboard plays the groovebox, only while Sound Lab is the
 * window in front: pad keys, held effect keys, Space to play, Shift and a
 * number to change machine, Ctrl or Command Z to undo, Escape to unlock.
 */
function useKeys(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const active = () => {
      const w = document.getElementById("app-soundlab");
      return !!w && !w.hidden && w.classList.contains("active") && !!root.current?.isConnected;
    };
    const down = (e: KeyboardEvent) => {
      if (!active() || e.defaultPrevented || e.isComposing) return;
      const target = e.target as HTMLElement;
      if (target.closest?.("input,textarea,select,[contenteditable],.top")) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        return undoLast();
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const code = codeOf(e);
      if (e.shiftKey && /^Digit[1-4]$/.test(code)) {
        e.preventDefault();
        return selectDevice(DEVICES[Number(code.slice(5)) - 1]);
      }
      const pad = PAD_KEYS.indexOf(code);
      if (pad >= 0) {
        e.preventDefault();
        if (!e.repeat) pressPad(pad);
        return;
      }
      const fx = FX_KEYS.indexOf(code);
      if (fx >= 0) {
        e.preventDefault();
        if (!e.repeat) fxHold(FX[fx], true);
        return;
      }
      if (e.key === " " && !target.closest?.("button,[role=slider],a")) {
        e.preventDefault();
        togglePlay();
      }
    };
    const up = (e: KeyboardEvent) => {
      const fx = FX_KEYS.indexOf(codeOf(e));
      if (fx >= 0) fxHold(FX[fx], false);
    };
    // Escape unlocks a step before the desktop sees it and closes the window.
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && getState().lock != null && active()) {
        e.stopPropagation();
        e.preventDefault();
        setLock(null);
      }
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("keydown", escape, true);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("keydown", escape, true);
    };
  }, [root]);
}
