import test from 'node:test';
import assert from 'node:assert/strict';
import {example} from '../src/domain/example';
import {toNodes} from '../src/diagram/mapper';
import {applyLayoutChanges,updateLayoutNodes,type LayoutInteraction} from '../src/diagram/interaction';

const initial=():LayoutInteraction=>({diagram:structuredClone(example),active:new Set()});

test('drag updates the canvas draft and preserves unrelated node identity',()=>{
 const start=initial(),nodes=toNodes(start.diagram);
 const moving=applyLayoutChanges(start,[{id:'c1',type:'position',position:{x:25,y:52},dragging:true}]);
 assert.equal(moving.active.size,1);
 assert.equal(start.diagram.layout.c1.x,18);
 assert.equal(moving.diagram.layout.c1.x,25);
 const updated=updateLayoutNodes(nodes,moving);
 assert.equal(updated.find(n=>n.id==='c2'),nodes.find(n=>n.id==='c2'));
 assert.equal(updated.find(n=>n.id==='c1')?.dragging,true);
 const end=applyLayoutChanges(moving,[{id:'c1',type:'position',dragging:false}]);
 assert.equal(end.active.size,0);
 assert.equal(updateLayoutNodes(updated,end).find(n=>n.id==='c1')?.dragging,false);
});

test('resize stays active until the final dimensions event',()=>{
 const start=initial();
 const moving=applyLayoutChanges(start,[{id:'pod1',type:'position',position:{x:20,y:95}},{id:'pod1',type:'dimensions',dimensions:{width:350,height:200},resizing:true}]);
 assert.equal(moving.active.size,1);
 assert.equal(moving.diagram.layout.pod1.width,350);
 assert.ok(moving.diagram.layout.ns1.width>=390);
 const end=applyLayoutChanges(moving,[{id:'pod1',type:'dimensions',dimensions:{width:350,height:200},resizing:false}]);
 assert.equal(end.active.size,0);
 assert.equal(end.diagram.layout,moving.diagram.layout);
});

test('measurement events and unchanged positions do not replace the layout',()=>{
 const start=initial();
 assert.equal(applyLayoutChanges(start,[{id:'c1',type:'dimensions',dimensions:{width:243,height:88}}]),start);
 assert.equal(applyLayoutChanges(start,[{id:'c1',type:'position',position:{x:18,y:48}}]).diagram.layout.c1.y,48);
 const same=applyLayoutChanges(start,[{id:'c1',type:'position',position:{x:18,y:48}}]);
 assert.equal(applyLayoutChanges(same,[{id:'c1',type:'position',position:{x:18,y:48}}]),same);
});
