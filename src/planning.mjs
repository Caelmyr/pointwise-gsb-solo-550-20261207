import { options } from './orders.mjs';
import { recover } from './journal.mjs';

// Work-order planning. This module reasons only from REAL observed frames
// (recovered candidate sets) — it never imports the known source film recipe,
// and a prediction is never stored as an actual exposure.
const shots = plan => plan.path.length;

export function unresolved(frames) {
  return recover(frames)
    .map((set, cell) => ({ cell: cell + 1, count: set.length, pairs: set }))
    .filter(row => row.count > 1);
}

export function fullyResolved(frames) {
  return recover(frames).every(set => set.length === 1);
}

export function dominated(plan, all) {
  return all.some(other =>
    other !== plan &&
    shots(other) <= shots(plan) &&
    other.power <= plan.power &&
    (shots(other) < shots(plan) || other.power < plan.power));
}

export function nondominated(plans) {
  return plans.filter(plan => !dominated(plan, plans));
}

// Enumerate at most `maxAppends` non-repeating real follow-up exposures whose
// total incident power stays within `budget`, keeping only routes that uniquely
// resolve every grid cell. Defaults: at most two appends, total power <= 64.
export function plan(frames, { maxAppends = 2, budget = 64 } = {}) {
  const feasible = options(frames, maxAppends, budget);
  const best = nondominated(feasible);
  return {
    maxAppends,
    budget,
    headCount: frames.length,
    unresolved: unresolved(frames),
    feasible: feasible.map(row => ({
      path: [...row.path],
      appends: shots(row),
      power: row.power,
      nondominated: best.includes(row),
    })),
    nondominated: best.map(row => ({
      path: [...row.path],
      appends: shots(row),
      power: row.power,
    })),
    feasibleCount: feasible.length,
    solvable: feasible.length > 0,
  };
}
