import { STAGE_COUNT, stageAt, type StageDef } from "./route";
import { WW_P_IN, WW_P_OUT } from "./palette";

/**
 * STAGE SELECT: a cheat for riding any stage from any point, to test a stage
 * without riding the trip up to it. Unlocked on the title screen with the
 * code below (keyboard) or five quick taps on the logo (touch), or with
 * ?cheats=1 in the address. The unlock is remembered on the device.
 */
export const CHEAT_UNLOCK_KEY = "chopperOrDie.stageSelect";

export const CHEAT_CODE: readonly string[] = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "KeyB",
  "KeyA",
];

export const LOGO_TAPS = 5;
export const LOGO_TAP_WINDOW_MS = 2500;

/**
 * Stage progress at which each stage's landmark is centred on screen. Most
 * heroes cross the screen between 10% and 90% of the stage (heroCenterX's
 * default window), so they are centred at 50%. The others:
 * 3, Wendover Will: its own window, WW_P_IN to WW_P_OUT.
 * 6, Eisenhower Tunnel: 28% to 90% of the stage, mapped onto the default.
 * 11, New River Gorge Bridge: centred at 62%, after the capitol.
 * 12, King Neptune: crosses between 72% and 98%.
 */
const LANDMARK_P: Readonly<Record<number, number>> = {
  3: (WW_P_IN + WW_P_OUT) / 2,
  6: 0.28 + 0.5 * (0.9 - 0.28),
  11: 0.62,
  12: 0.72 + 0.5 * (0.98 - 0.72),
};

export function landmarkProgress(stageNumber: number): number {
  return LANDMARK_P[stageNumber] ?? 0.5;
}

export interface StartPoint {
  label: string;
  p: number;
}

/** Where the start point list ends: late enough for the last goal's stretch. */
export const FINAL_STRETCH_P = 0.9;
/** Ride up to the landmark rather than appear under it. */
const LANDMARK_LEAD_P = 0.06;

function mileLabel(stage: StageDef, p: number): string {
  return `MI ${Math.round(stage.miles * p)}`;
}

/** The start points offered for one stage, in road order. */
export function startPoints(stageNumber: number): StartPoint[] {
  if (!Number.isInteger(stageNumber) || stageNumber < 1 || stageNumber > STAGE_COUNT) {
    return [];
  }
  const stage = stageAt(stageNumber - 1);
  const points: StartPoint[] = [{ label: "START", p: 0 }];
  stage.stationFractions.forEach((fraction, index) => {
    points.push({ label: `GAS ${index + 1} · ${mileLabel(stage, fraction)}`, p: fraction });
  });
  const landmarkP = Math.max(0, landmarkProgress(stageNumber) - LANDMARK_LEAD_P);
  points.push({
    label: `${stage.landmark.toUpperCase()} · ${mileLabel(stage, landmarkP)}`,
    p: landmarkP,
  });
  points.push({
    label: `FINAL STRETCH · ${mileLabel(stage, FINAL_STRETCH_P)}`,
    p: FINAL_STRETCH_P,
  });
  return points.sort((a, b) => a.p - b.p);
}

/**
 * Feeds key presses to the code. Returns true on the press that completes it.
 * A wrong key starts over, counting itself if it opens the code.
 */
export function createCodeMatcher(code: readonly string[]): (key: string) => boolean {
  let matched = 0;
  return (key) => {
    if (key === code[matched]) {
      matched += 1;
    } else if (key === code[0]) {
      // "Up Up Up Down…": after Up Up, a third Up still leaves the last two
      // presses matching the start of the code.
      matched = matched === 2 && code[1] === code[0] ? 2 : 1;
    } else {
      matched = 0;
    }
    if (matched === code.length) {
      matched = 0;
      return true;
    }
    return false;
  };
}
