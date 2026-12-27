import { MarkerType, type Node, type Edge } from '@xyflow/react';
import { isGroup, type Resource, isEndpoint } from '../domain/resources';
import { ancestors, namespaceOf, absoluteBounds } from '../domain/rules';
import { connectionLabel } from '../domain/connections';
import { policyEndpoints, policyCriteria, policyMatches, type Direction, type Policy } from '../domain/policies';
import { defaultFilters, type Diagram, type Filters } from '../domain/model';
export type ResourceNodeData = {resource: Resource; denies:string[]; gates:PolicyGates; group:boolean; endpoint:boolean};
export type ResourceNode = Node<ResourceNodeData,'resource'>;
export type Link = {id:string;policyId?:string;source:string;target:string;label:string;color:string;dash?:string;category:'traffic'|'ingress'|'egress';offset:number};
export const colors = {traffic:'#4673cb',ingress:'#168963',egress:'#ae6b24'};
export const gateGeometry = {width:54,height:20,position:{ingress:.75,egress:.88}};
export type PolicyGates = Partial<Record<Direction,Policy[]>>;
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
export function visibleLinks(d:Diagram,f:Filters):Link[] {
  const links:Omit<Link,'offset'>[]=[];
  if(f.traffic) for(const c of d.connections)links.push({id:c.id,source:c.source,target:c.target,label:connectionLabel(c),color:colors.traffic,category:'traffic',dash:c.kind==='Routing'?'4 5':undefined});
  for(const p of d.policies)if(p.action==='allow'&&f[p.direction])for(const pair of policyEndpoints(d.resources,p))links.push({id:p.subjectSelector||p.peerSelector?'policy-match:'+ [p.id,pair.source,pair.target].map(encodeURIComponent).join(':'):p.id,policyId:p.id,...pair,label:policyCriteria(p),color:colors[p.direction],category:p.direction,dash:p.direction==='egress'?'7 4':undefined});
  const filtered=links.filter(l=>f.intra||!namespaceOf(d,l.source)||namespaceOf(d,l.source)!==namespaceOf(d,l.target));
  const buckets=new Map<string,typeof filtered>();
  for(const l of filtered){const key=[l.source,l.target].sort().join('|');buckets.set(key,[...(buckets.get(key)??[]),l]);}
  return filtered.map(l=>{const b=buckets.get([l.source,l.target].sort().join('|'))!;return {...l,offset:(b.indexOf(l)-(b.length-1)/2)*42*(l.source<l.target?1:-1)}});
}
export function toNodes(d:Diagram,selected?:string,filters:Filters=defaultFilters):ResourceNode[]{
  const gates=policyGates(d,filters);
  return [...d.resources].sort((a,b)=>ancestors(d.resources,a.id).length-ancestors(d.resources,b.id).length).map(r=>({
    id:r.id,type:'resource',position:{x:d.layout[r.id].x,y:d.layout[r.id].y},parentId:r.parentId,
    style:{width:d.layout[r.id].width,height:d.layout[r.id].height},selected:r.id===selected,
    data:{resource:r,group:isGroup(r.kind),endpoint:isEndpoint(r)||r.kind==='Namespace',denies:gateDenies(gates.get(r.id)??{}),gates:gates.get(r.id)??{}},
    dragHandle:isGroup(r.kind)?'.resource-title':undefined,
    zIndex:isGroup(r.kind)?ancestors(d.resources,r.id).length:10,
  }));
}
export function linkHandles(d:Diagram, l:Link){
 const a=absoluteBounds(d,l.source), b=absoluteBounds(d,l.target);
 const dx=b.x+b.width/2-a.x-a.width/2,dy=b.y+b.height/2-a.y-a.height/2;
 const normal=Math.abs(dx)<Math.max(a.width,b.width)*.55&&Math.abs(dy)>30
   ?dy>0?{sourceHandle:'out-bottom',targetHandle:'in-top'}:{sourceHandle:'out-top',targetHandle:'in-bottom'}
   :dx<0?{sourceHandle:'out-left',targetHandle:'in-right'}:{sourceHandle:'out',targetHandle:'in'};
 if(l.category==='ingress')return {...normal,targetHandle:gateHandle('ingress')};
 if(l.category==='egress')return {...normal,sourceHandle:gateHandle('egress')};
 return normal;
}
export function toEdges(d:Diagram,f:Filters,selected?:string):Edge[]{
 return visibleLinks(d,f).map(l=>({id:l.id,source:l.source,target:l.target,type:'policy',...linkHandles(d,l),selected:(l.policyId??l.id)===selected,
 markerEnd:{type:MarkerType.ArrowClosed,color:l.color,width:16,height:16},style:{stroke:l.color,strokeWidth:(l.policyId??l.id)===selected?3:1.7,strokeDasharray:l.dash},
 data:l,zIndex:20}));
}
