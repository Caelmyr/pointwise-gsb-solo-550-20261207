import { openVisit, readSecond, verdict } from './inspect.mjs';

const el = id => document.getElementById(id);
const node = (tag, value) => Object.assign(document.createElement(tag), { textContent: String(value) });
const cap = value => value[0].toUpperCase() + value.slice(1);
let record = null;
let lastVerdict = null;
const say = message => { el('status').value = message; };
function download(filename, data, type) {
  const a = document.createElement('a');
  a.download = filename;
  a.href = type ? URL.createObjectURL(new Blob([data], { type })) : data;
  a.click();
  if (type) setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

el('open').onchange = async event => {
  try {
    const parsed = JSON.parse(await event.target.files[0].text());
    const visit = openVisit(parsed); // throws on any swap / edit / covered fill
    record = parsed;
    lastVerdict = null;
    el('verdict').value = '';
    el('visit').replaceChildren(
      node('b', `${cap(visit.site)} bench · sealed cell 1 first visit`),
      node('small', `cell 1 expected ${visit.expected} · measured ${visit.measured} · ${visit.measured === visit.expected ? 'match' : 'mismatch'}`),
      node('small', `source piece digest ${visit.headDigest}`),
      node('small', `real frames replayed: ${visit.head.frames.map(frame => frame.key).join(', ')}`),
    );
    say('Sealed source verified against the real exposure replay.');
  } catch (error) {
    record = null;
    el('visit').replaceChildren(node('b', 'Refused'), node('small', error.message));
    say(error.message);
  }
  event.target.value = '';
};
el('read').onclick = () => {
  try {
    if (!record) throw new Error('Open a sealed first-visit archive first.');
    const reading = readSecond(record);
    lastVerdict = verdict(record);
    const lines = lastVerdict.checks.map(row =>
      `cell ${row.cell}: expected ${row.expected} measured ${row.measured === null ? 'covered/pending' : row.measured} → ${row.match === null ? 'pending' : row.match ? 'match' : 'mismatch'}`);
    el('verdict').value = `${lines.join(' · ')} || ${lastVerdict.note}`;
    el('visit').append(node('small', `Acceptance: ${lastVerdict.accepted ? 'ACCEPTED' : 'NOT ACCEPTED'}${lastVerdict.firstMismatchCell ? ` · first mismatch cell ${lastVerdict.firstMismatchCell}` : ''}`));
  } catch (error) { el('verdict').value = error.message; }
};
el('export').onclick = () => {
  try {
    if (!record) throw new Error('Open a sealed first-visit archive first.');
    const result = verdict(record);
    const evidence = {
      record,
      secondReading: readSecond(record),
      verdict: result,
    };
    download(`dye-inspection-${record.site}.json`, JSON.stringify(evidence, null, 2), 'application/json');
    say('Inspection evidence exported: original proof, both readings, accept/reject decision.');
  } catch (error) { say(error.message); }
};
