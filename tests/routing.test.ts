import test from 'node:test';
import assert from 'node:assert/strict';
import {route,simplify,polylinePath,linkObstacles,type Box,type Point} from '../src/diagram/routing';
import {example} from '../src/domain/example';
import {defaultFilters} from '../src/domain/model';
import {diagramSvg} from '../src/export';

const crosses=(a:Point,b:Point,box:Box)=>a.y===b.y
  ?a.y>box.y&&a.y<box.y+box.height&&Math.max(a.x,b.x)>box.x&&Math.min(a.x,b.x)<box.x+box.width
  :a.x>box.x&&a.x<box.x+box.width&&Math.max(a.y,b.y)>box.y&&Math.min(a.y,b.y)<box.y+box.height;
const segments=(p:Point[])=>p.slice(1).map((b,i)=>[p[i],b] as const);

test('a link without obstacles is a straight line',()=>{
 assert.deepEqual(route({x:0,y:0},'right',{x:200,y:0},'left',[]),[{x:0,y:0},{x:200,y:0}]);
});

test('links go around obstacles with axis-aligned segments',()=>{
 const wall={x:80,y:-60,width:40,height:120},other={x:140,y:30,width:30,height:30};
 const p=route({x:0,y:0},'right',{x:220,y:0},'left',[wall,other]);
 assert.deepEqual(p[0],{x:0,y:0});assert.deepEqual(p[p.length-1],{x:220,y:0});
 for(const [a,b] of segments(p)){
  assert.ok(a.x===b.x||a.y===b.y,'axis-aligned');
  assert.ok(!crosses(a,b,wall)&&!crosses(a,b,other),'off the obstacles');
 }
 assert.ok(p[1].x>0&&p[1].y===0,'leaves through the start side');
});

test('a link enters the target from its side',()=>{
 const p=route({x:0,y:0},'right',{x:100,y:200},'top',[]);
 const [a,b]=segments(p).at(-1)!;
 assert.equal(a.x,b.x);assert.ok(a.y<b.y);
});

test('simplify drops repeated and collinear points; labels sit on the longest segment',()=>{
 assert.deepEqual(simplify([{x:0,y:0},{x:0,y:0},{x:10,y:0},{x:30,y:0},{x:30,y:5}]),[{x:0,y:0},{x:30,y:0},{x:30,y:5}]);
 const {path,x,y}=polylinePath([{x:0,y:0},{x:100,y:0},{x:100,y:20}]);
 assert.match(path,/^M 0,0 L .* Q 100,0 .* L 100,20$/);assert.deepEqual([x,y],[50,0]);
});

test('obstacles exclude the endpoints and their ancestors, not their children',()=>{
 const items=[{id:'ns1'},{id:'a',parentId:'ns1'},{id:'ns2'},{id:'b',parentId:'ns2'},{id:'c',parentId:'ns2'},{id:'ns3'},{id:'d',parentId:'ns3'}];
 const ids=linkObstacles(items,i=>({x:0,y:0,width:1,height:1,id:i.id}) as Box&{id:string},'a','ns2').map(b=>(b as Box&{id:string}).id);
 assert.deepEqual(ids,['b','c','ns3','d']);
});

test('SVG export routes links instead of drawing curves',()=>{
 const svg=diagramSvg(example,defaultFilters);
 const paths=[...svg.matchAll(/<path d="(M [^"]+)" stroke=/g)].map(m=>m[1]);
 assert.ok(paths.length>0);assert.ok(paths.every(d=>!d.includes(' C ')));
});
