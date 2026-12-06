import assert from 'node:assert/strict';
import {test} from 'node:test';
import {filters,material,permitted} from '../src/stock.mjs';
import {filter,readDyes,sensor} from '../src/light.mjs';
import {mount,recover,shoot} from '../src/journal.mjs';
import {options,resolves} from '../src/orders.mjs';
import {sample} from '../src/receiver.mjs';
import {csv,mark,pack,restore} from '../src/archive.mjs';
const first=()=>shoot(mount('clay'),'balance');
const weak=()=>shoot(first(),'amber');
const strong=()=>shoot(first(),'strong');
const swept=()=>shoot(weak(),'teal');

test('stock / the old two dye cards have equal total depth per cell',()=>{const sum=s=>s.map(([a,b])=>a+b);assert.deepEqual(sum(material('clay')),sum(material('slate')));assert.notDeepEqual(material('clay'),material('slate'));});
test('stock / marked inlet cells carry different prior dye constraints',()=>{assert.deepEqual(permitted(0),[[3,0],[2,1]]);assert.deepEqual(permitted(1),[[0,3],[1,2]]);assert.equal(permitted(2).length,16);});
test('stock / two weak exposures together need less actual incident light than strong',()=>{assert.equal(filters.amber.power+filters.teal.power,16);assert.equal(filters.strong.power,64);});
test('stock / future mounts do not inherit edited physical arrays',()=>{const card=material('clay');card[0][0]=90;assert.equal(material('clay')[0][0],3);});
test('stock / invalid grid cells and unregistered cards fail',()=>{assert.throws(()=>permitted(8),RangeError);assert.throws(()=>material('prototype'),RangeError);});

test('light / shot integrates both physical dyes then floors the photon bucket',()=>{assert.equal(readDyes([0,3],filter('amber')),0);assert.equal(readDyes([1,2],filter('amber')),0);assert.equal(readDyes([0,2],filter('amber')),0);assert.equal(readDyes([2,0],filter('amber')),2);});
test('light / equal old frames turn into distinct actual weak spectrum images',()=>{const m=['clay','slate'].map(material);assert.deepEqual(sensor(m[0],'balance'),sensor(m[1],'balance'));assert.deepEqual([sensor(m[0],'amber')[0],sensor(m[1],'amber')[0]],[1,0]);});
test('light / two low bands favor complementary dyes',()=>{assert.deepEqual([sensor(material('clay'),'amber').slice(0,2),sensor(material('clay'),'teal').slice(0,2)],[[1,0],[0,1]]);});
test('light / full blank cell passes complete power',()=>{for(const name of Object.keys(filters))assert.equal(readDyes([0,0],filter(name)),filter(name).power);});
test('light / strong readings are exact for known physical film layers',()=>{assert.deepEqual(sensor(material('clay'),'strong'),[8,1,16,4,8,32,16,64]);});

test('journal / after the real first weak shot exactly the other inlet remains ambiguous',()=>{assert.deepEqual(recover(weak().frames).map(x=>x.length),[1,2,1,1,1,1,1,1]);});
test('journal / neutral old card preserves all preexisting ambiguity',()=>{assert.deepEqual(recover(first().frames),recover(shoot(first(),'neutral').frames));});
test('journal / complementary captures resolve the correct whole card',()=>{assert.deepEqual(recover(swept().frames).map(x=>x[0]),material('clay'));});
test('journal / a repeated spectrum does not enter the real journal twice',()=>{assert.throws(()=>shoot(weak(),'amber'),/already exposed/);assert.equal(weak().frames.length,2);});
test('journal / earlier captured rows survive subsequent physical frames',()=>{const orig=first(),second=shoot(orig,'amber');assert.deepEqual(orig.frames,[second.frames[0]]);assert.equal(orig.frames.length,1);});

test('orders / the unbounded two-shot envelope contains six guaranteed routes',()=>{assert.equal(options(first().frames,2,96).length,6);assert.equal(options(first().frames,2,64).length,3);});
test('orders / assigning one scan and total dose sixteen is infeasible',()=>{assert.deepEqual(options(first().frames,1,16),[]);});
test('orders / the strong and complementary routes separate all remaining candidates',()=>{const cells=recover(first().frames);assert.ok(resolves(cells,['strong']));assert.ok(resolves(cells,['amber','teal']));assert.ok(!resolves(cells,['amber']));assert.ok(!resolves(cells,['teal']));});
test('orders / one strong exposure costs sixty-four and two weak cost sixteen',()=>{assert.deepEqual(options(first().frames,2,64),[{path:['strong'],power:64},{path:['amber','teal'],power:16},{path:['teal','amber'],power:16}]);});
test('orders / untouched archive does not report scan delivery',()=>{const old=first();options(old.frames,2,64);assert.equal(old.frames.length,1);assert.deepEqual(options([],2,64),[]);});

test('receiver / an actual extra film layer changes the same sealed detector count',()=>{assert.deepEqual([sample(strong(),'clear',1).measured,sample(strong(),'coated',1).measured],[1,0]);assert.equal(sample(strong(),'coated',1).within,false);});
test('receiver / the measured first point agrees on both physical benches',()=>{assert.equal(sample(strong(),'clear',0).measured,8);assert.equal(sample(strong(),'coated',0).measured,8);});
test('receiver / hood hides only the last real reading',()=>{const hidden=sample(strong(),'hood',1);assert.equal(sample(strong(),'hood',0).measured,8);assert.equal(hidden.measured,null);assert.equal(hidden.within,null);});
test('receiver / unmatched candidate sets cannot prescribe a local check',()=>{assert.throws(()=>sample(first(),'clear',1),/Resolve this cell/);});
test('receiver / a nonregistered real head cannot be read',()=>{assert.throws(()=>sample(strong(),'guess',0),RangeError);});

test('archive / true weak frame can reopen and continue with another spectrum',()=>{assert.deepEqual(shoot(restore(JSON.parse(JSON.stringify(pack(weak())))),'teal'),swept());});
test('archive / recalculated mark cannot install a forged integer detector count',()=>{const {mark:_,...doc}=pack(strong());doc.frames[1].raw[1]=7;assert.throws(()=>restore({...doc,mark:mark(doc)}),/real exposure replay/);});
test('archive / source card edit after a distinguishing shot is caught',()=>{const {mark:_,...doc}=pack(weak());doc.card='slate';assert.throws(()=>restore({...doc,mark:mark(doc)}),/real exposure replay/);});
test('archive / CSV records real coordinates including real zero counts',()=>{const output=csv(weak()).trim().split('\n');assert.equal(output.length,17);assert.equal(output[10],'amber,8,2,1,0,0');});
test('archive / integrity requires a matching schema and shot list',()=>{assert.throws(()=>restore({...pack(weak()),version:'Dye Scan/3'}),/archive is invalid/);});
