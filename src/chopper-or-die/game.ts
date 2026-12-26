import { clearRideInput, consumeWhip, createRideInput } from "./feel-controls";
import { switches, tuning } from "./feel-tuning";
import { SoundEngine } from "./audio";
import {
  at,
  BASE_SPEED,
  DISTANCE_PER_PX,
  formatCombo,
  formatDistance,
  formatFinalScore,
  formatFuel,
  formatMiles,
  formatScore,
  formatSpeed,
  frames,
  healthPipClass,
  spawnCount,
  INITIAL_COMBO,
  INITIAL_DISTANCE,
  INITIAL_FUEL,
  INITIAL_HEALTH,
  INITIAL_SCORE,
  INITIAL_SPAWN_TIMER,
  INITIAL_SPEED,
  INITIAL_STAGE_INDEX,
  INITIAL_TRAFFIC_TIMER,
  LANE_COUNT,
  LANE_H,
  laneCenterY,
  MAX_HEALTH,
  MAX_SPEED,
  MIN_SPEED,
  pick,
  PLAYER_START_X,
  PLAYER_START_Y,
  rand,
  ROAD_BOTTOM,
  ROAD_TOP,
  RUN_SPAWN_TIMER,
  RUN_TRAFFIC_TIMER,
  TRICKS,
  VIEW_H,
  WHIP_RECOVER_S,
  WHIP_SWING_S,
  VIEW_W,
  WIPEOUT_DELAY_S,
  WIPEOUT_RETURN_HEALTH,
} from "./constants";
import {
  addGasCan,
  applyOutOfGasScorePenalty,
  clampFuel,
  legMiles,
  fillTank,
  fuelDrainGallons,
} from "./fuel";
import { dissolveDurationS, PARALLAX } from "./palette";
import {
  bonusGoalDone,
  createGoalProgress,
  noteBash,
  noteBigAir,
  noteBigAirTrick,
  noteCombo,
  noteDodge,
  noteGasCan,
  notePickup,
  noteSlugger,
  noteWheelieHop,
  goalOpensAt,
  goalState,
  requiredGoalsMet,
  type GoalProgress,
  type GoalState,
} from "./goals";
import {
  bonusGoalScore,
  formatStageLabel,
  LOW_FUEL_GAL,
  MILES_TO_UNITS,
  routeProgress,
  SPUTTER_DURATION,
  SPUTTER_SPEED,
  STAGE_COUNT,
  STATION_AHEAD_FRAC,
  STAGE_STATE_CROSSINGS,
  stageAt,
  stageClearBonus,
  stageProgress,
  TANK_GALLONS,
  type StageDef,
  type StageStateCrossing,
} from "./route";
import {
  checkpointFromSave,
  confirmNewTrip as confirmNewTripPersist,
  continueStageIndex,
  goalsFromSave,
  loadInitialSave,
  markStageCleared,
  persistHost,
  restartStageGoals,
  endUndo as endUndoPersist,
  undoNewTrip as undoNewTripPersist,
  type PersistHost,
} from "./persist";
import {
  readHiScore,
  saveHiScore,
  writeSave,
  type ChopperSave,
  type SaveReadStatus,
} from "./storage";
import type {
  CheckpointMemory,
  Entity,
  GameState,
  HudNodes,
  InputKeys,
  Particle,
  PassingEntity,
  PlayerState,
  Popup,
  RoadType,
  StateSign,
  Warning,
} from "./types";

const REST_STAGE_INDICES = new Set([5, 9]);

const REST_STOPS: Record<number, { banner: string; city: string }> = {
  5: {
    banner: "WORK WEEK: DENVER. THE RIDING PAUSES HERE.",
    city: "DENVER",
  },
  9: {
    banner: "WORK WEEK: LOUISVILLE. THE RIDING PAUSES HERE.",
    city: "LOUISVILLE",
  },
};

export interface Session {
  game: GameState;
  player: PlayerState;
  entities: Entity[];
  warnings: Warning[];
  particles: Particle[];
  popups: Popup[];
  goals: GoalProgress[];
  checkpoint: CheckpointMemory | null;
  hiScore: number;
  audio: SoundEngine;
  hud: HudNodes;
  keys: InputKeys;
  rideInput: ReturnType<typeof createRideInput>;
  spacePressed: boolean;
  whipPressed: boolean;
  stateSigns: StateSign[];
  save: ChopperSave;
  saveStatus: SaveReadStatus;
  tripId: string;
  storageBlocked: boolean;
  saveFailing: boolean;
  wipeouts: number;
  outOfGasCount: number;
  stageStartHealth: number;
  /**
   * Replaying a stage already cleared, from the route map. A practice ride
   * scores for show only: the saved run, its checkpoint and the hi score are
   * left as they were, so replays can't be farmed for points.
   */
  practice: boolean;
  /**
   * A ride started from the STAGE SELECT cheat: nothing it does is saved, not
   * the trip, its goals, a stage clear nor the hi score. Always also practice.
   */
  cheatRide: boolean;
  /** First-ride tips on stage 1: which have shown, and the one on screen. */
  tutorial: TutorialState;
  /** The last input came from the touch pad, so tips name its buttons. */
  touchInput: boolean;
}

interface TutorialState {
  shown: Set<TipId>;
  queue: TipId[];
  tip: string | null;
  timer: number;
}

type TipId = "steer" | "goals" | "wheelie" | "ramp" | "whip" | "pickup";

function createGameState(): GameState {
  return {
    stageTime: 0,
    mode: "title",
    score: INITIAL_SCORE,
    scoreCarry: 0,
    distance: INITIAL_DISTANCE,
    stageDistance: INITIAL_DISTANCE,
    stageIndex: INITIAL_STAGE_INDEX,
    fuelGal: INITIAL_FUEL,
    ridesTaken: 1,
    stageScore: INITIAL_SCORE,
    lowFuelWarned: false,
    sputterTimer: 0,
    outOfGasPending: false,
    sluggerSpawned: false,
    sodaCooldown: 0,
    wrenchCooldown: 0,
    stationsVisited: [],
    speed: INITIAL_SPEED,
    baseSpeed: BASE_SPEED,
    minSpeed: MIN_SPEED,
    maxSpeed: MAX_SPEED,
    health: INITIAL_HEALTH,
    maxHealth: MAX_HEALTH,
    combo: INITIAL_COMBO,
    bestCombo: INITIAL_COMBO,
    comboTimer: 0,
    scrollX: 0,
    time: 0,
    shakeTime: 0,
    shakeMag: 0,
    wipeoutDelay: 0,
    spawnTimer: INITIAL_SPAWN_TIMER,
    dropTimer: DROP_EVERY_S,
    trafficTimer: INITIAL_TRAFFIC_TIMER,
    dissolveTime: 0,
    dissolveFromIndex: 0,
    dissolveShort: false,
    firedStateCrossings: [],
    finaleTime: 0,
    finaleBannerShown: false,
    wipeoutReturnLabel: "",
  };
}

function createPlayerState(): PlayerState {
  return {
    x: PLAYER_START_X,
    y: PLAYER_START_Y,
    z: 0,
    vz: 0,
    wheelie: false,
    wheelieAngle: 0,
    whipTimer: 0,
    whipCooldown: 0,
    slideDir: 1,
    trickTimer: 0,
    trickPose: "none",
    airTricks: 0,
    invulnTimer: 0,
    wipeoutTimer: 0,
    wobbleTimer: 0,
    boostTimer: 0,
    wheelSpin: 0,
    airHadTrick: false,
  };
}

function asPersistHost(session: Session): PersistHost {
  return {
    stageIndex: session.game.stageIndex,
    stageDistance: session.game.stageDistance,
    score: session.game.score,
    health: session.game.health,
    fuelGal: session.game.fuelGal,
    bestCombo: session.game.bestCombo,
    wipeouts: session.wipeouts,
    outOfGas: session.outOfGasCount,
    ridesTaken: session.game.ridesTaken,
    goals: session.goals,
    checkpoint: session.checkpoint,
    save: session.save,
    tripId: session.tripId,
    storageBlocked: session.storageBlocked,
    hiScore: session.hiScore,
    practice: session.practice,
    betweenStages:
      session.game.mode === "stageClear" ||
      session.game.mode === "rest" ||
      session.game.mode === "dissolve",
    atTitle: session.game.mode === "title",
  };
}

function noteSaveResult(session: Session, saved: boolean): void {
  if (!saved && !session.saveFailing) {
    // Append so it doesn't replace an announcement made in the same step.
    const current = session.hud.liveRegion.textContent ?? "";
    announce(
      session,
      `${current} Progress can't be saved in this browser right now.`.trim(),
    );
  }
  session.saveFailing = !saved;
}

function writeCheckpoint(session: Session): void {
  if (session.cheatRide) return;
  const host = asPersistHost(session);
  const result = persistHost(host);
  session.save = host.save;
  noteSaveResult(session, result !== "failed");
  // A fresh browser starts with no save ("missing"). Once one is written the
  // title must offer Continue, not a START TRIP that wipes the run.
  if (result === "saved" && !session.storageBlocked) session.saveStatus = "ok";
}

/**
 * Record a hi score only from a score the run has committed to: a checkpoint,
 * a stage clear or the win. Points that a wipeout or running out of gas takes
 * back, and points from a practice ride, never reach it.
 */
function commitHiScore(session: Session, score: number): void {
  if (session.practice || score <= session.hiScore) return;
  session.hiScore = score;
  saveHiScore(session.hiScore);
}

export function createSession(audio: SoundEngine, hud: HudNodes): Session {
  const game = createGameState();
  const initial = loadInitialSave();
  return {
    game,
    player: createPlayerState(),
    entities: [],
    warnings: [],
    particles: [],
    popups: [],
    goals: createGoalProgress(stageAt(game.stageIndex), null),
    checkpoint: null,
    hiScore: readHiScore(),
    audio,
    hud,
    rideInput: createRideInput(),
    keys: {
      up: false,
      down: false,
      left: false,
      right: false,
      space: false,
      whip: false,
    },
    spacePressed: false,
    whipPressed: false,
    stateSigns: [],
    save: initial.save,
    saveStatus: initial.status,
    tripId: initial.save.tripId,
    storageBlocked: initial.storageBlocked,
    saveFailing: false,
    wipeouts: initial.save.run.wipeouts,
    outOfGasCount: initial.save.run.outOfGas,
    stageStartHealth: INITIAL_HEALTH,
    practice: false,
    cheatRide: false,
    tutorial: { shown: new Set(), queue: [], tip: null, timer: 0 },
    touchInput: typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches,
  };
}

// First-ride tutorial: on stage 1, until it is cleared once, each verb gets a
// short tip the first time it matters. Saved as settings.seenTutorial.
const TIP_S = 4.5;
const TIPS: Record<TipId, { keys: string; touch: string }> = {
  steer: {
    keys: "↑ ↓ CHANGE LANES  •  → FASTER  ← SLOWER",
    touch: "▲ ▼ CHANGE LANES  •  ▶ FASTER  ◀ SLOWER",
  },
  goals: {
    keys: "FINISH THE GOALS UP TOP TO CLEAR THE STAGE",
    touch: "FINISH THE GOALS UP TOP TO CLEAR THE STAGE",
  },
  wheelie: {
    keys: "HOLD SPACE TO WHEELIE OVER POTHOLES & OIL",
    touch: "HOLD WHEELIE TO HOP POTHOLES & OIL",
  },
  ramp: {
    keys: "HIT THE RAMP  •  SPACE (+ ARROW) IN THE AIR = TRICK",
    touch: "HIT THE RAMP  •  TAP TRICK IN THE AIR",
  },
  whip: {
    keys: "PRESS X TO SWING THE CHAIN WHIP",
    touch: "TAP CHAIN WHIP TO KNOCK THEM AWAY",
  },
  pickup: {
    keys: "GRAB IT!  PICKS = POINTS  •  GAS = FUEL  •  SODA = BOOST",
    touch: "GRAB IT!  PICKS = POINTS  •  GAS = FUEL  •  SODA = BOOST",
  },
};

function tutorialActive(session: Session): boolean {
  return session.game.stageIndex === 0 && !session.practice && !session.save.settings.seenTutorial;
}

function queueTip(session: Session, id: TipId): void {
  const tutorial = session.tutorial;
  if (tutorial.shown.has(id) || tutorial.queue.includes(id)) return;
  tutorial.queue.push(id);
}

function updateTutorial(session: Session, dt: number): void {
  const tutorial = session.tutorial;
  if (!tutorialActive(session)) {
    tutorial.tip = null;
    return;
  }
  if (session.game.stageTime > 0.6) queueTip(session, "steer");
  if (session.game.stageTime > 8) queueTip(session, "goals");
  for (const entity of session.entities) {
    if (entity.x > VIEW_W - 40) continue;
    if (entity.type === "pothole" || entity.type === "oil") queueTip(session, "wheelie");
    else if (entity.type === "ramp") queueTip(session, "ramp");
    else if (entity.type === "rival" || entity.type === "trash") queueTip(session, "whip");
    else if (
      entity.type === "pick" ||
      entity.type === "gas" ||
      entity.type === "soda" ||
      entity.type === "wrench"
    ) {
      queueTip(session, "pickup");
    }
  }
  if (tutorial.tip !== null) {
    tutorial.timer -= dt;
    if (tutorial.timer > 0) return;
    tutorial.tip = null;
  }
  const next = tutorial.queue.shift();
  if (next === undefined) return;
  tutorial.shown.add(next);
  const tip = TIPS[next];
  tutorial.tip = session.touchInput ? tip.touch : tip.keys;
  tutorial.timer = TIP_S;
  announce(session, tutorial.tip.replace(/[•↑↓←→▲▼▶◀]/g, " "));
}

function finishTutorial(session: Session): void {
  if (!tutorialActive(session)) return;
  session.save = { ...session.save, settings: { ...session.save.settings, seenTutorial: true } };
  session.tutorial.tip = null;
}

/** "PUSHED BACK TO: STAGE START." -> "Pushed back to: stage start." for speech. */
function sentenceCase(text: string): string {
  const lower = text.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function currentStage(session: Session): StageDef {
  return stageAt(session.game.stageIndex);
}

function hideRideOverlays(session: Session): void {
  // A button in an overlay that is going away must not keep focus: Space
  // and Enter would reach it during the ride.
  const active = document.activeElement;
  if (active instanceof HTMLElement && active.closest(".overlay") != null) active.blur();
  session.hud.titleOverlay.classList.add("hidden");
  session.hud.pauseOverlay.classList.add("hidden");
  session.hud.stageClearOverlay.classList.add("hidden");
  session.hud.stageFailedOverlay.classList.add("hidden");
  session.hud.outOfGasOverlay.classList.add("hidden");
  session.hud.victoryOverlay.classList.add("hidden");
  session.hud.wipeoutOverlay.classList.add("hidden");
  session.hud.restOverlay.classList.add("hidden");
  session.hud.newTripOverlay.classList.add("hidden");
  session.hud.mapOverlay.classList.add("hidden");
  session.hud.tabChangedOverlay.classList.add("hidden");
  session.hud.victoryNewHi.classList.add("hidden");
}

function announce(session: Session, text: string): void {
  session.hud.liveRegion.textContent = text;
}

/**
 * Shows an overlay, says what happened to screen readers, and moves focus to
 * its main button so keyboard and switch users land on the next step.
 */
function showOverlay(session: Session, overlay: HTMLElement, message: string): void {
  overlay.classList.remove("hidden");
  announce(session, message);
  overlay.querySelector<HTMLButtonElement>(".btn-primary:not(.hidden)")?.focus({ preventScroll: true });
}

// The HUD is refreshed every frame, so each writer below touches the DOM only
// when the value it shows has changed. Rebuilding it per frame churned
// thousands of nodes a second and re-announced the aria-live goal list.

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

function setClass(node: Element, className: string): void {
  if (node.className !== className) node.className = className;
}

// Width in whole percent, so the DOM is touched at most 100 times a fill.
function setMeter(meter: HTMLElement, fraction: number): void {
  const pct = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
  const fill = meter.firstElementChild;
  if (!(fill instanceof HTMLElement)) throw new Error("Meter is missing its fill");
  const width = `${pct}%`;
  if (fill.style.width !== width) fill.style.width = width;
  meter.classList.toggle("idle", pct === 0);
}

function syncChildCount(host: HTMLElement, count: number, tag: string): void {
  while (host.children.length > count) host.lastElementChild?.remove();
  while (host.children.length < count) host.appendChild(document.createElement(tag));
}

export function renderHealthBar(session: Session): void {
  const host = session.hud.health;
  syncChildCount(host, session.game.maxHealth, "span");
  for (let index = 0; index < session.game.maxHealth; index += 1) {
    const pip = host.children[index];
    if (pip !== undefined) setClass(pip, healthPipClass(index, session.game.health));
  }
}

function renderFuelGauge(session: Session): void {
  const host = session.hud.fuelSegments;
  syncChildCount(host, TANK_GALLONS, "span");
  const filled = Math.ceil(session.game.fuelGal);
  for (let index = 0; index < TANK_GALLONS; index += 1) {
    const seg = host.children[index];
    if (seg !== undefined) setClass(seg, index < filled ? "fuel-seg" : "fuel-seg empty");
  }
  setText(session.hud.fuelValue, formatFuel(session.game.fuelGal));
  const low = session.game.fuelGal < LOW_FUEL_GAL;
  session.hud.fuelGauge.classList.toggle("low", low);
  const blinkOn =
    low && Math.floor(session.game.time * 2) % 2 === 0;
  session.hud.fuelGauge.classList.toggle("blink", blinkOn);
}

function goalP(session: Session): number {
  return stageProgress(session.game.stageDistance, currentStage(session));
}

function createGoalRow(): HTMLElement {
  const row = document.createElement("li");
  const mark = document.createElement("span");
  mark.className = "goal-mark";
  row.append(mark, document.createTextNode(""));
  return row;
}

function fillGoalRow(
  row: Element,
  progress: GoalProgress,
  stage: StageDef,
  compact: boolean,
  state: GoalState,
): void {
  const def = stage.goals.find((goal) => goal.id === progress.id);
  if (def === undefined) {
    throw new Error(`Missing goal ${progress.id}`);
  }
  let className = "goal-row";
  if (progress.done) className += " done";
  if (state === "ahead" || state === "waiting") className += " locked";
  if (!def.required) className += " bonus";
  setClass(row, className);
  const mark = row.firstElementChild;
  const text = row.lastChild;
  if (!(mark instanceof HTMLElement) || !(text instanceof Text)) {
    throw new Error("Goal row is missing its mark or text");
  }
  setText(mark, progress.done ? "✓" : state === "open" ? "•" : "○");
  const label = compact ? def.shortLabel : def.label;
  const count = `${Math.min(progress.count, def.target)}/${def.target}`;
  const bonus = def.required ? "" : " BONUS";
  // A goal still to come says where it opens, or that it waits on the one
  // before it.
  const when =
    state === "ahead"
      ? ` @ MI ${Math.round(goalOpensAt(stage, def.id) * stage.miles)}`
      : state === "waiting"
        ? " NEXT"
        : "";
  const line = ` ${label} ${count}${bonus}${when}`;
  if (text.data !== line) text.data = line;
}

function renderGoalList(session: Session, host: HTMLElement, compact: boolean): void {
  const stage = currentStage(session);
  const p = goalP(session);
  const key = String(stage.id);
  // Rows are rebuilt only for a new stage; otherwise each row is edited in
  // place, so a live region announces just the row that changed.
  if (host.dataset.stage !== key || host.children.length !== session.goals.length) {
    host.replaceChildren(...session.goals.map(() => createGoalRow()));
    host.dataset.stage = key;
  }
  session.goals.forEach((progress, index) => {
    const row = host.children[index];
    if (row !== undefined) {
      const state = goalState(session.goals, stage, progress.id, p);
      fillGoalRow(row, progress, stage, compact, state);
    }
  });
}

function renderProgressTicks(host: HTMLElement, stage: StageDef): void {
  const key = String(stage.id);
  if (host.dataset.stage === key) return;
  host.dataset.stage = key;
  host.replaceChildren();
  for (const frac of stage.stationFractions) {
    const tick = document.createElement("span");
    tick.className = "progress-tick station";
    tick.style.left = `${(frac * 100).toFixed(2)}%`;
    host.appendChild(tick);
  }
  const city = document.createElement("span");
  city.className = "progress-tick city";
  city.style.left = "100%";
  host.appendChild(city);
}

function renderProgressStrip(session: Session): void {
  const stage = currentStage(session);
  const p = stageProgress(session.game.stageDistance, stage);
  const width = `${(p * 100).toFixed(2)}%`;
  if (session.hud.progressFill.style.width !== width) {
    session.hud.progressFill.style.width = width;
  }
  const milesDone = session.game.stageDistance / MILES_TO_UNITS;
  setText(session.hud.progressLabel, `${Math.floor(milesDone)} / ${stage.miles} MI`);
  renderProgressTicks(session.hud.progressTicks, stage);

  let ahead = false;
  for (let index = 0; index < stage.stationFractions.length; index += 1) {
    if (session.game.stationsVisited.includes(index)) continue;
    const frac = at(stage.stationFractions, index);
    if (frac - p > 0 && frac - p <= STATION_AHEAD_FRAC) {
      ahead = true;
      break;
    }
  }
  session.hud.stationAhead.classList.toggle("hidden", !ahead);
}

export function updateHud(session: Session): void {
  setText(session.hud.score, formatScore(session.game.score));
  // Shown live, but only saved from committed scores (commitHiScore).
  setText(
    session.hud.hiScore,
    formatScore(session.practice ? session.hiScore : Math.max(session.hiScore, session.game.score)),
  );
  setText(session.hud.speed, formatSpeed(session.game.speed));
  setText(session.hud.combo, formatCombo(session.game.combo));
  setMeter(
    session.hud.comboMeter,
    session.game.combo > 1 ? session.game.comboTimer / COMBO_WINDOW_S : 0,
  );
  setMeter(session.hud.boostMeter, Math.max(0, session.player.boostTimer) / BOOST_S);
  setText(session.hud.zone, formatStageLabel(session.game.stageIndex));
  session.hud.cheatTag.classList.toggle("hidden", !session.cheatRide);
  renderFuelGauge(session);
  renderGoalList(session, session.hud.goalList, true);
  renderGoalList(session, session.hud.pauseGoals, false);
  renderProgressStrip(session);
}

function resetPlayerForRide(session: Session): void {
  clearRideInput(session);
  session.player.x = PLAYER_START_X;
  session.player.y = PLAYER_START_Y;
  session.player.z = 0;
  session.player.vz = 0;
  session.player.wheelie = false;
  session.player.wheelieAngle = 0;
  session.player.whipTimer = 0;
  session.player.whipCooldown = 0;
  session.game.stageTime = 0;
  session.game.sodaCooldown = 0;
  session.game.wrenchCooldown = 0;
  session.player.trickTimer = 0;
  session.player.trickPose = "none";
  session.player.airTricks = 0;
  session.player.invulnTimer = 0;
  session.player.wipeoutTimer = 0;
  session.player.wobbleTimer = 0;
  session.player.boostTimer = 0;
  session.player.airHadTrick = false;
  session.entities = [];
  session.warnings = [];
  session.particles = [];
  session.popups = [];
  session.stateSigns = [];
}

// The slugger spawns once per pass. A return to a checkpoint clears the road
// (and may restore its goal to not done), so it has to be able to spawn again
// or stage 10 can't be finished.
function rearmSlugger(session: Session): void {
  const index = currentStage(session).goals.findIndex((goal) => goal.kind === "slugger");
  session.game.sluggerSpawned = index >= 0 && session.goals[index]?.done === true;
}

function saveStageStartCheckpoint(session: Session): void {
  session.stageStartHealth = session.game.health;
  session.game.stageScore = session.game.score;
  session.checkpoint = {
    stageIndex: session.game.stageIndex,
    stationIndex: -1,
    stageDistance: 0,
    score: session.game.score,
    health: session.game.health,
    goalProgress: session.goals.map((goal) => ({ ...goal })),
  };
}

function beginStage(
  session: Session,
  stageIndex: number,
  keepGoals: GoalProgress[] | null,
  keepScore: boolean,
): void {
  const stage = stageAt(stageIndex);
  session.game.mode = "playing";
  session.game.stageIndex = stageIndex;
  session.game.stageDistance = 0;
  session.game.fuelGal = fillTank();
  session.game.lowFuelWarned = false;
  session.game.sputterTimer = 0;
  session.game.outOfGasPending = false;
  session.game.sluggerSpawned = false;
  session.game.stationsVisited = [];
  session.game.speed = session.game.baseSpeed;
  session.game.combo = INITIAL_COMBO;
  session.game.comboTimer = 0;
  session.game.shakeTime = 0;
  session.game.wipeoutDelay = 0;
  session.game.spawnTimer = RUN_SPAWN_TIMER;
  session.game.dropTimer = DROP_EVERY_S;
  session.game.trafficTimer = RUN_TRAFFIC_TIMER;
  session.game.dissolveTime = 0;
  session.game.dissolveShort = false;
  session.game.firedStateCrossings = [];
  session.game.finaleTime = 0;
  session.game.finaleBannerShown = false;
  session.game.wipeoutReturnLabel = "";
  session.game.stageScore = session.game.score;
  session.audio.setStageIndex(stageIndex);
  if (!keepScore) {
    session.game.score = INITIAL_SCORE;
    session.game.scoreCarry = 0;
    session.game.distance = INITIAL_DISTANCE;
    session.game.bestCombo = INITIAL_COMBO;
    session.game.health = INITIAL_HEALTH;
    session.game.ridesTaken = 1;
  }
  session.goals = createGoalProgress(stage, keepGoals);
  resetPlayerForRide(session);
  saveStageStartCheckpoint(session);
  hideRideOverlays(session);
  renderHealthBar(session);
  updateHud(session);
  // Riding the new trip settles it.
  if (!session.cheatRide) endUndo(session);
  addPopup(
    session,
    VIEW_W / 2,
    165,
    `${stage.fromCity.toUpperCase()} → ${stage.toCity.toUpperCase()}`,
    "#ffd400",
    16,
  );
  announce(
    session,
    `Stage ${stageIndex + 1}: ${stage.fromCity} to ${stage.toCity}.`,
  );
  writeCheckpoint(session);
}

export function startGame(session: Session): void {
  session.audio.unlock();
  session.practice = false;
  session.cheatRide = false;
  beginStage(session, INITIAL_STAGE_INDEX, null, false);
}

export function continueGame(session: Session): void {
  session.audio.unlock();
  session.practice = false;
  session.cheatRide = false;
  const save = session.save;
  const stageIndex = continueStageIndex(save);
  const stage = stageAt(stageIndex);
  const entry = save.goals[String(stageIndex + 1)];
  const goals = goalsFromSave(stage, entry);
  const keepScore = save.run.score > 0 || save.cleared.length > 0;
  if (keepScore) {
    session.game.score = save.run.score;
    // A save written from the wipeout screen holds 0 health; resume it the
    // same way the wipeout's own "back to checkpoint" does.
    session.game.health =
      save.run.health > 0 ? save.run.health : WIPEOUT_RETURN_HEALTH;
    session.game.bestCombo = save.run.bestCombo;
    session.game.fuelGal = save.run.fuelGal;
  }
  session.wipeouts = save.run.wipeouts;
  session.outOfGasCount = save.run.outOfGas;
  beginStage(session, stageIndex, goals, keepScore);
  const memory = checkpointFromSave(save);
  if (memory != null && memory.stationIndex >= 0) {
    session.checkpoint = memory;
    session.game.stageDistance = memory.stageDistance;
    session.game.stationsVisited = [];
    for (let index = 0; index <= memory.stationIndex; index += 1) {
      session.game.stationsVisited.push(index);
    }
    session.goals = memory.goalProgress.map((goal) => ({ ...goal }));
  }
  session.game.ridesTaken = entry?.rides ?? 1;
  renderHealthBar(session);
  updateHud(session);
  writeCheckpoint(session);
}

export function restartCurrentStage(session: Session): void {
  const stage = currentStage(session);
  const kept = restartStageGoals(stage, session.goals);
  const startScore = session.game.stageScore;
  const startHealth = session.stageStartHealth;
  session.game.ridesTaken += 1;
  beginStage(session, session.game.stageIndex, kept, true);
  session.game.score = startScore;
  session.game.health = startHealth;
  session.game.fuelGal = fillTank();
  session.game.stageScore = startScore;
  session.stageStartHealth = startHealth;
  saveStageStartCheckpoint(session);
  writeCheckpoint(session);
  renderHealthBar(session);
  updateHud(session);
  session.audio.resumeMusic();
}

/** Drop every held key and pending press, e.g. when the window loses focus
 * and the matching keyup will never arrive. */
export function releaseAllInput(session: Session): void {
  clearRideInput(session);
  for (const key of Object.keys(session.keys) as (keyof Session["keys"])[]) {
    session.keys[key] = false;
  }
  session.spacePressed = false;
  session.whipPressed = false;
}

export function persistSession(session: Session): void {
  writeCheckpoint(session);
}

export function refreshSaveFromStorage(session: Session): SaveReadStatus {
  const initial = loadInitialSave();
  session.save = initial.save;
  session.saveStatus = initial.status;
  session.tripId = initial.save.tripId;
  session.storageBlocked = initial.storageBlocked;
  session.wipeouts = initial.save.run.wipeouts;
  session.outOfGasCount = initial.save.run.outOfGas;
  return initial.status;
}

export function confirmNewTrip(session: Session): { ok: boolean; message?: string } {
  const host = asPersistHost(session);
  const result = confirmNewTripPersist(host);
  if (result.ok) {
    session.save = host.save;
    session.tripId = host.tripId;
    session.saveStatus = "ok";
    session.wipeouts = host.save.run.wipeouts;
    session.outOfGasCount = host.save.run.outOfGas;
  }
  return result;
}

export function endUndo(session: Session): void {
  const host = asPersistHost(session);
  endUndoPersist(host);
  session.save = host.save;
}

export function undoNewTrip(session: Session): boolean {
  const host = asPersistHost(session);
  const ok = undoNewTripPersist(host);
  if (ok) {
    refreshSaveFromStorage(session);
  }
  return ok;
}

export function rideStageFromMap(session: Session, stageNumber: number): void {
  if (!Number.isInteger(stageNumber) || stageNumber < 1 || stageNumber > STAGE_COUNT) {
    return;
  }
  session.audio.unlock();
  const stageIndex = stageNumber - 1;
  const cleared = session.save.cleared.includes(stageNumber);
  if (!cleared && !session.practice && session.game.mode === "paused" &&
      stageIndex === session.game.stageIndex) {
    // The stage being ridden right now: the same as RESTART STAGE, which takes
    // back this ride's points. RIDE used to keep them.
    restartCurrentStage(session);
    return;
  }
  if (!cleared && stageIndex === continueStageIndex(session.save)) {
    // The trip's next stage: carry on from its checkpoint, gas station
    // included, rather than starting the stage over.
    continueGame(session);
    return;
  }
  const stage = stageAt(stageIndex);
  const entry = session.save.goals[String(stageNumber)];
  const goals = goalsFromSave(stage, entry);
  session.practice = cleared;
  session.cheatRide = false;
  if (cleared) {
    session.game.score = INITIAL_SCORE;
    session.game.scoreCarry = 0;
    session.game.health = Math.max(session.save.run.health, WIPEOUT_RETURN_HEALTH);
    beginStage(session, stageIndex, goals, true);
  } else {
    const keepScore = session.save.run.score > 0 || session.save.cleared.length > 0;
    // Set the run before beginStage so its stage-start checkpoint, stage score
    // and stage-start health capture these values, not the previous session's.
    if (keepScore) {
      session.game.score = session.save.run.score;
      session.game.health = Math.max(session.save.run.health, WIPEOUT_RETURN_HEALTH);
      session.game.bestCombo = session.save.run.bestCombo;
    }
    beginStage(session, stageIndex, goals, keepScore);
  }
  session.game.ridesTaken = (entry?.rides ?? 0) + 1;
  writeCheckpoint(session);
}

/** Put the rider at stage progress `p`: stations and state lines behind it
 * count as passed. */
function jumpToProgress(session: Session, stageIndex: number, p: number): void {
  const stage = stageAt(stageIndex);
  session.game.stageDistance = stage.distanceUnits * p;
  session.game.distance = session.game.stageDistance;
  for (let index = 0; index < stage.stationFractions.length; index += 1) {
    if (at(stage.stationFractions, index) <= p) {
      session.game.stationsVisited.push(index);
    }
  }
  const crossings = STAGE_STATE_CROSSINGS[stage.id] ?? [];
  session.game.firedStateCrossings = [];
  for (let index = 0; index < crossings.length; index += 1) {
    const crossing = at(crossings, index);
    if (crossing.progress <= p) session.game.firedStateCrossings.push(index);
  }
}

function validJump(stageNumber: number, p: number): boolean {
  return (
    Number.isInteger(stageNumber) &&
    stageNumber >= 1 &&
    stageNumber <= STAGE_COUNT &&
    Number.isFinite(p) &&
    p >= 0 &&
    p <= 1
  );
}

export function applyDevJump(session: Session, stageNumber: number, p: number): void {
  if (!validJump(stageNumber, p)) return;
  beginStage(session, stageNumber - 1, null, false);
  jumpToProgress(session, stageNumber - 1, p);
  updateHud(session);
}

/**
 * STAGE SELECT: ride any stage from any point, for testing. Starts fresh
 * (score, health and goals) and saves nothing; a wipeout returns to the
 * point picked, and the clear goes back to the trip as a practice ride does.
 */
export function startCheatRide(session: Session, stageNumber: number, p: number): void {
  if (!validJump(stageNumber, p)) return;
  session.audio.unlock();
  session.practice = true;
  session.cheatRide = true;
  const stageIndex = stageNumber - 1;
  beginStage(session, stageIndex, null, false);
  jumpToProgress(session, stageIndex, p);
  const visited = session.game.stationsVisited;
  if (session.checkpoint != null) {
    session.checkpoint = {
      ...session.checkpoint,
      stageDistance: session.game.stageDistance,
      stationIndex: visited.length > 0 ? Math.max(...visited) : -1,
    };
  }
  updateHud(session);
}

export function autoPauseIfPlaying(session: Session): void {
  if (session.game.mode === "playing") {
    togglePause(session);
  }
}

export function togglePause(session: Session): void {
  if (
    session.game.mode === "finale" ||
    session.game.mode === "victory" ||
    session.game.mode === "dissolve" ||
    session.game.mode === "rest"
  ) {
    return;
  }
  // The trip was replaced in another tab; only the overlay's button leaves.
  if (!session.hud.tabChangedOverlay.classList.contains("hidden")) return;
  if (session.game.mode === "playing") {
    clearRideInput(session);
    session.game.mode = "paused";
    session.audio.updateEngine(0, false, false);
    session.audio.stopMusic();
    renderGoalList(session, session.hud.pauseGoals, false);
    showOverlay(session, session.hud.pauseOverlay, "Paused.");
    return;
  }
  if (session.game.mode === "paused") {
    clearRideInput(session);
    session.game.mode = "playing";
    session.audio.resumeMusic();
    hideRideOverlays(session);
    announce(session, "Resumed.");
  }
}

function wipeoutReturnLine(session: Session): string {
  const checkpoint = session.checkpoint;
  const stage = currentStage(session);
  if (checkpoint != null && checkpoint.stationIndex >= 0) {
    const state = stage.stationStates[checkpoint.stationIndex];
    if (state !== undefined) {
      return `BACK TO CHECKPOINT: GAS STATION, ${state}, STAGE ${stage.id}`;
    }
  }
  return `BACK TO CHECKPOINT: STAGE START, ${stage.fromCity.toUpperCase()}, STAGE ${stage.id}`;
}

function showWipeout(session: Session): void {
  session.game.mode = "gameover";
  session.audio.updateEngine(0, false, false);
  session.audio.stopMusic();
  session.game.wipeoutReturnLabel = wipeoutReturnLine(session);
  session.hud.wipeoutLine.textContent = session.game.wipeoutReturnLabel;
  session.hud.goScore.textContent = formatFinalScore(session.game.score);
  session.hud.goDist.textContent = formatDistance(session.game.distance);
  session.hud.goCombo.textContent = formatCombo(session.game.bestCombo);
  hideRideOverlays(session);
  showOverlay(
    session,
    session.hud.wipeoutOverlay,
    `Wipeout. ${sentenceCase(session.game.wipeoutReturnLabel)}`,
  );
  updateHud(session);
  writeCheckpoint(session);
}

export function returnFromWipeout(session: Session): void {
  if (session.game.mode !== "gameover") return;
  const checkpoint = session.checkpoint;
  session.game.mode = "playing";
  if (checkpoint != null) {
    session.game.stageIndex = checkpoint.stageIndex;
    session.game.stageDistance = checkpoint.stageDistance;
    session.game.score = checkpoint.score;
    session.game.health = Math.max(checkpoint.health, WIPEOUT_RETURN_HEALTH);
    session.goals = checkpoint.goalProgress.map((goal) => ({ ...goal }));
    if (checkpoint.stationIndex >= 0) {
      session.game.stationsVisited = [];
      for (let index = 0; index <= checkpoint.stationIndex; index += 1) {
        session.game.stationsVisited.push(index);
      }
    } else {
      session.game.stationsVisited = [];
    }
  } else {
    session.game.stageDistance = 0;
    session.game.stationsVisited = [];
    session.game.health = Math.max(session.game.health, WIPEOUT_RETURN_HEALTH);
  }
  session.game.wipeoutDelay = 0;
  session.game.fuelGal = fillTank();
  session.game.lowFuelWarned = false;
  session.game.sputterTimer = 0;
  session.game.outOfGasPending = false;
  resetPlayerForRide(session);
  rearmSlugger(session);
  hideRideOverlays(session);
  renderHealthBar(session);
  updateHud(session);
  writeCheckpoint(session);
  session.audio.resumeMusic();
}

function showStageClear(session: Session): void {
  const stage = currentStage(session);
  session.game.mode = "stageClear";
  session.audio.updateEngine(0, false, false);
  session.audio.stopMusic();
  const bonus = session.practice ? 0 : stageClearBonus(stage, session.game.ridesTaken);
  const hadBonus = bonusGoalDone(session.goals, stage);
  if (hadBonus && !session.practice) {
    session.game.score += bonusGoalScore(stage);
  }
  session.game.score += bonus;
  finishTutorial(session);
  if (!session.cheatRide) {
    const host = asPersistHost(session);
    markStageCleared(host, session.game.stageIndex, hadBonus);
    session.save = host.save;
  }
  commitHiScore(session, session.game.score);
  writeCheckpoint(session);
  session.hud.clearTitle.textContent = session.cheatRide
    ? "CHEAT CLEAR!"
    : session.practice
      ? "PRACTICE CLEAR!"
      : "STAGE CLEAR!";
  session.audio.sfxFanfare();
  session.hud.clearSubtitle.textContent = session.cheatRide
    ? "STAGE SELECT RIDES AREN'T SAVED."
    : session.practice
      ? "REPLAYS DON'T CHANGE YOUR TRIP SCORE."
      : `WELCOME TO ${stage.toCity.toUpperCase()}.`;
  session.hud.nextStageBtn.textContent = session.practice ? "BACK TO TRIP" : "NEXT STAGE";
  renderGoalList(session, session.hud.clearGoals, false);
  session.hud.clearScore.textContent = formatFinalScore(
    session.game.score - session.game.stageScore,
  );
  session.hud.clearBonus.textContent = formatFinalScore(bonus);
  session.hud.clearRides.textContent = String(session.game.ridesTaken);
  session.hud.clearFuel.textContent = formatFuel(session.game.fuelGal);
  session.hud.clearMiles.textContent = formatMiles(stage.miles);
  hideRideOverlays(session);
  showOverlay(
    session,
    session.hud.stageClearOverlay,
    session.cheatRide
      ? "Cheat clear. Stage select rides aren't saved."
      : session.practice
        ? "Practice clear. Replays don't change your trip score."
        : `Stage clear. Welcome to ${stage.toCity}. Clear bonus ${bonus.toLocaleString()}.`,
  );
  updateHud(session);
}

function showStageFailed(session: Session): void {
  const stage = currentStage(session);
  session.game.mode = "stageFailed";
  session.audio.updateEngine(0, false, false);
  session.audio.stopMusic();
  session.hud.failedTitle.textContent = `NOT YET, ${stage.toCity.toUpperCase()}.`;
  renderGoalList(session, session.hud.failedGoals, false);
  session.hud.failedRide.textContent = `RIDE ${session.game.ridesTaken + 1}. COMPLETED GOALS ARE KEPT.`;
  hideRideOverlays(session);
  showOverlay(
    session,
    session.hud.stageFailedOverlay,
    `Not yet, ${stage.toCity}. Goals missing. Re-ride the leg; completed goals are kept.`,
  );
  updateHud(session);
}

function outOfGasPushLine(stage: StageDef, stationIndex: number | null): string {
  if (stationIndex != null && stationIndex >= 0) {
    const state = stage.stationStates[stationIndex];
    if (state === undefined) {
      throw new Error(`Missing station state for stage ${stage.id} index ${stationIndex}`);
    }
    return `PUSHED BACK TO: GAS STATION, ${state}, STAGE ${stage.id}.`;
  }
  return `PUSHED BACK TO: STAGE START, ${stage.fromCity.toUpperCase()}.`;
}

function showOutOfGas(session: Session): void {
  session.game.mode = "outOfGas";
  session.audio.updateEngine(0, false, false);
  session.audio.stopMusic();
  session.outOfGasCount += 1;
  const checkpoint = session.checkpoint;
  const stage = currentStage(session);
  const stationIndex =
    checkpoint != null && checkpoint.stationIndex >= 0
      ? checkpoint.stationIndex
      : null;
  // Apply the penalty now so the checkpoint written below already carries it:
  // reloading on this screen, or a later wipeout back to the same checkpoint,
  // must not hand the lost 10% back.
  session.game.score = applyOutOfGasScorePenalty(session.game.score);
  if (checkpoint != null) {
    checkpoint.score = Math.min(checkpoint.score, session.game.score);
  }
  session.hud.oogLine.textContent = outOfGasPushLine(stage, stationIndex);
  session.hud.oogScore.textContent = `SCORE -10%: ${session.game.score.toLocaleString()}.`;
  hideRideOverlays(session);
  showOverlay(
    session,
    session.hud.outOfGasOverlay,
    `Out of gas. ${sentenceCase(session.hud.oogLine.textContent ?? "")} Score minus 10 percent.`,
  );
  updateHud(session);
  writeCheckpoint(session);
}

function recordWin(session: Session): void {
  const bestScore = Math.max(session.save.completed.bestScore, session.game.score);
  const cleared = session.save.cleared.includes(STAGE_COUNT)
    ? session.save.cleared.slice()
    : [...session.save.cleared, STAGE_COUNT];
  session.save = {
    ...session.save,
    checkpoint: null,
    furthestStage: STAGE_COUNT,
    cleared,
    completed: {
      count: session.save.completed.count + 1,
      bestScore,
    },
    run: {
      ...session.save.run,
      score: session.game.score,
      health: session.game.health,
      fuelGal: session.game.fuelGal,
      bestCombo: session.game.bestCombo,
      wipeouts: session.wipeouts,
      outOfGas: session.outOfGasCount,
    },
  };
  commitHiScore(session, session.game.score);
  if (!session.storageBlocked) {
    noteSaveResult(session, writeSave(session.save));
  }
}

function startFinaleRide(session: Session): void {
  session.game.mode = "finale";
  session.game.finaleTime = 0;
  session.game.finaleBannerShown = false;
  session.entities = [];
  session.warnings = [];
  hideRideOverlays(session);
  session.audio.resumeMusic();
  addPopup(session, VIEW_W / 2, 140, "WELCOME TO VIRGINIA BEACH.", "#ffd400", 18);
  session.audio.sfxFanfare();
  announce(session, "Welcome to Virginia Beach.");
  recordWin(session);
  updateHud(session);
}

function showVictory(session: Session): void {
  session.game.mode = "victory";
  session.audio.updateEngine(0, false, false);
  session.audio.stopMusic();
  const newHi = session.game.score >= session.hiScore && session.game.score > 0;
  session.hud.victoryScore.textContent = formatFinalScore(session.game.score);
  session.hud.victoryHi.textContent = formatFinalScore(session.hiScore);
  session.hud.victoryMiles.textContent = "3,116 MI";
  session.hud.victoryStages.textContent = "STAGES 12 OF 12";
  session.hud.victoryBonus.textContent = String(session.save.bonusDone.length);
  session.hud.victoryWipeouts.textContent = String(session.wipeouts);
  session.hud.victoryOog.textContent = String(session.outOfGasCount);
  session.hud.victoryCombo.textContent = formatCombo(session.game.bestCombo);
  session.hud.victoryNewHi.classList.toggle("hidden", !newHi);
  hideRideOverlays(session);
  showOverlay(
    session,
    session.hud.victoryOverlay,
    `Trip complete. Final score ${session.game.score.toLocaleString()}.${newHi ? " New high score!" : ""}`,
  );
  updateHud(session);
}

function enterDissolve(session: Session, short: boolean): void {
  session.game.mode = "dissolve";
  session.game.dissolveTime = 0;
  session.game.dissolveFromIndex = session.game.stageIndex;
  session.game.dissolveShort = short;
  session.audio.sfxChime();
  session.hud.stageClearOverlay.classList.add("hidden");
  session.hud.restOverlay.classList.add("hidden");
  session.audio.resumeMusic();
}

function enterRest(session: Session): void {
  const stop = REST_STOPS[session.game.stageIndex];
  if (stop === undefined) {
    throw new Error(`Missing rest stop for stage index ${session.game.stageIndex}`);
  }
  session.game.mode = "rest";
  session.audio.updateEngine(0, false, false);
  session.audio.stopMusic();
  session.hud.restBanner.textContent = stop.banner;
  session.hud.restCity.textContent = stop.city;
  session.hud.stageClearOverlay.classList.add("hidden");
  showOverlay(session, session.hud.restOverlay, `${sentenceCase(stop.banner)}`);
  writeCheckpoint(session);
}

export function advanceFromRest(session: Session): void {
  if (session.game.mode !== "rest") return;
  enterDissolve(session, true);
}

export function advanceFromStageClear(session: Session): void {
  if (session.game.mode !== "stageClear") return;
  if (session.practice) {
    // Back to where the trip was: the save was left untouched by the replay.
    continueGame(session);
    return;
  }
  if (session.game.stageIndex >= STAGE_COUNT - 1) {
    startFinaleRide(session);
    return;
  }
  if (REST_STAGE_INDICES.has(session.game.stageIndex)) {
    enterRest(session);
    return;
  }
  enterDissolve(session, false);
}

export function rerideStage(session: Session): void {
  if (session.game.mode !== "stageFailed") return;
  const kept = session.goals.map((goal) => ({ ...goal }));
  session.game.ridesTaken += 1;
  // Like RESTART STAGE, the failed ride's points go: keeping them made failing
  // on purpose the best way to score.
  session.game.score = session.game.stageScore;
  session.game.scoreCarry = 0;
  beginStage(session, session.game.stageIndex, kept, true);
  session.game.health = Math.max(session.game.health, WIPEOUT_RETURN_HEALTH);
  renderHealthBar(session);
  session.audio.resumeMusic();
}

export function returnFromOutOfGas(session: Session): void {
  if (session.game.mode !== "outOfGas") return;
  const checkpoint = session.checkpoint;
  session.game.mode = "playing";
  if (checkpoint != null) {
    session.game.stageIndex = checkpoint.stageIndex;
    session.game.stageDistance = checkpoint.stageDistance;
    if (checkpoint.stationIndex >= 0) {
      session.game.stationsVisited = [];
      for (let index = 0; index <= checkpoint.stationIndex; index += 1) {
        session.game.stationsVisited.push(index);
      }
    } else {
      session.game.stationsVisited = [];
    }
  } else {
    session.game.stageDistance = 0;
    session.game.stationsVisited = [];
  }
  session.game.wipeoutDelay = 0;
  session.game.fuelGal = fillTank();
  session.game.lowFuelWarned = false;
  session.game.sputterTimer = 0;
  session.game.outOfGasPending = false;
  resetPlayerForRide(session);
  rearmSlugger(session);
  hideRideOverlays(session);
  renderHealthBar(session);
  updateHud(session);
  session.audio.resumeMusic();
}

export function returnToTitle(session: Session): void {
  session.game.mode = "title";
  session.audio.updateEngine(0, false, false);
  session.audio.stopMusic();
  hideRideOverlays(session);
  showOverlay(session, session.hud.titleOverlay, "Title screen.");
  updateHud(session);
}

function addPopup(
  session: Session,
  x: number,
  y: number,
  text: string,
  color = "#ffd400",
  size = 14,
): void {
  const popup: Popup = { x, y, text, color, size, life: 1, vy: -1.4 };
  session.popups.push(popup);
}

function spawnSparks(
  session: Session,
  x: number,
  y: number,
  count: number,
  color = "#ffd400",
): void {
  for (let index = 0; index < count; index += 1) {
    const spark: Particle = {
      x,
      y,
      vx: rand(-5, -1),
      vy: rand(-4, 1.5),
      size: rand(3, 6),
      color: Math.random() < 0.35 ? "#ffffff" : color,
      life: rand(0.22, 0.48),
      gravity: 0.2,
    };
    session.particles.push(spark);
  }
}

function spawnExhaust(session: Session, x: number, y: number): void {
  const puff: Particle = {
    x,
    y,
    vx: -session.game.speed * 0.55 - rand(1, 2.2),
    vy: rand(-1, 0.2),
    size: rand(5, 9),
    color:
      session.player.boostTimer > 0 ? "#ffd400" : "rgba(245, 248, 255, 0.82)",
    life: rand(0.22, 0.42),
    gravity: -0.05,
  };
  session.particles.push(puff);
}

function shake(session: Session, mag: number, dur: number): void {
  session.game.shakeMag = Math.max(session.game.shakeMag, mag);
  session.game.shakeTime = Math.max(session.game.shakeTime, dur);
}

function addPoints(
  session: Session,
  pts: number,
  label = "",
  color = "#ffd400",
): void {
  const gained = Math.round(pts * session.game.combo);
  session.game.score += gained;
  if (label !== "") {
    addPopup(
      session,
      session.player.x + 18,
      session.player.y - session.player.z - 74,
      `${label} +${gained}`,
      color,
      14,
    );
  }
}

function onGoalComplete(session: Session, goalId: string | null): void {
  if (goalId == null) return;
  addPopup(
    session,
    session.player.x,
    session.player.y - session.player.z - 90,
    "GOAL!",
    "#00c4b4",
    16,
  );
  session.audio.sfxGoal();
  updateHud(session);
}

function bumpCombo(session: Session): void {
  session.game.combo = Math.min(10, session.game.combo + 1);
  session.game.bestCombo = Math.max(session.game.bestCombo, session.game.combo);
  session.game.comboTimer = COMBO_WINDOW_S;
  onGoalComplete(
    session,
    noteCombo(session.goals, currentStage(session), goalP(session), session.game.combo),
  );
}

function damagePlayer(session: Session, reason = "WIPEOUT!"): void {
  if (
    session.player.invulnTimer > 0 ||
    session.player.wipeoutTimer > 0 ||
    session.player.boostTimer > 0
  ) {
    return;
  }
  session.audio.sfxCrash();
  shake(session, 12, 0.35);
  spawnSparks(session, session.player.x, session.player.y, 22, "#ff2a85");
  addPopup(
    session,
    session.player.x,
    session.player.y - 76,
    reason,
    "#ff2a85",
    16,
  );
  session.game.health = Math.max(0, session.game.health - 1);
  renderHealthBar(session);
  session.game.combo = INITIAL_COMBO;
  session.game.comboTimer = 0;
  clearRideInput(session, session.game.health > 0);
  session.player.wipeoutTimer = switches.quickRecovery && session.game.health > 0
    ? tuning.nonfatalLockS : tuning.originalLockS;
  session.player.invulnTimer = tuning.protectionS;
  session.player.z = 0;
  session.player.vz = 0;
  session.player.wheelie = false;
  session.game.speed = Math.max(
    session.game.minSpeed,
    session.game.speed * tuning.retainedSpeedRatio,
  );
  if (session.game.health <= 0) {
    session.wipeouts += 1;
    // Counted down in game time by update(), so pausing holds it and nothing
    // else (a stage end, a dropped timeout) can skip the wipeout.
    session.game.wipeoutDelay = WIPEOUT_DELAY_S;
  }
}

function randomLane(): number {
  const lane = Math.floor(Math.random() * LANE_COUNT);
  if (!Number.isInteger(lane) || lane < 0 || lane >= LANE_COUNT) {
    throw new Error(`Lane ${lane} is out of range`);
  }
  return lane;
}

// Each stage opens at its own calm pace and ramps over RAMP_S of riding
// toward an arcade peak that gets fiercer along the trip. After the ramp,
// waves keyed to time (not stage fraction, which made a 40-minute stage's
// "calm opener" last 6 minutes) alternate a rush and a breather.
const BAIL_WINDOW_S = tuning.bailRemainingS;
const OIL_SLIDE_S = 1.1;

// Up, down, left and right pick a trick; no arrow cycles through them.
function trickIndex(keys: Session["keys"], airTricks: number): number {
  if (keys.up) return 2;
  if (keys.down) return 0;
  if (keys.left) return 3;
  if (keys.right) return 1;
  return airTricks % TRICKS.length;
}

const RAMP_S = 90;
/** How long a combo lasts without a new event, and how long a soda boost lasts. */
const COMBO_WINDOW_S = 4.2;
const BOOST_S = 4.2;
const WAVE_S = 75;
const SPAWN_PEAK = [0.62, 0.48] as const;
const TRAFFIC_PEAK = [2.7, 2.1] as const;
const SPEED_RAMP = 1.2;

function stageRamp(session: Session): number {
  const t = Math.min(1, session.game.stageTime / RAMP_S);
  return t * t * (3 - 2 * t);
}

function waveScale(session: Session): number {
  const t = session.game.stageTime - RAMP_S;
  if (t < 0) return 1;
  const phase = t % WAVE_S;
  if (phase < 15) return 0.78; // rush
  if (phase < 27) return 1.45; // breather
  return 1;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function paceIntervals(session: Session): { spawn: number; traffic: number } {
  const stage = currentStage(session);
  const along = session.game.stageIndex / Math.max(1, STAGE_COUNT - 1);
  const ramp = stageRamp(session);
  const wave = waveScale(session);
  const spawnPeak = Math.min(stage.pacing.spawnInterval, lerp(SPAWN_PEAK[0], SPAWN_PEAK[1], along));
  const trafficPeak = Math.min(
    stage.pacing.trafficInterval,
    lerp(TRAFFIC_PEAK[0], TRAFFIC_PEAK[1], along),
  );
  return {
    spawn: Math.max(0.4, lerp(stage.pacing.spawnInterval, spawnPeak, ramp) * wave),
    traffic: Math.max(1.8, lerp(stage.pacing.trafficInterval, trafficPeak, ramp) * wave),
  };
}

function weighted<T>(weights: readonly (readonly [T, number])[]): T {
  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  for (const [value, w] of weights) {
    roll -= w;
    if (roll < 0) return value;
  }
  const last = weights[weights.length - 1];
  if (last === undefined) throw new Error("weighted needs weights");
  return last[0];
}

// Soda and wrench come at most this often, whatever the spawn rate: as a flat
// share of spawns, fast late stages handed out soda for most of the ride.
/** Seconds between the pickups that spawnDrop adds, on average. */
const DROP_EVERY_S = 3.5;
const SODA_GAP_S = 18;
const WRENCH_GAP_S = 32;

function nextRoadType(session: Session): RoadType {
  return heldBack(session, rollRoadType(session));
}

function heldBack(session: Session, type: RoadType): RoadType {
  const game = session.game;
  if (type === "soda") {
    if (game.sodaCooldown > 0) return "pick";
    game.sodaCooldown = SODA_GAP_S;
  } else if (type === "wrench") {
    if (game.wrenchCooldown > 0) return "pick";
    game.wrenchCooldown = WRENCH_GAP_S;
  }
  return type;
}

function rollRoadType(session: Session): RoadType {
  const stage = currentStage(session);
  const p = stageProgress(session.game.stageDistance, stage);
  if (session.game.stageIndex === 0) {
    // A gentler first stage, but with something to collect from early on.
    if (p < 0.2) return weighted<RoadType>([["ramp", 1], ["pothole", 1]]);
    if (p < 0.4) return weighted<RoadType>([["oil", 4], ["pothole", 4], ["pick", 2], ["ramp", 1]]);
    if (p < 0.55) {
      return weighted<RoadType>([["trash", 3], ["oil", 2.5], ["rival", 1.5], ["soda", 1.5], ["pick", 1.5]]);
    }
    if (p < 0.7) {
      return weighted<RoadType>([["rival", 3.5], ["trash", 3], ["pick", 1.5], ["soda", 1], ["wrench", 1]]);
    }
  }
  if (
    stage.id === 10 &&
    !session.game.sluggerSpawned &&
    p >= 0.85 &&
    goalState(session.goals, stage, "slugger", p) === "open"
  ) {
    return "slugger";
  }
  if (stage.id === 6 && Math.random() < 0.22) return "sheep";
  if ((stage.id === 9 || stage.id === 11) && Math.random() < 0.22) return "deer";
  const roll = Math.random();
  if (roll < 0.16) return "ramp";
  if (roll < 0.3) return "pothole";
  if (roll < 0.41) return "oil";
  if (roll < 0.54) return "trash";
  if (roll < 0.69) return "rival";
  if (roll < 0.7875) return "pick";
  if (roll < 0.82) return "gas";
  if (roll < 0.92) return "soda";
  return "wrench";
}

// A short quiet stretch either side of a gas station, the same on every
// stage. (A fraction of the stage left long stages empty for up to 100 s.)
const STATION_QUIET_UNITS = 1200;

function nearStation(session: Session): boolean {
  const stage = currentStage(session);
  for (const frac of stage.stationFractions) {
    if (Math.abs(session.game.stageDistance - frac * stage.distanceUnits) < STATION_QUIET_UNITS) {
      return true;
    }
  }
  return false;
}

function laneCrowded(session: Session, y: number, gap: number): boolean {
  return session.entities.some(
    (entity) =>
      Math.abs(entity.x - (VIEW_W + 85)) < gap && Math.abs(entity.y - y) < 34,
  );
}

function spawnAheadEntity(session: Session): void {
  if (nearStation(session)) return;
  const y = laneCenterY(randomLane());
  const type = nextRoadType(session);
  if (laneCrowded(session, y, 110)) return;
  pushRoadEntity(session, type, y);
}

// Pickups on their own clock, on top of the ones mixed in with the hazards.
// Those come in droughts, and the start of stage 1 has none. A drop takes a
// lane with room around it, so it is never bait sitting in a pothole.
function spawnDrop(session: Session): void {
  if (nearStation(session)) return;
  const lanes = Array.from({ length: LANE_COUNT }, (_, lane) => laneCenterY(lane)).filter(
    (y) => !laneCrowded(session, y, 170),
  );
  const y = lanes[Math.floor(Math.random() * lanes.length)];
  if (y === undefined) return;
  const type = weighted<RoadType>([["pick", 4], ["gas", 1], ["soda", 3], ["wrench", 2]]);
  pushRoadEntity(session, heldBack(session, type), y);
}

function pushRoadEntity(session: Session, type: RoadType, y: number): void {
  session.entities.push({
    type,
    x: VIEW_W + 90,
    y,
    vx: type === "rival" ? -rand(1.2, 2.4) : 0,
    // Sheep and deer wander across the lanes, away from the nearer edge.
    vy:
      type === "sheep" || type === "deer"
        ? (y < (ROAD_TOP + ROAD_BOTTOM) / 2 ? 1 : -1) * rand(0.35, 0.7)
        : 0,
    z: 0,
    vz: 0,
    rot: 0,
    passing: false,
    bashed: false,
    hit: false,
  });
  if (type === "slugger") session.game.sluggerSpawned = true;
}

function spawnPassingVehicle(session: Session, warning: Warning): void {
  const vehicle: PassingEntity = warning.isMoto
    ? {
        type: "pass_moto",
        passing: true,
        variant: warning.variant,
        color: warning.color,
        whooshed: false,
        nearMiss: false,
        dodged: false,
        x: -135,
        y: warning.y,
        vx: rand(9, 12.2),
        vy: 0,
        z: 0,
        vz: 0,
        rot: 0,
        bashed: false,
        hit: false,
      }
    : {
        type: "pass_car",
        passing: true,
        variant: warning.variant,
        color: warning.color,
        whooshed: false,
        nearMiss: false,
        dodged: false,
        x: -135,
        y: warning.y,
        vx: rand(7, 9.8),
        vy: 0,
        z: 0,
        vz: 0,
        rot: 0,
        bashed: false,
        hit: false,
      };
  session.entities.push(vehicle);
}

function spawnTrafficWarning(session: Session): void {
  if (nearStation(session)) return;
  const lane = randomLane();
  if (session.warnings.some((warning) => warning.lane === lane)) return;
  const isMoto = Math.random() < 0.44;
  const variants: readonly string[] = isMoto
    ? ["sport", "cruiser"]
    : ["muscle", "van", "convertible"];
  const colors: readonly string[] = [
    "#ff2a85",
    "#0088ff",
    "#ffd400",
    "#00c4b4",
    "#e62325",
  ];
  session.warnings.push({
    lane,
    y: laneCenterY(lane),
    isMoto,
    variant: pick(variants),
    color: pick(colors),
    timer: rand(0.95, 1.2),
  });
  if (isMoto) session.audio.sfxRev();
  else session.audio.sfxHorn();
}

function updateParticles(session: Session, dt: number): void {
  const f = frames(dt);
  for (let index = session.particles.length - 1; index >= 0; index -= 1) {
    const particle = at(session.particles, index);
    particle.x += particle.vx * f;
    particle.y += particle.vy * f;
    particle.vy += particle.gravity * f;
    particle.life -= dt;
    if (particle.life <= 0) session.particles.splice(index, 1);
  }
}

function updatePopups(session: Session, dt: number): void {
  const f = frames(dt);
  for (let index = session.popups.length - 1; index >= 0; index -= 1) {
    const popup = at(session.popups, index);
    popup.y += popup.vy * f;
    popup.life -= dt * 0.9;
    if (popup.life <= 0) session.popups.splice(index, 1);
  }
}

function fireStateCrossing(session: Session, crossing: StageStateCrossing): void {
  const label = crossing.state;
  addPopup(session, VIEW_W / 2, 132, label, "#fdfaf0", 18);
  session.audio.sfxStateCrossing();
  session.stateSigns.push({ x: VIEW_W + 72, state: label });
  announce(session, `Entering ${label}.`);
}

function checkStateCrossings(
  session: Session,
  stage: StageDef,
  prevProgress: number,
  progress: number,
): void {
  const crossings = STAGE_STATE_CROSSINGS[stage.id] ?? [];
  for (let index = 0; index < crossings.length; index += 1) {
    if (session.game.firedStateCrossings.includes(index)) continue;
    const crossing = at(crossings, index);
    if (prevProgress < crossing.progress && progress >= crossing.progress) {
      session.game.firedStateCrossings.push(index);
      fireStateCrossing(session, crossing);
    }
  }
}

function updateStateSigns(session: Session, f: number): void {
  const speed = session.game.speed * PARALLAX.props;
  for (let index = session.stateSigns.length - 1; index >= 0; index -= 1) {
    const sign = at(session.stateSigns, index);
    sign.x -= speed * f;
    if (sign.x < -220) session.stateSigns.splice(index, 1);
  }
}

function checkStations(session: Session): void {
  const stage = currentStage(session);
  const p = stageProgress(session.game.stageDistance, stage);
  for (let index = 0; index < stage.stationFractions.length; index += 1) {
    if (session.game.stationsVisited.includes(index)) continue;
    const frac = at(stage.stationFractions, index);
    if (p >= frac) {
      session.game.stationsVisited.push(index);
      session.game.fuelGal = fillTank();
      session.game.lowFuelWarned = false;
      session.checkpoint = {
        stageIndex: session.game.stageIndex,
        stationIndex: index,
        stageDistance: session.game.stageDistance,
        score: session.game.score,
        health: session.game.health,
        goalProgress: session.goals.map((goal) => ({ ...goal })),
      };
      commitHiScore(session, session.game.score);
      writeCheckpoint(session);
      addPopup(
        session,
        session.player.x,
        session.player.y - 80,
        "FILL 'ER UP!",
        "#00c4b4",
        16,
      );
      session.audio.sfxPickup();
    }
  }
}

function checkStageEnd(session: Session): void {
  if (session.game.wipeoutDelay > 0) return;
  const stage = currentStage(session);
  if (session.game.stageDistance < stage.distanceUnits) return;
  session.game.stageDistance = stage.distanceUnits;
  if (requiredGoalsMet(session.goals, stage)) {
    showStageClear(session);
  } else {
    showStageFailed(session);
  }
}

export function update(session: Session, dt: number): void {
  const { game, player, keys } = session;
  const f = frames(dt);

  // A press made off the road (paused, on a menu) must not fire on resume.
  if (game.mode !== "playing") {
    clearRideInput(session);
    session.spacePressed = false;
    session.whipPressed = false;
  }

  if (game.mode === "title") {
    game.time += dt;
    game.scrollX += 4.5 * f;
    player.wheelSpin += 0.22 * f;
    for (let n = spawnCount(0.3, f); n > 0; n -= 1) {
      spawnExhaust(session, player.x - 48, player.y - 8);
    }
    updateParticles(session, dt);
    return;
  }

  if (game.mode === "dissolve") {
    game.time += dt;
    game.dissolveTime += dt;
    game.scrollX += 4.5 * f;
    player.wheelSpin += 0.22 * f;
    updateParticles(session, dt);
    updatePopups(session, dt);
    if (game.dissolveTime >= dissolveDurationS(game.dissolveShort)) {
      const nextIndex = game.dissolveFromIndex + 1;
      beginStage(session, nextIndex, null, true);
      session.game.ridesTaken = 1;
    }
    return;
  }

  if (game.mode === "finale") {
    game.time += dt;
    game.finaleTime += dt;
    game.scrollX += 5.2 * f;
    player.wheelSpin += 0.28 * f;
    if (game.finaleTime >= 2.2 && !player.wheelie) {
      player.wheelie = true;
      player.wheelieAngle = 0.55;
    }
    if (game.finaleTime >= 1.2 && !game.finaleBannerShown) {
      game.finaleBannerShown = true;
      addPopup(session, VIEW_W * 0.72, 180, "KING NEPTUNE", "#00c4b4", 14);
    }
    if (keys.space && player.z > 8) {
      session.game.score += 40;
    }
    updateParticles(session, dt);
    updatePopups(session, dt);
    session.audio.updateEngine(game.speed, player.wheelie, false);
    if (game.finaleTime >= 7.5) {
      player.wheelie = false;
      player.wheelieAngle = 0;
      showVictory(session);
    }
    return;
  }

  if (game.mode === "victory" || game.mode === "gameover") {
    game.time += dt;
    updateParticles(session, dt);
    updatePopups(session, dt);
    return;
  }

  if (game.mode === "rest") return;

  if (game.mode !== "playing") return;

  game.time += dt;

  if (game.combo > 1) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) game.combo = 1;
  }

  if (game.shakeTime > 0) {
    game.shakeTime -= dt;
    if (game.shakeTime <= 0) game.shakeMag = 0;
  }

  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  if (player.wipeoutTimer > 0) player.wipeoutTimer -= dt;
  if (player.wobbleTimer > 0) player.wobbleTimer -= dt;
  if (player.whipTimer > 0) player.whipTimer -= dt;
  if (player.whipCooldown > 0) player.whipCooldown -= dt;
  if (player.boostTimer > 0) player.boostTimer -= dt;
  if (player.trickTimer > 0) {
    player.trickTimer -= dt;
    if (player.trickTimer <= 0) player.trickPose = "none";
  }

  if (game.wipeoutDelay > 0) {
    game.wipeoutDelay -= dt;
    if (game.wipeoutDelay <= 0) {
      game.wipeoutDelay = 0;
      showWipeout(session);
      session.spacePressed = false;
      session.whipPressed = false;
      return;
    }
  }

  const stage = currentStage(session);
  const progressBefore = stageProgress(game.stageDistance, stage);
  const R = routeProgress(game.stageIndex, progressBefore);
  const boostAdd = player.boostTimer > 0 ? 4.2 : 0;
  const cruiseSpeed = game.baseSpeed + 3.4 * R + SPEED_RAMP * stageRamp(session);
  const targetSpeed = keys.right
    ? game.maxSpeed + boostAdd
    : keys.left
      ? game.minSpeed
      : cruiseSpeed + boostAdd;

  if (game.outOfGasPending || game.sputterTimer > 0) {
    game.sputterTimer += dt;
    game.speed += (SPUTTER_SPEED - game.speed) * 0.12 * f;
    if (game.sputterTimer >= SPUTTER_DURATION) {
      showOutOfGas(session);
      session.spacePressed = false;
      session.whipPressed = false;
      return;
    }
  } else if (player.wipeoutTimer > 0) {
    game.speed += (3 - game.speed) * 0.08 * f;
  } else {
    game.speed += (targetSpeed - game.speed) * 0.08 * f;
  }

  const distGain = game.speed * DISTANCE_PER_PX * f;
  game.scrollX += game.speed * f;
  game.distance += distGain;
  game.stageDistance += distGain;
  const progress = stageProgress(game.stageDistance, stage);
  checkStateCrossings(session, stage, progressBefore, progress);
  // No rounding per frame: flooring each frame's points made slow riding
  // earn more per mile than cruising.
  game.scoreCarry += game.speed * 0.25 * game.combo * f;
  const scoreGain = Math.floor(game.scoreCarry);
  game.score += scoreGain;
  game.scoreCarry -= scoreGain;
  player.wheelSpin += game.speed * 0.055 * f;

  if (!game.outOfGasPending) {
    const drained = fuelDrainGallons(
      distGain,
      player.boostTimer > 0,
      player.wheelie,
      game.speed / cruiseSpeed,
      legMiles(stage, game.stageDistance),
    );
    game.fuelGal = clampFuel(game.fuelGal - drained);
    if (game.fuelGal < LOW_FUEL_GAL && !game.lowFuelWarned) {
      game.lowFuelWarned = true;
      addPopup(session, player.x, player.y - 70, "LOW FUEL", "#ff2a85", 15);
      session.audio.sfxLowFuel();
    }
    if (game.fuelGal <= 0) {
      game.fuelGal = 0;
      game.outOfGasPending = true;
      clearRideInput(session, true);
      game.sputterTimer = 0.0001;
      addPopup(session, player.x, player.y - 76, "OUT OF GAS!", "#ff2a85", 16);
    }
  }

  checkStations(session);
  updateStateSigns(session, f);

  const speedSpan = game.maxSpeed - game.minSpeed;
  if (speedSpan <= 0) {
    throw new Error("Max speed must be greater than min speed");
  }
  const speedRatio = Math.max(
    0,
    Math.min(1, (game.speed - game.minSpeed) / speedSpan),
  );
  session.audio.updateEngine(
    speedRatio,
    player.wipeoutTimer <= 0 && !game.outOfGasPending,
    player.wheelie || player.z > 0,
  );

  if (player.wipeoutTimer <= 0) {
    // On oil the bike slides sideways and steers at half strength.
    const steerY = player.wobbleTimer > 0 ? tuning.oilSteerPxPerS : tuning.steerPxPerS;
    if (keys.up) player.y -= steerY * dt;
    if (keys.down) player.y += steerY * dt;
    if (keys.right) player.x += tuning.forwardPxPerS * dt;
    else if (keys.left) player.x -= tuning.backPxPerS * dt;
    else player.x += (PLAYER_START_X - player.x) * 0.04 * f;

    if (player.wobbleTimer > 0) {
      const left = player.wobbleTimer / OIL_SLIDE_S;
      player.y += player.slideDir * 95 * left * dt + Math.sin(game.time * 22) * 260 * dt;
    }

    player.x = Math.max(145, Math.min(330, player.x));
    player.y = Math.max(ROAD_TOP + 20, Math.min(ROAD_BOTTOM - 16, player.y));
  }

  if (player.wipeoutTimer <= 0 && !game.outOfGasPending) {
    if (player.z === 0) {
      const tapped = switches.wheelieTap && game.time <= session.rideInput.wheelieUntilS + tuning.clockToleranceS;
      if (keys.space || tapped) {
        if (!player.wheelie) {
          player.wheelie = true;
          session.audio.sfxJump();
          spawnSparks(session, player.x - 42, player.y + 4, 6, "#ffd400");
        }
        player.wheelieAngle += (tuning.wheeliePitchRad - player.wheelieAngle) * tuning.wheelieBlendPerRefTick * f;
        for (let n = spawnCount(0.35, f); n > 0; n -= 1) {
          spawnSparks(session, player.x - 44, player.y + 6, 2, "#ff8800");
        }
      } else {
        player.wheelie = false;
        player.wheelieAngle += (0 - player.wheelieAngle) * tuning.wheelieBlendPerRefTick * f;
      }
    } else {
      player.wheelie = false;
      player.wheelieAngle += (tuning.airPitchRad - player.wheelieAngle) * tuning.airBlendPerRefTick * f;
      // Space in the air does a trick; an arrow held picks which. Steering in
      // the air no longer fires tricks, since landing mid-trick is a bail.
      if (session.spacePressed && player.trickTimer <= tuning.trickOverlapS) {
        const trick = at(TRICKS, trickIndex(keys, player.airTricks));
        player.airTricks += 1;
        player.airHadTrick = true;
        player.trickPose = trick.pose;
        player.trickTimer = tuning.trickDurationS;
        bumpCombo(session);
        addPoints(session, trick.pts, trick.call, "#ffd400");
        addPopup(
          session,
          player.x + 12,
          player.y - player.z - 96,
          trick.name,
          "#ffffff",
          12,
        );
        session.audio.sfxTrick();
        spawnSparks(session, player.x, player.y - player.z, 12, "#ffd400");
      }
    }

    // A short recovery after each swing; mashing X kept the whip out
    // permanently.
    if (consumeWhip(session)) {
      player.whipTimer = WHIP_SWING_S;
      player.whipCooldown = WHIP_SWING_S + WHIP_RECOVER_S;
      session.audio.sfxWhip();
    }
  }

  if (player.z > 0 || player.vz > 0) {
    // The old explicit Euler samples at the reference rate lie on a
    // parabola with an extra half-tick of initial vertical speed.
    const g = tuning.gravityPxPerS2;
    const startZ = player.z;
    const v = player.vz + g / (2 * tuning.referenceHz);
    player.z += switches.steadyRamp ? (v - g * dt / 2) * dt : player.vz * dt;
    player.vz -= g * dt;
    if (player.z <= 0) {
      player.z = 0;
      const impact = Math.abs(player.vz);
      player.vz = 0;
      // Landing while a trick is still being held is a bail: combo and speed
      // go, health doesn't.
      // The trick timer was decremented for the entire tick. Restore the
      // part after touchdown for the landing decision only.
      const contactS = switches.steadyRamp ? (v + Math.sqrt(v * v + 2 * g * startZ)) / g : dt;
      const bailed = switches.steadyRamp
        ? player.trickTimer + Math.max(0, dt - contactS) > BAIL_WINDOW_S + tuning.clockToleranceS
        : player.trickTimer > BAIL_WINDOW_S;
      player.trickPose = "none";
      player.trickTimer = 0;
      player.airTricks = 0;
      if (bailed) {
        game.combo = INITIAL_COMBO;
        game.comboTimer = 0;
        game.speed *= 0.55;
        addPopup(session, player.x, player.y - 76, "BAIL!", "#ff2a85", 16);
        session.audio.sfxBail();
        shake(session, 8, 0.22);
        spawnSparks(session, player.x - 20, player.y + 4, 16, "#94a3b8");
      } else if (player.airHadTrick) {
        // A clean jump with tricks counts once for the big-air-trick goals,
        // however many tricks it held.
        onGoalComplete(session, noteBigAirTrick(session.goals, currentStage(session), goalP(session)));
      }
      player.airHadTrick = false;
      if (impact > 180) {
        shake(session, Math.min(10, impact / 50), 0.18);
        spawnSparks(session, player.x - 36, player.y + 6, 12, "#ffd400");
        session.audio.sfxLand();
      }
    }
  }

  for (
    let n = spawnCount(player.boostTimer > 0 ? 0.85 : 0.35, f);
    n > 0;
    n -= 1
  ) {
    spawnExhaust(session, player.x - 48, player.y - player.z - 8);
  }

  game.stageTime += dt;
  game.sodaCooldown = Math.max(0, game.sodaCooldown - dt);
  game.wrenchCooldown = Math.max(0, game.wrenchCooldown - dt);
  const pace = paceIntervals(session);
  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0) {
    spawnAheadEntity(session);
    game.spawnTimer = rand(pace.spawn * 0.72, pace.spawn * 1.28);
  }

  game.dropTimer -= dt;
  if (game.dropTimer <= 0) {
    spawnDrop(session);
    game.dropTimer = rand(DROP_EVERY_S * 0.72, DROP_EVERY_S * 1.28);
  }

  game.trafficTimer -= dt;
  if (game.trafficTimer <= 0) {
    spawnTrafficWarning(session);
    game.trafficTimer = rand(pace.traffic * 0.75, pace.traffic * 1.25);
  }

  for (let index = session.warnings.length - 1; index >= 0; index -= 1) {
    const warning = at(session.warnings, index);
    warning.timer -= dt;
    if (warning.timer <= 0) {
      spawnPassingVehicle(session, warning);
      session.warnings.splice(index, 1);
    }
  }

  for (let index = session.entities.length - 1; index >= 0; index -= 1) {
    const entity = at(session.entities, index);

    if (entity.bashed) {
      entity.x += entity.vx * f;
      entity.y += entity.vy * f;
      entity.z += entity.vz * dt;
      entity.vz -= 520 * dt;
      entity.rot += 0.28 * f;
      if (
        entity.x > VIEW_W + 200 ||
        entity.x < -200 ||
        entity.y < -120 ||
        entity.y > VIEW_H + 150
      ) {
        session.entities.splice(index, 1);
      }
      continue;
    }

    if (entity.passing) {
      entity.x += entity.vx * f;
      if (!entity.whooshed && entity.x > player.x - 40) {
        entity.whooshed = true;
        entity.nearMiss = Math.abs(entity.y - player.y) <= LANE_H * 1.1;
        session.audio.sfxWhoosh();
      }
      for (let n = spawnCount(0.3, f); n > 0; n -= 1) {
        const exhaust: Particle = {
          x: entity.x - (entity.type === "pass_car" ? 54 : 32),
          y: entity.y - 6,
          vx: -rand(2, 4),
          vy: rand(-0.7, 0.2),
          size: rand(4, 8),
          color: "rgba(240, 244, 250, 0.75)",
          life: rand(0.18, 0.34),
          gravity: -0.04,
        };
        session.particles.push(exhaust);
      }
      if (entity.x > VIEW_W + 170) {
        // Only a vehicle that came by in the bike's lane or the next one
        // counts; ones three lanes over used to count just for surviving.
        if (!entity.hit && !entity.bashed && !entity.dodged && entity.nearMiss) {
          entity.dodged = true;
          addPopup(session, player.x + 40, player.y - 70, "DODGE!", "#00c4b4", 13);
          onGoalComplete(
            session,
            noteDodge(session.goals, currentStage(session), goalP(session)),
          );
        }
        session.entities.splice(index, 1);
        continue;
      }
    } else {
      entity.x -= (game.speed - entity.vx) * f;
      if ((entity.type === "sheep" || entity.type === "deer") && !entity.hit) {
        entity.y += entity.vy * f;
        if (entity.y < ROAD_TOP + 18 || entity.y > ROAD_BOTTOM - 12) entity.vy = 0;
      }
      if (entity.x < -120) {
        session.entities.splice(index, 1);
        continue;
      }
    }

    const dx = Math.abs(entity.x - player.x);
    const dy = Math.abs(entity.y - player.y);

    // The whip reaches forward only, as far as it's drawn (plus a little).
    const ahead = entity.x - player.x;
    if (
      player.whipTimer > 0 &&
      !entity.bashed &&
      ahead > -20 &&
      ahead < 72 &&
      dy < 44 &&
      player.z < 45 &&
      (entity.type === "rival" ||
        entity.type === "trash" ||
        entity.type === "sheep" ||
        entity.type === "pass_moto")
    ) {
      entity.bashed = true;
      entity.vx = rand(11, 16);
      entity.vy = rand(-6, 6);
      entity.vz = rand(220, 320);
      bumpCombo(session);
      const pts =
        entity.type === "pass_moto" ? 550 : entity.type === "rival" ? 500 : 250;
      const label =
        entity.type === "trash" || entity.type === "sheep"
          ? "SMASHED!"
          : "KO BASH!";
      addPoints(session, pts, label, "#ff2a85");
      onGoalComplete(session, noteBash(session.goals, currentStage(session), goalP(session)));
      spawnSparks(session, entity.x, entity.y - 16, 16, "#ffd400");
      shake(session, 6, 0.14);
      session.audio.sfxWhip();
      continue;
    }

    const hitW = entity.type === "pass_car" ? 68 : 44;
    // Half a lane (plus a pixel), so a bike riding on a lane line still
    // meets things in both lanes it straddles. Narrower used to leave a
    // strip on every lane line where nothing could touch you.
    const hitH = LANE_H / 2 + (entity.type === "pass_car" ? 3 : 1);
    if (dx < hitW && dy < hitH && !entity.hit) {
      if (entity.type === "ramp") {
        if (player.z < 20) {
          entity.hit = true;
          session.rideInput.wheelieUntilS = -Infinity;
          player.vz = tuning.rampBasePxPerS + game.speed * tuning.rampGainPxPerSPerSpeedUnit;
          player.z = tuning.rampStartPx;
          player.airHadTrick = false;
          session.audio.sfxJump();
          spawnSparks(session, player.x - 30, player.y, 10, "#ffd400");
          addPopup(session, player.x, player.y - 62, "BIG AIR!", "#0088ff", 15);
          onGoalComplete(
            session,
            noteBigAir(session.goals, currentStage(session), goalP(session)),
          );
        }
      } else if (entity.type === "pick") {
        entity.hit = true;
        session.entities.splice(index, 1);
        bumpCombo(session);
        addPoints(session, 250, "GUITAR PICK!", "#ffd400");
        session.audio.sfxPickup();
        onGoalComplete(
          session,
          notePickup(session.goals, currentStage(session), goalP(session)),
        );
      } else if (entity.type === "gas") {
        entity.hit = true;
        session.entities.splice(index, 1);
        game.fuelGal = addGasCan(game.fuelGal);
        if (game.fuelGal >= LOW_FUEL_GAL) game.lowFuelWarned = false;
        bumpCombo(session);
        addPoints(session, 200, "GAS CAN!", "#00c4b4");
        session.audio.sfxGas();
        onGoalComplete(
          session,
          noteGasCan(session.goals, currentStage(session), goalP(session)),
        );
      } else if (entity.type === "slugger") {
        entity.hit = true;
        session.entities.splice(index, 1);
        bumpCombo(session);
        addPoints(session, 800, "SLUGGER!", "#c47a2c");
        session.audio.sfxPickup();
        onGoalComplete(
          session,
          noteSlugger(session.goals, currentStage(session), goalP(session)),
        );
      } else if (entity.type === "soda") {
        entity.hit = true;
        session.entities.splice(index, 1);
        player.boostTimer = BOOST_S;
        bumpCombo(session);
        addPoints(session, 300, "SODA BOOST!", "#00c4b4");
        session.audio.sfxBoost();
        onGoalComplete(
          session,
          notePickup(session.goals, currentStage(session), goalP(session)),
        );
      } else if (entity.type === "wrench") {
        entity.hit = true;
        session.entities.splice(index, 1);
        const healed = game.health < game.maxHealth;
        if (healed) {
          game.health += 1;
          renderHealthBar(session);
        }
        addPoints(session, 200, healed ? "+1 HEALTH!" : "HEALTH FULL", "#00c4b4");
        session.audio.sfxRepair();
        onGoalComplete(
          session,
          notePickup(session.goals, currentStage(session), goalP(session)),
        );
      } else if (entity.type === "pothole" || entity.type === "deer") {
        if (player.z < 12 && !player.wheelie) {
          entity.hit = true;
          damagePlayer(
            session,
            entity.type === "deer" ? "DEER!" : "POTHOLE!",
          );
        } else if (player.wheelie && player.z === 0) {
          entity.hit = true;
          bumpCombo(session);
          addPoints(session, 120, "WHEELIE HOP!", "#ffd400");
          onGoalComplete(
            session,
            noteWheelieHop(session.goals, currentStage(session), goalP(session)),
          );
        }
      } else if (entity.type === "oil") {
        if (player.z < 12 && !player.wheelie && player.boostTimer <= 0) {
          entity.hit = true;
          player.wobbleTimer = OIL_SLIDE_S;
          player.slideDir = Math.random() < 0.5 ? -1 : 1;
          game.speed *= 0.82;
          session.audio.sfxLand();
          addPopup(session, player.x, player.y - 68, "OIL SLICK!", "#ff2a85", 14);
        } else if (player.wheelie && player.z === 0) {
          entity.hit = true;
          bumpCombo(session);
          addPoints(session, 120, "CLEAN HOP!", "#ffd400");
          onGoalComplete(
            session,
            noteWheelieHop(session.goals, currentStage(session), goalP(session)),
          );
        }
      } else if (
        entity.type === "trash" ||
        entity.type === "sheep" ||
        entity.type === "rival" ||
        entity.type === "pass_car" ||
        entity.type === "pass_moto"
      ) {
        if (player.z < 36) {
          if (player.boostTimer > 0 && entity.type !== "pass_car") {
            entity.bashed = true;
            entity.vx = 16;
            entity.vy = rand(-5, 5);
            entity.vz = 260;
            addPoints(session, 300, "BOOST SMASH!", "#00c4b4");
            onGoalComplete(
              session,
              noteBash(session.goals, currentStage(session), goalP(session)),
            );
            spawnSparks(session, entity.x, entity.y - 16, 14, "#ffd400");
          } else {
            entity.hit = true;
            const message =
              entity.type === "pass_car"
                ? "SIDESWIPED!"
                : entity.type === "pass_moto"
                  ? "BIKER CLIP!"
                  : entity.type === "sheep"
                    ? "SHEEP!"
                    : "WIPEOUT!";
            damagePlayer(session, message);
          }
        }
      }
    }
  }

  updateTutorial(session, dt);
  checkStageEnd(session);
  updateParticles(session, dt);
  updatePopups(session, dt);
  updateHud(session);

  session.spacePressed = false;
  session.whipPressed = false;
}
