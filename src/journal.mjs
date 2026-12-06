import { filter,readDyes,sensor } from './light.mjs';
import { material,permitted } from './stock.mjs';
export function mount(card) {
  material(card);
  return {card,frames:[]};
}
export function shoot(state,key) {
  const recipe=filter(key);
  if(state.frames.some(frame=>frame.key===key))throw new Error('That filter was already exposed on this card.');
  const raw=sensor(material(state.card),key);
  return {...state,frames:[...state.frames,{key,power:recipe.power,raw}]};
}
export function recover(frames) {
  return Array.from({length:8},(_,cell)=>permitted(cell).filter(dyes=>frames.every(({key,raw})=>readDyes(dyes,filter(key))===raw[cell])));
}
