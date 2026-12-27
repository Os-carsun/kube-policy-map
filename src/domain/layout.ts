import { isGroup, type Resource, type Kind } from './resources';
import type { Bounds, Diagram } from './model';
const padding=20, header=48;
export function defaultSize(kind: Kind) {
  if (kind==='Datacenter') return {width:600,height:380};
  if (kind==='Cluster') return {width:530,height:310};
  if (kind==='Namespace') return {width:320,height:240};
  if (kind==='Workload') return {width:280,height:210};
  if (kind==='Pod') return {width:242,height:140};
  return {width:210,height:90};
}
export function growParents(d: Diagram, id: string): Diagram {
  let layout=d.layout; let child=d.resources.find(r=>r.id===id);
  while(child?.parentId){
    const p=d.resources.find(r=>r.id===child!.parentId); if(!p)break;
    const b=layout[child.id], pb=layout[p.id];
    const width=Math.max(pb.width,b.x+b.width+padding),height=Math.max(pb.height,b.y+b.height+padding);
    if(width!==pb.width||height!==pb.height)layout={...layout,[p.id]:{...pb,width,height}};
    child=p;
  }
  return layout===d.layout?d:{...d,layout};
}
export function addResource(d: Diagram, r: Resource): Diagram {
  const siblings=d.resources.filter(s=>(s.parentId??null)===(r.parentId??null));
  const size=defaultSize(r.kind);
  const x=r.parentId?padding:(siblings.length?Math.max(...siblings.map(s=>d.layout[s.id].x+d.layout[s.id].width))+80:0);
  const y=r.parentId?(siblings.length?Math.max(...siblings.map(s=>d.layout[s.id].y+d.layout[s.id].height))+padding:header):0;
  const layout={...d.layout,[r.id]:{x,y,...size}};
  return growParents({...d,resources:[...d.resources,r],layout},r.id);
}
export function changeBounds(d:Diagram,id:string,patch:Partial<Bounds>):Diagram {
  const r=d.resources.find(r=>r.id===id); if(!r)return d;
  const old=d.layout[id], b={...old,...patch};
  if(r.parentId){b.x=Math.max(12,b.x);b.y=Math.max(header,b.y);}
  if(isGroup(r.kind)){
    const children=d.resources.filter(c=>c.parentId===id);
    b.width=Math.max(180,b.width,...children.map(c=>d.layout[c.id].x+d.layout[c.id].width+padding));
    b.height=Math.max(100,b.height,...children.map(c=>d.layout[c.id].y+d.layout[c.id].height+padding));
  }else{b.width=Math.max(160,b.width);b.height=Math.max(76,b.height);}
  if(b.x===old.x&&b.y===old.y&&b.width===old.width&&b.height===old.height)return d;
  return growParents({...d,layout:{...d.layout,[id]:b}},id);
}
