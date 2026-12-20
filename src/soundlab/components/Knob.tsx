import type { CSSProperties } from "react";
import { useDial } from "../hooks";
import { cx } from "./keys";

interface Props {
  /** The label under the knob. */
  name: string;
  /** What a screen reader calls it. */
  label: string;
  color: string;
  value: number;
  valueText?: string;
  min?: number;
  max?: number;
  locked?: boolean;
  /** Which of the machine's four knobs it is. */
  index?: number;
  className?: string;
  onChange: (v: number, key: string) => void;
  onReset?: () => void;
}

/** A knob: drag, scroll or arrow keys turn it; its ring fills with its value. */
export function Knob({ name, label, color, value, valueText, min = 0, max = 100, locked, index, className, onChange, onReset }: Props) {
  const dial = useDial<HTMLDivElement>({ name: label, value, min, max, onChange, onReset });
  return (
    <div
      {...dial}
      className={cx("gbxKnob", className, locked && "locked")}
      data-knob={index}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      style={{ "--k": color, "--v": (value - min) / (max - min) } as CSSProperties}
    >
      <i />
      <span>{name}</span>
    </div>
  );
}
