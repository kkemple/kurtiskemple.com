/** Orbital Dust: the island its Labs page renders (src/components/desktop/views/Experiment.astro). */
import { useState } from "react";
import { createDust } from "../studies/dust";
import { studies } from "../studies/dust-studies";
import { LiveStage, Seek, useStage } from "./stage";
import { Slider } from "./Slider";

export default function OrbitalDust({ n }: { n: number }) {
  const [study, setStudy] = useState(0);
  const [coefficients, setCoefficients] = useState(studies[0].base);
  const [model] = useState(createDust);
  // Orbits are heavy to trace: 24 frames a second is plenty for a slow drift.
  const stage = useStage(model, 24);
  const choose = (i: number) => {
    setStudy(i);
    setCoefficients(studies[i].base);
    Object.assign(model, { study: i, coefficients: [...studies[i].base], position: studies[i].phase });
  };
  return (
    <LiveStage n={n} stage={stage} playLabel="Animate" paper onReset={() => choose(study)}>
      <label className="labField">
        Study
        <select
          value={study}
          onChange={(e) => {
            choose(Number(e.currentTarget.value));
            stage.change(true);
          }}
        >
          {studies.map((s, i) => (
            <option key={s.name} value={i}>{s.name}</option>
          ))}
        </select>
      </label>
      {coefficients.map((value, i) => {
        const base = studies[study].base[i];
        return (
          <Slider
            key={"abcd"[i]}
            label={"Coefficient " + "abcd"[i]}
            value={value}
            min={Number((base - 0.16).toFixed(6))}
            max={Number((base + 0.16).toFixed(6))}
            step={0.000001}
            text={value.toFixed(6)}
            onChange={(v) => {
              const next = coefficients.with(i, v);
              setCoefficients(next);
              model.coefficients = next;
              stage.change();
            }}
          />
        );
      })}
      <Seek stage={stage} label="Phase" />
    </LiveStage>
  );
}
