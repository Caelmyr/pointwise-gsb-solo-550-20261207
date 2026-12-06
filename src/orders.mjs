import { filter,readDyes } from './light.mjs';
import { filters } from './stock.mjs';
import { recover } from './journal.mjs';
export function resolves(cells,keys) {
  const probes=keys.map(filter);
  return cells.every(dyes=>new Set(dyes.map(pair=>probes.map(recipe=>readDyes(pair,recipe)).join(','))).size===dyes.length);
}
export function options(frames,maxCount,maxDose) {
  const cells=recover(frames),available=Object.keys(filters).filter(key=>!['balance',...frames.map(f=>f.key)].includes(key));
  const rows=[];
  const extend=(path,later,power)=>{
    if(resolves(cells,path)){if(path.length)rows.push({path,power});return;}
    if(path.length>=maxCount)return;
    for(const name of later) {
      const amount=power+filter(name).power;
      if(amount<=maxDose)extend([...path,name],later.filter(key=>key!==name),amount);
    }
  };
  if(frames.some(frame=>frame.key==='balance'))extend([],available,0);
  return rows;
}
