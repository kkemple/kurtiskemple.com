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

export function goalDef(stage: StageDef, id: string): StageGoalDef {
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

function bump(
  progress: GoalProgress[],
  stage: StageDef,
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
): string | null {
  return bump(progress, stage, "wheelie_hop");
}

export function noteBigAir(progress: GoalProgress[], stage: StageDef): string | null {
  return bump(progress, stage, "big_air");
}

export function noteBigAirTrick(
  progress: GoalProgress[],
  stage: StageDef,
): string | null {
  return bump(progress, stage, "big_air_trick");
}

export function notePickup(progress: GoalProgress[], stage: StageDef): string | null {
  return bump(progress, stage, "pickup");
}

export function noteDodge(progress: GoalProgress[], stage: StageDef): string | null {
  return bump(progress, stage, "dodge");
}

export function noteBash(progress: GoalProgress[], stage: StageDef): string | null {
  return bump(progress, stage, "bash");
}

export function noteGasCan(progress: GoalProgress[], stage: StageDef): string | null {
  return bump(progress, stage, "gas_can");
}

export function noteSlugger(progress: GoalProgress[], stage: StageDef): string | null {
  return bump(progress, stage, "slugger");
}

export function noteCombo(
  progress: GoalProgress[],
  stage: StageDef,
  combo: number,
): string | null {
  return bump(progress, stage, "combo", combo);
}
