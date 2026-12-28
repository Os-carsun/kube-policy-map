import { ReactFlow, Background, BackgroundVariant, Controls, type OnNodesChange, type ReactFlowInstance } from '@xyflow/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import type { Diagram, Filters } from '../domain/model';
import { ResourceNode } from './ResourceNode';
import { PolicyEdge } from './PolicyEdge';
import { toNodes, type ResourceNode as Node } from './mapper';
import { routeLinks, routedEdges, highlightedResources } from './linkRoutes';
import { applyMeasurements, carryMeasurements } from './interaction';
import '@xyflow/react/dist/style.css';

const nodeTypes={resource:ResourceNode},edgeTypes={policy:PolicyEdge};
const fitViewOptions={padding:0.13};
const proOptions={hideAttribution:true};
interface Props {diagram:Diagram;filters:Filters;selected?:string;onSelect:(id?:string)=>void;onInit:(i:ReactFlowInstance<Node>)=>void;onCoveredChange?:(n:number)=>void}
// Resources are not moved or resized on the canvas: nodes follow the diagram, and React Flow only reports sizes.
export function Canvas({diagram,filters,selected,onSelect,onInit,onCoveredChange}:Props){
 const [nodes,setNodes]=useState(()=>toNodes(diagram,undefined,filters));
 useLayoutEffect(()=>{setNodes(old=>carryMeasurements(toNodes(diagram,undefined,filters),old));},[diagram,filters]);
 // Selecting a link only restyles the links; selecting a resource also limits the links to it, so they are routed again.
 const focus=diagram.resources.some(r=>r.id===selected)?selected:undefined;
 const routed=useMemo(()=>routeLinks(diagram,filters,focus),[diagram,filters,focus]);
 const edges=useMemo(()=>routedEdges(routed,selected,onSelect),[routed,selected,onSelect]);
 const highlight=useMemo(()=>highlightedResources(diagram,routed.map(r=>r.link),selected),[diagram,routed,selected]);
 useEffect(()=>{onCoveredChange?.([...highlight.values()].filter(v=>v==='covered').length);},[highlight,onCoveredChange]);
 const shown=useMemo(()=>nodes.map(n=>{
  const on=n.id===selected,mark=highlight.get(n.id);
  return n.selected===on&&n.data.highlight===mark?n:{...n,selected:on,data:{...n.data,highlight:mark}};
 }),[nodes,selected,highlight]);
 const onChange:OnNodesChange<Node>=useCallback(changes=>{
  if(changes.some(c=>c.type==='dimensions'&&c.dimensions))setNodes(old=>applyMeasurements(old,changes));
 },[]);

 return <ReactFlow<Node> nodes={shown} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onNodesChange={onChange}
   onNodeClick={(_,n)=>onSelect(n.id)} onEdgeClick={(_,e)=>onSelect(typeof e.data?.policyId==='string'?e.data.policyId:e.id)} onPaneClick={()=>onSelect()}
   onInit={onInit} fitView fitViewOptions={fitViewOptions} minZoom={0.12} maxZoom={2.5} deleteKeyCode={null} nodesDraggable={false} nodesConnectable={false}
   elevateNodesOnSelect={false} onlyRenderVisibleElements={false} proOptions={proOptions}>
   <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="#c8d0de"/>
   <Controls showInteractive={false} position="bottom-left"/>
 </ReactFlow>
}
