import { ReactFlow, Background, BackgroundVariant, Controls, type OnNodesChange, type ReactFlowInstance } from '@xyflow/react';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Diagram, Filters } from '../domain/model';
import { ResourceNode } from './ResourceNode';
import { PolicyEdge } from './PolicyEdge';
import { toNodes, withGateData, type ResourceNode as Node } from './mapper';
import { routeLinks, routedEdges, highlightedResources } from './linkRoutes';
import { applyLayoutChanges, applyMeasurements, updateLayoutNodes, type LayoutInteraction } from './interaction';
import '@xyflow/react/dist/style.css';

const nodeTypes={resource:ResourceNode},edgeTypes={policy:PolicyEdge};
const fitViewOptions={padding:0.13};
const proOptions={hideAttribution:true};
interface Props {diagram:Diagram;filters:Filters;selected?:string;onSelect:(id?:string)=>void;onCommitLayout:(layout:Diagram['layout'])=>void;onInit:(i:ReactFlowInstance<Node>)=>void}
export function Canvas({diagram,filters,selected,onSelect,onCommitLayout,onInit}:Props){
 const [nodes,setNodes]=useState(()=>toNodes(diagram,selected,filters));
 const committed=useRef(diagram);
 const previousFilters=useRef(filters);
 const interaction=useRef<LayoutInteraction>({diagram,active:new Set()});
 // Links are routed on the committed layout: once per edit, not on every frame of a resize. Selecting a link only
 // restyles them; selecting a resource also limits the links to it, so that one is routed again.
 const focus=diagram.resources.some(r=>r.id===selected)?selected:undefined;
 const routed=useMemo(()=>routeLinks(diagram,filters,focus),[diagram,filters,focus]);
 const edges=useMemo(()=>routedEdges(routed,selected,onSelect),[routed,selected,onSelect]);
 const highlight=useMemo(()=>highlightedResources(routed.map(r=>r.link),selected),[routed,selected]);
 const shown=useMemo(()=>nodes.map(n=>highlight.has(n.id)===!!n.data.highlight?n:{...n,data:{...n.data,highlight:highlight.has(n.id)}}),[nodes,highlight]);

 // Model edits replace the canvas draft. Selection alone preserves live positions.
 useLayoutEffect(()=>{
  const filtersChanged=previousFilters.current!==filters;
  previousFilters.current=filters;
  if(committed.current!==diagram){
   const previous=committed.current;
   const isLayoutCommit=diagram.layout===interaction.current.diagram.layout&&diagram.resources===previous.resources&&diagram.policies===previous.policies;
   committed.current=diagram;
   interaction.current={diagram,active:new Set()};
   // The live nodes already have the final geometry. Do not recreate them on drop.
   if(!isLayoutCommit){setNodes(toNodes(diagram,selected,filters));return;}
   // A move can change which side faces a gate's peers.
   setNodes(old=>withGateData(old,diagram,filters));
  }
  if(filtersChanged){
    setNodes(old=>withGateData(old,diagram,filters).map(n=>({...n,selected:n.id===selected})));
    return;
  }
  setNodes(old=>{
    if(old.every(n=>n.selected===(n.id===selected)))return old;
    return old.map(n=>n.selected===(n.id===selected)?n:{...n,selected:n.id===selected});
  });
 },[diagram,selected,filters]);

 // Pointer movement stays inside the canvas; commit and save once the gesture ends.
 const onChange:OnNodesChange<Node>=useCallback(changes=>{
  // Keep React Flow's measurements: a node without them loses its handles, and its links blink for a frame.
  if(changes.some(c=>c.type==='dimensions'&&c.dimensions))setNodes(old=>applyMeasurements(old,changes));
  const before=interaction.current;
  const next=applyLayoutChanges(before,changes);
  if(next===before)return;
  interaction.current=next;
  setNodes(old=>updateLayoutNodes(old,next));
  if(next.active.size===0&&next.diagram.layout!==committed.current.layout){
   onCommitLayout(next.diagram.layout);
  }
 },[onCommitLayout]);

 return <ReactFlow<Node> nodes={shown} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onNodesChange={onChange}
   onNodeClick={(_,n)=>onSelect(n.id)} onEdgeClick={(_,e)=>onSelect(typeof e.data?.policyId==='string'?e.data.policyId:e.id)} onPaneClick={()=>onSelect()}
   onInit={onInit} fitView fitViewOptions={fitViewOptions} minZoom={0.12} maxZoom={2.5} deleteKeyCode={null} nodesDraggable={false} nodesConnectable={false}
   elevateNodesOnSelect={false} onlyRenderVisibleElements={false} proOptions={proOptions}>
   <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="#c8d0de"/>
   <Controls showInteractive={false} position="bottom-left"/>
 </ReactFlow>
}
