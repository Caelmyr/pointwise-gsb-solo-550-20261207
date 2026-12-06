import { recover } from './journal.mjs';
import { filter,readDyes } from './light.mjs';
import { material } from './stock.mjs';
const station=Object.freeze({clear:[0,0],coated:[0,1],hood:[0,null]});
export function sample(state,site,cell) {
  if(!Object.hasOwn(station,site)||![0,1].includes(cell))throw new RangeError('Choose a real receiving bench and test cell.');
  const possible=recover(state.frames)[cell];
  if(possible.length!==1)throw new Error('Resolve this cell from real exposures before visiting a bench.');
  const recipe=filter('strong'),expected=readDyes(possible[0],recipe),film=station[site][cell];
  const [g,b]=material(state.card)[cell];
  const measured=film===null?null:readDyes([g+film,b],recipe);
  return {site,cell,film,expected,measured,within:measured===null?null:measured===expected};
}
