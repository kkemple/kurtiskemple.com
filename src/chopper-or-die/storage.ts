import {
  HI_SCORE_KEY,
  INITIAL_HI_SCORE,
  MAX_HEALTH,
  SAVE_CORRUPT_KEY,
  SAVE_KEY,
  SAVE_PREV_KEY,
  SAVE_SCHEMA_VERSION,
} from "./constants.ts";
import { STAGE_COUNT, stageAt, TANK_GALLONS } from "./route.ts";

export interface ScoreStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export type CheckpointKind = "start" | "gas";

export interface SaveCheckpoint {
  stage: number;
  kind: CheckpointKind;
  station: number;
  progress: number;
}

export interface SaveRun {
  score: number;
  health: number;
  fuelGal: number;
  bestCombo: number;
  wipeouts: number;
  outOfGas: number;
}

export interface SaveStageGoals {
  done: boolean[];
  counts: number[];
  bonus: boolean;
  rides: number;
}

export interface SaveUndo {
  available: boolean;
  clearedInTrip: number;
}

export interface SaveCompleted {
  count: number;
  bestScore: number;
}

export type ReducedMotionSetting = "auto" | "on" | "off";

export interface SaveSettings {
  muted: boolean;
  reducedMotion: ReducedMotionSetting;
  seenTutorial: boolean;
}

export interface ChopperSave {
  v: number;
  savedAt: string;
  checkpoint: SaveCheckpoint | null;
  furthestStage: number;
  run: SaveRun;
  goals: Record<string, SaveStageGoals>;
  cleared: number[];
  bonusDone: number[];
  tripId: string;
  undo: SaveUndo;
  completed: SaveCompleted;
  settings: SaveSettings;
}

export type SaveReadStatus =
  | "ok"
  | "missing"
  | "corrupt"
  | "newer"
  | "blocked";

export interface SaveReadResult {
  status: SaveReadStatus;
  save: ChopperSave | null;
  raw: string | null;
  storageBlocked: boolean;
}

function storageFailure(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === "SecurityError" || error.name === "QuotaExceededError")
  );
}

function isScoreStorage(value: unknown): value is ScoreStorage {
  if (value == null || typeof value !== "object") return false;
  if (!("getItem" in value) || !("setItem" in value)) return false;
  return typeof value.getItem === "function" && typeof value.setItem === "function";
}

const memoryStore = new Map<string, string>();

function openStorage(storage: ScoreStorage | undefined): ScoreStorage {
  if (storage != null) return storage;
  try {
    const candidate: unknown = globalThis.localStorage;
    if (!isScoreStorage(candidate)) {
      throw new DOMException("localStorage is unavailable", "SecurityError");
    }
    candidate.getItem(HI_SCORE_KEY);
    return candidate;
  } catch (error) {
    if (!storageFailure(error)) throw error;
    return {
      getItem(key: string): string | null {
        return memoryStore.has(key) ? (memoryStore.get(key) ?? null) : null;
      },
      setItem(key: string, value: string): void {
        memoryStore.set(key, value);
      },
      removeItem(key: string): void {
        memoryStore.delete(key);
      },
    };
  }
}

function storedHiScore(saved: string | null): number {
  if (saved == null || !/^\d+$/.test(saved)) return INITIAL_HI_SCORE;
  const value = Number(saved);
  if (!Number.isSafeInteger(value)) return INITIAL_HI_SCORE;
  return value;
}

export function readHiScore(storage?: ScoreStorage): number {
  try {
    return storedHiScore(openStorage(storage).getItem(HI_SCORE_KEY));
  } catch (error) {
    if (!storageFailure(error)) throw error;
    return INITIAL_HI_SCORE;
  }
}

export function saveHiScore(value: number, storage?: ScoreStorage): boolean {
  if (!Number.isSafeInteger(value) || value < 0) return false;
  try {
    openStorage(storage).setItem(HI_SCORE_KEY, String(value));
    return true;
  } catch (error) {
    if (!storageFailure(error)) throw error;
    return false;
  }
}

export function storageIsBlocked(storage?: ScoreStorage): boolean {
  if (storage != null) return false;
  try {
    const candidate: unknown = globalThis.localStorage;
    if (!isScoreStorage(candidate)) return true;
    candidate.getItem(HI_SCORE_KEY);
    return false;
  } catch (error) {
    if (storageFailure(error)) return true;
    throw error;
  }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isSafeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}

function isBool(value: unknown): value is boolean {
  return typeof value === "boolean";
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

function parseCheckpoint(value: unknown): SaveCheckpoint | null | undefined {
  if (value === null) return null;
  if (!isObject(value)) return undefined;
  const stage = value.stage;
  const kind = value.kind;
  const station = value.station;
  const progress = value.progress;
  if (!isSafeInt(stage) || stage < 1 || stage > STAGE_COUNT) return undefined;
  if (kind !== "start" && kind !== "gas") return undefined;
  if (!isSafeInt(station) || station < 0 || station > 2) return undefined;
  if (kind === "start" && station !== 0) return undefined;
  if (kind === "gas" && station < 1) return undefined;
  if (!isFiniteNumber(progress) || progress < 0 || progress > 1) return undefined;
  return { stage, kind, station, progress };
}

/**
 * Set when a parser repairs a value (clamps it into range or drops a bad
 * entry) so the repaired save is written back. A value of the wrong type is
 * still a shape failure and makes the save corrupt; an out-of-range value is
 * not, so retuning a constant (tank size, max health) never wipes a save.
 */
interface ParseRepairs {
  repaired: boolean;
}

function clampInt(value: number, min: number, max: number, repairs: ParseRepairs): number {
  const next = Math.min(max, Math.max(min, Math.floor(value)));
  if (next !== value) repairs.repaired = true;
  return next;
}

function clampNum(value: number, min: number, max: number, repairs: ParseRepairs): number {
  const next = Math.min(max, Math.max(min, value));
  if (next !== value) repairs.repaired = true;
  return next;
}

function parseRun(value: unknown, repairs: ParseRepairs): SaveRun | undefined {
  if (!isObject(value)) return undefined;
  const { score, health, fuelGal, bestCombo, wipeouts, outOfGas } = value;
  if (
    !isFiniteNumber(score) ||
    !isFiniteNumber(health) ||
    !isFiniteNumber(fuelGal) ||
    !isFiniteNumber(bestCombo) ||
    !isFiniteNumber(wipeouts) ||
    !isFiniteNumber(outOfGas)
  ) {
    return undefined;
  }
  const big = Number.MAX_SAFE_INTEGER;
  return {
    score: clampInt(score, 0, big, repairs),
    health: clampInt(health, 0, MAX_HEALTH, repairs),
    fuelGal: clampNum(fuelGal, 0, TANK_GALLONS, repairs),
    bestCombo: clampInt(bestCombo, 1, big, repairs),
    wipeouts: clampInt(wipeouts, 0, big, repairs),
    outOfGas: clampInt(outOfGas, 0, big, repairs),
  };
}

function parseStageGoals(value: unknown): SaveStageGoals | undefined {
  if (!isObject(value)) return undefined;
  const { done, counts, bonus, rides } = value;
  if (!Array.isArray(done) || !Array.isArray(counts)) return undefined;
  if (done.length !== counts.length) return undefined;
  if (!done.every(isBool)) return undefined;
  if (!counts.every((n) => isSafeInt(n) && n >= 0)) return undefined;
  if (!isBool(bonus)) return undefined;
  if (!isSafeInt(rides) || rides < 1) return undefined;
  return {
    done: done.slice(),
    counts: counts.slice(),
    bonus,
    rides,
  };
}

function parseGoals(
  value: unknown,
  repairs: ParseRepairs,
): Record<string, SaveStageGoals> | undefined {
  if (!isObject(value)) return undefined;
  const out: Record<string, SaveStageGoals> = {};
  for (const key of Object.keys(value)) {
    const stageNum = /^\d+$/.test(key) ? Number(key) : NaN;
    const parsed =
      Number.isSafeInteger(stageNum) && stageNum >= 1 && stageNum <= STAGE_COUNT
        ? parseStageGoals(value[key])
        : undefined;
    if (parsed === undefined) {
      // Lose this one stage's goal progress, not the whole trip.
      repairs.repaired = true;
      continue;
    }
    out[key] = parsed;
  }
  return out;
}

function parseStageList(value: unknown, repairs: ParseRepairs): number[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: number[] = [];
  for (const item of value) {
    if (!isSafeInt(item) || item < 1 || item > STAGE_COUNT || out.includes(item)) {
      repairs.repaired = true;
      continue;
    }
    out.push(item);
  }
  return out;
}

function parseUndo(value: unknown): SaveUndo | undefined {
  if (!isObject(value)) return undefined;
  const { available, clearedInTrip } = value;
  if (!isBool(available)) return undefined;
  if (!isSafeInt(clearedInTrip) || clearedInTrip < 0) return undefined;
  return { available, clearedInTrip };
}

function parseCompleted(value: unknown): SaveCompleted | undefined {
  if (!isObject(value)) return undefined;
  const { count, bestScore } = value;
  if (!isSafeInt(count) || count < 0) return undefined;
  if (!isSafeInt(bestScore) || bestScore < 0) return undefined;
  return { count, bestScore };
}

function parseSettings(value: unknown): SaveSettings | undefined {
  if (!isObject(value)) return undefined;
  const { muted, reducedMotion, seenTutorial } = value;
  if (!isBool(muted)) return undefined;
  if (
    reducedMotion !== "auto" &&
    reducedMotion !== "on" &&
    reducedMotion !== "off"
  ) {
    return undefined;
  }
  if (!isBool(seenTutorial)) return undefined;
  return { muted, reducedMotion, seenTutorial };
}

function normalizeGoalsAgainstRoute(
  goals: Record<string, SaveStageGoals>,
): Record<string, SaveStageGoals> {
  const out: Record<string, SaveStageGoals> = {};
  for (const key of Object.keys(goals)) {
    const stageNum = Number(key);
    const stage = stageAt(stageNum - 1);
    const entry = goals[key];
    if (entry === undefined) continue;
    if (entry.done.length !== stage.goals.length) {
      out[key] = {
        done: stage.goals.map(() => false),
        counts: stage.goals.map(() => 0),
        bonus: false,
        rides: entry.rides,
      };
      continue;
    }
    out[key] = entry;
  }
  return out;
}

export function parseChopperSave(raw: string): {
  status: "ok" | "corrupt" | "newer";
  save: ChopperSave | null;
  changed: boolean;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { status: "corrupt", save: null, changed: false };
  }
  if (!isObject(parsed)) return { status: "corrupt", save: null, changed: false };
  const v = parsed.v;
  if (!isSafeInt(v) || v < 1) return { status: "corrupt", save: null, changed: false };
  if (v > SAVE_SCHEMA_VERSION) return { status: "newer", save: null, changed: false };

  const migrated = migrate(parsed);
  if (migrated == null) return { status: "corrupt", save: null, changed: false };
  return { status: "ok", save: migrated.save, changed: migrated.changed };
}

export function migrate(value: Record<string, unknown>): {
  save: ChopperSave;
  changed: boolean;
} | null {
  const repairs: ParseRepairs = { repaired: false };
  const savedAt = value.savedAt;
  if (!isString(savedAt) || savedAt.length === 0) return null;
  const parsedCheckpoint = parseCheckpoint(value.checkpoint);
  // An unreadable checkpoint falls back to "continue from the furthest stage".
  if (parsedCheckpoint === undefined) repairs.repaired = true;
  const checkpoint = parsedCheckpoint ?? null;
  const rawFurthest = value.furthestStage;
  if (!isFiniteNumber(rawFurthest)) return null;
  const furthestStage = clampInt(rawFurthest, 1, STAGE_COUNT, repairs);
  const run = parseRun(value.run, repairs);
  if (run === undefined) return null;
  const goals = parseGoals(value.goals, repairs);
  if (goals === undefined) return null;
  const cleared = parseStageList(value.cleared, repairs);
  if (cleared === undefined) return null;
  const bonusDone = parseStageList(value.bonusDone, repairs);
  if (bonusDone === undefined) return null;
  const hadTripId = isString(value.tripId) && value.tripId.length > 0;
  const tripId = hadTripId ? (value.tripId as string) : newTripId();
  const parsedUndo = parseUndo(value.undo);
  const undo = parsedUndo ?? { available: false, clearedInTrip: 0 };
  const parsedCompleted = parseCompleted(value.completed);
  const completed = parsedCompleted ?? { count: 0, bestScore: 0 };
  const parsedSettings = parseSettings(value.settings);
  const settings = parsedSettings ?? {
    muted: false,
    reducedMotion: "auto" as const,
    seenTutorial: false,
  };
  const normalizedGoals = normalizeGoalsAgainstRoute(goals);
  const v = value.v;
  const changed =
    repairs.repaired ||
    !isSafeInt(v) ||
    v < SAVE_SCHEMA_VERSION ||
    !hadTripId ||
    parsedUndo == null ||
    parsedCompleted == null ||
    parsedSettings == null ||
    JSON.stringify(normalizedGoals) !== JSON.stringify(goals);

  return {
    changed,
    save: {
      v: SAVE_SCHEMA_VERSION,
      savedAt,
      checkpoint,
      furthestStage,
      run,
      goals: normalizedGoals,
      cleared,
      bonusDone,
      tripId,
      undo,
      completed,
      settings,
    },
  };
}

export function newTripId(): string {
  const hex = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, "0");
  return `t-${hex}`;
}

export function createFreshSave(
  settings?: Partial<SaveSettings>,
  undoAvailable = false,
): ChopperSave {
  return {
    v: SAVE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    checkpoint: {
      stage: 1,
      kind: "start",
      station: 0,
      progress: 0,
    },
    furthestStage: 1,
    run: {
      score: 0,
      health: 4,
      fuelGal: TANK_GALLONS,
      bestCombo: 1,
      wipeouts: 0,
      outOfGas: 0,
    },
    goals: {},
    cleared: [],
    bonusDone: [],
    tripId: newTripId(),
    undo: { available: undoAvailable, clearedInTrip: 0 },
    completed: { count: 0, bestScore: 0 },
    settings: {
      muted: settings?.muted ?? false,
      reducedMotion: settings?.reducedMotion ?? "auto",
      seenTutorial: settings?.seenTutorial ?? false,
    },
  };
}

function removeKey(store: ScoreStorage, key: string): void {
  if (typeof store.removeItem === "function") {
    store.removeItem(key);
    return;
  }
  try {
    store.setItem(key, "");
  } catch (error) {
    if (!storageFailure(error)) throw error;
  }
}

export function readSave(storage?: ScoreStorage): SaveReadResult {
  const blocked = storageIsBlocked(storage);
  let store: ScoreStorage;
  try {
    store = openStorage(storage);
  } catch (error) {
    if (!storageFailure(error)) throw error;
    return { status: "blocked", save: null, raw: null, storageBlocked: true };
  }

  let raw: string | null;
  try {
    raw = store.getItem(SAVE_KEY);
  } catch (error) {
    if (!storageFailure(error)) throw error;
    return { status: "blocked", save: null, raw: null, storageBlocked: true };
  }

  if (raw == null || raw === "") {
    return {
      status: blocked ? "blocked" : "missing",
      save: null,
      raw: null,
      storageBlocked: blocked,
    };
  }

  const parsed = parseChopperSave(raw);
  if (parsed.status === "newer") {
    return { status: "newer", save: null, raw, storageBlocked: blocked };
  }
  if (parsed.status === "corrupt" || parsed.save == null) {
    try {
      store.setItem(SAVE_CORRUPT_KEY, raw);
      removeKey(store, SAVE_KEY);
    } catch (error) {
      if (!storageFailure(error)) throw error;
    }
    return { status: "corrupt", save: null, raw, storageBlocked: blocked };
  }

  if (parsed.changed) {
    try {
      store.setItem(SAVE_KEY, JSON.stringify(parsed.save));
    } catch (error) {
      if (!storageFailure(error)) throw error;
    }
  }

  return {
    status: "ok",
    save: parsed.save,
    raw,
    storageBlocked: blocked,
  };
}

export function writeSave(save: ChopperSave, storage?: ScoreStorage): boolean {
  const next: ChopperSave = {
    ...save,
    v: SAVE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
  };
  try {
    openStorage(storage).setItem(SAVE_KEY, JSON.stringify(next));
    return true;
  } catch (error) {
    if (!storageFailure(error)) throw error;
    return false;
  }
}

export function moveSaveToPrev(storage?: ScoreStorage): boolean {
  try {
    const store = openStorage(storage);
    let raw = store.getItem(SAVE_KEY);
    if (raw == null || raw === "") {
      raw = store.getItem(SAVE_CORRUPT_KEY);
    }
    if (raw == null || raw === "") return true;
    store.setItem(SAVE_PREV_KEY, raw);
    return true;
  } catch (error) {
    if (!storageFailure(error)) throw error;
    return false;
  }
}

export function restorePrev(storage?: ScoreStorage): boolean {
  try {
    const store = openStorage(storage);
    const raw = store.getItem(SAVE_PREV_KEY);
    if (raw == null || raw === "") return false;
    store.setItem(SAVE_KEY, raw);
    removeKey(store, SAVE_PREV_KEY);
    const parsed = parseChopperSave(raw);
    if (parsed.status === "ok" && parsed.save != null) {
      const restored = {
        ...parsed.save,
        undo: { available: false, clearedInTrip: parsed.save.undo.clearedInTrip },
      };
      store.setItem(SAVE_KEY, JSON.stringify(restored));
    }
    return true;
  } catch (error) {
    if (!storageFailure(error)) throw error;
    return false;
  }
}

export function deletePrev(storage?: ScoreStorage): boolean {
  try {
    removeKey(openStorage(storage), SAVE_PREV_KEY);
    return true;
  } catch (error) {
    if (!storageFailure(error)) throw error;
    return false;
  }
}

export function readPrevRaw(storage?: ScoreStorage): string | null {
  try {
    return openStorage(storage).getItem(SAVE_PREV_KEY);
  } catch (error) {
    if (!storageFailure(error)) throw error;
    return null;
  }
}

export function hasPrevSave(storage?: ScoreStorage): boolean {
  const raw = readPrevRaw(storage);
  return raw != null && raw !== "";
}
