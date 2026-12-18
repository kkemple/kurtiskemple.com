type GameMode =
  | "title"
  | "playing"
  | "paused"
  | "gameover"
  | "stageClear"
  | "stageFailed"
  | "outOfGas"
  | "dissolve"
  | "rest"
  | "finale"
  | "victory";

export type PlayerPose = "none" | "grab" | "nohand" | "superman" | "salute";

export type RoadType =
  | "ramp"
  | "pothole"
  | "oil"
  | "trash"
  | "rival"
  | "pick"
  | "soda"
  | "wrench"
  | "gas"
  | "slugger"
  | "sheep"
  | "deer";

type PassingType = "pass_moto" | "pass_car";

export type ControlKey = "up" | "down" | "left" | "right" | "space" | "whip";

interface SpriteBase {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  rot: number;
  bashed: boolean;
  hit: boolean;
}

interface RoadEntity extends SpriteBase {
  type: RoadType;
  passing: false;
}

export interface PassingEntity extends SpriteBase {
  type: PassingType;
  passing: true;
  variant: string;
  color: string;
  whooshed: boolean;
  /** Passed within a lane of the bike: only these count as dodges. */
  nearMiss: boolean;
  dodged: boolean;
}

export type Entity = RoadEntity | PassingEntity;

export interface Warning {
  lane: number;
  y: number;
  isMoto: boolean;
  variant: string;
  color: string;
  timer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  gravity: number;
}

export interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  life: number;
  vy: number;
}

export interface StateSign {
  x: number;
  state: string;
}

export interface CheckpointMemory {
  stageIndex: number;
  stationIndex: number;
  stageDistance: number;
  score: number;
  health: number;
  goalProgress: { id: string; count: number; done: boolean; kept: boolean }[];
}

export interface GameState {
  mode: GameMode;
  score: number;
  scoreCarry: number;
  distance: number;
  stageDistance: number;
  stageIndex: number;
  fuelGal: number;
  ridesTaken: number;
  stageScore: number;
  /** Seconds ridden since this stage (or its last checkpoint) began. */
  stageTime: number;
  lowFuelWarned: boolean;
  sputterTimer: number;
  outOfGasPending: boolean;
  sluggerSpawned: boolean;
  /** Seconds until another soda or wrench may spawn. */
  sodaCooldown: number;
  wrenchCooldown: number;
  stationsVisited: number[];
  speed: number;
  baseSpeed: number;
  minSpeed: number;
  maxSpeed: number;
  health: number;
  maxHealth: number;
  combo: number;
  bestCombo: number;
  comboTimer: number;
  scrollX: number;
  time: number;
  shakeTime: number;
  shakeMag: number;
  wipeoutDelay: number;
  spawnTimer: number;
  trafficTimer: number;
  dissolveTime: number;
  dissolveFromIndex: number;
  dissolveShort: boolean;
  firedStateCrossings: number[];
  finaleTime: number;
  finaleBannerShown: boolean;
  wipeoutReturnLabel: string;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vz: number;
  wheelie: boolean;
  wheelieAngle: number;
  whipTimer: number;
  /** Time until the whip can swing again. */
  whipCooldown: number;
  /** Which way an oil slick is sliding the bike: -1 up, 1 down. */
  slideDir: number;
  trickTimer: number;
  trickPose: PlayerPose;
  airTricks: number;
  invulnTimer: number;
  wipeoutTimer: number;
  wobbleTimer: number;
  boostTimer: number;
  wheelSpin: number;
  airHadTrick: boolean;
}

export interface InputKeys {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  space: boolean;
  whip: boolean;
}

export interface HudNodes {
  score: HTMLElement;
  hiScore: HTMLElement;
  speed: HTMLElement;
  combo: HTMLElement;
  zone: HTMLElement;
  health: HTMLElement;
  fuelSegments: HTMLElement;
  fuelValue: HTMLElement;
  fuelGauge: HTMLElement;
  stationAhead: HTMLElement;
  goalList: HTMLElement;
  progressFill: HTMLElement;
  progressLabel: HTMLElement;
  progressTicks: HTMLElement;
  pauseGoals: HTMLElement;
  titleOverlay: HTMLElement;
  pauseOverlay: HTMLElement;
  gameOverOverlay: HTMLElement;
  stageClearOverlay: HTMLElement;
  stageFailedOverlay: HTMLElement;
  outOfGasOverlay: HTMLElement;
  finaleOverlay: HTMLElement;
  restOverlay: HTMLElement;
  restBanner: HTMLElement;
  restCity: HTMLElement;
  liveRegion: HTMLElement;
  clearTitle: HTMLElement;
  clearSubtitle: HTMLElement;
  clearGoals: HTMLElement;
  clearScore: HTMLElement;
  clearBonus: HTMLElement;
  clearRides: HTMLElement;
  clearFuel: HTMLElement;
  clearMiles: HTMLElement;
  nextStageBtn: HTMLButtonElement;
  failedTitle: HTMLElement;
  failedGoals: HTMLElement;
  failedRide: HTMLElement;
  oogLine: HTMLElement;
  oogScore: HTMLElement;
  goScore: HTMLElement;
  goDist: HTMLElement;
  goCombo: HTMLElement;
  newHiBadge: HTMLElement;
  continueSubtitle: HTMLElement;
  titleNote: HTMLElement;
  newTripBtn: HTMLButtonElement;
  titleMapBtn: HTMLButtonElement;
  titleUndoToast: HTMLElement;
  titleUndoBtn: HTMLButtonElement;
  newTripOverlay: HTMLElement;
  holdNewTripBtn: HTMLButtonElement;
  holdNewTripFill: HTMLElement;
  holdNewTripLabel: HTMLElement;
  cancelNewTripBtn: HTMLButtonElement;
  mapOverlay: HTMLElement;
  mapCanvas: HTMLCanvasElement;
  mapMilesHeader: HTMLElement;
  mapClearedHeader: HTMLElement;
  mapCardTitle: HTMLElement;
  mapCardGoals: HTMLElement;
  mapRideBtn: HTMLButtonElement;
  mapCloseBtn: HTMLButtonElement;
  restartStageBtn: HTMLButtonElement;
  pauseMapBtn: HTMLButtonElement;
  pauseMuteBtn: HTMLButtonElement;
  pauseTitleBtn: HTMLButtonElement;
  rideUndoToast: HTMLElement;
  rideUndoBtn: HTMLButtonElement;
  tabChangedOverlay: HTMLElement;
  tabChangedBtn: HTMLButtonElement;
  controlsPanel: HTMLElement;
  victoryOverlay: HTMLElement;
  victoryScore: HTMLElement;
  victoryHi: HTMLElement;
  victoryMiles: HTMLElement;
  victoryStages: HTMLElement;
  victoryBonus: HTMLElement;
  victoryWipeouts: HTMLElement;
  victoryOog: HTMLElement;
  victoryCombo: HTMLElement;
  victoryNewHi: HTMLElement;
  wipeoutOverlay: HTMLElement;
  wipeoutLine: HTMLElement;
}
