import type { GoalKind, StageDef, StageGoalDef } from "./route";

export interface GoalProgress {
  id: string;
  count: number;
  done: boolean;
  kept: boolean;
}

export function createGoalProgress(
  stage: StageDef,
  previous: readonly GoalProgress[] | null,
): GoalProgress[] {
  return stage.goals.map((goal) => {
    const prior = previous?.find((item) => item.id === goal.id);
    if (prior?.done) {
      return {
        id: goal.id,
        count: goal.target,
        done: true,
        kept: true,
      };
    }
    if (goal.kind === "combo" && prior != null) {
      const count = Math.min(goal.target, prior.count);
      return {
        id: goal.id,
        count,
        done: count >= goal.target,
        kept: false,
      };
    }
    return {
      id: goal.id,
      count: 0,
      done: false,
      kept: false,
    };
  });
}

function goalDef(stage: StageDef, id: string): StageGoalDef {
  const found = stage.goals.find((goal) => goal.id === id);
  if (found === undefined) {
    throw new Error(`Missing goal ${id}`);
  }
  return found;
}

export function requiredGoalsMet(progress: readonly GoalProgress[], stage: StageDef): boolean {
  for (const goal of stage.goals) {
    if (!goal.required) continue;
    const row = progress.find((item) => item.id === goal.id);
    if (row == null || !row.done) return false;
  }
  return true;
}

export function bonusGoalDone(progress: readonly GoalProgress[], stage: StageDef): boolean {
  const bonus = stage.goals.find((goal) => !goal.required);
  if (bonus == null) return false;
  const row = progress.find((item) => item.id === bonus.id);
  return row?.done === true;
}

// Required goals come one at a time, spread along the stage: each opens once
// the one before it is done and the rider has reached its stretch of road.
// (All at once, they were finished in the first minutes of a long stage.)
// The SLUGGER only appears near the end of its stage, so it always goes last.
const GOAL_ROAD_SPAN = 0.9;

function goalSequence(stage: StageDef): StageGoalDef[] {
  const required = stage.goals.filter((goal) => goal.required);
  return [
    ...required.filter((goal) => goal.kind !== "slugger"),
    ...required.filter((goal) => goal.kind === "slugger"),
  ];
}

/** Stage progress (0-1) at which a goal's stretch of road begins. */
export function goalOpensAt(stage: StageDef, id: string): number {
  const sequence = goalSequence(stage);
  const index = sequence.findIndex((goal) => goal.id === id);
  if (index <= 0) return 0;
  return (index * GOAL_ROAD_SPAN) / sequence.length;
}

export type GoalState = "done" | "open" | "waiting" | "ahead";

/**
 * done; open (counting); waiting (its road is reached but an earlier goal
 * isn't done); ahead (its road is still to come).
 */
export function goalState(
  progress: readonly GoalProgress[],
  stage: StageDef,
  id: string,
  stageP: number,
): GoalState {
  const row = progress.find((item) => item.id === id);
  if (row?.done) return "done";
  const def = goalDef(stage, id);
  if (!def.required) return "open";
  if (stageP < goalOpensAt(stage, id)) return "ahead";
  for (const earlier of goalSequence(stage)) {
    if (earlier.id === id) break;
    const prior = progress.find((item) => item.id === earlier.id);
    if (prior == null || !prior.done) return "waiting";
  }
  return "open";
}

function bump(
  progress: GoalProgress[],
  stage: StageDef,
  stageP: number,
  kind: GoalKind,
  amount = 1,
): string | null {
  let completedId: string | null = null;
  for (let index = 0; index < progress.length; index += 1) {
    const row = progress[index];
    if (row === undefined) continue;
    const def = goalDef(stage, row.id);
    if (def.kind !== kind) continue;
    if (row.done) continue;
    if (goalState(progress, stage, row.id, stageP) !== "open") continue;
    if (kind === "combo") {
      row.count = Math.max(row.count, amount);
    } else {
      row.count = Math.min(def.target, row.count + amount);
    }
    if (row.count >= def.target) {
      row.done = true;
      completedId = row.id;
    }
  }
  return completedId;
}

export function noteWheelieHop(
  progress: GoalProgress[],
  stage: StageDef,
  stageP: number,
): string | null {
  return bump(progress, stage, stageP, "wheelie_hop");
}

export function noteBigAir(
  progress: GoalProgress[],
  stage: StageDef,
  stageP: number,
): string | null {
  return bump(progress, stage, stageP, "big_air");
}

export function noteBigAirTrick(
  progress: GoalProgress[],
  stage: StageDef,
  stageP: number,
): string | null {
  return bump(progress, stage, stageP, "big_air_trick");
}

export function notePickup(
  progress: GoalProgress[],
  stage: StageDef,
  stageP: number,
): string | null {
  return bump(progress, stage, stageP, "pickup");
}

export function noteDodge(
  progress: GoalProgress[],
  stage: StageDef,
  stageP: number,
): string | null {
  return bump(progress, stage, stageP, "dodge");
}

export function noteBash(
  progress: GoalProgress[],
  stage: StageDef,
  stageP: number,
): string | null {
  return bump(progress, stage, stageP, "bash");
}

export function noteGasCan(
  progress: GoalProgress[],
  stage: StageDef,
  stageP: number,
): string | null {
  return bump(progress, stage, stageP, "gas_can");
}

export function noteSlugger(
  progress: GoalProgress[],
  stage: StageDef,
  stageP: number,
): string | null {
  return bump(progress, stage, stageP, "slugger");
}

export function noteCombo(
  progress: GoalProgress[],
  stage: StageDef,
  stageP: number,
  combo: number,
): string | null {
  return bump(progress, stage, stageP, "combo", combo);
}
