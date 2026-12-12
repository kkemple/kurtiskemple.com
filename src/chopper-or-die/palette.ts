export const INK = "#121212";
export const PAPER = "#fdfaf0";
export const YELLOW = "#ffd400";
export const PINK = "#ff2a85";
export const TEAL = "#00c4b4";
export const BLUE = "#0088ff";
export const RED = "#e62325";
export const WHITE = "#ffffff";
export const LIGHT_OUTLINE = "#e2e8f0";

export const S1 = {
  skyTop: "#f6b48a",
  skyHigh: "#f3c9b4",
  skyMid: "#dfe3e6",
  skyLow: "#cfd8e3",
  fog: "#e6ebef",
  bayFar: "#7f9bb3",
  bay: "#4f7392",
  bayDeep: "#1b3a5c",
  gg: "#c0392b",
  ggLight: "#d9604a",
  ggShadow: "#8a2a22",
  hills: "#6f8a7a",
  haze: "#9fb0a4",
  vicA: "#e9d8b4",
  vicB: "#b7c9d6",
  vicC: "#d9a7a0",
  road: "#6a6e74",
} as const;

export const S2 = {
  skyTop: "#5aa3d8",
  skyMid: "#9cc6e4",
  skyLow: "#d6e6f0",
  granite: "#9aa5b1",
  graniteShadow: "#6f7b88",
  snow: "#f2f6fa",
  snowShadow: "#c9d6e3",
  pineFar: "#4f7a63",
  pine: "#2f6a48",
  pineDark: "#1f5c3a",
  lake: "#3f7fa6",
  gold: "#ffcf5a",
  duskTop: "#3b3a6b",
  duskMid: "#8a5a86",
  duskLow: "#e0896a",
  neon: "#ff3b30",
  road: "#3d4248",
} as const;

export const ART_W = 480;
export const ART_H = 270;
export const ART_HORIZON = 124;

export const PARALLAX = {
  sky: 0,
  sun: 0,
  clouds: 0.03,
  fog: 0.06,
  mid: 0.15,
  props: 0.45,
  road: 1,
  fg: 1.3,
} as const;

export const BLINK_HZ = 3;
export const BLINK_RATE = BLINK_HZ * 2;

export function blinkOn(time: number): boolean {
  return Math.floor(time * BLINK_RATE) % 2 === 0;
}

export const LANDMARK_LABEL_FONT_PX = 48;
export const LANDMARK_LABEL_MIN_CSS_CAP_PX = 12;
export const MOBILE_VIEWPORT_W = 390;
export const MOBILE_BODY_PAD_PX = 8;
export const SCREEN_FRAME_BORDER_PX = 4;
export const MOBILE_CANVAS_CSS_W =
  MOBILE_VIEWPORT_W - MOBILE_BODY_PAD_PX * 2 - SCREEN_FRAME_BORDER_PX * 2;

export const GG_FULLY_VISIBLE_FRAC = 0.364;
export const GG_FULLY_VISIBLE_MI = 10.9;
export const STATE_CROSSING_S2 = 0.94;
export const DISSOLVE_DURATION_S = 8;
export const TEAL_ON_WHITE_RATIO = 2.2;
export const SNOW_ON_GRANITE_RATIO = 2.3;

export const ROAD_OUTLINE_MIN_RATIO = 3;

export function roadOutlineColor(stageId: number): string {
  return stageId === 2 ? LIGHT_OUTLINE : INK;
}

function channel(hex: string, index: number): number {
  return parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
}

function linearize(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const r = linearize(channel(hex, 0));
  const g = linearize(channel(hex, 1));
  const b = linearize(channel(hex, 2));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fg: string, bg: string): number {
  const a = relativeLuminance(fg);
  const b = relativeLuminance(bg);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

export const ROAD_OBJECT_CONTRAST = {
  stage1Outline: contrastRatio(INK, S1.road),
  stage2Outline: contrastRatio(LIGHT_OUTLINE, S2.road),
  padS1: contrastRatio(INK, S1.road),
  padS2: contrastRatio(LIGHT_OUTLINE, S2.road),
  potholeS1: contrastRatio("#1e2026", S1.road),
  potholeS2: contrastRatio("#1e2026", S2.road),
  oilS1: contrastRatio("#14161c", S1.road),
  oilS2: contrastRatio("#14161c", S2.road),
  rampS1: contrastRatio("#d97706", S1.road),
  rampS2: contrastRatio("#d97706", S2.road),
  pickS1: contrastRatio(YELLOW, S1.road),
  pickS2: contrastRatio(YELLOW, S2.road),
  gasS1: contrastRatio(RED, S1.road),
  gasS2: contrastRatio(RED, S2.road),
  trashS1: contrastRatio("#94a3b8", S1.road),
  trashS2: contrastRatio("#94a3b8", S2.road),
  sheepS1: contrastRatio("#f2efe6", S1.road),
  sheepS2: contrastRatio("#f2efe6", S2.road),
  deerS1: contrastRatio("#8a6a4a", S1.road),
  deerS2: contrastRatio("#8a6a4a", S2.road),
  rivalS1: contrastRatio(YELLOW, S1.road),
  rivalS2: contrastRatio(YELLOW, S2.road),
  sodaS1: contrastRatio(TEAL, S1.road),
  sodaS2: contrastRatio(TEAL, S2.road),
  wrenchS1: contrastRatio("#e2e8f0", S1.road),
  wrenchS2: contrastRatio("#e2e8f0", S2.road),
  sluggerS1: contrastRatio("#c47a2c", S1.road),
  sluggerS2: contrastRatio("#c47a2c", S2.road),
} as const;

export function outlineMeetsRoadRule(stageId: number): boolean {
  const ratio =
    stageId === 2
      ? ROAD_OBJECT_CONTRAST.stage2Outline
      : ROAD_OBJECT_CONTRAST.stage1Outline;
  return ratio >= ROAD_OUTLINE_MIN_RATIO;
}

export function heroCenterX(
  widthCanvas: number,
  progress: number,
  p0 = 0.1,
  p1 = 0.9,
): number {
  const t = (progress - p0) / (p1 - p0);
  return 960 + widthCanvas / 2 - t * (960 + widthCanvas);
}

export function fullyVisibleFraction(widthCanvas: number, span = 0.8): number {
  return ((960 - widthCanvas) / (960 + widthCanvas)) * span;
}
