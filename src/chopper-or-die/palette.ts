export const INK = "#121212";
export const PAPER = "#fdfaf0";
export const YELLOW = "#ffd400";
export const PINK = "#ff2a85";
export const TEAL = "#00c4b4";
export const BLUE = "#0088ff";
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

export const S3 = {
  skyTop: "#c8e4f6",
  skyHigh: "#e8f2f8",
  skyMid: "#f2e6c8",
  skyLow: "#f0c98a",
  duskTop: "#3a2a55",
  duskMid: "#8a4a5a",
  duskLow: "#e07840",
  duskHorizon: "#ff9a4a",
  ridgeFar: "#9a8a9e",
  ridge: "#6b5b7b",
  ridgeDark: "#4a3f58",
  mesaFar: "#c4a878",
  mesa: "#d9b27a",
  mesaShadow: "#a88858",
  sageFar: "#a3b078",
  sage: "#8a9a5b",
  sageDark: "#5f6c3e",
  sand: "#e6d2a8",
  neon: "#ff3b30",
  neonGlow: "#ff6b45",
  road: "#b8a882",
  roadDark: "#8f8568",
} as const;

export const WW_CANVAS_W = 150;
export const WW_P_IN = 0.65;
export const WW_P_OUT = 1.0;
export const WW_FULLY_VISIBLE_FRAC =
  ((960 - WW_CANVAS_W) / (960 + WW_CANVAS_W)) * (WW_P_OUT - WW_P_IN);

export const S7 = {
  skyTop: "#4aa3e8",
  skyHigh: "#7bb8e8",
  skyMid: "#a8d0f0",
  skyLow: "#d4e8f5",
  skyDawn: "#f0c890",
  skyGold: "#e6b84a",
  skyDuskTop: "#3a6a9a",
  skyDuskMid: "#c89050",
  skyDuskLow: "#e8c070",
  wheatFar: "#d4c878",
  wheat: "#e6b84a",
  wheatDark: "#c49a38",
  chalk: "#d9d2bd",
  chalkShadow: "#b8b09a",
  chalkLight: "#ebe6d4",
  elevator: "#f2efe6",
  elevatorShadow: "#c8c4b8",
  elevatorRoof: "#8a8578",
  bronze: "#8b6914",
  bronzeLight: "#b8922a",
  bronzeDark: "#5c4510",
  turbine: "#9aafc0",
  turbineFar: "#b8c8d4",
  fence: "#6a5a40",
  hay: "#d4a84a",
  hayDark: "#a88030",
  road: "#b8b09a",
  roadDark: "#9a9280",
  cloud: "#f2efe6",
  cloudShadow: "#d4d0c4",
} as const;

export const S12 = {
  preDawn: "#1d2b53",
  preDawnMid: "#243868",
  dawnBlue: "#3a5f9a",
  dawnLav: "#6a7eb8",
  coral: "#ff6f59",
  coralLight: "#ff8f7a",
  coralDeep: "#d94f3f",
  ocean: "#1f9ab0",
  oceanDeep: "#167a8c",
  oceanFar: "#4db3c4",
  foam: "#f7f3e8",
  ridgeFar: "#4a5d7a",
  ridgeMid: "#334a66",
  ridgeNear: "#243850",
  mist: "#c9d6df",
  pine: "#2f5c3a",
  pineDark: "#1f4a2e",
  pineFar: "#4a7a58",
  dune: "#c4a574",
  duneShadow: "#8a7350",
  sand: "#d9c9a8",
  grass: "#6a8a4a",
  boardwalk: "#6b5344",
  boardLight: "#ffcf5a",
  neptune: "#7a8a6a",
  neptuneLight: "#a8b898",
  neptuneShadow: "#4a5a3a",
  bronze: "#8a6a3a",
  tunnel: "#3a4555",
  tunnelLit: "#5a6575",
  tunnelAmber: "#ffb347",
  pier: "#5a4a3a",
  road: "#8a8680",
  shoulder: "#9a948a",
  sun: "#ffcf5a",
  sunCore: "#fff3b0",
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
const BLINK_RATE = BLINK_HZ * 2;

export function blinkOn(time: number): boolean {
  return Math.floor(time * BLINK_RATE) % 2 === 0;
}

export const LANDMARK_LABEL_FONT_PX = 48;
export const MOBILE_CANVAS_CSS_W = 390 - 8 * 2 - 4 * 2;

const REDUCED_MOTION_DISSOLVE_DURATION_S = 2;

let reducedMotionQuery: MediaQueryList | null | undefined;

// Called dozens of times per frame; one MediaQueryList stays live, so reading
// .matches still follows the OS setting without a new matchMedia per call.
export function reducedMotion(): boolean {
  if (reducedMotionQuery === undefined) {
    reducedMotionQuery =
      typeof globalThis.matchMedia === "function"
        ? globalThis.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
  }
  return reducedMotionQuery?.matches ?? false;
}

export type ParallaxMotionBand = "far" | "mid" | "gameplay";

export function scrollForParallaxBand(
  scroll: number,
  band: ParallaxMotionBand,
): number {
  if (!reducedMotion()) return scroll;
  if (band === "far") return 0;
  if (band === "mid") return scroll * 0.5;
  return scroll;
}

export const DISSOLVE_SHORT_DURATION_S = 4;

export function dissolveDurationS(short = false): number {
  if (reducedMotion()) return REDUCED_MOTION_DISSOLVE_DURATION_S;
  return short ? DISSOLVE_SHORT_DURATION_S : DISSOLVE_DURATION_S;
}

export const DISSOLVE_DURATION_S = 8;

export const GG_FULLY_VISIBLE_FRAC = 0.364;
export const GG_FULLY_VISIBLE_MI = 10.9;
export const STATE_CROSSING_S2 = 0.94;
export const STATE_CROSSING_S4 = 0.04;
export const STATE_CROSSING_S8 = 0.93;
export const CF_FULLY_VISIBLE_FRAC = ((960 - 300) / (960 + 300)) * 0.8;
export const STATE_CROSSING_S6 = 0.2;
export const STATE_CROSSING_S7 = 0.47;
export const STATE_CROSSING_S11 = 0.58;
export const STATE_CROSSING_S12_FRAC = 0.08;
export const TEAL_ON_WHITE_RATIO = 2.2;
export const SNOW_ON_GRANITE_RATIO = 2.3;
export const BB_W_CANVAS = 144;
export const BB_FULLY_VISIBLE_FRAC = 0.591;

export const ROAD_OUTLINE_MIN_RATIO = 3;

export function roadOutlineColor(stageId: number): string {
  return stageId === 2 || stageId === 5 || stageId === 6 || stageId === 11 ? LIGHT_OUTLINE : INK;
}

export function isPixelStage(stageId: number): boolean {
  return (
    stageId === 1 ||
    stageId === 2 ||
    stageId === 3 ||
    stageId === 4 ||
    stageId === 5 ||
    stageId === 6 ||
    stageId === 7 ||
    stageId === 8 ||
    stageId === 9 ||
    stageId === 10 ||
    stageId === 11 ||
    stageId === 12
  );
}

function channel(hex: string, index: number): number {
  return parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
}

function linearize(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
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

export const S11_ROAD = "#4a5058";

export const ROAD_OBJECT_CONTRAST = {
  stage1Outline: contrastRatio(INK, S1.road),
  stage2Outline: contrastRatio(LIGHT_OUTLINE, S2.road),
  stage3Outline: contrastRatio(INK, S3.road),
  stage5Outline: contrastRatio(LIGHT_OUTLINE, "#8a5540"),
  stage6Outline: contrastRatio(LIGHT_OUTLINE, "#5a6068"),
  stage7Outline: contrastRatio(INK, S7.road),
  stage11Outline: contrastRatio(LIGHT_OUTLINE, S11_ROAD),
  stage12Outline: contrastRatio(INK, S12.road),
  padS2: contrastRatio(LIGHT_OUTLINE, S2.road),
  padS3: contrastRatio(INK, S3.road),
  padS5: contrastRatio(LIGHT_OUTLINE, "#8a5540"),
  padS6: contrastRatio(LIGHT_OUTLINE, "#5a6068"),
  padS7: contrastRatio(INK, S7.road),
  padS11: contrastRatio(LIGHT_OUTLINE, S11_ROAD),
} as const;

export function outlineMeetsRoadRule(stageId: number): boolean {
  const ratio =
    stageId === 2
      ? ROAD_OBJECT_CONTRAST.stage2Outline
      : stageId === 3
        ? ROAD_OBJECT_CONTRAST.stage3Outline
        : stageId === 5
          ? ROAD_OBJECT_CONTRAST.stage5Outline
          : stageId === 6
            ? ROAD_OBJECT_CONTRAST.stage6Outline
            : stageId === 7
              ? ROAD_OBJECT_CONTRAST.stage7Outline
              : stageId === 11
                ? ROAD_OBJECT_CONTRAST.stage11Outline
                : stageId === 12
                  ? ROAD_OBJECT_CONTRAST.stage12Outline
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
