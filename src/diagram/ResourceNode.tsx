import { Handle, Position, NodeResizer, type NodeProps } from '@xyflow/react';
import type { ResourceNode as RNode } from './mapper';
import { hasPorts } from '../domain/resources';
export const kindCode:Record<string,string>={Datacenter:'DC',Cluster:'CL',Namespace:'NS',Node:'ND',Workload:'WL',Pod:'P',Container:'C',Service:'S',Gateway:'GW','External resource':'EX'};
export function ResourceNode({data,selected}:NodeProps<RNode>){
 const {resource:r,group,denies,endpoint}=data;
 return <div className={`resource ${group?'group':'leaf'} kind-${r.kind.toLowerCase().replaceAll(' ','-')} ${selected?'selected':''}`}>
   <NodeResizer isVisible={selected} minWidth={group?180:160} minHeight={group?100:76} lineClassName="resize-line" handleClassName="resize-handle"/>
   <div className={`resource-title ${r.labels?'with-labels':''}`}><span className="kind-icon">{kindCode[r.kind]}</span><div className="resource-name"><span>{r.kind}</span><strong title={r.name}>{r.name}</strong>{r.labels&&<span className="resource-labels" title={r.labels}>{r.labels}</span>}</div>{denies.length>0&&<span title={`Default deny: ${denies.join(', ')}`} className="deny-dot">DENY {denies.map(x=>x[0].toUpperCase()).join('/')}</span>}</div>
   {hasPorts(r.kind)&&r.ports.length>0&&<div className="port-list">{r.ports.map((p,i)=><span key={i}>{p.protocol} {p.port}{p.name?' '+p.name:''}</span>)}</div>}
   {endpoint&&<><Handle id="in" type="target" position={Position.Left}/><Handle id="out" type="source" position={Position.Right}/><Handle id="out-left" type="source" position={Position.Left} className="auto-handle"/><Handle id="in-right" type="target" position={Position.Right} className="auto-handle"/><Handle id="out-bottom" type="source" position={Position.Bottom} className="auto-handle"/><Handle id="in-top" type="target" position={Position.Top} className="auto-handle"/><Handle id="out-top" type="source" position={Position.Top} className="auto-handle"/><Handle id="in-bottom" type="target" position={Position.Bottom} className="auto-handle"/></>}
 </div>
}
