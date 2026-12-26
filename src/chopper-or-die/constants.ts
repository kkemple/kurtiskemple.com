import { tuning } from "./feel-tuning";
import type { PlayerPose } from "./types";
import { formatStageLabel, STAGE_COUNT, stageAt, TANK_GALLONS } from "./route";

interface Trick {
  name: string;
  call: string;
  pts: number;
  pose: Exclude<PlayerPose, "none">;
}

export const VIEW_W = 960;
export const VIEW_H = 540;

export const ROAD_TOP = 264;
export const ROAD_BOTTOM = 496;
export const LANE_COUNT = 4;
export const LANE_H = (ROAD_BOTTOM - ROAD_TOP) / LANE_COUNT;

export const BASE_SPEED = 7;
export const MIN_SPEED = 4.4;
export const MAX_SPEED = 13.5;
const SPEED_TO_MPH = 8.5;
const REF_FPS = tuning.referenceHz;

export function frames(dt: number): number {
  return dt * REF_FPS;
}

export function spawnCount(probability: number, frameCount: number): number {
  if (frameCount <= 0 || probability <= 0) return 0;
  const expected = probability * frameCount;
  const whole = Math.floor(expected);
  return whole + (Math.random() < expected - whole ? 1 : 0);
}

export const INITIAL_SPEED = BASE_SPEED;
export const INITIAL_SCORE = 0;
export const INITIAL_HI_SCORE = 0;
export const INITIAL_DISTANCE = 0;
export const INITIAL_COMBO = 1;
export const INITIAL_HEALTH = 4;
export const MAX_HEALTH = 5;
export const WIPEOUT_RETURN_HEALTH = 3;
export const WIPEOUT_DELAY_S = tuning.fatalDelayS;
export const INITIAL_STAGE_INDEX = 0;
export const INITIAL_SPAWN_TIMER = 0.8;
export const INITIAL_TRAFFIC_TIMER = 2.6;
export const RUN_SPAWN_TIMER = 0.7;
export const RUN_TRAFFIC_TIMER = 2.5;
export const INITIAL_FUEL = TANK_GALLONS;
export const INITIAL_STAGE_LABEL = formatStageLabel(INITIAL_STAGE_INDEX);
export const INITIAL_STAGE_MILES = stageAt(INITIAL_STAGE_INDEX).miles;

export const PLAYER_START_X = 210;
/** Stage distance gained per pixel the road scrolls. */
export const DISTANCE_PER_PX = 0.35;
export const PLAYER_START_Y = ROAD_TOP + LANE_H * 2.2;

export const HI_SCORE_KEY = "chopper_or_die_hi";
export const SAVE_KEY = "chopper_or_die_save";
export const SAVE_PREV_KEY = "chopper_or_die_save_prev";
export const SAVE_CORRUPT_KEY = "chopper_or_die_save_corrupt";
export const SAVE_SCHEMA_VERSION = 1;
export const TOTAL_ROUTE_MILES = 3116;

export const TRICKS: readonly Trick[] = [
  { name: "APE-HANGER GRAB", call: "RADICAL!", pts: 300, pose: "grab" },
  { name: "NO-HANDER", call: "GNARLY!", pts: 400, pose: "nohand" },
  { name: "SUPERMAN", call: "SICK AIR!", pts: 550, pose: "superman" },
  { name: "ONE-HAND SALUTE", call: "TUBULAR!", pts: 350, pose: "salute" },
];

export function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new Error(`Missing item at index ${index}`);
  }
  return item;
}

if (MAX_SPEED <= MIN_SPEED) {
  throw new Error("Max speed must be greater than min speed");
}

if (LANE_COUNT <= 0 || ROAD_BOTTOM <= ROAD_TOP) {
  throw new Error("Road lanes are not configured");
}

if (STAGE_COUNT <= 0) {
  throw new Error("Stage count must be positive");
}

export function pick<T>(items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error("Cannot pick from an empty list");
  }
  return at(items, Math.floor(Math.random() * items.length));
}

export function rand(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

export function laneCenterY(lane: number): number {
  if (!Number.isInteger(lane) || lane < 0 || lane >= LANE_COUNT) {
    throw new Error(`Lane ${lane} is out of range`);
  }
  return ROAD_TOP + lane * LANE_H + LANE_H * 0.54;
}

export function formatScore(score: number): string {
  return String(score).padStart(6, "0");
}

export function formatSpeed(speed: number): string {
  return `${String(Math.round(speed * SPEED_TO_MPH)).padStart(2, "0")} MPH`;
}

export function formatCombo(combo: number): string {
  return `x${combo}`;
}

export function formatDistance(distance: number): string {
  return `${(distance / 1000).toFixed(1)} MI`;
}

export function formatMiles(miles: number): string {
  return `${Math.floor(miles)} MI`;
}

export function formatFuel(gallons: number): string {
  return `${gallons.toFixed(1)} GAL`;
}

export function formatFinalScore(score: number): string {
  return score.toLocaleString();
}

export function healthPipClass(index: number, health: number): string {
  if (!Number.isInteger(index) || index < 0 || index >= MAX_HEALTH) {
    throw new Error(`Health pip ${index} is out of range`);
  }
  return index < health ? "health-pip" : "health-pip empty";
}

/** How long a whip swing lasts, and the recovery before the next one. */
export const WHIP_SWING_S = tuning.whipSwingS;
export const WHIP_RECOVER_S = tuning.whipRecoveryS;
