/** Pitch Clock: the island its Labs page renders (src/components/desktop/views/Experiment.astro). */
import { useState } from "react";
import { createPitch } from "../studies/pitch";
import { LiveStage, params, Seek, useStage } from "./stage";
import { Slider } from "./Slider";

export default function PitchClock({ n }: { n: number }) {
  const [[periodLabel, periodMin, periodMax, period0], [volumeLabel, volumeMin, volumeMax, volume0]] = params(n);
  const [period, setPeriod] = useState(period0);
  const [volume, setVolume] = useState(volume0);
  const [solo, setSolo] = useState(false);
  const [model] = useState(() => createPitch(period0, volume0 / 100));
  const stage = useStage(model);
  const reset = () => {
    setPeriod(period0);
    setVolume(volume0);
    setSolo(false);
    Object.assign(model, { position: 0, rate: 1 / period0, volume: volume0 / 100, solo: false });
  };
  return (
    <LiveStage n={n} stage={stage} playLabel="Play sound" onReset={reset}>
      <Seek stage={stage} label="Pitch" />
      <Slider
        label={periodLabel}
        value={period}
        min={periodMin}
        max={periodMax}
        text={period + " s"}
        onChange={(v) => {
          setPeriod(v);
          model.rate = 1 / v;
          stage.change(true);
        }}
      />
      <Slider
        label={volumeLabel}
        value={volume}
        min={volumeMin}
        max={volumeMax}
        text={volume + "%"}
        onChange={(v) => {
          setVolume(v);
          model.volume = v / 100;
          stage.change();
        }}
      />
      <label className="labCheck">
        <input
          type="checkbox"
          checked={solo}
          onChange={(e) => {
            setSolo(e.currentTarget.checked);
            model.solo = e.currentTarget.checked;
            stage.change(true);
          }}
        />{" "}
        Hear the marked tone alone
      </label>
    </LiveStage>
  );
}
