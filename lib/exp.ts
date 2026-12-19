import type { Exercise, Workout, WorkoutExercise } from '@/types/workout';
import { exerciseUsesWeight, isTimedExercise } from '@/lib/workout-plan';

export const SESSION_EXP = 10;
export const UPGRADE_EXP = 5;
/** EXP to leave level 1. Each later level needs 20% more than the one before. */
export const FIRST_LEVEL_EXP = 30;
const LEVEL_GROWTH = 1.2;

export type ExpProgress = {
  totalExp: number;
  level: number;
  /** EXP earned inside the current level. */
  intoLevel: number;
  /** EXP required to reach the next level. */
  needed: number;
  ratio: number;
  sessions: number;
  upgrades: number;
};

/** EXP required to advance from `level` to the next one. */
export function expToAdvance(level: number): number {
  let needed = FIRST_LEVEL_EXP;
  const steps = Math.max(1, Math.floor(level));
  for (let i = 1; i < steps; i += 1) {
    needed = Math.round(needed * LEVEL_GROWTH);
  }
  return needed;
}

export function progressFromExp(
  totalExp: number,
  sessions = 0,
  upgrades = 0
): ExpProgress {
  let remaining = Math.max(0, Math.floor(totalExp));
  let level = 1;
  let needed = expToAdvance(level);
  while (remaining >= needed && level < 999) {
    remaining -= needed;
    level += 1;
    needed = expToAdvance(level);
  }
  return {
    totalExp: Math.max(0, Math.floor(totalExp)),
    level,
    intoLevel: remaining,
    needed,
    ratio: needed <= 0 ? 0 : remaining / needed,
    sessions,
    upgrades,
  };
}

type Best = { sets: number; reps: number; weight: number; loaded: boolean };

function bestOf(exercise: WorkoutExercise, catalog: Exercise[]): Best | null {
  if (isTimedExercise(exercise)) return null;
  const completed = exercise.sets.filter(
    (set) => set.completed && Number.isFinite(set.reps) && set.reps > 0
  );
  if (completed.length === 0) return null;
  return {
    sets: completed.length,
    reps: Math.max(...completed.map((set) => set.reps)),
    weight: Math.max(...completed.map((set) => set.weight)),
    loaded: exerciseUsesWeight(exercise, catalog),
  };
}

function improved(current: Best, previous: Best): boolean {
  return (
    current.sets > previous.sets ||
    current.reps > previous.reps ||
    (current.loaded && current.weight > previous.weight + 0.05)
  );
}

/**
 * EXP is derived from finished workouts so history, deletes, and restores stay in step.
 * A finished session is 10 EXP. Each strength exercise that beats its previous
 * sets, reps, or load is 5 EXP.
 */
export function tallyExp(workouts: Workout[], catalog: Exercise[]): ExpProgress {
  const finished = workouts
    .filter((workout) => workout.finishedAt)
    .sort(
      (a, b) =>
        new Date(a.finishedAt ?? a.startedAt).getTime() -
        new Date(b.finishedAt ?? b.startedAt).getTime()
    );

  const previous = new Map<string, Best>();
  let sessions = 0;
  let upgrades = 0;

  for (const workout of finished) {
    sessions += 1;
    for (const exercise of workout.exercises) {
      const current = bestOf(exercise, catalog);
      if (!current) continue;
      const prior = previous.get(exercise.exerciseId);
      if (prior && improved(current, prior)) upgrades += 1;
      previous.set(exercise.exerciseId, current);
    }
  }

  return progressFromExp(
    sessions * SESSION_EXP + upgrades * UPGRADE_EXP,
    sessions,
    upgrades
  );
}
