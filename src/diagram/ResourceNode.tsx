import { Handle, Position, NodeResizer, useUpdateNodeInternals, type NodeProps } from '@xyflow/react';
import {useLayoutEffect} from 'react';
import {colors,gateGeometry,gateHandle,gateAllows,defaultSide,sidePosition,type ResourceNode as RNode} from './mapper';
const groupGateTop=(dir:'ingress'|'egress')=>`min(${gateGeometry.groupTop[dir]}px, ${gateGeometry.position[dir]*100}%)`;
import {policyLabel} from '../domain/policies';
import { hasPorts } from '../domain/resources';
export const kindCode:Record<string,string>={Datacenter:'DC',Cluster:'CL',Namespace:'NS',Node:'ND',Workload:'WL',Pod:'P',Container:'C',Service:'S',Gateway:'GW','External resource':'EX'};
export function ResourceNode({id,data,selected}:NodeProps<RNode>){
 const {resource:r,group,denies,endpoint,gates,sides,highlight}=data;
 const updateNodeInternals=useUpdateNodeInternals();
 const ingress=gateAllows(gates,'ingress'),egress=gateAllows(gates,'egress');
 const side={ingress:sides.ingress??defaultSide('ingress'),egress:sides.egress??defaultSide('egress')};
 useLayoutEffect(()=>{updateNodeInternals(id);},[id,ingress,egress,side.ingress,side.egress,updateNodeInternals]);
 return <div className={`resource ${group?'group':'leaf'} kind-${r.kind.toLowerCase().replaceAll(' ','-')} ${selected?'selected':''} ${highlight?'highlighted':''}`}>
   <NodeResizer isVisible={selected} minWidth={group?180:160} minHeight={group?100:76} lineClassName="resize-line" handleClassName="resize-handle"/>
   <div className={`resource-title ${r.labels?'with-labels':''}`}><span className="kind-icon">{kindCode[r.kind]}</span><div className="resource-name"><span>{r.kind}</span><strong title={r.name}>{r.name}</strong>{r.labels&&<span className="resource-labels" title={r.labels}>{r.labels}</span>}</div>{denies.length>0&&<div className="deny-badges">{denies.map(dir=><span key={dir} title={'Default deny '+dir} className={'deny-dot deny-'+dir}>DENY {dir==='ingress'?'IN':'OUT'}</span>)}</div>}</div>
   {hasPorts(r.kind)&&r.ports.length>0&&<div className="port-list">{r.ports.map((p,i)=><span key={i}>{p.protocol} {p.port}{p.name?' '+p.name:''}</span>)}</div>}
   {endpoint&&<><Handle id="in" type="target" position={Position.Left}/><Handle id="out" type="source" position={Position.Right}/><Handle id="out-left" type="source" position={Position.Left} className="auto-handle"/><Handle id="in-right" type="target" position={Position.Right} className="auto-handle"/><Handle id="out-bottom" type="source" position={Position.Bottom} className="auto-handle"/><Handle id="in-top" type="target" position={Position.Top} className="auto-handle"/><Handle id="out-top" type="source" position={Position.Top} className="auto-handle"/><Handle id="in-bottom" type="target" position={Position.Bottom} className="auto-handle"/></>}
   {(['ingress','egress'] as const).map(dir=>gateAllows(gates,dir)?<Handle key={dir} id={gateHandle(dir)} type={dir==='ingress'?'target':'source'} position={sidePosition(side[dir])} isConnectable={false} className={`policy-gate gate-${dir} gate-${side[dir]}`} style={{top:group?groupGateTop(dir):gateGeometry.position[dir]*100+'%',width:gateGeometry.width,height:gateGeometry.height,background:colors[dir],borderColor:colors[dir]}} title={gates[dir]?.map(policyLabel).join('\n')} aria-label={dir+' policy gate'}>{dir}</Handle>:null)}
 </div>
}
