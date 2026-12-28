import {useState,useEffect,useRef} from 'react';
import type {ReactFlowInstance} from '@xyflow/react';
import {Canvas} from './diagram/Canvas';
import type {ResourceNode} from './diagram/mapper';
import {Sidebar} from './components/Sidebar';
import {Inspector,type Selection,type NewMode} from './components/Inspector';
import {emptyDiagram,defaultFilters,type Diagram,type Filters} from './domain/model';
import {example} from './domain/example';
import {type Resource} from './domain/resources';
import type {Connection} from './domain/connections';
import type {Policy} from './domain/policies';
import {addResource} from './domain/layout';
import {removeResource} from './domain/rules';
import {loadDiagram,saveDiagram,parseDiagram,loadPanels,savePanels,type Panels} from './storage';
import {exportDiagram} from './export';
import './style.css';

export default function App(){
 const [d,setD]=useState<Diagram>(()=>loadDiagram()??structuredClone(example));
 const [selection,setSelection]=useState<Selection>();
 const [filters,setFilters]=useState<Filters>(defaultFilters);
 const [status,setStatus]=useState('Saved locally');
 const [exportOpen,setExportOpen]=useState(false);
 const [message,setMessage]=useState('');
 const [covered,setCovered]=useState(0);
 const [panels,setPanels]=useState<Panels>(loadPanels);
 const togglePanel=(key:keyof Panels)=>setPanels(p=>{const next={...p,[key]:!p[key]};savePanels(next);return next;});
 // A new item is edited in the inspector, so show it even if it was hidden.
 useEffect(()=>{if(selection&&!selection.id&&!panels.inspector)togglePanel('inspector');},[selection]);
 const file=useRef<HTMLInputElement>(null);
 const instance=useRef<ReactFlowInstance<ResourceNode>|null>(null);
 const fitPending=useRef(false);
 useEffect(()=>{try{saveDiagram(d);setStatus('Saved locally');}catch{setStatus('Local save failed');}},[d]);
 useEffect(()=>{if(fitPending.current){fitPending.current=false;requestAnimationFrame(()=>instance.current?.fitView({padding:.13,duration:250}));}},[d]);
 useEffect(()=>{if(message){const timer=setTimeout(()=>setMessage(''),4000);return()=>clearTimeout(timer);}},[message]);
 function select(id?:string){if(!id)return setSelection(undefined);const type=d.resources.some(r=>r.id===id)?'resource':d.connections.some(c=>c.id===id)?'connection':d.policies.some(p=>p.id===id)?'policy':undefined;if(type)setSelection({type,id});}
 function newResource(parentId?:string){setSelection({type:'resource',parentId});}
 function save(type:NewMode,item:Resource|Connection|Policy){
  setD(old=>{
   if(type==='resource'){const r=item as Resource;if(old.resources.some(x=>x.id===r.id))return {...old,resources:old.resources.map(x=>x.id===r.id?r:x)};fitPending.current=true;return addResource(old,r);}
   if(type==='connection'){const c=item as Connection;return {...old,connections:[...old.connections.filter(x=>x.id!==c.id),c]};}
   const p=item as Policy;return {...old,policies:[...old.policies.filter(x=>x.id!==p.id),p]};
  });setSelection({type,id:item.id});
 }
 function remove(){
  if(!selection?.id)return;const {type,id}=selection;
  if(type==='resource'&&!window.confirm('Delete this resource, its children, and their links?'))return;
  setD(old=>type==='resource'?removeResource(old,id):type==='connection'?{...old,connections:old.connections.filter(c=>c.id!==id)}:{...old,policies:old.policies.filter(p=>p.id!==id)});
  setSelection(undefined);
 }
 function reset(next:Diagram){fitPending.current=true;setD(next);setSelection(undefined);setFilters(defaultFilters);}
 function confirmReset(next:Diagram){if(window.confirm('Replace the current diagram? Export JSON first if you want to keep it.'))reset(next);}
 async function importFile(f?:File){if(!f)return;try{const imported=parseDiagram(await f.text());if(window.confirm('Replace the current diagram with the imported file?')){reset(imported);setMessage('Diagram imported.');}}catch(e){setMessage('Import failed: '+(e as Error).message);}finally{if(file.current)file.current.value='';}}
 // The export starts from what the canvas shows; the menu can narrow or widen the links before exporting.
 const [exportLinks,setExportLinks]=useState({traffic:true,ingress:true,egress:true});
 function openExport(){if(!exportOpen)setExportLinks({traffic:filters.traffic,ingress:filters.ingress,egress:filters.egress});setExportOpen(v=>!v);}
 async function exp(format:'json'|'mermaid'|'svg'|'png'){setExportOpen(false);try{await exportDiagram(d,{...filters,...exportLinks},format);setMessage('Exported '+format.toUpperCase()+'.');}catch(e){setMessage('Export failed: '+(e as Error).message);}}
 const toggle=(key:keyof Filters)=>setFilters(f=>({...f,[key]:!f[key]}));
 return <div className="app">
  <header className="header"><div className="brand"><div className="logo"><svg viewBox="0 0 28 28" fill="none"><path d="M14 3 24 9v10l-10 6L4 19V9L14 3Z" stroke="currentColor" strokeWidth="1.8"/><circle cx="14" cy="10" r="2.2" fill="currentColor"/><circle cx="9" cy="18" r="2.2" fill="currentColor"/><circle cx="19" cy="18" r="2.2" fill="currentColor"/><path d="m14 12-4 4m4-4 4 4M11 18h6" stroke="currentColor" strokeWidth="1.5"/></svg></div><div><strong>Kube Policy Map</strong><span>Infrastructure diagram editor</span></div></div>
   <div className="title-area"><input aria-label="Diagram title" value={d.title} onChange={e=>setD(x=>({...x,title:e.target.value}))}/><span className="save-state"><i/>{status}</span></div>
   <div className="header-actions"><button onClick={()=>confirmReset(emptyDiagram())}>New</button><button onClick={()=>confirmReset(structuredClone(example))}>Example</button><button onClick={()=>file.current?.click()}>Import</button><input ref={file} type="file" accept=".json,application/json" hidden onChange={e=>void importFile(e.target.files?.[0])}/>
    <div className="export-wrap"><button className="primary" aria-expanded={exportOpen} onClick={openExport}>Export <span>⌄</span></button>{exportOpen&&<div className="export-menu"><div className="export-links"><span>Links to export</span>{([{key:'traffic',label:'Traffic'},{key:'ingress',label:'Ingress'},{key:'egress',label:'Egress'}] as const).map(f=><label key={f.key}><input type="checkbox" checked={exportLinks[f.key]} onChange={()=>setExportLinks(x=>({...x,[f.key]:!x[f.key]}))}/><i className={f.key}/> {f.label}</label>)}</div>{(['json','svg','png','mermaid'] as const).map(f=><button key={f} onClick={()=>void exp(f)}>{f==='json'?'JSON file':f==='mermaid'?'Mermaid (.mmd)':f.toUpperCase()+' image'}</button>)}</div>}</div>
   </div>
  </header>
  <div className={`workspace ${panels.explorer?'':'explorer-collapsed'} ${panels.inspector?'':'inspector-collapsed'}`}>
   <Sidebar diagram={d} selected={selection?.id} onSelect={select} onAdd={newResource} open={panels.explorer} onToggle={()=>togglePanel('explorer')}/>
   <main className="canvas-shell">
    <div className="toolbar"><div className="tool-group"><button onClick={()=>newResource(selection?.type==='resource'?selection.id:undefined)}>＋ Resource</button><button onClick={()=>setSelection({type:'connection'})}>＋ Connection</button><button onClick={()=>setSelection({type:'policy',parentId:selection?.type==='resource'?selection.id:undefined})}>＋ Policy</button></div><div className="filter-group"><span className="filter-title">Show</span>{([{key:'traffic',label:'Traffic'},{key:'ingress',label:'Ingress'},{key:'egress',label:'Egress'},{key:'intra',label:'Within namespace'}] as const).map(f=><label key={f.key}><input type="checkbox" checked={filters[f.key]} onChange={()=>toggle(f.key)}/>{f.key!=='intra'&&<i className={f.key}/>} {f.label}</label>)}<span className="filter-legend" title="An egress rule and the matching ingress rule, drawn as one link"><i className="pair"/> Egress + ingress</span>{covered>0&&<span className="filter-legend" title="A namespace-wide rule allows every Pod and other endpoint inside, not just the one shown by the link"><i className="covered-swatch"/> {covered} more resource{covered===1?'':'s'} allowed by this namespace-wide rule</span>}</div><span className="canvas-count">{d.resources.length} resources · {d.connections.length+d.policies.length} links/rules</span><button className="fit" onClick={()=>instance.current?.fitView({padding:.13,duration:250})} title="Fit diagram to view">Fit view</button></div>
    <div className="canvas-area"><Canvas diagram={d} filters={filters} selected={selection?.id} onSelect={select} onInit={i=>{instance.current=i;}} onCoveredChange={setCovered}/>
     {d.resources.length===0&&<div className="canvas-empty"><h2>Start your diagram</h2><p>Add a datacenter or external resource, then build the topology.</p><button className="primary" onClick={()=>newResource()}>Add resource</button></div>}
    </div>
   </main>
   <Inspector diagram={d} selection={selection} onSave={save} onDelete={remove} onClose={()=>setSelection(undefined)} open={panels.inspector} onToggle={()=>togglePanel('inspector')}/>
  </div>
  <footer>Manual diagram · Not a policy validator <a href="https://github.com/Os-carsun/kube-policy-map" target="_blank" rel="noreferrer">GitHub ↗</a></footer>
  {message&&<div role="status" className="toast">{message}<button aria-label="Dismiss message" onClick={()=>setMessage('')}>×</button></div>}
 </div>
}
