const stock={clay:[[3,0],[0,3],[2,0],[0,2],[1,1],[1,0],[0,1],[0,0]],slate:[[2,1],[1,2],[0,2],[2,0],[1,1],[0,1],[1,0],[0,0]]};
export const filters=Object.freeze({
  balance:Object.freeze({g:1,b:1,power:64}),strong:Object.freeze({g:1,b:2,power:64}),
  amber:Object.freeze({g:1,b:2,power:8}),teal:Object.freeze({g:2,b:1,power:8}),neutral:Object.freeze({g:2,b:2,power:4}),
});
export function material(card) {
  if(!Object.hasOwn(stock,card))throw new RangeError('Mount a registered dye card.');
  return stock[card].map(pair=>[...pair]);
}
export function permitted(cell) {
  if(!Number.isInteger(cell)||cell<0||cell>=8)throw new RangeError('Choose a cell on the card.');
  if(cell===0)return [[3,0],[2,1]];
  if(cell===1)return [[0,3],[1,2]];
  return Array.from({length:16},(_,i)=>[Math.floor(i/4),i%4]);
}
