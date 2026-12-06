import { mark, pack, restore } from './archive.mjs';
import { filter, readDyes } from './light.mjs';
import { material } from './stock.mjs';
import { recover } from './journal.mjs';

// Local re-verification of ONE actual Strong piece sent to three receiving
// benches. Each bench seals its own first-visit (cell 1) archive; a later page
// reopens that sealed source and reads cell 2. A covered head stays pending —
// a value can never be copied from the original film.
export const stations = Object.freeze({
  clear: Object.freeze({ film: [0, 0], label: 'Clear' }),
  coated: Object.freeze({ film: [0, 1], label: 'Coated' }),
  hood: Object.freeze({ film: [0, null], label: 'Hood' }),
});

// Per-station sealed value. Distinct per site so swapping the bench name on two
// first-visit archives breaks the seal even when cell 1 counts are identical.
// The same deterministic FNV primitive backs the main archive mark, so the seal
// works identically in Node and in the browser without a native crypto import.
function seal(site, doc) {
  return `inspect:${site}:${mark({ site, doc })}`;
}

function hashDoc(doc) {
  return mark(doc);
}

function requireSite(site) {
  if (!Object.hasOwn(stations, site)) throw new RangeError('Choose a real receiving bench: clear, coated or hood.');
}

// On-site first measurement of cell 1. The strong piece must already resolve
// cell 1 uniquely from its real exposures; the reading is recomputed from the
// real film layers rather than trusted from a caller.
export function sealVisit(state, site) {
  requireSite(site);
  const head = restoreRoundTrip(state);
  if (!head.frames.some(frame => frame.key === 'strong')) {
    throw new Error('Only an actual Strong piece can be sent to a receiving bench.');
  }
  const cell = 0;
  const possible = recover(head.frames)[cell];
  if (possible.length !== 1) throw new Error('Resolve cell 1 from real exposures before the on-site first visit.');
  const recipe = filter('strong');
  const expected = readDyes(possible[0], recipe);
  const film = stations[site].film[cell];
  const measured = readDyes([material(head.card)[cell][0] + film, material(head.card)[cell][1]], recipe);
  // The sealed source is the full tamper-evident archive (version + mark), so
  // reopening replays the real exposure journal before any reading is trusted.
  const doc = {
    version: 'Dye Scan Inspect/1',
    site,
    cell: 1,
    expected,
    measured,
    head: pack(head),
  };
  return { ...doc, seal: seal(site, doc) };
}

function restoreRoundTrip(state) {
  // Replay the real journal through the tamper-evident archive format so a
  // visit can only be sealed over a genuinely reproducible source piece.
  return restore(pack(state));
}

export function openVisit(record) {
  if (!record || record.version !== 'Dye Scan Inspect/1') {
    throw new Error('This local inspection archive is invalid.');
  }
  requireSite(record.site);
  if (record.cell !== 1 || !Number.isInteger(record.measured)) {
    throw new Error('The sealed first visit must hold a real cell 1 integer reading.');
  }
  const { seal: given, ...doc } = record;
  if (seal(record.site, doc) !== given) {
    throw new Error('Sealed bench name or reading was altered; the inspection source is refused.');
  }
  const head = restore(record.head);
  const cell = 0;
  const possible = recover(head.frames)[cell];
  const expected = readDyes(possible[0], filter('strong'));
  if (record.expected !== expected || record.measured !== visitMeasured(head, record.site, cell)) {
    throw new Error('Sealed reading disagrees with the real exposure replay; the inspection source is refused.');
  }
  return { ...record, head, headDigest: hashDoc(record.head) };
}

function visitMeasured(head, site, cell) {
  const recipe = filter('strong');
  const film = stations[site].film[cell];
  const [g, b] = material(head.card)[cell];
  return readDyes([g + film, b], recipe);
}

// Reopen the sealed visit on another page and read cell 2. The hood head is
// covered: the reading stays pending and no value is fabricated from the
// original film.
export function readSecond(record) {
  const visit = openVisit(record);
  const head = visit.head;
  const cell = 1;
  const possible = recover(head.frames)[cell];
  if (possible.length !== 1) throw new Error('Resolve cell 2 from real exposures before the second reading.');
  const recipe = filter('strong');
  const expected = readDyes(possible[0], recipe);
  const film = stations[visit.site].film[cell];
  const measured = film === null ? null : visitMeasured(head, visit.site, cell);
  return {
    site: visit.site,
    headDigest: visit.headDigest,
    first: { cell: 1, expected: visit.expected, measured: visit.measured, match: visit.measured === visit.expected },
    second: {
      cell: 2,
      expected,
      measured,
      covered: measured === null,
      match: measured === null ? null : measured === expected,
    },
  };
}

// Acceptance requires BOTH real readings to agree with the original recipe
// expectation. The first mismatching cell is named; a covered hood cannot be
// accepted and cannot be patched with an original-film value.
export function verdict(record) {
  const reading = readSecond(record);
  const checks = [
    { cell: 1, match: reading.first.match, measured: reading.first.measured, expected: reading.first.expected },
    { cell: 2, match: reading.second.match, measured: reading.second.measured, expected: reading.second.expected },
  ];
  const firstMismatch = checks.find(row => row.match === false);
  const accepted = checks.every(row => row.match === true);
  return {
    site: reading.site,
    headDigest: reading.headDigest,
    checks,
    accepted,
    firstMismatchCell: firstMismatch ? firstMismatch.cell : null,
    note: accepted
      ? 'Both real readings match the original recipe expectation; the piece is accepted.'
      : checks.some(row => row.match === null)
        ? 'Cell 2 head is covered; the piece stays pending and cannot be patched from the original film.'
        : `First mismatching cell is cell ${firstMismatch.cell}; the piece is rejected.`,
  };
}
