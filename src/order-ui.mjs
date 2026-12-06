import { pack, restore } from './archive.mjs';
import { mount, recover, shoot } from './journal.mjs';
import { filters } from './stock.mjs';
import { plan, fullyResolved } from './planning.mjs';
import { evidence, signoff } from './report.mjs';
import { framePng } from './png.mjs';

const el = id => document.getElementById(id);
const node = (tag, value) => Object.assign(document.createElement(tag), { textContent: String(value) });
const cap = value => value[0].toUpperCase() + value.slice(1);
// Every work order on this sheet starts from the same real Clay balance head.
let state = shoot(mount('clay'), 'balance');
let currentPlan = null;
const say = message => { el('status').value = message; };

function limits() {
  return {
    maxAppends: Math.min(2, Math.max(1, Number(el('maxapp').value) || 2)),
    budget: Math.max(4, Number(el('budget').value) || 64),
  };
}
function download(filename, data, type) {
  const a = document.createElement('a');
  a.download = filename;
  a.href = type ? URL.createObjectURL(new Blob([data], { type })) : data;
  a.click();
  if (type) setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function lightOptions() {
  const used = new Set(state.frames.map(frame => frame.key));
  el('light').replaceChildren(...Object.keys(filters)
    .filter(key => !used.has(key))
    .map(key => new Option(`${cap(key)} · ${filters[key].power}`, key)));
}
function render() {
  const cells = recover(state.frames);
  el('head').replaceChildren(
    node('b', `${cap(state.card)} piece · ${state.frames.length} real frame(s) · ${cells.filter(set => set.length === 1).length}/8 cells unique`),
    node('small', cells.map((set, i) => `cell ${i + 1}: ${set.length}`).join(' · ')),
  );
  el('log').replaceChildren(...state.frames.map(({ key, power, raw }, i) => {
    const tr = document.createElement('tr');
    tr.append(...[i + 1, cap(key), power, raw.join(' ')].map(value => node('td', value)));
    return tr;
  }));
  lightOptions();
}
for (const [key, data] of Object.entries(filters)) if (key !== 'balance') el('light').append(new Option(`${cap(key)} · ${data.power}`, key));

el('open').onchange = async event => {
  try {
    const reopened = restore(JSON.parse(await event.target.files[0].text()));
    if (!reopened.frames.some(frame => frame.key === 'balance')) {
      throw new Error('A work-order source must carry the real common balance head.');
    }
    state = reopened;
    currentPlan = null;
    el('routes').replaceChildren();
    render();
    say(`Reopened ${state.frames.length} real frame(s); common balance head verified.`);
  } catch (error) { say(error.message); }
  event.target.value = '';
};
el('plan').onclick = () => {
  const bound = limits();
  currentPlan = plan(state.frames, bound);
  el('planout').value = currentPlan.solvable
    ? `${currentPlan.feasibleCount} qualified route(s) · ${currentPlan.nondominated.length} non-dominated · cap ${bound.budget}`
    : `No feasible route within ${bound.maxAppends} append / total power ${bound.budget}. Common head preserved; no continuation, no sign-off.`;
  el('routes').replaceChildren(
    ...currentPlan.feasible.map(row => {
      const div = document.createElement('div');
      if (row.nondominated) div.className = 'best';
      div.append(node('b', row.path.map(cap).join(' → ')), node('small', `${row.appends} real append(s) · P sum ${row.power}${row.nondominated ? ' · non-dominated' : ''}`));
      return div;
    }),
    ...(currentPlan.solvable ? [] : [node('p', `Unseparated real candidates: ${currentPlan.unresolved.map(u => `cell ${u.cell} ${u.pairs.map(p => `(${p.join(',')})`).join('/')}`).join(' · ')}`)]),
  );
};
el('shoot').onclick = () => {
  try {
    const bound = limits();
    const key = el('light').value;
    const appends = state.frames.filter(frame => frame.key !== 'balance').length;
    if (appends >= bound.maxAppends) throw new Error(`Work-order limit reached: at most ${bound.maxAppends} real append(s). Common head preserved.`);
    const power = state.frames.reduce((sum, frame) => sum + frame.power, 0) + filters[key].power;
    if (power > bound.budget) throw new Error(`Total incident power ${power} would exceed cap ${bound.budget}. Common head preserved.`);
    state = shoot(state, key);
    currentPlan = null;
    render();
    el('shootout').value = `Real ${cap(key)} frame appended · total incident power now ${power}.`;
  } catch (error) { el('shootout').value = error.message; }
};
el('sign').onclick = () => {
  try {
    const result = signoff(state, currentPlan);
    if (!result.signed) {
      el('shootout').value = `${result.reason} Open: ${result.evidence.unseparated.map(u => `cell ${u.cell}`).join(', ') || 'none'}`;
      return;
    }
    download(`dye-work-order-${state.card}-${state.frames.length}.json`, JSON.stringify(result, null, 2), 'application/json');
    el('shootout').value = 'Signed off; signed evidence and retained recipes exported.';
  } catch (error) { el('shootout').value = error.message; }
};
el('save').onclick = () => download('dye-work-archive.json', JSON.stringify(pack(state), null, 2), 'application/json');
el('evidence').onclick = () => download('dye-work-evidence.json', JSON.stringify(evidence(state.frames, currentPlan), null, 2), 'application/json');
el('pngs').onclick = async () => {
  for (const frame of state.frames) download(`dye-light-${frame.key}.png`, await framePng(frame), 'image/png');
};
render();
say('Common real Clay balance head mounted. Save it, or open a saved head on another 390px sheet to continue.');
