/** Two Beats a Second: the island its Labs page renders (src/components/desktop/views/Experiment.astro). */
import { useState } from "react";
import { createBeats } from "../studies/beats";
import { LiveStage, params, useStage } from "./stage";
import { Slider } from "./Slider";

export default function TwoBeats({ n }: { n: number }) {
  const sliders = params(n);
  const defaults = sliders.map((p) => p[3]);
  const [values, setValues] = useState(defaults);
  const [model] = useState(() => createBeats(defaults[0], defaults[1], defaults[2] / 100));
  const stage = useStage(model);
  const apply = ([base, gap, volume]: number[]) => Object.assign(model, { base, gap, volume: volume / 100 });
  const units = [" Hz", " Hz", "%"];
  return (
    <LiveStage
      n={n}
      stage={stage}
      playLabel="Play sound"
      onReset={() => {
        setValues(defaults);
        apply(defaults);
        model.position = 0;
      }}
    >
      {sliders.map(([label, min, max], i) => (
        <Slider
          key={label}
          label={label}
          value={values[i]}
          min={min}
          max={max}
          text={values[i] + units[i]}
          onChange={(v) => {
            const next = values.with(i, v);
            setValues(next);
            apply(next);
            // A new pitch starts the beat over; the volume only changes how loud.
            const pitch = i < 2;
            if (pitch) model.position = 0;
            stage.change(pitch);
          }}
        />
      ))}
    </LiveStage>
  );
}
