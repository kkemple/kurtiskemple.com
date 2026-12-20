import { useRef, useState } from "react";
import { STEPS, padName } from "../song";
import { useGroove, usePlayhead } from "../hooks";
import { setLock, toggleStep } from "../store";
import { cx } from "./keys";

/** How long a press on a step lasts before it locks the knobs to that step. */
const HOLD_MS = 420;

/**
 * The sixteen steps of the chosen pad. Click to light one; hold or
 * Shift-click to lock the knobs to it. Arrow keys move between them.
 */
export function Steps() {
  const { device, pad, pattern, song, lock, playing } = useGroove();
  const head = usePlayhead();
  const [focus, setFocus] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const hold = useRef({ timer: 0, held: false });
  const p = pad[device];
  const track = song.patterns[pattern][device];

  const move = (to: number) => {
    setFocus(to);
    buttons.current[to]?.focus();
  };
  const cancel = () => clearTimeout(hold.current.timer);

  return (
    <div className="gbxSteps" role="toolbar" aria-label={`Steps for ${padName(device, song.mood, p)}. Shift-click or hold a step to lock knobs to it.`}>
      {Array.from({ length: STEPS }, (_, i) => {
        const v = track.s[i];
        const mine = device === "drum" ? !!(v & (1 << p)) : v === p + 1;
        const locked = !!track.l[String(i)];
        return (
          <button
            key={i}
            ref={(el) => void (buttons.current[i] = el)}
            type="button"
            className={cx("gbxStep", !!v && "any", mine && "mine", locked && "lock", lock === i && "latched", playing && head.step === i && head.pattern === pattern && "now")}
            data-step={i}
            tabIndex={i === focus ? 0 : -1}
            aria-pressed={mine}
            aria-label={`Step ${i + 1}${v && !mine ? ", other notes" : ""}${locked ? ", locked knobs" : ""}`}
            onFocus={() => setFocus(i)}
            onPointerDown={(e) => {
              if (e.button > 0) return;
              hold.current.held = false;
              hold.current.timer = window.setTimeout(() => {
                hold.current.held = true;
                setLock(i);
              }, HOLD_MS);
            }}
            onPointerUp={cancel}
            onPointerLeave={cancel}
            onPointerCancel={cancel}
            onClick={(e) => {
              if (hold.current.held) return void (hold.current.held = false);
              if (e.shiftKey || lock === i) return setLock(i);
              if (lock != null) setLock(null);
              toggleStep(i);
            }}
            onKeyDown={(e) => {
              const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? STEPS - 1 : -1;
              if (to < 0 || to >= STEPS) return;
              e.preventDefault();
              e.stopPropagation();
              move(to);
            }}
          >
            <i />
          </button>
        );
      })}
    </div>
  );
}
