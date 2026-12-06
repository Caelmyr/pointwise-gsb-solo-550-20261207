import { csv,pack,restore } from './archive.mjs';
import { mount,recover,shoot } from './journal.mjs';
import { sample } from './receiver.mjs';
import { filters } from './stock.mjs';
import { paint } from './view.mjs';
import { plan } from './planning.mjs';
import { evidence,signoff } from './report.mjs';
import { framePng } from './png.mjs';
import { sealVisit } from './inspect.mjs';
const el=id=>document.getElementById(id);
const node=(tag,value)=>Object.assign(document.createElement(tag),{textContent:String(value)});
const name=v=>v[0].toUpperCase()+v.slice(1);
let state=mount('clay');
let currentPlan=null;
const note=message=>{el('status').value=message;};
function buttons() {
  el('shoot').disabled=state.frames.some(({key})=>key===el('light').value);
  el('old').disabled=!state.frames.some(({key})=>key==='balance');
  el('live').disabled=!state.frames.length;
  el('sign').disabled=!state.frames.length;
  el('seal').disabled=!state.frames.some(({key})=>key==='strong');
}
function render() {
  paint(el('image'),state.frames.at(-1));
  const cells=recover(state.frames);
  el('solved').textContent=`${cells.filter(set=>set.length===1).length} of 8 cells resolved · pairs shown as (G, B)`;
  el('candidates').replaceChildren(...cells.map((set,i)=>{
    const item=document.createElement('div');if(set.length===1)item.className='resolved';
    item.append(node('b',`Cell ${i+1} · ${set.length} viable`),node('small',set.length>4?`${set.length} possible pairs`:set.map(a=>`(${a.join(', ')})`).join(' · ')||'No matching pair'));
    return item;
  }));
  el('log').replaceChildren(...state.frames.map(({key,power,raw},i)=>{
    const tr=document.createElement('tr');tr.append(...[i+1,name(key),power,raw.join(' · ')].map(value=>node('td',value)));return tr;
  }));
  el('reading').value='';el('sealout').value='';
  buttons();
}
function download(filename,data,type) {
  const a=document.createElement('a');a.download=filename;a.href=type?URL.createObjectURL(new Blob([data],{type})):data;
  a.click();if(type)setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
for(const [key,data] of Object.entries(filters))el('light').append(new Option(`${name(key)} · ${data.power}`,key));
el('mount').onclick=()=>{state=mount(el('card').value);el('light').value='balance';currentPlan=null;el('routes').replaceChildren();el('planout').value='';render();note('Card mounted.');};
el('light').onchange=buttons;
el('shoot').onclick=()=>{
  try {state=shoot(state,el('light').value);currentPlan=null;render();note(`Captured ${state.frames.length} actual exposures.`);}
  catch(error){note(error.message);}
};
el('read').onclick=()=>{
  try {
    const row=sample(state,el('site').value,Number(el('cell').value));
    el('reading').value=row.measured===null?'Head covered · pending':`Cell ${row.cell+1} · expected ${row.expected} · actual ${row.measured} · ${row.within?'match':'mismatch'}`;
  } catch(error){el('reading').value=error.message;}
};
el('plan').onclick=()=>{
  try {
    const maxAppends=Math.min(2,Math.max(1,Number(el('maxapp').value)||2));
    const budget=Math.max(4,Number(el('budget').value)||64);
    currentPlan=plan(state.frames,{maxAppends,budget});
    el('planout').value=currentPlan.solvable
      ?`${currentPlan.feasibleCount} qualified route(s) · ${currentPlan.nondominated.length} non-dominated · total power cap ${budget}`
      :`No feasible route within ${maxAppends} append / total power ${budget}. Common head is preserved; continuation and sign-off refused.`;
    el('routes').replaceChildren(...currentPlan.feasible.map(row=>{
      const div=document.createElement('div');if(row.nondominated)div.className='best';
      div.append(node('b',`${row.path.map(name).join(' → ')}`),node('small',`${row.appends} real append(s) · incident P sum ${row.power}${row.nondominated?' · non-dominated':''}`));
      return div;
    }),...(currentPlan.solvable?[]:[node('p',`Still unseparated: ${currentPlan.unresolved.map(u=>`cell ${u.cell} ${u.pairs.map(p=>`(${p.join(',')})`).join('/')}`).join(' · ')}`)]));
  } catch(error){el('planout').value=error.message;}
};
el('sign').onclick=()=>{
  try {
    const result=signoff(state,currentPlan);
    if(!result.signed){el('planout').value=`${result.reason} Open cells: ${result.evidence.unseparated.map(u=>u.cell).join(', ')||'none'}`;note('Sign-off refused.');return;}
    download(`dye-signoff-${state.card}.json`,JSON.stringify(result,null,2),'application/json');
    note('Piece signed off from real exposures; evidence JSON exported.');
  } catch(error){el('planout').value=error.message;}
};
el('seal').onclick=()=>{
  try {
    const record=sealVisit(state,el('site').value);
    download(`dye-visit-${record.site}.json`,JSON.stringify(record,null,2),'application/json');
    el('sealout').value=`Sealed ${name(record.site)} first visit · cell 1 expected ${record.expected} measured ${record.measured}`;
  } catch(error){el('sealout').value=error.message;}
};
el('old').onclick=()=>{
  const canvas=document.createElement('canvas');canvas.width=468;canvas.height=290;
  paint(canvas,state.frames.find(({key})=>key==='balance'),true);download('dye-balance.png',canvas.toDataURL());
};
el('live').onclick=()=>download('dye-scan.png',el('image').toDataURL());
el('csv').onclick=()=>download('dye-counts.csv',csv(state),'text/csv');
el('evidence').onclick=()=>{
  if(!state.frames.length){note('Capture a real exposure before exporting evidence.');return;}
  download(`dye-evidence-${state.card}.json`,JSON.stringify(evidence(state.frames,currentPlan),null,2),'application/json');
};
el('pngs').onclick=async()=>{
  if(!state.frames.length){note('Capture a real exposure before exporting light maps.');return;}
  for(const frame of state.frames){
    const bytes=await framePng(frame);
    download(`dye-light-${frame.key}.png`,bytes,'image/png');
  }
};
el('save').onclick=()=>download('dye-scan.json',JSON.stringify(pack(state),null,2),'application/json');
el('open').onchange=async event=>{
  try {state=restore(JSON.parse(await event.target.files[0].text()));el('card').value=state.card;currentPlan=null;el('routes').replaceChildren();render();note(`Reopened ${state.frames.length} actual exposures.`);}
  catch(error){note(error.message);}
  event.target.value='';
};
render();
