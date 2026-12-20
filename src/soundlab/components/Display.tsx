/**
 * The top of the groovebox: the scope, the LCD that reads out the knobs,
 * and the clock (tempo, volume, mood and the four pattern slots).
 */
import { useEffect, useRef, type CSSProperties } from "react";
import { DEVICE_INFO, MOODS, PATTERN_NAMES, padName } from "../song";
import { useDial, useGroove } from "../hooks";
import { analyser, chooseSlot, cycleMood, frames, knobsNow, setBpm, setLock, setScope, setVolume, type GrooveState } from "../store";
import { Knob } from "./Knob";
import { cx } from "./keys";

export const KNOB_COLORS = ["#ff8f7e", "#68d8c2", "#b195ff", "#ffd36b"];

export function Display() {
  return (
    <div className="gbxDisplay">
      <Screen />
      <Lcd />
      <Clock />
    </div>
  );
}

function Screen() {
  const { scope } = useGroove();
  return (
    <div className="gbxScreen">
      <Scope mode={scope} />
      <div className="gbxScopeModes">
        <button type="button" aria-pressed={scope === "waves"} onClick={() => setScope("waves")}>
          Waves
        </button>
        <button type="button" aria-pressed={scope === "xy"} onClick={() => setScope("xy")}>
          X / Y
        </button>
      </div>
    </div>
  );
}

/** The mix drawn as a wave, or against itself a moment later, a frame at a time while it sounds. */
function Scope({ mode }: { mode: GrooveState["scope"] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const wave = new Float32Array(2048);
    let last = 0;
    const draw = (idle: boolean) => drawScope(c, wave, mode, idle);
    draw(true);
    return frames.on((idle) => {
      const now = performance.now();
      if (idle) return draw(true);
      if (reduced.matches && now - last < 250) return;
      last = now;
      draw(false);
    });
  }, [mode]);
  return <canvas ref={canvas} className="gbxScope" aria-hidden="true" />;
}

function drawScope(c: HTMLCanvasElement, wave: Float32Array<ArrayBuffer>, mode: GrooveState["scope"], idle: boolean) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = Math.max(1, Math.round(c.clientWidth * dpr)),
    h = Math.max(1, Math.round(c.clientHeight * dpr));
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const g = c.getContext("2d");
  if (!g) return;
  g.fillStyle = "#232341";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "#414063";
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 1; i < 16; i++) {
    const x = Math.round((i * w) / 16) + 0.5;
    g.moveTo(x, 0);
    g.lineTo(x, h);
  }
  for (let i = 1; i < 4; i++) {
    const y = Math.round((i * h) / 4) + 0.5;
    g.moveTo(0, y);
    g.lineTo(w, y);
  }
  g.stroke();
  const an = analyser();
  if (an && !idle) an.getFloatTimeDomainData(wave);
  else wave.fill(0);
  g.lineWidth = 2.5 * dpr;
  g.lineJoin = "round";
  g.beginPath();
  if (mode === "xy") {
    // The signal against itself a moment later: a phase portrait of the mix.
    const lag = 40;
    g.strokeStyle = "#ffaece";
    for (let i = 0; i < 1400; i++) {
      const x = w / 2 + wave[i] * w * 0.42,
        y = h / 2 - wave[i + lag] * h * 0.9;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
  } else {
    // Start at a rising zero crossing so the wave stands still.
    let s = 0;
    for (let i = 1; i < 1024; i++)
      if (wave[i - 1] < 0 && wave[i] >= 0) {
        s = i;
        break;
      }
    g.strokeStyle = "#a7f6da";
    const n = 1024;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * w,
        y = h / 2 - wave[s + i] * h * 0.9;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
  }
  g.stroke();
}

function Lcd() {
  const s = useGroove();
  const { device, lock, song, pattern } = s;
  const info = DEVICE_INFO[device];
  const k = knobsNow(s);
  const locks = lock != null ? song.patterns[pattern][device].l[String(lock)] : null;
  return (
    <div className="gbxLcd">
      <div className="gbxLcdTop">
        <strong className="gbxWho">{`${info.name} · ${padName(device, song.mood, s.pad[device])} · ${PATTERN_NAMES[pattern]}`}</strong>
        <button type="button" className="gbxChip" hidden={lock == null} onClick={() => setLock(null)}>
          Done
        </button>
      </div>
      <div className="gbxReads">
        {info.knobs.map((kn, i) => (
          <span key={i} className={cx("gbxRead", locks?.[i] != null && "locked")} style={{ "--k": KNOB_COLORS[i] } as CSSProperties}>
            {`${kn.name} ${kn.read(k[i])}`}
          </span>
        ))}
      </div>
      <p className="gbxHint" aria-live="polite">
        {hint(s)}
      </p>
    </div>
  );
}

function hint(s: GrooveState) {
  const name = DEVICE_INFO[s.device].name;
  if (s.lock != null) return `Step ${String(s.lock + 1).padStart(2, "0")}: turn a knob to change it for this step only. Double-click a knob to unlock it.`;
  if (s.rec && s.playing) return `Recording into ${PATTERN_NAMES[s.playingPattern]}. Play the pads in time.`;
  if (!s.playing && !s.edited) return "Press Play to hear the demo, or tap a pad. Then light up steps.";
  if (s.device === "sampler") return "Hold to sample your voice, or load a file. The pads play it at different pitches.";
  return `Tap a pad, then light the steps where ${name.toLowerCase()} should play.`;
}

function Clock() {
  const { song, playing, playingPattern, pattern } = useGroove();
  const bpm = useDial<HTMLDivElement>({ name: "tempo", value: song.bpm, min: 60, max: 200, onChange: setBpm });
  const chain = song.chain.map((c) => PATTERN_NAMES[c]).join(" → ");
  const mood = MOODS[song.mood].name;
  return (
    <div className="gbxClock">
      <div className="gbxClockTop">
        <div
          {...bpm}
          className="gbxBpm"
          role="slider"
          tabIndex={0}
          aria-label="Tempo"
          aria-valuemin={60}
          aria-valuemax={200}
          aria-valuenow={song.bpm}
          aria-valuetext={`${song.bpm} beats per minute`}
        >
          {song.bpm}
        </div>
        <Knob name="Vol" label="Volume" className="gbxVol" color="#f2ebd8" value={song.vol} onChange={setVolume} />
      </div>
      <div className="gbxClockMid">
        <button type="button" className="gbxMood" aria-label={`Mood: ${mood}. Change mood`} title="The scale the pads play. Every note fits." onClick={cycleMood}>
          {mood}
        </button>
        <span className={cx("gbxLamp", playing && "lit")}>{playing ? "Playing" : "Stopped"}</span>
      </div>
      <div className="gbxSlots">
        {PATTERN_NAMES.map((n, i) => (
          <button
            key={n}
            type="button"
            className={cx("gbxSlot", i === pattern && "sel", playing && i === playingPattern && "now", hasNotes(song, i) && "filled")}
            data-slot={i}
            aria-pressed={i === pattern}
            title="Click to play this pattern. Shift-click to add it to the chain."
            onClick={(e) => chooseSlot(i, e.shiftKey)}
          >
            {n}
          </button>
        ))}
      </div>
      <small className="gbxChain" title={"Plays in this order: " + chain}>
        {chain}
      </small>
    </div>
  );
}

function hasNotes(song: GrooveState["song"], p: number) {
  return Object.values(song.patterns[p]).some((t) => t.s.some(Boolean));
}
