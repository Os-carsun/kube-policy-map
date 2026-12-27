import { MarkerType, Position, type Node, type Edge } from '@xyflow/react';
import { isGroup, type Resource, isEndpoint } from '../domain/resources';
import { ancestors, namespaceOf, absoluteBounds } from '../domain/rules';
import { connectionLabel } from '../domain/connections';
import { policyEndpoints, policyCriteria, policyMatches, type Direction, type Policy } from '../domain/policies';
import { defaultFilters, type Diagram, type Filters } from '../domain/model';
export type ResourceNodeData = {resource: Resource; denies:string[]; gates:PolicyGates; sides:GateSides; group:boolean; endpoint:boolean};
export type ResourceNode = Node<ResourceNodeData,'resource'>;
export type LinkCategory = 'traffic'|'ingress'|'egress'|'pair';
export type Link = {id:string;policyId?:string;pairedPolicyId?:string;source:string;target:string;via?:{source:string;target:string};label:string;color:string;dash?:string;category:LinkCategory;offset:number};
export const colors = {traffic:'#4673cb',ingress:'#168963',egress:'#ae6b24',pair:'#7a5aa6'};
export const gateGeometry = {width:54,height:20,position:{ingress:.75,egress:.88},groupTop:{ingress:64,egress:90}};
// Groups keep their gates under the title, so tall groups do not push them to the bottom.
export const gateOffsetY=(height:number,dir:Direction,group:boolean)=>group?Math.min(gateGeometry.groupTop[dir],height*gateGeometry.position[dir]):height*gateGeometry.position[dir];
export type PolicyGates = Partial<Record<Direction,Policy[]>>;
export type GateSide = 'left'|'right';
export type GateSides = Partial<Record<Direction,GateSide>>;
export function policyGates(d:Diagram,f:Filters):Map<string,PolicyGates>{
 const result=new Map<string,PolicyGates>();
 for(const p of d.policies)if(f[p.direction])for(const r of policyMatches(d.resources,p,'subject')){
  const gates=result.get(r.id)??{};
  (gates[p.direction]??=[]).push(p);
  result.set(r.id,gates);
 }
 return result;
}
export const gateAllows=(gates:PolicyGates,dir:Direction)=>!!gates[dir]?.some(p=>p.action==='allow');
export const gateDenies=(gates:PolicyGates)=>(['ingress','egress'] as const).filter(dir=>gates[dir]?.some(p=>p.action==='default-deny'));
export const gateHandle=(dir:Direction)=>'policy-'+dir;
export const defaultSide=(dir:Direction):GateSide=>dir==='ingress'?'left':'right';
export const sidePosition=(side:GateSide)=>side==='left'?Position.Left:Position.Right;
// An egress rule and the ingress rule that admit the same traffic describe one path: draw it once, from the
// Egress block to the Ingress block. The rules may select the same traffic at different levels (a namespace on one
// side, a pod inside it on the other); the label then names the narrower endpoints.
function pairLinks(d:Diagram,links:Omit<Link,'offset'>[]):Omit<Link,'offset'>[]{
  const within=(id:string,root:string)=>ancestors(d.resources,id).some(r=>r.id===root);
  const nested=(a:string,b:string)=>within(a,b)||within(b,a);
  const narrower=(a:string,b:string)=>within(a,b)?a:b;
  const name=(id:string)=>d.resources.find(r=>r.id===id)?.name??id;
  const partner=new Map<Omit<Link,'offset'>,Omit<Link,'offset'>>(),used=new Set<Omit<Link,'offset'>>();
  for(const e of links)if(e.category==='egress'){
    const i=links.find(i=>i.category==='ingress'&&!used.has(i)&&i.label===e.label&&nested(i.source,e.source)&&nested(e.target,i.target));
    if(i){partner.set(e,i);used.add(i);}
  }
  return links.filter(l=>!used.has(l)).map(l=>{
    const i=partner.get(l);
    if(!i)return l;
    const via={source:narrower(i.source,l.source),target:narrower(l.target,i.target)};
    const exact=via.source===l.source&&via.target===i.target;
    return {...l,id:'pair:'+[l.id,i.id].map(encodeURIComponent).join(':'),pairedPolicyId:i.policyId,category:'pair',color:colors.pair,dash:undefined,
      target:i.target,via:exact?undefined:via,label:exact?l.label:`${l.label} · ${name(via.source)} → ${name(via.target)}`};
  });
}
export function visibleLinks(d:Diagram,f:Filters):Link[] {
  const links:Omit<Link,'offset'>[]=[];
  if(f.traffic) for(const c of d.connections)links.push({id:c.id,source:c.source,target:c.target,label:connectionLabel(c),color:colors.traffic,category:'traffic',dash:c.kind==='Routing'?'4 5':undefined});
  for(const p of d.policies)if(p.action==='allow'&&f[p.direction])for(const pair of policyEndpoints(d.resources,p))links.push({id:p.subjectSelector||p.peerSelector?'policy-match:'+ [p.id,pair.source,pair.target].map(encodeURIComponent).join(':'):p.id,policyId:p.id,...pair,label:policyCriteria(p),color:colors[p.direction],category:p.direction,dash:p.direction==='egress'?'7 4':undefined});
  const filtered=pairLinks(d,links).filter(l=>f.intra||!namespaceOf(d,l.source)||namespaceOf(d,l.source)!==namespaceOf(d,l.target));
  const buckets=new Map<string,typeof filtered>();
  for(const l of filtered){const key=[l.source,l.target].sort().join('|');buckets.set(key,[...(buckets.get(key)??[]),l]);}
  return filtered.map(l=>{const b=buckets.get([l.source,l.target].sort().join('|'))!;return {...l,offset:(b.indexOf(l)-(b.length-1)/2)*42*(l.source<l.target?1:-1)}});
}
// Put each gate on the side where most of its peers are, so links do not loop around the subject.
export function gateSides(d:Diagram,f:Filters,links=visibleLinks(d,f)):Map<string,GateSides>{
  const votes=new Map<string,Record<Direction,number>>();
  const vote=(id:string,dir:Direction,peer:string)=>{
    const a=absoluteBounds(d,id),b=absoluteBounds(d,peer),v=votes.get(id)??{ingress:0,egress:0};
    v[dir]+=Math.sign(b.x+b.width/2-a.x-a.width/2);votes.set(id,v);
  };
  for(const l of links){
    if(l.category==='ingress'||l.category==='pair')vote(l.target,'ingress',l.source);
    if(l.category==='egress'||l.category==='pair')vote(l.source,'egress',l.target);
  }
  return new Map([...votes].map(([id,v])=>[id,{ingress:v.ingress>0?'right':'left',egress:v.egress<0?'left':'right'}]));
}
export function withGateData(nodes:ResourceNode[],d:Diagram,f:Filters):ResourceNode[]{
  const gates=policyGates(d,f),sides=gateSides(d,f);
  return nodes.map(n=>({...n,data:{...n.data,gates:gates.get(n.id)??{},denies:gateDenies(gates.get(n.id)??{}),sides:sides.get(n.id)??{}}}));
}
export function toNodes(d:Diagram,selected?:string,filters:Filters=defaultFilters):ResourceNode[]{
  const nodes:ResourceNode[]=[...d.resources].sort((a,b)=>ancestors(d.resources,a.id).length-ancestors(d.resources,b.id).length).map(r=>({
    id:r.id,type:'resource',position:{x:d.layout[r.id].x,y:d.layout[r.id].y},parentId:r.parentId,
    style:{width:d.layout[r.id].width,height:d.layout[r.id].height},selected:r.id===selected,
    data:{resource:r,group:isGroup(r.kind),endpoint:isEndpoint(r)||r.kind==='Namespace',denies:[],gates:{},sides:{}},
    dragHandle:isGroup(r.kind)?'.resource-title':undefined,
    zIndex:isGroup(r.kind)?ancestors(d.resources,r.id).length:10,
  }));
  return withGateData(nodes,d,filters);
}
export function linkHandles(d:Diagram, l:Link){
 const a=absoluteBounds(d,l.source), b=absoluteBounds(d,l.target);
 const dx=b.x+b.width/2-a.x-a.width/2,dy=b.y+b.height/2-a.y-a.height/2;
 const normal=Math.abs(dx)<Math.max(a.width,b.width)*.55&&Math.abs(dy)>30
   ?dy>0?{sourceHandle:'out-bottom',targetHandle:'in-top'}:{sourceHandle:'out-top',targetHandle:'in-bottom'}
   :dx<0?{sourceHandle:'out-left',targetHandle:'in-right'}:{sourceHandle:'out',targetHandle:'in'};
 if(l.category==='pair')return {sourceHandle:gateHandle('egress'),targetHandle:gateHandle('ingress')};
 if(l.category==='ingress')return {...normal,targetHandle:gateHandle('ingress')};
 if(l.category==='egress')return {...normal,sourceHandle:gateHandle('egress')};
 return normal;
}
export const linkSelected=(l:Link,selected?:string)=>!!selected&&(l.policyId??l.id)===selected||!!selected&&l.pairedPolicyId===selected;
// With a resource selected, keep only links that start or end at it or at one of its descendants.
export function focusLinks(d:Diagram,links:Link[],selected?:string):Link[]{
  if(!selected||!d.resources.some(r=>r.id===selected))return links;
  const inFocus=(id:string)=>ancestors(d.resources,id).some(r=>r.id===selected);
  return links.filter(l=>inFocus(l.source)||inFocus(l.target)||!!l.via&&(inFocus(l.via.source)||inFocus(l.via.target)));
}
export function toEdges(d:Diagram,f:Filters,selected?:string):Edge[]{
 return focusLinks(d,visibleLinks(d,f),selected).map(l=>({id:l.id,source:l.source,target:l.target,type:'policy',...linkHandles(d,l),selected:linkSelected(l,selected),
 markerEnd:{type:MarkerType.ArrowClosed,color:l.color,width:16,height:16},style:{stroke:l.color,strokeWidth:linkSelected(l,selected)?3:1.7,strokeDasharray:l.dash},
 data:l,zIndex:20}));
}
