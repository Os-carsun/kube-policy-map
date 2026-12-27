import type {Diagram,Filters} from './domain/model';
import {absoluteBounds,ancestors} from './domain/rules';
import {isGroup} from './domain/resources';
import {visibleLinks,linkHandles,policyGates,gateDenies,gateAllows,gateGeometry,gateHandle,gateSides,gateOffsetY,defaultSide,sidePosition,colors,type GateSide} from './diagram/mapper';
import {Position} from '@xyflow/react';
import {boxWithGates} from './diagram/PolicyEdge';
import {route,polylinePath,linkObstacles,type Side} from './diagram/routing';
const esc=(s:unknown)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
const mermaidText=(s:string)=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;').replace(/[\r\n]/g,' ');
export function download(content: BlobPart,mime:string,filename:string){
 const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function mermaid(d:Diagram,f:Filters){
 const ids=new Map(d.resources.map((r,i)=>[r.id,'n'+i]));const links=visibleLinks(d,f);const linked=new Set(links.flatMap(l=>[l.source,l.target]));const lines=['flowchart LR'];const gates=policyGates(d,f);
 function walk(id?:string,depth=1){const pad='  '.repeat(depth);for(const r of d.resources.filter(r=>r.parentId===id)){
   const name=mermaidText(r.kind+': '+r.name); const ports=r.ports.map(p=>p.protocol+' '+p.port).join(', ');const deny=gateDenies(gates.get(r.id)??{}).map(direction=>'Default deny '+direction).join(', ');const label=[name,r.labels?mermaidText(r.labels):'',ports,deny].filter(Boolean).join(' / ');
   if(isGroup(r.kind)){lines.push(pad+`subgraph group_${ids.get(r.id)}["${label}"]`);if(linked.has(r.id)||gates.has(r.id)||!d.resources.some(c=>c.parentId===r.id))lines.push(pad+'  '+ids.get(r.id)+'["'+name+'"]');walk(r.id,depth+1);lines.push(pad+'end');}
   else lines.push(pad+ids.get(r.id)+'["'+label+'"]');
 }}
 walk();
 for(const [id,ports] of gates)for(const dir of ['ingress','egress'] as const)if(gateAllows(ports,dir)){
   const gate=ids.get(id)+'_'+dir;
   lines.push(`  ${gate}["${dir==='ingress'?'Ingress':'Egress'}"]:::gate_${dir}`);
   lines.push(dir==='ingress'?`  ${gate} --- ${ids.get(id)}`:`  ${ids.get(id)} --- ${gate}`);
 }
 for(const l of links){
   const source=ids.get(l.source)+(l.category==='egress'||l.category==='pair'?'_egress':'');
   const target=ids.get(l.target)+(l.category==='ingress'||l.category==='pair'?'_ingress':'');
   lines.push(`  ${source} ${l.dash?'-.':'--'} "${mermaidText(l.label)}" ${l.dash?'.->':'--> '} ${target}`);
 }
 lines.push(`  classDef gate_ingress fill:${colors.ingress},stroke:${colors.ingress},color:#fff`,`  classDef gate_egress fill:${colors.egress},stroke:${colors.egress},color:#fff`);
 return lines.join('\n')+'\n';
}
const palettes:Record<string,[string,string]>={Datacenter:['#f1f5fb','#9aafcc'],Cluster:['#e8f0fc','#7897c9'],Namespace:['#e7f6f2','#7bb9aa'],Workload:['#f4eeff','#a99ac7'],Pod:['#f6f9fd','#a5b5cf']};
export function diagramSvg(d:Diagram,f:Filters){
 const bounds=d.resources.map(r=>absoluteBounds(d,r.id));const minX=Math.min(0,...bounds.map(b=>b.x))-gateGeometry.width-32,minY=Math.min(0,...bounds.map(b=>b.y))-52;
 const width=Math.max(320,...bounds.map(b=>b.x+b.width))-minX+gateGeometry.width+32,height=Math.max(200,...bounds.map(b=>b.y+b.height))-minY+32;
 const links=visibleLinks(d,f);const gates=policyGates(d,f);const sides=gateSides(d,f,links);
 const side=(id:string,dir:'ingress'|'egress'):GateSide=>sides.get(id)?.[dir]??defaultSide(dir);
 const gateX=(b:{x:number;width:number},s:GateSide,offset:number)=>s==='left'?b.x-offset:b.x+b.width+offset;
 const group=(id:string)=>isGroup(d.resources.find(r=>r.id===id)?.kind??'Pod');
 const box=(r:{id:string})=>boxWithGates(absoluteBounds(d,r.id),gates.get(r.id),sides.get(r.id));
 const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}"><rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#fff"/><g font-family="Arial,sans-serif"><text x="${minX+24}" y="${minY+29}" font-size="16" font-weight="bold" fill="#182b49">${esc(d.title)}</text>`];
 for(const r of [...d.resources].sort((a,b)=>ancestors(d.resources,a.id).length-ancestors(d.resources,b.id).length)){
   const {x,y,width:w,height:h}=absoluteBounds(d,r.id);const [fill,stroke]=palettes[r.kind]??['#fff','#a5b5cf'];
   const denies=gateDenies(gates.get(r.id)??{});
   parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/><text x="${x+12}" y="${y+17}" font-size="10" fill="#65758c">${esc(r.kind)}</text><text x="${x+12}" y="${y+34}" font-size="13" font-weight="bold" fill="#182b49">${esc(r.name)}</text>`);
   if(r.labels){const labels=r.labels.replace(/\s+/g,' ');const max=Math.max(8,Math.floor((w-24)/5.5));parts.push(`<text x="${x+12}" y="${y+44}" font-size="9" fill="#65758c">${esc(labels.length>max?labels.slice(0,max-1)+'…':labels)}</text>`);}
   for(const [i,dir] of denies.entries()){
     const bx=x+w-55,by=y+6+i*16;
     parts.push(`<rect x="${bx}" y="${by}" width="49" height="14" rx="3" fill="#fff1df" stroke="#edc28d"/><text x="${bx+24.5}" y="${by+10}" text-anchor="middle" font-size="8" font-weight="bold" fill="#a56820">DENY ${dir==='ingress'?'IN':'OUT'}</text>`);
   }
   if(r.ports.length)parts.push(`<text x="${x+12}" y="${y+57}" font-size="11" fill="#3d5679">${esc(r.ports.map(p=>p.protocol+' '+p.port).join(' · '))}</text>`);
 }
 for(const [i,l] of links.entries()){
   const a=absoluteBounds(d,l.source),b=absoluteBounds(d,l.target),handles=linkHandles(d,l);
   const sp=handles.sourceHandle==='out-left'?Position.Left:handles.sourceHandle==='out-bottom'?Position.Bottom:handles.sourceHandle==='out-top'?Position.Top:Position.Right;
   const tp=handles.targetHandle==='in-right'?Position.Right:handles.targetHandle==='in-top'?Position.Top:handles.targetHandle==='in-bottom'?Position.Bottom:Position.Left;
   const point=(b:typeof a,p:Position):[number,number]=>p===Position.Left?[b.x,b.y+b.height/2]:p===Position.Right?[b.x+b.width,b.y+b.height/2]:p===Position.Top?[b.x+b.width/2,b.y]:[b.x+b.width/2,b.y+b.height];
   const fromGate=handles.sourceHandle===gateHandle('egress'),toGate=handles.targetHandle===gateHandle('ingress');
   const sourcePos=fromGate?sidePosition(side(l.source,'egress')):sp,targetPos=toGate?sidePosition(side(l.target,'ingress')):tp;
   const [sx,sy]=fromGate?[gateX(a,side(l.source,'egress'),gateGeometry.width),a.y+gateOffsetY(a.height,'egress',group(l.source))]:point(a,sp);
   const [tx,ty]=toGate?[gateX(b,side(l.target,'ingress'),gateGeometry.width),b.y+gateOffsetY(b.height,'ingress',group(l.target))]:point(b,tp);
   const {path,x:mx,y:my}=polylinePath(route({x:sx,y:sy},sourcePos as Side,{x:tx,y:ty},targetPos as Side,linkObstacles(d.resources,box,l.source,l.target)));
   const labelWidth=Math.min(340,l.label.length*6.6+14);
   const marker='arrow'+i;
   parts.push(`<defs><marker id="${marker}" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto"><path d="M0 0 L9 4.5 L0 9 Z" fill="${l.color}"/></marker></defs><path d="${path}" stroke="${l.color}" stroke-width="1.7" stroke-dasharray="${l.dash??''}" fill="none" marker-end="url(#${marker})"/><rect x="${mx-labelWidth/2}" y="${my-10}" width="${labelWidth}" height="20" rx="4" fill="#fff" stroke="${l.color}" stroke-opacity=".5"/><text x="${mx}" y="${my+4}" font-size="10" text-anchor="middle" fill="${l.color}">${esc(l.label)}</text>`);
 }
 for(const [id,ports] of gates){
   const b=absoluteBounds(d,id);
   for(const dir of ['ingress','egress'] as const)if(gateAllows(ports,dir)){
     const x=gateX(b,side(id,dir),gateGeometry.width/2),y=b.y+gateOffsetY(b.height,dir,group(id));
     parts.push(`<rect x="${x-gateGeometry.width/2}" y="${y-gateGeometry.height/2}" width="${gateGeometry.width}" height="${gateGeometry.height}" rx="4" fill="${colors[dir]}"/><text x="${x}" y="${y+3}" font-size="9" font-weight="bold" text-anchor="middle" fill="#fff">${dir.toUpperCase()}</text>`);
   }
 }
 return parts.join('')+'</g></svg>';
}
export async function exportDiagram(d:Diagram,f:Filters,format:'json'|'mermaid'|'svg'|'png'){
 const filename=d.title.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'diagram';
 if(format==='json')return download(JSON.stringify(d,null,2),'application/json',filename+'.json');
 if(format==='mermaid')return download(mermaid(d,f),'text/plain',filename+'.mmd');
 const svg=diagramSvg(d,f);
 if(format==='svg')return download(svg,'image/svg+xml',filename+'.svg');
 const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
 try{const image=new Image();image.src=url;await image.decode();const c=document.createElement('canvas');const factor=Math.min(2,8192/Math.max(image.width,image.height));c.width=Math.ceil(image.width*factor);c.height=Math.ceil(image.height*factor);const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas unavailable.');ctx.drawImage(image,0,0,c.width,c.height);const blob=await new Promise<Blob|null>(r=>c.toBlob(r,'image/png'));if(!blob)throw Error('Could not create PNG.');download(blob,'image/png',filename+'.png');}finally{URL.revokeObjectURL(url);}
}
