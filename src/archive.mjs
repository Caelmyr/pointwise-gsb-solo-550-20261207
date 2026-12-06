import { mount,shoot } from './journal.mjs';
const version='Dye Scan/1';
export function mark(value){
  let h=2166136261;
  for(const c of JSON.stringify(value))h=Math.imul(h^c.charCodeAt(0),16777619);
  return (h>>>0).toString(16).padStart(8,'0');
}
export function pack(state){
  const raw={version,card:state.card,frames:structuredClone(state.frames)};
  return {...raw,mark:mark(raw)};
}
export function restore(doc){
  const {mark:key,...raw}=doc;
  if(raw.version!==version||mark(raw)!==key||!Array.isArray(raw.frames)||raw.frames.length>5)throw new Error('This dye archive is invalid.');
  const state=raw.frames.reduce((work,frame)=>shoot(work,frame.key),mount(raw.card));
  if(JSON.stringify(pack(state))!==JSON.stringify(doc))throw new Error('Archived counts disagree with the real exposure replay.');
  return state;
}
export function csv(state){
  const entries=state.frames.flatMap(({key,power,raw})=>raw.map((value,cell)=>[key,power,cell+1,cell%4,Math.floor(cell/4),value]));
  return [['filter','incident_power','cell','x','y','count'],...entries].map(row=>row.join(',')).join('\n')+'\n';
}
