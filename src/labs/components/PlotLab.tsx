/**
 * A slider experiment (standing waves, Maurer roses): the island its Labs
 * page renders (src/components/desktop/views/Experiment.astro). The plot is
 * an SVG drawn from the sliders; four starting patterns sit above them.
 */
import { useState } from "react";
import { drawShapes } from "../../desktop/shared/shapes";
import { labDefaults, labDownload, labPresets, labsData, plotLab } from "../../desktop/shared/labs";
import { saveJPG, saveSVG } from "../../desktop/shared/save";
import { params } from "./stage";
import { Shapes } from "./Shapes";
import { Slider } from "./Slider";

function Plot({ n, args, size }: { n: number; args: number[]; size?: number }) {
  const plot = plotLab(n, args, size);
  return (
    <svg viewBox="0 0 400 400" {...plot.svg}>
      <Shapes shapes={plot.shapes} />
    </svg>
  );
}

/** The plot drawn finer, 1200 px square on its ground, as SVG source. */
function svgSource(n: number, args: number[]) {
  const { plot, ground } = labDownload(n, args);
  const file = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [a, v] of Object.entries({ width: 1200, height: 1200, viewBox: "0 0 400 400", ...plot.svg })) file.setAttribute(a, String(v));
  drawShapes(file, [{ el: "rect", a: { width: 400, height: 400, fill: ground } }, ...plot.shapes]);
  return new XMLSerializer().serializeToString(file);
}

const fileName = (n: number) => labsData[n].title.replaceAll(" ", "-");

export default function PlotLab({ n }: { n: number }) {
  const lab = labsData[n];
  const [values, setValues] = useState(() => labDefaults(n));
  return (
    <div className="toolSplit">
      <div className={`plotArea labColor${n}`} role="img" aria-label={lab.title}>
        <Plot n={n} args={values} />
      </div>
      <div className="params">
        <p>{lab.desc}</p>
        <div className="presetStrip" aria-label="Starting patterns">
          {labPresets[n].map((a, i) => {
            const label = `Pattern ${i + 1}, ${a.join(", ")}`;
            return (
              <button key={i} type="button" className="patternChoice" aria-label={label} title={label} aria-pressed={a.join() === values.join()} onClick={() => setValues([...a])}>
                <Plot n={n} args={a} size={38} />
              </button>
            );
          })}
        </div>
        {params(n).map(([label, min, max], k) => (
          <Slider key={label} label={label} value={values[k]} min={min} max={max} text={String(values[k])} onChange={(v) => setValues(values.with(k, v))} />
        ))}
        <div className="toolBtns">
          <button type="button" onClick={() => setValues(labDefaults(n))}>Reset</button>
          <button type="button" onClick={() => saveSVG(svgSource(n, values), fileName(n))}>Save SVG ↓</button>
          <button type="button" onClick={() => saveJPG(svgSource(n, values), fileName(n), 1200, 1200)}>Save JPG ↓</button>
        </div>
        <p className="fineNote">{lab.note}</p>
      </div>
    </div>
  );
}
