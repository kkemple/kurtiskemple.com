/** A labelled range with its reading, in the markup the desktop styles (.tweak). */
import { useId } from "react";

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number | "any";
  /** The reading beside the label; also what a screen reader hears. */
  text: string;
  onChange: (value: number) => void;
}

export function Slider({ label, value, min, max, step = 1, text, onChange }: Props) {
  const id = useId();
  return (
    <label className="tweak" htmlFor={id}>
      <span>{label}</span>
      <output htmlFor={id} aria-live="off">{text}</output>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={text || undefined} onChange={(e) => onChange(e.currentTarget.valueAsNumber)} />
    </label>
  );
}
