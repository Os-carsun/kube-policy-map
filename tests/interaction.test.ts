import test from 'node:test';
import assert from 'node:assert/strict';
import {example} from '../src/domain/example';
import {toNodes} from '../src/diagram/mapper';
import {applyMeasurements,carryMeasurements} from '../src/diagram/interaction';

test('measurements are kept on the reported nodes only',()=>{
 const nodes=toNodes(structuredClone(example));
 const measured=applyMeasurements(nodes,[{id:'c1',type:'dimensions',dimensions:{width:243,height:88}}]);
 assert.deepEqual(measured.find(n=>n.id==='c1')?.measured,{width:243,height:88});
 assert.equal(measured.find(n=>n.id==='c2'),nodes.find(n=>n.id==='c2'));
 assert.equal(applyMeasurements(measured,[{id:'c1',type:'dimensions',dimensions:{width:243,height:88}}]),measured,'same size: no update');
 assert.equal(applyMeasurements(nodes,[{id:'c1',type:'position',position:{x:0,y:0}}]),nodes,'positions are ignored');
});

test('rebuilt nodes keep measurements while their size is unchanged',()=>{
 const d=structuredClone(example);
 const before=applyMeasurements(toNodes(d),[{id:'c1',type:'dimensions',dimensions:{width:243,height:88}}]);
 assert.deepEqual(carryMeasurements(toNodes(d),before).find(n=>n.id==='c1')?.measured,{width:243,height:88});
 d.layout.c1={...d.layout.c1,width:d.layout.c1.width+40};
 assert.equal(carryMeasurements(toNodes(d),before).find(n=>n.id==='c1')?.measured,undefined,'a new size is measured again');
});
