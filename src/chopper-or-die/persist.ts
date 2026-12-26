import {
  createGoalProgress,
  type GoalProgress,
} from "./goals";
import {
  STAGE_COUNT,
  stageAt,
  stageProgress,
  type StageDef,
} from "./route";
import {
  createFreshSave,
  deletePrev,
  hasPrevSave,
  moveSaveToPrev,
  readSave,
  restorePrev,
  type ChopperSave,
  type SaveCheckpoint,
  type SaveStageGoals,
  writeSave,
} from "./storage";
import type { CheckpointMemory } from "./types";

export interface PersistHost {
  stageIndex: number;
  stageDistance: number;
  score: number;
  health: number;
  fuelGal: number;
  bestCombo: number;
  wipeouts: number;
  outOfGas: number;
  ridesTaken: number;
  goals: GoalProgress[];
  checkpoint: CheckpointMemory | null;
  save: ChopperSave;
  tripId: string;
  storageBlocked: boolean;
  hiScore: number;
  /** A replay of a cleared stage: only its goal progress is saved. */
  practice: boolean;
  /** The current stage was just cleared and the next has not begun yet. */
  betweenStages: boolean;
  /** No ride is under way: the game state is left over from the last one. */
  atTitle: boolean;
}

function stageKey(stageNumber: number): string {
  return String(stageNumber);
}

function goalsToSave(
  stage: StageDef,
  progress: readonly GoalProgress[],
  rides: number,
): SaveStageGoals {
  const bonus = stage.goals.find((goal) => !goal.required);
  const done: boolean[] = [];
  const counts: number[] = [];
  for (const goal of stage.goals) {
    const row = progress.find((item) => item.id === goal.id);
    done.push(row?.done === true);
    counts.push(row?.count ?? 0);
  }
  return {
    done,
    counts,
    bonus: bonus != null && progress.find((g) => g.id === bonus.id)?.done === true,
    rides: Math.max(1, rides),
  };
}

export function goalsFromSave(
  stage: StageDef,
  entry: SaveStageGoals | undefined,
): GoalProgress[] {
  if (entry == null || entry.done.length !== stage.goals.length) {
    return createGoalProgress(stage, null);
  }
  return stage.goals.map((goal, index) => {
    const done = entry.done[index] === true;
    const count = entry.counts[index] ?? 0;
    return {
      id: goal.id,
      count: done ? goal.target : count,
      done,
      kept: done,
    };
  });
}

function checkpointToSave(
  memory: CheckpointMemory | null,
  stageIndex: number,
  stageDistance: number,
): SaveCheckpoint {
  const stage = stageAt(stageIndex);
  if (memory == null || memory.stationIndex < 0) {
    return {
      stage: stageIndex + 1,
      kind: "start",
      station: 0,
      progress: 0,
    };
  }
  return {
    stage: stageIndex + 1,
    kind: "gas",
    station: memory.stationIndex + 1,
    progress: stageProgress(stageDistance, stage),
  };
}

export function checkpointFromSave(
  save: ChopperSave,
): CheckpointMemory | null {
  const cp = save.checkpoint;
  if (cp == null) return null;
  const stageIndex = cp.stage - 1;
  const stage = stageAt(stageIndex);
  const stationIndex = cp.kind === "start" ? -1 : cp.station - 1;
  let stageDistance = 0;
  if (cp.kind === "gas" && stationIndex >= 0) {
    const frac = stage.stationFractions[stationIndex];
    stageDistance =
      frac === undefined ? stage.distanceUnits * cp.progress : stage.distanceUnits * frac;
  }
  const entry = save.goals[stageKey(cp.stage)];
  return {
    stageIndex,
    stationIndex,
    stageDistance,
    score: save.run.score,
    health: save.run.health,
    goalProgress: goalsFromSave(stage, entry).map((goal) => ({ ...goal })),
  };
}

function syncSaveFromHost(host: PersistHost): ChopperSave {
  // Saving here (a hidden tab, the mute button) must not write the last ride,
  // or a blank one just after loading, over the trip.
  if (host.atTitle) return host.save;
  const stageNumber = host.stageIndex + 1;
  const stage = stageAt(host.stageIndex);
  const goals = { ...host.save.goals };
  goals[stageKey(stageNumber)] = goalsToSave(stage, host.goals, host.ridesTaken);
  if (host.practice) {
    // The trip's own checkpoint and run stay where they were.
    return { ...host.save, goals, tripId: host.tripId };
  }
  const furthestStage = Math.max(host.save.furthestStage, stageNumber);
  return {
    ...host.save,
    // Between stages, Continue belongs at the start of the next stage. Leaving
    // it on the cleared stage replayed that stage and paid its clear bonus
    // again. (The last stage keeps its checkpoint until the win is recorded.)
    checkpoint:
      host.betweenStages && stageNumber < STAGE_COUNT
        ? { stage: stageNumber + 1, kind: "start", station: 0, progress: 0 }
        : checkpointToSave(host.checkpoint, host.stageIndex, host.stageDistance),
    furthestStage,
    run: {
      score: host.score,
      health: host.health,
      fuelGal: host.fuelGal,
      bestCombo: Math.max(host.save.run.bestCombo, host.bestCombo),
      wipeouts: host.wipeouts,
      outOfGas: host.outOfGas,
    },
    goals,
    tripId: host.tripId,
  };
}

/**
 * "saved": written (or kept in memory when storage is blocked).
 * "conflict": the stored save belongs to another trip or a newer game version
 * and was left alone. "failed": the write itself failed.
 */
type PersistResult = "saved" | "conflict" | "failed";

export function persistHost(host: PersistHost): PersistResult {
  if (host.storageBlocked) {
    host.save = syncSaveFromHost(host);
    return "saved";
  }
  const current = readSave();
  if (current.status === "newer") return "conflict";
  if (current.status === "ok" && current.save != null) {
    if (current.save.tripId !== host.tripId) return "conflict";
  }
  const next = syncSaveFromHost(host);
  host.save = next;
  return writeSave(next) ? "saved" : "failed";
}

export function markStageCleared(host: PersistHost, stageIndex: number, bonus: boolean): void {
  const stageNumber = stageIndex + 1;
  const cleared = host.save.cleared.includes(stageNumber)
    ? host.save.cleared.slice()
    : [...host.save.cleared, stageNumber];
  const bonusDone =
    bonus && !host.save.bonusDone.includes(stageNumber)
      ? [...host.save.bonusDone, stageNumber]
      : host.save.bonusDone.slice();
  const clearedInTrip = host.save.undo.clearedInTrip + 1;
  if (host.save.undo.available && clearedInTrip >= 1) {
    deletePrev();
  }
  host.save = {
    ...host.save,
    cleared,
    bonusDone,
    furthestStage: Math.max(host.save.furthestStage, Math.min(STAGE_COUNT, stageNumber + 1)),
    undo: {
      available: false,
      clearedInTrip,
    },
  };
}

export function loadInitialSave(): {
  save: ChopperSave;
  status: ReturnType<typeof readSave>["status"];
  storageBlocked: boolean;
} {
  const result = readSave();
  if (result.status === "ok" && result.save != null) {
    const undoAvailable = result.save.undo.available && hasPrevSave();
    return {
      save: {
        ...result.save,
        undo: { ...result.save.undo, available: undoAvailable },
      },
      status: "ok",
      storageBlocked: result.storageBlocked,
    };
  }
  if (result.status === "blocked") {
    return {
      save: createFreshSave(),
      status: "blocked",
      storageBlocked: true,
    };
  }
  return {
    save: createFreshSave(),
    status: result.status,
    storageBlocked: result.storageBlocked,
  };
}

export function confirmNewTrip(host: PersistHost): { ok: boolean; message?: string } {
  if (host.storageBlocked) {
    return { ok: false, message: "COULDN'T RESET. YOUR SAVE IS UNCHANGED." };
  }
  const settings = { ...host.save.settings };
  const completed = { ...host.save.completed };
  if (!moveSaveToPrev()) {
    return { ok: false, message: "COULDN'T RESET. YOUR SAVE IS UNCHANGED." };
  }
  const fresh = createFreshSave(settings, true);
  fresh.completed = completed;
  if (!writeSave(fresh)) {
    return { ok: false, message: "COULDN'T RESET. YOUR SAVE IS UNCHANGED." };
  }
  host.save = fresh;
  host.tripId = fresh.tripId;
  return { ok: true };
}

export function undoNewTrip(host: PersistHost): boolean {
  if (host.storageBlocked) return false;
  if (!restorePrev()) return false;
  const result = readSave();
  if (result.status === "ok" && result.save != null) {
    host.save = result.save;
    host.tripId = result.save.tripId;
    return true;
  }
  host.save = createFreshSave();
  host.tripId = host.save.tripId;
  return true;
}

/** The chance to undo a new trip is over: forget the trip it replaced. */
export function endUndo(host: PersistHost): void {
  if (!host.save.undo.available) return;
  host.save = { ...host.save, undo: { ...host.save.undo, available: false } };
  deletePrev();
}

/** Whether there is anything to continue. A new trip already has a checkpoint
 * at the start of stage 1, so a checkpoint alone doesn't count. */
export function tripStarted(save: ChopperSave): boolean {
  if (save.cleared.length > 0 || save.run.score > 0) return true;
  const cp = save.checkpoint;
  if (cp != null && (cp.stage > 1 || cp.kind !== "start")) return true;
  return Object.values(save.goals).some(
    (goal) => goal.done.includes(true) || goal.counts.some((count) => count > 0),
  );
}

export function tripFinished(save: ChopperSave): boolean {
  return save.checkpoint == null && save.cleared.includes(STAGE_COUNT);
}

export function continueStageIndex(save: ChopperSave): number {
  if (save.checkpoint != null) return save.checkpoint.stage - 1;
  if (tripFinished(save)) return 0;
  return Math.max(0, save.furthestStage - 1);
}

export function restartStageGoals(
  stage: StageDef,
  progress: readonly GoalProgress[],
): GoalProgress[] {
  return progress.map((row) => {
    const def = stage.goals.find((goal) => goal.id === row.id);
    if (def == null) return { ...row };
    if (row.done) {
      return {
        id: row.id,
        count: def.target,
        done: true,
        kept: true,
      };
    }
    if (def.kind === "combo") {
      return { ...row, kept: false };
    }
    return { id: row.id, count: 0, done: false, kept: false };
  });
}

