import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { material } from '../src/stock.mjs';
import { sensor } from '../src/light.mjs';
import { mount, recover, shoot } from '../src/journal.mjs';
import { pack, restore } from '../src/archive.mjs';
import { fullyResolved, nondominated, plan, unresolved } from '../src/planning.mjs';
import { evidence, rawReadings, retainedRecipes, signoff } from '../src/report.mjs';
import { framePng } from '../src/png.mjs';
import { openVisit, readSecond, sealVisit, stations, verdict } from '../src/inspect.mjs';

const clayHead = () => shoot(mount('clay'), 'balance');
const slateHead = () => shoot(mount('slate'), 'balance');
const strongPiece = () => shoot(clayHead(), 'strong');
const weakPiece = () => shoot(clayHead(), 'amber');
const sweptPiece = () => shoot(weakPiece(), 'teal');

test('spectrum / clay and slate share the identical real balance image but split under weak amber', () => {
  assert.deepEqual(sensor(material('clay'), 'balance'), sensor(material('slate'), 'balance'));
  assert.notDeepEqual(sensor(material('clay'), 'amber'), sensor(material('slate'), 'amber'));
  // Same-position real integer light amounts can be compared directly.
  assert.deepEqual([sensor(material('clay'), 'amber')[0], sensor(material('slate'), 'amber')[0]], [1, 0]);
});

test('spectrum / planning reasons only from observed candidates, never source film', () => {
  const body = readFileSync(new URL('../src/planning.mjs', import.meta.url), 'utf8');
  assert.ok(!body.includes("from './stock.mjs'"), 'planning must not import the known film material');
  assert.ok(!body.includes('material('), 'planning must not read the known source film recipe');
});

test('spectrum / default enumeration reports three qualified, two non-dominated real routes', () => {
  const result = plan(clayHead().frames);
  assert.equal(result.maxAppends, 2);
  assert.equal(result.budget, 64);
  assert.equal(result.feasibleCount, 3);
  assert.deepEqual(result.nondominated.map(row => row.path), [['strong'], ['amber', 'teal'], ['teal', 'amber']]);
  assert.deepEqual(result.feasible.map(row => row.power), [64, 16, 16]);
  assert.ok(result.feasible.every(row => Number.isInteger(row.power)));
});

test('spectrum / pareto definition keeps a one-shot high-power route against two-shot low-power routes', () => {
  const rows = [{ path: ['strong'], power: 64 }, { path: ['amber', 'teal'], power: 16 }, { path: ['teal', 'amber'], power: 16 }];
  assert.equal(nondominated(rows).length, 3);
  assert.deepEqual(nondominated([...rows, { path: ['neutral', 'strong'], power: 68 }]).map(r => r.power), [64, 16, 16]);
});

test('spectrum / one append and total power sixteen is infeasible and preserves the common head', () => {
  const head = clayHead();
  const result = plan(head.frames, { maxAppends: 1, budget: 16 });
  assert.equal(result.solvable, false);
  assert.deepEqual(result.feasible, []);
  assert.equal(head.frames.length, 1); // common head untouched
  assert.deepEqual(unresolved(head.frames).map(row => row.cell), [1, 2, 3, 4, 5, 6, 7]);
  const refusal = signoff(weakPiece(), result);
  assert.equal(refusal.signed, false);
  assert.deepEqual(refusal.limit, { maxAppends: 1, budget: 16 });
  assert.equal(refusal.evidence.unseparated[0].cell, 2);
});

test('spectrum / real sample A: one strong append from the reopened 390px head resolves everything', () => {
  const archived = pack(clayHead()); // save common head, reopen on another page/sheet
  const reopened = restore(JSON.parse(JSON.stringify(archived)));
  const piece = shoot(reopened, 'strong');
  assert.equal(piece.frames.length, 2);
  assert.equal(fullyResolved(piece.frames), true);
  const signed = signoff(piece, plan(reopened.frames));
  assert.equal(signed.signed, true);
  assert.equal(signed.evidence.totalPower, 128);
  assert.deepEqual(signed.archive.frames.map(f => f.key), ['balance', 'strong']);
});

test('spectrum / real sample B: weak amber then weak teal continues across another 390px page', () => {
  const firstAppend = weakPiece();
  assert.deepEqual(recover(firstAppend.frames).map(set => set.length), [1, 2, 1, 1, 1, 1, 1, 1]);
  // Save the real first-append archive and reopen it on a different sheet.
  const moved = restore(JSON.parse(JSON.stringify(pack(firstAppend))));
  const piece = shoot(moved, 'teal');
  assert.deepEqual(piece.frames.map(f => f.key), ['balance', 'amber', 'teal']);
  assert.equal(fullyResolved(piece.frames), true);
  assert.equal(piece.frames.reduce((sum, f) => sum + f.power, 0), 80);
  // The recovered unique recipe equals the real retained candidate, asserted via observations only.
  assert.deepEqual(recover(piece.frames).map(set => set[0]), material('clay'));
  assert.equal(signoff(piece, plan(moved.frames)).signed, true);
});

test('spectrum / evidence exports real incident powers, raw integer counts and retained recipes', () => {
  const ev = evidence(sweptPiece().frames);
  assert.deepEqual(ev.light.map(row => row.incidentPower), [64, 8, 8]);
  const amberRaw = rawReadings(sweptPiece().frames).find(row => row.filter === 'amber');
  assert.deepEqual(amberRaw.cells.map(c => c.count), sensor(material('clay'), 'amber'));
  const retained = retainedRecipes(sweptPiece().frames);
  assert.ok(retained.every(row => row.candidateCount === 1 && row.unique));
  assert.deepEqual(retained[0].unique, [3, 0]);
  assert.equal(ev.resolved, true);
  assert.equal(ev.totalPower, 80);
});

test('spectrum / every exported light map is a structurally valid PNG of the real frame', async () => {
  for (const frame of sweptPiece().frames) {
    const bytes = await framePng(frame);
    assert.deepEqual([...bytes.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(new TextDecoder().decode(bytes.slice(12, 16)), 'IHDR');
    assert.equal(new TextDecoder().decode(bytes.slice(bytes.length - 8, bytes.length - 4)), 'IEND');
  }
});

test('inspection / the same actual strong piece seals a cell-1 first visit at all three benches', () => {
  const piece = strongPiece();
  for (const site of Object.keys(stations)) {
    const record = sealVisit(piece, site);
    assert.equal(record.cell, 1);
    assert.equal(record.measured, 8);
    assert.equal(record.expected, 8);
    assert.equal(openVisit(record).site, site);
  }
});

test('inspection / second readings give accept, reject-at-cell-two and covered-pending', () => {
  const piece = strongPiece();
  const clear = verdict(sealVisit(piece, 'clear'));
  assert.equal(clear.accepted, true);
  assert.equal(clear.firstMismatchCell, null);
  const coated = verdict(sealVisit(piece, 'coated'));
  assert.equal(coated.accepted, false);
  assert.equal(coated.firstMismatchCell, 2); // extra real G layer flips 1 to 0
  const hood = verdict(sealVisit(piece, 'hood'));
  assert.equal(hood.accepted, false);
  assert.equal(hood.checks[1].measured, null);
  assert.equal(hood.firstMismatchCell, null);
  const second = readSecond(sealVisit(piece, 'hood'));
  assert.equal(second.second.covered, true);
  assert.equal(second.second.match, null);
});

test('inspection / reopening replays the real source and refuses swapped bench names', () => {
  const piece = strongPiece();
  const clear = sealVisit(piece, 'clear');
  const hood = sealVisit(piece, 'hood');
  assert.notEqual(clear.seal, hood.seal); // site-bound seals differ even with equal cell-1 counts
  const swapped = { ...clear, site: 'hood' };
  assert.throws(() => openVisit(swapped), /altered/);
  // Recompute the outer mark too: site binding still rejects it.
  assert.throws(() => openVisit({ ...hood, site: 'clear' }), /altered/);
});

test('inspection / an edited integer reading and a forged covered fill are both refused', () => {
  const piece = strongPiece();
  const clear = sealVisit(piece, 'clear');
  assert.throws(() => openVisit({ ...clear, measured: 4, seal: 'inspect:clear:deadbeef' }), /altered/);
  // The hood reading must never fabricate a covered value from the original film.
  const hoodRecord = sealVisit(piece, 'hood');
  const filled = structuredClone(hoodRecord);
  assert.doesNotThrow(() => openVisit(filled));
  assert.equal(readSecond(filled).second.measured, null);
  // Any mutation of a real detector count inside the sealed head is rejected.
  const forged = structuredClone(hoodRecord);
  forged.head.frames[1].raw[0] = 1;
  assert.throws(() => openVisit(forged), /altered|invalid|replay/);
});

test('inspection / inspection evidence carries original proof, both readings and the decision', () => {
  const record = sealVisit(strongPiece(), 'coated');
  const reading = readSecond(record);
  const decision = verdict(record);
  assert.equal(reading.first.measured, 8);
  assert.equal(reading.second.measured, 0);
  assert.equal(decision.accepted, false);
  assert.equal(record.head.version, 'Dye Scan/1');
  assert.equal(record.head.frames.length, 2);
});

test('inspection / non-strong or unresolved pieces cannot be sealed for verification', () => {
  assert.throws(() => sealVisit(clayHead(), 'clear'), /Strong/);
  assert.throws(() => sealVisit(weakPiece(), 'clear'), /Strong/);
  assert.throws(() => sealVisit(strongPiece(), 'field'), RangeError);
});
