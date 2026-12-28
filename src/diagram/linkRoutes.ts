import { MarkerType, type Edge } from '@xyflow/react';
import { isGroup, isEndpoint } from '../domain/resources';
import { absoluteBounds, ancestors } from '../domain/rules';
import type { Diagram, Filters } from '../domain/model';
import type { Direction } from '../domain/policies';
import { visibleLinks, focusLinks, policyGates, gateSides, gateAllows, gateDenies, gateGeometry, gateOffsetY, gateHandle, defaultSide, linkSelected, type Link, type PolicyGates, type GateSides } from './mapper';
import type { Resource } from '../domain/resources';
import { routeAll, routeGeometry, type Box, type Endpoint, type Obstacle, type Point, type Route, type Side } from './routing';

const titleHeight=46;
const sides:Side[]=['right','bottom','left','top'];
const sourceHandle:Record<Side,string>={right:'out',left:'out-left',top:'out-top',bottom:'out-bottom'};
const targetHandle:Record<Side,string>={left:'in',right:'in-right',top:'in-top',bottom:'in-bottom'};

interface RouteNode {id:string;parentId?:string;box:Box;group:boolean;gates:PolicyGates;sides:GateSides;titles:Box[]}
export interface RoutedLink {link:Link;route:Route;sourceHandle:string;targetHandle:string;labelAt:Point}

const gateSide=(n:RouteNode,dir:Direction)=>n.sides[dir]??defaultSide(dir);
function gateBox(n:RouteNode,dir:Direction):Box{
  const y=n.box.y+gateOffsetY(n.box.height,dir,n.group)-gateGeometry.height/2;
  return {x:gateSide(n,dir)==='left'?n.box.x-gateGeometry.width:n.box.x+n.box.width,y,width:gateGeometry.width,height:gateGeometry.height};
}
const gates=(n:RouteNode)=>(['ingress','egress'] as const).filter(dir=>gateAllows(n.gates,dir)).map(dir=>gateBox(n,dir));
function sidePoint(b:Box,side:Side):Point{
  return side==='left'?{x:b.x,y:b.y+b.height/2}:side==='right'?{x:b.x+b.width,y:b.y+b.height/2}:side==='top'?{x:b.x+b.width/2,y:b.y}:{x:b.x+b.width/2,y:b.y+b.height};
}
function gateEndpoint(n:RouteNode,dir:Direction):Endpoint{
  const b=gateBox(n,dir),side=gateSide(n,dir);
  return {point:{x:side==='left'?b.x:b.x+b.width,y:b.y+b.height/2},side};
}
// The parts of a group's title row that hold content: the kind, name and labels on the left, deny badges on the right.
// The rest of the row stays free, so links can pass between a group's title and its children.
function titleBoxes(r:Resource,box:Box,denies:number):Box[]{
  const height=Math.min(titleHeight,box.height);
  const text=58+Math.max(r.name.length*7.4,r.kind.length*5,(r.labels??'').length*5.2);
  const badges=denies?62:0;
  if(text+badges>=box.width-24)return [{...box,height}];
  return [{x:box.x,y:box.y,width:text,height},...(badges?[{x:box.x+box.width-badges,y:box.y,width:badges,height}]:[])];
}
const union=(boxes:Box[]):Box=>{
  const x=Math.min(...boxes.map(b=>b.x)),y=Math.min(...boxes.map(b=>b.y));
  return {x,y,width:Math.max(...boxes.map(b=>b.x+b.width))-x,height:Math.max(...boxes.map(b=>b.y+b.height))-y};
};

/** Obstacles for one link. Other resources keep a wide margin. The endpoints and their gates are tight obstacles, so
 * links attach at the edge without crossing them. Groups around an endpoint only block their title and gates. */
function obstacles(nodes:Map<string,RouteNode>,source:string,target:string):Obstacle[]{
  const chain=(id:string)=>{const ids:string[]=[];let n=nodes.get(id);while(n&&!ids.includes(n.id)){ids.push(n.id);n=n.parentId?nodes.get(n.parentId):undefined;}return ids;};
  const sourceChain=chain(source),targetChain=chain(target);
  const containers=new Set([...sourceChain.slice(1),...targetChain.slice(1)]);
  if(targetChain.includes(source))containers.add(source);
  if(sourceChain.includes(target))containers.add(target);
  const {margin,tight}=routeGeometry,out:Obstacle[]=[];
  for(const n of nodes.values()){
    if(containers.has(n.id)){
      out.push(...n.titles.map(b=>({...b,margin:tight})),...gates(n).map(b=>({...b,margin:tight})));
    }else if(n.id===source||n.id===target){
      out.push({...n.box,margin:tight},...gates(n).map(b=>({...b,margin:tight})));
    }else out.push({...union([n.box,...gates(n)]),margin});
  }
  return out;
}

/** Route the visible links of a diagram, optionally focused on a selected resource. */
export function routeLinks(d:Diagram,f:Filters,selected?:string):RoutedLink[]{
  const visible=visibleLinks(d,f),gateMap=policyGates(d,f),sideMap=gateSides(d,f,visible);
  const nodes=new Map<string,RouteNode>(d.resources.map(r=>{
    const box=absoluteBounds(d,r.id),gates=gateMap.get(r.id)??{};
    return [r.id,{id:r.id,parentId:r.parentId,box,group:isGroup(r.kind),gates,sides:sideMap.get(r.id)??{},titles:titleBoxes(r,box,gateDenies(gates).length)}];
  }));
  const links=focusLinks(d,visible,selected).filter(l=>nodes.has(l.source)&&nodes.has(l.target));
  const ends=(l:Link,role:'source'|'target'):Endpoint[]=>{
    const n=nodes.get(role==='source'?l.source:l.target)!;
    if(role==='source'&&(l.category==='egress'||l.category==='pair'))return [gateEndpoint(n,'egress')];
    if(role==='target'&&(l.category==='ingress'||l.category==='pair'))return [gateEndpoint(n,'ingress')];
    return sides.map(side=>({point:sidePoint(n.box,side),side}));
  };
  const routes=routeAll(links.map(l=>({id:l.id,starts:ends(l,'source'),ends:ends(l,'target'),obstacles:obstacles(nodes,l.source,l.target)})));
  // Labels must not cover resources, group titles, gates or other labels.
  const taken:Taken[]=[...nodes.values()].flatMap(n=>[...(n.group?n.titles:[n.box]).map(b=>({...b,weight:labelWeights.resource})),...gates(n).map(g=>({...g,weight:labelWeights.gate}))]);
  return links.map(l=>{
    const route=routes.get(l.id)!;
    const gateOut=l.category==='egress'||l.category==='pair',gateIn=l.category==='ingress'||l.category==='pair';
    const labelAt=placeLabel(route.points,l.label,taken);
    return {link:l,route,labelAt,sourceHandle:gateOut?gateHandle('egress'):sourceHandle[route.start.side],targetHandle:gateIn?gateHandle('ingress'):targetHandle[route.end.side]};
  });
}

// Matches the .edge-label style: 10px bold text, 6px padding, at most 260px wide.
export const labelSize=(text:string)=>({width:Math.min(260,text.length*6.2+14),height:18});
export interface Taken extends Box {weight:number}
export const labelWeights={gate:20,resource:4,label:3};
const overlapArea=(a:Box,b:Box)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
/** Put the label where it covers the least: a free spot if there is one, else the smallest weighted overlap, where
 * gates weigh most. Spots lie on the link or just beside it; long horizontal segments come first. Reserves the spot. */
export function placeLabel(points:Point[],text:string,taken:Taken[]):Point{
  const {width,height}=labelSize(text),candidates:{p:Point;score:number}[]=[];
  for(let k=1;k<points.length;k++){
    const a=points[k-1],b=points[k],len=Math.abs(b.x-a.x)+Math.abs(b.y-a.y),horizontal=a.y===b.y;
    if(len<12)continue;
    const beside=horizontal?[0,-1,1,-2,2,-3,3].map(k=>[0,k*(height/2+5)]):[[0,0],[width/2+3,0],[-(width/2+3),0]];
    for(const t of [.5,.35,.65,.2,.8,.1,.9])for(const [n,[dx,dy]] of beside.entries())
      candidates.push({p:{x:a.x+(b.x-a.x)*t+dx,y:a.y+(b.y-a.y)*t+dy},score:len*(horizontal?3:1)*(1-Math.abs(t-.5))*(n?.7:1)});
  }
  if(!candidates.length)candidates.push({p:points[Math.floor(points.length/2)],score:0});
  const box=(p:Point)=>({x:p.x-width/2,y:p.y-height/2,width,height});
  const cost=(p:Point)=>taken.reduce((sum,t)=>sum+overlapArea(box(p),t)*t.weight,0);
  let best=candidates[0],bestCost=Infinity;
  for(const c of candidates.sort((x,y)=>y.score-x.score)){
    const v=cost(c.p);
    if(v<bestCost){best=c;bestCost=v;if(v===0)break;}
  }
  taken.push({...box(best.p),weight:labelWeights.label});
  return best.p;
}

/** Resources to mark for the selected link: both ends (and the narrower ends of a combined link) as 'endpoint', plus
 * every endpoint-kind descendant of a group end as 'covered' — what a namespace-wide rule actually lets through. */
export function highlightedResources(d:Diagram,links:Link[],selected?:string):Map<string,'endpoint'|'covered'>{
  const marks=new Map<string,'endpoint'|'covered'>();
  const matching=links.filter(l=>linkSelected(l,selected));
  for(const l of matching){
    marks.set(l.source,'endpoint');marks.set(l.target,'endpoint');
    if(l.via){marks.set(l.via.source,'endpoint');marks.set(l.via.target,'endpoint');}
  }
  for(const l of matching){
    const ends=l.via?[l.via.source,l.via.target]:[l.source,l.target];
    for(const end of ends){
      const r=d.resources.find(r=>r.id===end);
      if(!r||!isGroup(r.kind))continue;
      for(const desc of d.resources)
        if(isEndpoint(desc)&&!marks.has(desc.id)&&ancestors(d.resources,desc.id).some(a=>a.id===end))marks.set(desc.id,'covered');
    }
  }
  return marks;
}

/** React Flow edges for routed links. With a link selected, the other links fade. */
export function routedEdges(routed:RoutedLink[],selected?:string,onSelect?:(id:string)=>void):Edge[]{
  const focused=routed.some(r=>linkSelected(r.link,selected));
  return routed.map(({link:l,route,sourceHandle,targetHandle,labelAt})=>{
    const on=linkSelected(l,selected),dimmed=focused&&!on;
    return {
      id:l.id,source:l.source,target:l.target,type:'policy',sourceHandle,targetHandle,selected:on,
      markerEnd:{type:MarkerType.ArrowClosed,color:l.color,width:16,height:16},
      style:{stroke:l.color,strokeWidth:on?3:1.7,strokeDasharray:l.inherited?'2 5':l.dash,opacity:dimmed?.2:l.inherited?.6:1},
      data:{...l,route:route.points,labelAt,dimmed,onSelect},zIndex:on?30:20,
    };
  });
}
