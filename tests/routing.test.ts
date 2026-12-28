import test from 'node:test';
import assert from 'node:assert/strict';
import {route,routeAll,simplify,attachEnds,polylinePath,type Box,type Point} from '../src/diagram/routing';
import {routeLinks,routedEdges,highlightedResources,placeLabel,labelSize} from '../src/diagram/linkRoutes';
import {gateGeometry,gateOffsetY,gateSides,policyGates,gateAllows,defaultSide,visibleLinks} from '../src/diagram/mapper';
import {example} from '../src/domain/example';
import {defaultFilters} from '../src/domain/model';
import {absoluteBounds,ancestors} from '../src/domain/rules';
import {isGroup} from '../src/domain/resources';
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
});

test('a link picks the attachment side that faces its target',()=>{
 const box={x:0,y:0,width:100,height:60};
 const sides=(['left','right','top','bottom'] as const).map(side=>({side,point:side==='left'?{x:0,y:30}:side==='right'?{x:100,y:30}:side==='top'?{x:50,y:0}:{x:50,y:60}}));
 const r=routeAll([{id:'l',starts:sides,ends:[{point:{x:400,y:30},side:'left'}],obstacles:[{...box,margin:4}]}]).get('l')!;
 assert.equal(r.start.side,'right');assert.equal(r.points.length,2);
});

test('a later link avoids running along an earlier one',()=>{
 const reqs=['a','b'].map(id=>({id,starts:[{point:{x:0,y:0},side:'right' as const}],ends:[{point:{x:300,y:0},side:'left' as const}],obstacles:[{x:120,y:-40,width:40,height:80,margin:14}]}));
 const r=routeAll(reqs),a=r.get('a')!.points,b=r.get('b')!.points;
 const inner=(p:Point[])=>segments(p).slice(1,-1);
 for(const [p,q] of inner(a))for(const [s,t] of inner(b)){
  const shared=p.y===q.y&&s.y===t.y&&p.y===s.y&&Math.min(Math.max(p.x,q.x),Math.max(s.x,t.x))>Math.max(Math.min(p.x,q.x),Math.min(s.x,t.x))
   ||p.x===q.x&&s.x===t.x&&p.x===s.x&&Math.min(Math.max(p.y,q.y),Math.max(s.y,t.y))>Math.max(Math.min(p.y,q.y),Math.min(s.y,t.y));
  assert.ok(!shared,'no shared segment between the two links');
 }
});

test('route ends follow the rendered handles and stay axis-aligned',()=>{
 const p=attachEnds([{x:0,y:0},{x:18,y:0},{x:18,y:50},{x:40,y:50}],{x:-4,y:0},{x:44,y:50});
 assert.deepEqual(p,[{x:-4,y:0},{x:18,y:0},{x:18,y:50},{x:44,y:50}]);
 for(const [a,b] of segments(p))assert.ok(a.x===b.x||a.y===b.y);
});

test('simplify drops repeated and collinear points; labels prefer horizontal segments',()=>{
 assert.deepEqual(simplify([{x:0,y:0},{x:0,y:0},{x:10,y:0},{x:30,y:0},{x:30,y:5}]),[{x:0,y:0},{x:30,y:0},{x:30,y:5}]);
 const {path,x,y}=polylinePath([{x:0,y:0},{x:60,y:0},{x:60,y:120}]);
 assert.match(path,/^M 0,0 L .* Q 60,0 .* L 60,120$/);assert.deepEqual([x,y],[30,0]);
});

test('diagram links stay off unrelated resources and off every gate',()=>{
 const d=structuredClone(example),f=defaultFilters,gates=policyGates(d,f),sides=gateSides(d,f,visibleLinks(d,f));
 const gateBoxes=d.resources.flatMap(r=>(['ingress','egress'] as const).filter(dir=>gateAllows(gates.get(r.id)??{},dir)).map(dir=>{
  const b=absoluteBounds(d,r.id),left=(sides.get(r.id)?.[dir]??defaultSide(dir))==='left';
  return {x:left?b.x-gateGeometry.width:b.x+b.width,y:b.y+gateOffsetY(b.height,dir,isGroup(r.kind))-gateGeometry.height/2,width:gateGeometry.width,height:gateGeometry.height};
 }));
 for(const {link,route:r} of routeLinks(d,f)){
  const related=new Set([...ancestors(d.resources,link.source),...ancestors(d.resources,link.target)].map(r=>r.id));
  for(const [a,b] of segments(r.points)){
   assert.ok(a.x===b.x||a.y===b.y,link.id+' is axis-aligned');
   for(const res of d.resources)if(!related.has(res.id))assert.ok(!crosses(a,b,absoluteBounds(d,res.id)),`${link.id} crosses ${res.id}`);
   for(const g of gateBoxes)assert.ok(!crosses(a,b,g),`${link.id} covers a gate`);
  }
 }
});

test('SVG export draws routed links instead of curves',()=>{
 const svg=diagramSvg(example,defaultFilters);
 const paths=[...svg.matchAll(/<path d="(M [^"]+)" stroke=/g)].map(m=>m[1]);
 assert.ok(paths.length>0);assert.ok(paths.every(d=>!d.includes(' C ')));
});

test('labels avoid resources, gates and each other',()=>{
 const taken=[{x:40,y:-20,width:60,height:40,weight:4}];
 const at=placeLabel([{x:0,y:0},{x:300,y:0}],'TCP 443',taken);
 const w=labelSize('TCP 443').width;
 assert.ok(at.x-w/2>=100||at.x+w/2<=40,'off the box');
 const again=placeLabel([{x:0,y:0},{x:300,y:0}],'TCP 443',taken),h=labelSize('TCP 443').height;
 assert.ok(Math.abs(again.x-at.x)>=w||Math.abs(again.y-at.y)>=h,'off the first label');
});

test('selecting a link highlights its resources and fades the other links',()=>{
 const d=structuredClone(example);
 d.policies.find(p=>p.id==='p1')!.subjectSelector={kind:'Namespace',labels:'team=backend',scopeId:'cluster'};
 const routed=routeLinks(d,defaultFilters),links=routed.map(r=>r.link);
 const pair=links.find(l=>l.pairedPolicyId==='p1')!;
 const marks=highlightedResources(d,links,'p1');
 const endpoints=[...marks].filter(([,v])=>v==='endpoint').map(([id])=>id);
 assert.deepEqual(endpoints.sort(),[pair.source,pair.target,pair.via!.target].sort());
 const edges=routedEdges(routed,'p1');
 assert.ok(edges.find(e=>e.id===pair.id)!.style!.opacity===1);
 assert.ok(edges.filter(e=>e.id!==pair.id).every(e=>e.style!.opacity===.2));
 assert.ok(routedEdges(routed).every(e=>e.style!.opacity===1),'nothing fades without a selection');
 assert.equal(highlightedResources(d,links,'pod1').size,0,'a resource selection highlights nothing');
});

test('a combined link with via covers nothing beyond its via Pods',()=>{
 // p1's subject is a Namespace, so the combined link's target is ns2, but its via ends (the narrower rules) are Pods.
 const d=structuredClone(example);
 d.policies.find(p=>p.id==='p1')!.subjectSelector={kind:'Namespace',labels:'team=backend',scopeId:'cluster'};
 const routed=routeLinks(d,defaultFilters),links=routed.map(r=>r.link);
 const pair=links.find(l=>l.pairedPolicyId==='p1')!;
 assert.equal(pair.target,'ns2','the combined link still points at the namespace');
 const marks=highlightedResources(d,links,'p1');
 const covered=[...marks].filter(([,v])=>v==='covered').map(([id])=>id);
 // Only the containers inside the via Pods (pod1, pod2) are covered; ns2's other children (s1, pod3) are not.
 assert.deepEqual(covered.sort(),['c1','c2']);
});

test('a namespace-wide rule covers its Pods and other endpoints; a Pod-to-Pod link covers nothing',()=>{
 const d=structuredClone(example);
 d.policies.find(p=>p.id==='p3')!.subjectSelector={kind:'Namespace',labels:'team=backend',scopeId:'cluster'};
 const routed=routeLinks(d,defaultFilters),links=routed.map(r=>r.link);
 const nsLink=links.find(l=>l.policyId==='p3')!;
 assert.equal(nsLink.target,'ns2');assert.equal(nsLink.via,undefined);
 const marks=highlightedResources(d,links,'p3');
 assert.equal(marks.get('ns2'),'endpoint');assert.equal(marks.get('pod4'),'endpoint');
 const covered=[...marks].filter(([,v])=>v==='covered').map(([id])=>id);
 assert.deepEqual(covered.sort(),['c2','pod2','s1']);

 d.connections.push({id:'pod-link',source:'pod3',target:'pod4',kind:'TCP'});
 const routed2=routeLinks(d,defaultFilters),links2=routed2.map(r=>r.link);
 const podMarks=highlightedResources(d,links2,'pod-link');
 assert.equal(podMarks.get('pod3'),'endpoint');assert.equal(podMarks.get('pod4'),'endpoint');
 assert.equal([...podMarks.values()].filter(v=>v==='covered').length,0,'a Pod-to-Pod link covers nothing');
});
