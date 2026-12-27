import { ReactFlow, Background, BackgroundVariant, Controls, type OnNodesChange, type Connection as FlowConnection, type ReactFlowInstance } from '@xyflow/react';
import { useMemo } from 'react';
import type { Diagram, Filters } from '../domain/model';
import { ResourceNode } from './ResourceNode';
import { PolicyEdge } from './PolicyEdge';
import { toNodes, toEdges, type ResourceNode as Node } from './mapper';
import '@xyflow/react/dist/style.css';

const nodeTypes={resource:ResourceNode},edgeTypes={policy:PolicyEdge};
interface Props {diagram:Diagram;filters:Filters;selected?:string;onSelect:(id?:string)=>void;onChange:OnNodesChange<Node>;onConnect:(c:FlowConnection)=>void;onInit:(i:ReactFlowInstance<Node>)=>void}
export function Canvas({diagram,filters,selected,onSelect,onChange,onConnect,onInit}:Props){
 const nodes=useMemo(()=>toNodes(diagram,selected),[diagram,selected]);
 const edges=useMemo(()=>toEdges(diagram,filters,selected),[diagram,filters,selected]);
 return <ReactFlow<Node> nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onNodesChange={onChange}
   onNodeClick={(_,n)=>onSelect(n.id)} onEdgeClick={(_,e)=>onSelect(e.id)} onPaneClick={()=>onSelect()} onConnect={onConnect}
   onInit={onInit} fitView fitViewOptions={{padding:0.13}} minZoom={0.12} maxZoom={2.5} deleteKeyCode={null} nodesConnectable
   elevateNodesOnSelect={false} onlyRenderVisibleElements={false} proOptions={{hideAttribution:true}}>
   <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="#c8d0de"/>
   <Controls showInteractive={false} position="bottom-left"/>
 </ReactFlow>
}
