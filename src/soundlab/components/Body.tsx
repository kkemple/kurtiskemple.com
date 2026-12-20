/**
 * The middle of the groovebox: the rack of four machines, the face of the
 * chosen one (its knobs and sixteen pads), and the effect pads.
 */
import { useEffect, useRef, type CSSProperties } from "react";
import { DEVICES, DEVICE_INFO, PADS, padName, type DeviceId } from "../song";
import { FX, FX_LABELS, type FxId } from "../engine";
import { flashElement, useFlash, useGroove } from "../hooks";
import {
  fxHold,
  getState,
  hits,
  knobsNow,
  loadFile,
  micDown,
  micUp,
  pressPad,
  resetKnob,
  selectDevice,
  setKnob,
  steps,
  toggleMute,
} from "../store";
import { KNOB_COLORS } from "./Display";
import { Knob } from "./Knob";
import { FX_KEYS, PAD_KEYS, keyLabel } from "./keys";
import { cx } from "./cx";

export function Body() {
  return (
    <div className="gbxBody">
      <Rack />
      <div className="gbxFace">
        <Knobs />
        <Pads />
      </div>
      <FxPads />
    </div>
  );
}

function Rack() {
  return (
    <div className="gbxRack" role="group" aria-label="Machines">
      {DEVICES.map((d) => (
        <Machine key={d} device={d} />
      ))}
    </div>
  );
}

/** A machine's card: choose it, mute it, and watch it flash when it plays. */
function Machine({ device }: { device: DeviceId }) {
  const { device: current, song } = useGroove();
  const [card, flash] = useFlash<HTMLDivElement>();
  useEffect(() => steps.on((e) => e.played.includes(device) && flash()), [device, flash]);
  const info = DEVICE_INFO[device];
  const muted = song.mute[device];
  return (
    <div ref={card} className={cx("gbxCard", device === current && "sel", muted && "muted")} data-device={device}>
      <button
        type="button"
        className="gbxDevice"
        data-device={device}
        style={{ "--paint": info.paint } as CSSProperties}
        aria-pressed={device === current}
        onClick={() => selectDevice(device)}
      >
        <i aria-hidden="true" />
        <b>{info.name}</b>
        <small>{info.blurb}</small>
      </button>
      <button type="button" className="gbxMute" aria-label={`Mute ${info.name}`} aria-pressed={muted} onClick={() => toggleMute(device)}>
        M
      </button>
    </div>
  );
}

function Knobs() {
  const s = useGroove();
  const { device, lock, song, pattern } = s;
  const info = DEVICE_INFO[device];
  const k = knobsNow(s);
  const locks = lock != null ? song.patterns[pattern][device].l[String(lock)] : null;
  const first = useRef<HTMLDivElement>(null);
  // Locking a step hands the knobs to it: put the keyboard on the first one.
  useEffect(() => {
    if (lock != null) first.current?.querySelector<HTMLElement>(".gbxKnob")?.focus({ preventScroll: true });
  }, [lock]);
  return (
    <div className="gbxKnobs" ref={first}>
      {info.knobs.map((kn, i) => (
        <Knob
          key={`${device}-${i}`}
          name={kn.name}
          label={`${info.name} ${kn.name}${lock != null ? `, step ${lock + 1}` : ""}`}
          color={KNOB_COLORS[i]}
          value={k[i]}
          valueText={`${kn.name}: ${kn.read(k[i])}`}
          locked={locks?.[i] != null}
          onChange={(v, key) => setKnob(i, v, key)}
          onReset={() => resetKnob(i)}
        />
      ))}
      {device === "sampler" && <SampleTools />}
    </div>
  );
}

/** The sampler's sound: hold to record from the microphone, or load a file. */
function SampleTools() {
  const { sampleName, mic } = useGroove();
  return (
    <div className="gbxTools">
      <small className="gbxSampleName">{`Sample: ${sampleName}`}</small>
      <button
        type="button"
        className={cx("gbxTool", mic && "on")}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          void micDown();
        }}
        onPointerUp={micUp}
        onPointerCancel={micUp}
      >
        {mic ? "Recording…" : "Hold to sample"}
      </button>
      <label className="gbxTool">
        Load a file
        <input
          type="file"
          accept="audio/*"
          className="gbxFile"
          aria-label="Load a sound file"
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            if (f) void loadFile(f);
            e.currentTarget.value = "";
          }}
        />
      </label>
    </div>
  );
}

/** Sixteen pads: tap to hear and choose. They flash when they sound, played or sequenced. */
function Pads() {
  const { device, song, pad: chosen } = useGroove();
  const pads = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    const flash = (i: number) => flashElement(pads.current[i]);
    const offHits = hits.on((e) => e.device === getState().device && flash(e.pad));
    const offSteps = steps.on((e) => {
      const { device: d, song: sg } = getState();
      const v = e.step >= 0 ? sg.patterns[e.pattern][d].s[e.step] : 0;
      if (!v || !e.played.includes(d)) return;
      if (d === "drum") for (let p = 0; p < PADS; p++) v & (1 << p) && flash(p);
      else flash(v - 1);
    });
    return () => {
      offHits();
      offSteps();
    };
  }, []);
  const p = chosen[device];
  return (
    <div className="gbxPads" role="group" aria-label="Pads">
      {Array.from({ length: PADS }, (_, i) => {
        const name = padName(device, song.mood, i);
        return (
          <button
            key={i}
            ref={(el) => void (pads.current[i] = el)}
            type="button"
            className={cx("gbxPad", i === p && "sel")}
            data-pad={i}
            aria-pressed={i === p}
            aria-label={`${name}, key ${keyLabel(PAD_KEYS[i])}`}
            onPointerDown={(e) => {
              if (e.button > 0) return;
              e.preventDefault();
              pressPad(i);
            }}
            // Enter or Space: a click with no pointer.
            onClick={(e) => e.detail === 0 && pressPad(i)}
          >
            <span>{name}</span>
            <kbd aria-hidden="true">{keyLabel(PAD_KEYS[i])}</kbd>
          </button>
        );
      })}
    </div>
  );
}

/** Effects that bend everything while held: by pointer, Space or Enter, or their key. */
function FxPads() {
  const { fx } = useGroove();
  return (
    <div className="gbxFxPads" role="group" aria-label="Hold for effects">
      {FX.map((id, i) => (
        <FxPad key={id} id={id} keycap={keyLabel(FX_KEYS[i])} held={fx.includes(id)} />
      ))}
    </div>
  );
}

function FxPad({ id, keycap, held }: { id: FxId; keycap: string; held: boolean }) {
  const off = () => fxHold(id, false);
  return (
    <button
      type="button"
      className="gbxFx"
      data-fx={id}
      aria-pressed={held}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        fxHold(id, true);
      }}
      onPointerUp={off}
      onPointerCancel={off}
      onLostPointerCapture={off}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          fxHold(id, true);
        }
      }}
      onKeyUp={(e) => (e.key === " " || e.key === "Enter") && off()}
      onBlur={off}
    >
      <span>{FX_LABELS[id]}</span>
      <kbd aria-hidden="true">{keycap}</kbd>
    </button>
  );
}
