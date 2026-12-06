import { csv,pack,restore } from './archive.mjs';
import { mount,recover,shoot } from './journal.mjs';
import { sample } from './receiver.mjs';
import { filters } from './stock.mjs';
import { paint } from './view.mjs';
const el=id=>document.getElementById(id);
const node=(tag,value)=>Object.assign(document.createElement(tag),{textContent:String(value)});
const name=v=>v[0].toUpperCase()+v.slice(1);
let state=mount('clay');
const note=message=>{el('status').value=message;};
function buttons() {
  el('shoot').disabled=state.frames.some(({key})=>key===el('light').value);
  el('old').disabled=!state.frames.some(({key})=>key==='balance');
  el('live').disabled=!state.frames.length;
}
function render() {
  paint(el('image'),state.frames.at(-1));
  const cells=recover(state.frames);
  el('solved').textContent=`${cells.filter(set=>set.length===1).length} of 8 cells resolved · pairs shown as (G, B)`;
  el('candidates').replaceChildren(...cells.map((set,i)=>{
    const item=document.createElement('div');if(set.length===1)item.className='resolved';
    item.append(node('b',`Cell ${i+1}`),node('small',set.length>4?`${set.length} possible pairs`:set.map(a=>`(${a.join(', ')})`).join(' · ')||'No matching pair'));
    return item;
  }));
  el('log').replaceChildren(...state.frames.map(({key,power,raw},i)=>{
    const tr=document.createElement('tr');tr.append(...[i+1,name(key),power,raw.join(' · ')].map(value=>node('td',value)));return tr;
  }));
  el('reading').value='';
  buttons();
}
function download(filename,data,type) {
  const a=document.createElement('a');a.download=filename;a.href=type?URL.createObjectURL(new Blob([data],{type})):data;
  a.click();if(type)setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
for(const [key,data] of Object.entries(filters))el('light').append(new Option(`${name(key)} · ${data.power}`,key));
el('mount').onclick=()=>{state=mount(el('card').value);el('light').value='balance';render();note('Card mounted.');};
el('light').onchange=buttons;
el('shoot').onclick=()=>{
  try {state=shoot(state,el('light').value);render();note(`Captured ${state.frames.length} actual exposures.`);}
  catch(error){note(error.message);}
};
el('read').onclick=()=>{
  try {
    const row=sample(state,el('site').value,Number(el('cell').value));
    el('reading').value=row.measured===null?'Head covered · pending':`Cell ${row.cell+1} · expected ${row.expected} · actual ${row.measured} · ${row.within?'match':'mismatch'}`;
  } catch(error){el('reading').value=error.message;}
};
el('old').onclick=()=>{
  const canvas=document.createElement('canvas');canvas.width=468;canvas.height=290;
  paint(canvas,state.frames.find(({key})=>key==='balance'),true);download('dye-balance.png',canvas.toDataURL());
};
el('live').onclick=()=>download('dye-scan.png',el('image').toDataURL());
el('csv').onclick=()=>download('dye-counts.csv',csv(state),'text/csv');
el('save').onclick=()=>download('dye-scan.json',JSON.stringify(pack(state),null,2),'application/json');
el('open').onchange=async event=>{
  try {state=restore(JSON.parse(await event.target.files[0].text()));el('card').value=state.card;render();note(`Reopened ${state.frames.length} actual exposures.`);}
  catch(error){note(error.message);}
  event.target.value='';
};
render();
