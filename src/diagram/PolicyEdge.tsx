import { BaseEdge, EdgeLabelRenderer, Position, type EdgeProps } from '@xyflow/react';
import type { Link } from './mapper';
import { attachEnds, polylinePath, type Point } from './routing';
export function curve(sx:number,sy:number,tx:number,ty:number,sourcePosition:Position,targetPosition:Position,offset:number){
 const vertical=sourcePosition===Position.Top||sourcePosition===Position.Bottom;
 const bend=Math.max(28,(vertical?Math.abs(ty-sy):Math.abs(tx-sx))*.45);
 const control=(x:number,y:number,p:Position)=>p===Position.Left?[x-bend,y+offset*1.5]:p===Position.Right?[x+bend,y+offset*1.5]:p===Position.Top?[x+offset*1.5,y-bend]:[x+offset*1.5,y+bend];
 const [cx1,cy1]=control(sx,sy,sourcePosition),[cx2,cy2]=control(tx,ty,targetPosition);
 return {path:`M ${sx},${sy} C ${cx1},${cy1} ${cx2},${cy2} ${tx},${ty}`,x:(sx+3*cx1+3*cx2+tx)/8,y:(sy+3*cy1+3*cy2+ty)/8};
}
export function PolicyEdge(props:EdgeProps){
 const {id,sourceX:sx,sourceY:sy,targetX:tx,targetY:ty,sourcePosition,targetPosition,markerEnd,style,selected}=props;
 const data=props.data as (Link&{route?:Point[];labelAt?:Point;dimmed?:boolean;onSelect?:(id:string)=>void;inherited?:boolean})|undefined;
 // Routes come from the committed layout; the ends follow the rendered handles, for example during a resize.
 const drawn=data?.route?polylinePath(attachEnds(data.route,{x:sx,y:sy},{x:tx,y:ty})):curve(sx,sy,tx,ty,sourcePosition,targetPosition,data?.offset??0);
 const {path}=drawn,{x,y}=data?.labelAt??drawn;
 return <><g><title>{data?.detail}</title><BaseEdge id={id} path={path} markerEnd={markerEnd} style={style} interactionWidth={18}/></g>
 <EdgeLabelRenderer><div className={`edge-label ${selected?'edge-selected':''}`} style={{transform:`translate(-50%, -50%) translate(${x}px,${y}px)`,color:data?.color,borderColor:data?.color,pointerEvents:'all',cursor:'pointer',opacity:data?.dimmed?.25:data?.inherited?.6:1}} title={data?.detail} onClick={e=>{e.stopPropagation();data?.onSelect?.(data.policyId??id);}}>{data?.label}</div></EdgeLabelRenderer></>
}
