import { BaseEdge, EdgeLabelRenderer, Position, useStore, type EdgeProps, type InternalNode } from '@xyflow/react';
import { gateAllows, gateGeometry, defaultSide, type Link, type ResourceNode } from './mapper';
import { route, polylinePath, linkObstacles, type Box, type Side } from './routing';
export function curve(sx:number,sy:number,tx:number,ty:number,sourcePosition:Position,targetPosition:Position,offset:number){
 const vertical=sourcePosition===Position.Top||sourcePosition===Position.Bottom;
 const bend=Math.max(28,(vertical?Math.abs(ty-sy):Math.abs(tx-sx))*.45);
 const control=(x:number,y:number,p:Position)=>p===Position.Left?[x-bend,y+offset*1.5]:p===Position.Right?[x+bend,y+offset*1.5]:p===Position.Top?[x+offset*1.5,y-bend]:[x+offset*1.5,y+bend];
 const [cx1,cy1]=control(sx,sy,sourcePosition),[cx2,cy2]=control(tx,ty,targetPosition);
 return {path:`M ${sx},${sy} C ${cx1},${cy1} ${cx2},${cy2} ${tx},${ty}`,x:(sx+3*cx1+3*cx2+tx)/8,y:(sy+3*cy1+3*cy2+ty)/8};
}
// A resource box including the policy gates drawn outside it.
export function boxWithGates(b:Box,gates:ResourceNode['data']['gates']|undefined,sides:ResourceNode['data']['sides']|undefined):Box{
 let left=b.x,right=b.x+b.width;
 for(const dir of ['ingress','egress'] as const)if(gates&&gateAllows(gates,dir)){
  if((sides?.[dir]??defaultSide(dir))==='left')left=b.x-gateGeometry.width;else right=b.x+b.width+gateGeometry.width;
 }
 return {x:left,y:b.y,width:right-left,height:b.height};
}
const nodeBox=(n:InternalNode<ResourceNode>)=>boxWithGates({x:n.internals.positionAbsolute.x,y:n.internals.positionAbsolute.y,width:n.measured.width??0,height:n.measured.height??0},n.data?.gates,n.data?.sides);
export function PolicyEdge(props:EdgeProps){
 const {id,source,target,sourceX:sx,sourceY:sy,targetX:tx,targetY:ty,sourcePosition,targetPosition,markerEnd,style,selected}=props;
 const data=props.data as Link|undefined;
 const nodes=useStore(s=>s.nodeLookup) as Map<string,InternalNode<ResourceNode>>;
 // Routing on every drag frame is too slow for large diagrams; curve while dragging, route on drop.
 const dragging=[...nodes.values()].some(n=>n.dragging);
 const {path,x,y}=dragging?curve(sx,sy,tx,ty,sourcePosition,targetPosition,data?.offset??0)
  :polylinePath(route({x:sx,y:sy},sourcePosition as Side,{x:tx,y:ty},targetPosition as Side,linkObstacles([...nodes.values()],nodeBox,source,target)));
 return <><BaseEdge id={id} path={path} markerEnd={markerEnd} style={style} interactionWidth={18}/>
 <EdgeLabelRenderer><div className={`edge-label ${selected?'edge-selected':''}`} style={{transform:`translate(-50%, -50%) translate(${x}px,${y}px)`,color:data?.color,borderColor:data?.color}}>{data?.label}</div></EdgeLabelRenderer></>
}
