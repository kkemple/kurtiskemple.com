/**
 * The frame every live experiment shares: the picture, the line under it,
 * the transport buttons, and the study's own controls beside them. Each
 * study makes its Instrument (../studies) and changes it from its controls.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { labsData } from "../../desktop/shared/labs";
import { idle, Player, type Instrument } from "../player";
import { Slider } from "./Slider";

const noSubscribe = () => () => {};
const idleState = () => idle;

/** A player for the model, made once the canvas is on the page. */
export function useStage(model: Instrument, fps = 60) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  useEffect(() => {
    const p = new Player(canvas.current!, model, fps);
    setPlayer(p);
    return () => p.dispose();
  }, [model, fps]);
  const state = useSyncExternalStore(player?.subscribe ?? noSubscribe, player?.getState ?? idleState, idleState);
  return {
    canvas,
    state,
    change: (resync?: boolean) => player?.change(resync),
    pause: () => player?.pause(),
    seek: (position: number) => player?.seek(position),
    toggle: () => void player?.toggle(),
    reset: (apply: () => void) => player?.reset(apply),
    save: (name: string) => player?.save(name),
  };
}

export type Stage = ReturnType<typeof useStage>;

interface Props {
  n: number;
  stage: Stage;
  playLabel: string;
  /** The cover is on paper, not on the dark ground. */
  paper?: boolean;
  /** Put the study's controls back as they started. The player stops and redraws around it. */
  onReset: () => void;
  children?: ReactNode;
}

export function LiveStage({ n, stage, playLabel, paper, onReset, children }: Props) {
  const { slug, title, desc, note } = labsData[n];
  const { state } = stage;
  const off = !state.ready;
  return (
    <div className="toolSplit liveLab">
      <div className="labStage">
        <div className="plotArea" role="img" aria-label={title}>
          <img className={"labCover" + (paper ? " paper" : "")} width={600} height={600} alt="" src={`/images/labs/${slug}.webp`} hidden={!off} />
          <canvas ref={stage.canvas} width={800} height={800} hidden={off} />
        </div>
        <div className="labMeter" aria-live="off">{state.meter}</div>
        <div className="toolBtns">
          <button type="button" disabled={off} onClick={stage.toggle}>{state.playing ? "Pause" : state.replay ? "Replay" : playLabel}</button>
          <button type="button" disabled={off} onClick={() => stage.reset(onReset)}>Reset</button>
          <button type="button" disabled={off} onClick={() => stage.save(slug)}>Save PNG ↓</button>
        </div>
        <p role="alert" hidden={!state.error}>{state.error}</p>
      </div>
      <div className="params">
        <p>{desc}</p>
        {children}
        <p className="fineNote">{note}</p>
      </div>
    </div>
  );
}

/** Scrub through the instrument: strokes, octaves or phase. */
export function Seek({ stage, label }: { stage: Stage; label: string }) {
  const { state } = stage;
  return <Slider label={label} value={state.position} min={0} max={state.end} step="any" text={state.seekText} onChange={stage.seek} />;
}

/** A lab's sliders as labs.json gives them: [label, min, max, value]. */
export const params = (n: number) => labsData[n].params as [string, number, number, number][];
