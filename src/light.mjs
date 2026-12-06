import { filters } from './stock.mjs';
export function readDyes([g,b],{g:a,b:c,power}) {
  return Math.floor(power/2**(a*g+c*b));
}
export function filter(key) {
  if(!Object.hasOwn(filters,key))throw new RangeError('Select a registered light filter.');
  return filters[key];
}
export function sensor(media,key) {
  const source=filter(key);
  return media.map(dyes=>readDyes(dyes,source));
}
