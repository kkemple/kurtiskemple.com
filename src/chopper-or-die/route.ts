export const STAGE_COUNT = 12;

export interface StageStateCrossing {
  progress: number;
  state: string;
}

export const STAGE_STATE_CROSSINGS: Record<number, readonly StageStateCrossing[]> = {
  1: [{ progress: 0.05, state: "CALIFORNIA" }],
  2: [{ progress: 0.94, state: "NEVADA" }],
  3: [],
  4: [{ progress: 0.04, state: "UTAH" }],
  5: [],
  6: [{ progress: 0.2, state: "COLORADO" }],
  7: [{ progress: 0.47, state: "KANSAS" }],
  8: [{ progress: 0.93, state: "MISSOURI" }],
  9: [],
  10: [
    { progress: 0.02, state: "ILLINOIS" },
    { progress: 0.5, state: "INDIANA" },
    { progress: 0.97, state: "KENTUCKY" },
  ],
  11: [{ progress: 0.58, state: "WEST VIRGINIA" }],
  12: [{ progress: 0.08, state: "VIRGINIA" }],
};

export const STAGE_SEMITONE_OFFSETS: readonly number[] = [
  0, 0, 2, 2, 3, 3, 5, 5, 7, 7, 3, 12,
];
export const MILES_TO_UNITS = 1000;
export const TANK_GALLONS = 5;
const MPG = 47;
const USABLE_TANK_FRACTION = 0.8;
const SAFE_RANGE_MI = TANK_GALLONS * USABLE_TANK_FRACTION * MPG;
// Stage-clear and bonus-goal payouts scale with the stage's miles, so a clean
// clear is worth about a fifth of what riding the stage earns on any stage.
// (Flat 5,000 and 1,000 were 1-3% of a long stage's score.)
const CLEAR_BONUS_PER_MI = 180;
const BONUS_GOAL_PER_MI = 45;
const MIN_BONUS_GOAL_SCORE = 1000;
export const OUT_OF_GAS_SCORE_FRACTION = 0.1;
export const LOW_FUEL_GAL = 1;
export const GAS_CAN_GAL = 1;
export const FUEL_DRAIN_PER_MI = 1 / MPG;
/** Gallons a leg between fill-ups burns at cruising speed, on legs of at
 * least SHORT_LEG_MI. Arrives with a little over LOW_FUEL_GAL left. */
export const LEG_CRUISE_GAL = 3.7;
export const SHORT_LEG_MI = 90;
/** Burn scales with speed against cruise; clamped to this range. */
export const SPEED_BURN_MIN = 0.6;
export const SPEED_BURN_MAX = 1.8;
export const FUEL_BOOST_MULT = 1.5;
export const FUEL_WHEELIE_MULT = 1.25;
export const STATION_AHEAD_FRAC = 0.05;
export const SPUTTER_SPEED = 2;
export const SPUTTER_DURATION = 2;

export type GoalKind =
  | "wheelie_hop"
  | "big_air"
  | "pickup"
  | "dodge"
  | "bash"
  | "combo"
  | "gas_can"
  | "big_air_trick"
  | "slugger";

interface StageColors {
  skyTop: string;
  skyMid: string;
  skyBot: string;
  road: string;
  accent: string;
  mid: string;
}

export interface StageGoalDef {
  id: string;
  label: string;
  shortLabel: string;
  kind: GoalKind;
  target: number;
  required: boolean;
}

interface StagePacing {
  trafficInterval: number;
  spawnInterval: number;
}

export interface StageDef {
  id: number;
  fromCity: string;
  toCity: string;
  miles: number;
  distanceUnits: number;
  landmark: string;
  colors: StageColors;
  stationFractions: readonly number[];
  stationStates: readonly string[];
  goals: readonly StageGoalDef[];
  pacing: StagePacing;
}

function stationFractionsFor(miles: number): readonly number[] {
  const count = Math.max(0, Math.ceil(miles / SAFE_RANGE_MI) - 1);
  if (count === 0) return [];
  if (count === 1) return [0.5];
  if (count === 2) return [1 / 3, 2 / 3];
  const fractions: number[] = [];
  for (let index = 1; index <= count; index += 1) {
    fractions.push(index / (count + 1));
  }
  return fractions;
}

function stage(
  id: number,
  fromCity: string,
  toCity: string,
  miles: number,
  landmark: string,
  colors: StageColors,
  goals: readonly StageGoalDef[],
  pacing: StagePacing,
  stationStates: readonly string[],
  stationOverride?: readonly number[],
): StageDef {
  const stationFractions =
    stationOverride ?? stationFractionsFor(miles);
  if (stationStates.length !== stationFractions.length) {
    throw new Error(
      `Stage ${id} stationStates length ${stationStates.length} != ${stationFractions.length}`,
    );
  }
  return {
    id,
    fromCity,
    toCity,
    miles,
    distanceUnits: miles * MILES_TO_UNITS,
    landmark,
    colors,
    stationFractions,
    stationStates,
    goals,
    pacing,
  };
}

export const STAGES: readonly StageDef[] = [
  stage(
    1,
    "San Francisco",
    "San Francisco",
    30,
    "Golden Gate Bridge",
    {
      skyTop: "#f6b48a",
      skyMid: "#dfe3e6",
      skyBot: "#1b3a5c",
      road: "#6a6e74",
      accent: "#c0392b",
      mid: "#cfd8e3",
    },
    [
      {
        id: "rails",
        label: "RIDE THE RAILS",
        shortLabel: "RAILS",
        kind: "wheelie_hop",
        target: 3,
        required: true,
      },
      {
        id: "hills",
        label: "HILL BOMBS",
        shortLabel: "AIR",
        kind: "big_air",
        target: 2,
        required: true,
      },
      {
        id: "shakedown",
        label: "PICK UP SHAKEDOWN",
        shortLabel: "PICKS",
        kind: "pickup",
        target: 3,
        required: true,
      },
      {
        id: "combo3",
        label: "HIT COMBO X3",
        shortLabel: "COMBO",
        kind: "combo",
        target: 3,
        required: false,
      },
    ],
    { trafficInterval: 4.1, spawnInterval: 1.15 },
    [],
    [],
  ),
  stage(
    2,
    "San Francisco",
    "Reno",
    218,
    "Donner Summit",
    {
      skyTop: "#5aa3d8",
      skyMid: "#9cc6e4",
      skyBot: "#d6e6f0",
      road: "#3d4248",
      accent: "#ffcf5a",
      mid: "#1f5c3a",
    },
    [
      {
        id: "chain",
        label: "CHAIN CONTROL",
        shortLabel: "HOPS",
        kind: "wheelie_hop",
        target: 4,
        required: true,
      },
      {
        id: "summit",
        label: "SUMMIT AIR",
        shortLabel: "AIR",
        kind: "big_air",
        target: 3,
        required: true,
      },
      {
        id: "semis",
        label: "PASS THE SEMIS",
        shortLabel: "DODGE",
        kind: "dodge",
        target: 4,
        required: true,
      },
      {
        id: "bash3",
        label: "BASH 3 RIVALS",
        shortLabel: "BASH",
        kind: "bash",
        target: 3,
        required: false,
      },
    ],
    { trafficInterval: 4.0, spawnInterval: 1.12 },
    ["CALIFORNIA"],
  ),
  stage(
    3,
    "Reno",
    "West Wendover",
    398,
    "Wendover Will",
    {
      skyTop: "#f0a86c",
      skyMid: "#d9b27a",
      skyBot: "#6b5b7b",
      road: "#b8a882",
      accent: "#ff3b30",
      mid: "#8a9a5b",
    },
    [
      {
        id: "tumble",
        label: "TUMBLEWEED SWEEP",
        shortLabel: "BASH",
        kind: "bash",
        target: 6,
        required: true,
      },
      {
        id: "range",
        label: "OPEN RANGE",
        shortLabel: "DODGE",
        kind: "dodge",
        target: 5,
        required: true,
      },
      {
        id: "findgas",
        label: "FIND GAS",
        shortLabel: "CANS",
        kind: "gas_can",
        target: 3,
        required: true,
      },
      {
        id: "combo5",
        label: "HIT COMBO X5",
        shortLabel: "COMBO",
        kind: "combo",
        target: 5,
        required: false,
      },
    ],
    { trafficInterval: 3.9, spawnInterval: 1.08 },
    ["NEVADA", "NEVADA"],
  ),
  stage(
    4,
    "West Wendover",
    "Salt Lake City",
    121,
    "Tree of Utah",
    {
      skyTop: "#f4f1e8",
      skyMid: "#3fa7a0",
      skyBot: "#2a6fdb",
      road: "#c8c4bc",
      accent: "#e2573b",
      mid: "#f4f1e8",
    },
    [
      {
        id: "landspeed",
        label: "LAND SPEED RECORD",
        shortLabel: "TRICK",
        kind: "big_air_trick",
        target: 3,
        required: true,
      },
      {
        id: "salthops",
        label: "SALT HOPS",
        shortLabel: "HOPS",
        kind: "wheelie_hop",
        target: 4,
        required: true,
      },
      {
        id: "saltpicks",
        label: "COLLECT 5 PICKUPS",
        shortLabel: "PICKS",
        kind: "pickup",
        target: 5,
        required: false,
      },
    ],
    { trafficInterval: 3.8, spawnInterval: 1.05 },
    [],
    [],
  ),
  stage(
    5,
    "Salt Lake City",
    "Moab",
    237,
    "Delicate Arch",
    {
      skyTop: "#2f6fd0",
      skyMid: "#e8905a",
      skyBot: "#5a2a3a",
      road: "#8a5540",
      accent: "#c4512d",
      mid: "#c4512d",
    },
    [
      {
        id: "slickrock",
        label: "SLICKROCK AIR",
        shortLabel: "AIR",
        kind: "big_air",
        target: 4,
        required: true,
      },
      {
        id: "rocks",
        label: "ROCK DODGER",
        shortLabel: "HOPS",
        kind: "wheelie_hop",
        target: 4,
        required: true,
      },
      {
        id: "canyon",
        label: "CANYON COMBO",
        shortLabel: "COMBO",
        kind: "combo",
        target: 5,
        required: true,
      },
      {
        id: "bash4",
        label: "BASH 4 RIVALS",
        shortLabel: "BASH",
        kind: "bash",
        target: 4,
        required: false,
      },
    ],
    { trafficInterval: 3.6, spawnInterval: 1.0 },
    ["UTAH"],
  ),
  stage(
    6,
    "Moab",
    "Denver",
    354,
    "Eisenhower Tunnel",
    {
      skyTop: "#8aa0b4",
      skyMid: "#6c7a8a",
      skyBot: "#234d3a",
      road: "#5a6068",
      accent: "#ffb347",
      mid: "#2f8f7a",
    },
    [
      {
        id: "runaway",
        label: "RUNAWAY RAMP",
        shortLabel: "AIR",
        kind: "big_air",
        target: 4,
        required: true,
      },
      {
        id: "sheep",
        label: "SHEEP CROSSING",
        shortLabel: "BASH",
        kind: "bash",
        target: 5,
        required: true,
      },
      {
        id: "mtntraffic",
        label: "MOUNTAIN TRAFFIC",
        shortLabel: "DODGE",
        kind: "dodge",
        target: 6,
        required: true,
      },
      {
        id: "combo6a",
        label: "REACH COMBO X6",
        shortLabel: "COMBO",
        kind: "combo",
        target: 6,
        required: false,
      },
    ],
    { trafficInterval: 3.4, spawnInterval: 0.95 },
    ["COLORADO"],
  ),
  stage(
    7,
    "Denver",
    "Hays",
    341,
    "Buffalo Bill statue",
    {
      skyTop: "#4aa3e8",
      skyMid: "#e6b84a",
      skyBot: "#d9d2bd",
      road: "#b8b09a",
      accent: "#e6b84a",
      mid: "#f2efe6",
    },
    [
      {
        id: "buffalo",
        label: "BUFFALO BILL CREW",
        shortLabel: "BASH",
        kind: "bash",
        target: 6,
        required: true,
      },
      {
        id: "hay",
        label: "HAY THERE",
        shortLabel: "HOPS",
        kind: "wheelie_hop",
        target: 5,
        required: true,
      },
      {
        id: "plains",
        label: "PLAINS COMBO",
        shortLabel: "COMBO",
        kind: "combo",
        target: 6,
        required: true,
      },
      {
        id: "pick6",
        label: "COLLECT 6 PICKUPS",
        shortLabel: "PICKS",
        kind: "pickup",
        target: 6,
        required: false,
      },
    ],
    { trafficInterval: 3.3, spawnInterval: 0.9 },
    ["KANSAS"],
  ),
  stage(
    8,
    "Hays",
    "Kansas City",
    267,
    "Cathedral of the Plains",
    {
      skyTop: "#4a3f6b",
      skyMid: "#6aa84f",
      skyBot: "#e9dfc4",
      road: "#6a6e72",
      accent: "#b5452f",
      mid: "#6aa84f",
    },
    [
      {
        id: "construction",
        label: "CONSTRUCTION ZONE",
        shortLabel: "BASH",
        kind: "bash",
        target: 6,
        required: true,
      },
      {
        id: "storm",
        label: "STORM CHASER",
        shortLabel: "DODGE",
        kind: "dodge",
        target: 6,
        required: true,
      },
      {
        id: "prairie",
        label: "PRAIRIE AIR",
        shortLabel: "TRICK",
        kind: "big_air_trick",
        target: 4,
        required: true,
      },
      {
        id: "combo6b",
        label: "REACH COMBO X6",
        shortLabel: "COMBO",
        kind: "combo",
        target: 6,
        required: false,
      },
    ],
    { trafficInterval: 3.2, spawnInterval: 0.85 },
    ["KANSAS"],
  ),
  stage(
    9,
    "Kansas City",
    "St. Louis",
    248,
    "Gateway Arch",
    {
      skyTop: "#9ec4c8",
      skyMid: "#4f8f4a",
      skyBot: "#8a6a4a",
      road: "#7a7874",
      accent: "#cfd8dc",
      mid: "#4f8f4a",
    },
    [
      {
        id: "arch",
        label: "ARCH AIR",
        shortLabel: "AIR",
        kind: "big_air",
        target: 5,
        required: true,
      },
      {
        id: "deer",
        label: "DEER CROSSING",
        shortLabel: "HOPS",
        kind: "wheelie_hop",
        target: 5,
        required: true,
      },
      {
        id: "archpicks",
        label: "PICKUPS UNDER ARCH",
        shortLabel: "PICKS",
        kind: "pickup",
        target: 6,
        required: true,
      },
      {
        id: "combo7a",
        label: "REACH COMBO X7",
        shortLabel: "COMBO",
        kind: "combo",
        target: 7,
        required: false,
      },
    ],
    { trafficInterval: 3.0, spawnInterval: 0.8 },
    ["MISSOURI"],
  ),
  stage(
    10,
    "St. Louis",
    "Louisville",
    260,
    "Big Four Bridge",
    {
      skyTop: "#8ab4c8",
      skyMid: "#e8c547",
      skyBot: "#3a7ca5",
      road: "#7a7670",
      accent: "#c47a2c",
      mid: "#a8392b",
    },
    [
      {
        id: "slugger",
        label: "GRAB THE SLUGGER",
        shortLabel: "BAT",
        kind: "slugger",
        target: 1,
        required: true,
      },
      {
        id: "barrel",
        label: "BARREL ROLL",
        shortLabel: "BASH",
        kind: "bash",
        target: 6,
        required: true,
      },
      {
        id: "river",
        label: "RIVER TRAFFIC",
        shortLabel: "DODGE",
        kind: "dodge",
        target: 7,
        required: true,
      },
      {
        id: "air5",
        label: "LAND 5 BIG AIRS",
        shortLabel: "AIR",
        kind: "big_air",
        target: 5,
        required: false,
      },
    ],
    { trafficInterval: 2.9, spawnInterval: 0.78 },
    ["ILLINOIS"],
  ),
  stage(
    11,
    "Louisville",
    "Lewisburg",
    358,
    "New River Gorge Bridge",
    {
      skyTop: "#3b5b7a",
      skyMid: "#c9d6df",
      skyBot: "#5aa05a",
      road: "#4a5058",
      accent: "#f2c14e",
      mid: "#5aa05a",
    },
    [
      {
        id: "coal",
        label: "COAL COUNTRY",
        shortLabel: "DODGE",
        kind: "dodge",
        target: 7,
        required: true,
      },
      {
        id: "branch",
        label: "BRANCH OUT",
        shortLabel: "BASH",
        kind: "bash",
        target: 6,
        required: true,
      },
      {
        id: "gorge",
        label: "GORGE AIR",
        shortLabel: "TRICK",
        kind: "big_air_trick",
        target: 5,
        required: true,
      },
      {
        id: "combo7b",
        label: "REACH COMBO X7",
        shortLabel: "COMBO",
        kind: "combo",
        target: 7,
        required: false,
      },
    ],
    { trafficInterval: 2.7, spawnInterval: 0.74 },
    ["KENTUCKY"],
  ),
  stage(
    12,
    "Lewisburg",
    "Virginia Beach",
    314,
    "King Neptune",
    {
      skyTop: "#1d2b53",
      skyMid: "#ff6f59",
      skyBot: "#1f9ab0",
      road: "#8a8680",
      accent: "#ff6f59",
      mid: "#f7f3e8",
    },
    [
      {
        id: "blueridge",
        label: "BLUE RIDGE AIR",
        shortLabel: "TRICK",
        kind: "big_air_trick",
        target: 5,
        required: true,
      },
      {
        id: "coastal",
        label: "COASTAL TRAFFIC",
        shortLabel: "DODGE",
        kind: "dodge",
        target: 8,
        required: true,
      },
      {
        id: "atlantic",
        label: "ATLANTIC COMBO",
        shortLabel: "COMBO",
        kind: "combo",
        target: 8,
        required: true,
      },
      {
        id: "pick8",
        label: "COLLECT 8 PICKUPS",
        shortLabel: "PICKS",
        kind: "pickup",
        target: 8,
        required: false,
      },
    ],
    { trafficInterval: 2.6, spawnInterval: 0.7 },
    ["VIRGINIA"],
  ),
];

if (STAGES.length !== STAGE_COUNT) {
  throw new Error(`Expected ${STAGE_COUNT} stages`);
}

if (STAGE_SEMITONE_OFFSETS.length !== STAGE_COUNT) {
  throw new Error(`Expected ${STAGE_COUNT} semitone offsets`);
}

export function stageAt(index: number): StageDef {
  const stageDef = STAGES[index];
  if (stageDef === undefined) {
    throw new Error(`Missing stage at index ${index}`);
  }
  return stageDef;
}

export function stageProgress(stageDistance: number, stageDef: StageDef): number {
  if (stageDef.distanceUnits <= 0) return 1;
  return Math.min(1, Math.max(0, stageDistance / stageDef.distanceUnits));
}

export function routeProgress(stageIndex: number, progress: number): number {
  return (stageIndex + progress) / STAGE_COUNT;
}

export function formatStageLabel(stageIndex: number): string {
  return `${stageIndex + 1}/${STAGE_COUNT}`;
}

function roundToHundred(value: number): number {
  return Math.round(value / 100) * 100;
}

export function stageClearBonus(stageDef: StageDef, ridesTaken: number): number {
  const rides = Math.max(1, ridesTaken);
  return roundToHundred((stageDef.miles * CLEAR_BONUS_PER_MI) / rides);
}

export function bonusGoalScore(stageDef: StageDef): number {
  return Math.max(MIN_BONUS_GOAL_SCORE, roundToHundred(stageDef.miles * BONUS_GOAL_PER_MI));
}
