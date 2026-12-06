import { recover } from './journal.mjs';
import { fullyResolved, unresolved } from './planning.mjs';
import { pack } from './archive.mjs';

// Real evidence package. Every number below is either an observed integer
// detector count or an observed incident power; the retained recipes are the
// candidate (G, B) pairs still consistent with those observations, never a
// prediction written back as an actual exposure.
export function lightQuantities(frames) {
  return frames.map((frame, order) => ({
    order: order + 1,
    filter: frame.key,
    incidentPower: frame.power,
    totalIncident: frame.power,
  }));
}

export function rawReadings(frames) {
  return frames.map((frame, order) => ({
    order: order + 1,
    filter: frame.key,
    incidentPower: frame.power,
    cells: frame.raw.map((count, cell) => ({ cell: cell + 1, count })),
  }));
}

export function retainedRecipes(frames) {
  return recover(frames).map((pairs, cell) => ({
    cell: cell + 1,
    candidateCount: pairs.length,
    pairs: pairs.map(pair => [...pair]),
    unique: pairs.length === 1 ? [...pairs[0]] : null,
  }));
}

export function evidence(frames, workOrder = null) {
  return {
    resolved: fullyResolved(frames),
    frameCount: frames.length,
    totalPower: frames.reduce((sum, frame) => sum + frame.power, 0),
    light: lightQuantities(frames),
    raw: rawReadings(frames),
    retained: retainedRecipes(frames),
    unseparated: unresolved(frames),
    workOrder,
  };
}

// Sign-off is only valid when every cell has been uniquely separated by real
// exposures; otherwise the limit and the still-open candidates are returned.
export function signoff(state, workOrder = null) {
  const frames = state.frames;
  const open = unresolved(frames);
  if (open.length) {
    return {
      signed: false,
      reason: 'Cells are not uniquely separated by real exposures; continuation and sign-off are refused.',
      limit: workOrder ? { maxAppends: workOrder.maxAppends, budget: workOrder.budget } : null,
      unseparated: open,
      evidence: evidence(frames, workOrder),
    };
  }
  const archive = pack(state);
  return {
    signed: true,
    reason: 'Every cell resolves to a unique retained recipe from the real exposures.',
    archive,
    evidence: evidence(frames, workOrder),
  };
}
