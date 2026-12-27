import {useState, type ReactNode} from 'react';
import type {Diagram} from '../domain/model';
import {kinds, allowedParent, hasPorts, isEndpoint, isGroup, uid, type Kind, type Resource, type Port, type Transport} from '../domain/resources';
import {connectionKinds, defaultTransport, type Connection, type ConnectionKind} from '../domain/connections';
import type {Policy} from '../domain/policies';
import {connectionError,policyError,ancestors} from '../domain/rules';
import {matchResources,parseLabels,subjectKinds,peerKinds,type ResourceSelector} from '../domain/labels';

export type NewMode='resource'|'connection'|'policy';
type Item=Resource|Connection|Policy;
export type Selection={type:NewMode;id?:string;source?:string;target?:string;parentId?:string};
function Field({label,children}: {label:string;children:ReactNode}){return <label className="field"><span>{label}</span>{children}</label>}
const ErrorText=({error}:{error?:string})=>error?<p role="alert" className="error">{error}</p>:null;
const PortInput=({value,onChange}:{value:number|undefined;onChange:(p:number|undefined)=>void})=><input type="number" min={1} max={65535} value={value??''} onChange={e=>onChange(e.target.value?Number(e.target.value):undefined)} placeholder="Any / unspecified"/>;
function parsePorts(text:string):Port[] {
 return text.trim()?text.split('\n').filter(x=>x.trim()).map(line=>{
  const m=line.trim().match(/^(TCP|UDP|SCTP)\s+(\d+)(?:\s+(.+))?$/i);
  if(!m||Number(m[2])<1||Number(m[2])>65535)throw Error('Use one port per line, e.g. TCP 8080 http.');
  return {protocol:m[1].toUpperCase() as Transport,port:Number(m[2]),name:m[3]};
 }):[];
}
function ResourceForm({diagram,existing,parentId,onSave,onDelete}:{diagram:Diagram;existing?:Resource;parentId?:string;onSave:(r:Resource)=>void;onDelete?:()=>void}){
 const preferred=diagram.resources.find(r=>r.id===parentId);
 const initialKind=existing?.kind??kinds.find(k=>preferred&&allowedParent(k,preferred))??(diagram.resources.length?'Cluster':'Datacenter');
 const [r,setR]=useState<Resource>(existing??{id:uid(),kind:initialKind,name:'',ports:[],parentId:preferred&&allowedParent(initialKind,preferred)?preferred.id:diagram.resources.find(a=>allowedParent(initialKind,a))?.id});
 const [ports,setPorts]=useState(r.ports.map(p=>[p.protocol,p.port,p.name].filter(Boolean).join(' ')).join('\n'));
 const [error,setError]=useState<string>();
 const patch=(p:Partial<Resource>)=>setR(v=>({...v,...p}));
 const parents=diagram.resources.filter(p=>p.id!==r.id&&allowedParent(r.kind,p));
 const rootAllowed=allowedParent(r.kind);
 const changeKind=(kind:Kind)=>{const current=diagram.resources.find(a=>a.id===r.parentId);patch({kind,parentId:allowedParent(kind,current)?current?.id:allowedParent(kind)?undefined:diagram.resources.find(a=>allowedParent(kind,a))?.id});};
 function save(){
  try{
   if(!r.name.trim())throw Error('Enter a name.');
   const parent=diagram.resources.find(a=>a.id===r.parentId);
   if(!allowedParent(r.kind,parent))throw Error('Choose a valid parent first.');
   if(r.labels!==existing?.labels)parseLabels(r.labels??'');
   onSave({...r,name:r.name.trim(),ports:hasPorts(r.kind)?parsePorts(ports):[]});
  }catch(e){setError((e as Error).message);}
 }
 return <form autoComplete="off" onSubmit={e=>{e.preventDefault();save();}}>
   <Field label="Resource type"><select value={r.kind} disabled={!!existing} onChange={e=>changeKind(e.target.value as Kind)}>{r.kind==='Node'&&<option value="Node">Node (legacy)</option>}{kinds.map(k=><option key={k}>{k}</option>)}</select></Field>
   <Field label="Name"><input type="text" name="resource-label" autoComplete="off" spellCheck={false} autoCorrect="off" autoCapitalize="none" data-1p-ignore="true" data-lpignore="true" data-bwignore="true" autoFocus={!existing} value={r.name} placeholder={r.kind+' name'} onChange={e=>patch({name:e.target.value})}/></Field>
   <Field label="Parent"><select value={r.parentId??''} disabled={!!existing} onChange={e=>patch({parentId:e.target.value||undefined})}>{rootAllowed&&<option value="">Canvas root</option>}{!rootAllowed&&(!r.parentId||!parents.length)&&<option value="">Choose parent</option>}{parents.map(p=><option key={p.id} value={p.id}>{p.kind}: {p.name}</option>)}</select></Field>
   {r.kind==='Workload'&&<Field label="Workload kind"><select value={r.workloadKind??'Deployment'} onChange={e=>patch({workloadKind:e.target.value as Resource['workloadKind']})}>{['Deployment','StatefulSet','DaemonSet'].map(k=><option key={k}>{k}</option>)}</select></Field>}
   <Field label="Labels"><textarea rows={2} aria-label="Labels" name="resource-tags" autoComplete="off" spellCheck={false} data-1p-ignore="true" data-lpignore="true" data-bwignore="true" value={r.labels??''} placeholder="app=example, tier=backend" onChange={e=>patch({labels:e.target.value})}/><small>key=value, separated by commas or newlines.</small></Field>
   {r.kind==='Container'&&<Field label="Image"><input value={r.image??''} placeholder="example:latest" onChange={e=>patch({image:e.target.value})}/></Field>}
   {r.kind==='External resource'&&<Field label="Address"><input value={r.address??''} placeholder="example.net" onChange={e=>patch({address:e.target.value})}/></Field>}
   {r.kind==='Service'&&<><Field label="Service type"><select value={r.serviceType??'ClusterIP'} onChange={e=>patch({serviceType:e.target.value})}>{['ClusterIP','NodePort','LoadBalancer','ExternalName'].map(k=><option key={k}>{k}</option>)}</select></Field><Field label="Selector"><input value={r.selector??''} placeholder="app=example" onChange={e=>patch({selector:e.target.value})}/></Field></>}
   {hasPorts(r.kind)&&<Field label="Listening ports"><textarea rows={3} value={ports} onChange={e=>setPorts(e.target.value)} placeholder="TCP 8080 http\nUDP 53 dns"/><small>One per line: protocol, port, optional name.</small></Field>}
   <ErrorText error={error}/>
   <button className="primary wide" type="submit">{existing?'Save changes':'Add resource'}</button>
   {onDelete&&<button className="danger wide" type="button" onClick={onDelete}>Delete resource</button>}
 </form>
}
function EndpointSelect({label,value,onChange,resources}:{label:string;value?:string;onChange:(s:string)=>void;resources:Resource[]}){
 return <Field label={label}><select aria-label={label} value={value??''} onChange={e=>onChange(e.target.value)}><option value="">Choose endpoint</option>{resources.map(r=><option key={r.id} value={r.id}>{r.kind}: {r.name}</option>)}</select></Field>
}
function ConnectionForm({diagram,existing,source,target,onSave,onDelete}:{diagram:Diagram;existing?:Connection;source?:string;target?:string;onSave:(c:Connection)=>void;onDelete?:()=>void}){
 const [c,setC]=useState<Connection>(existing??{id:uid(),source:source??'',target:target??'',kind:'TCP',transport:'TCP'});
 const [error,setError]=useState<string>(); const patch=(p:Partial<Connection>)=>setC(v=>({...v,...p}));
 const endpoints=diagram.resources.filter(isEndpoint);
 const web=['HTTP','HTTPS'].includes(c.kind);
 function save(){const err=connectionError(diagram,c);if(err)setError(err);else onSave(c);}
 return <form onSubmit={e=>{e.preventDefault();save();}}>
  <Field label="Connection type"><select value={c.kind} onChange={e=>{const kind=e.target.value as ConnectionKind;patch({kind,transport:defaultTransport(kind),method:undefined,path:undefined,host:undefined,service:undefined,port:kind==='Generic'||kind==='Routing'?undefined:c.port});}}>{connectionKinds.map(k=><option key={k}>{k}</option>)}</select></Field>
  <EndpointSelect label="Source" resources={endpoints} value={c.source} onChange={source=>patch({source})}/>
  <EndpointSelect label="Target" resources={endpoints} value={c.target} onChange={target=>patch({target})}/>
  {c.kind==='Localhost'&&<Field label="Transport"><select value={c.transport??'TCP'} onChange={e=>patch({transport:e.target.value as Transport})}>{['TCP','UDP','SCTP'].map(t=><option key={t}>{t}</option>)}</select></Field>}
  {!['Generic','Routing'].includes(c.kind)&&<Field label="Destination port"><PortInput value={c.port} onChange={port=>patch({port})}/></Field>}
  {web&&<><Field label="Method"><input value={c.method??''} placeholder="GET" onChange={e=>patch({method:e.target.value})}/></Field><Field label="Host"><input value={c.host??''} placeholder="example.net" onChange={e=>patch({host:e.target.value})}/></Field><Field label="Path"><input value={c.path??''} placeholder="/health" onChange={e=>patch({path:e.target.value})}/></Field></>}
  {c.kind==='gRPC'&&<><Field label="Service"><input value={c.service??''} onChange={e=>patch({service:e.target.value})}/></Field><Field label="Method"><input value={c.method??''} onChange={e=>patch({method:e.target.value})}/></Field></>}
  {['Generic','Routing'].includes(c.kind)&&<Field label="Label"><input value={c.label??''} onChange={e=>patch({label:e.target.value})}/></Field>}
  <ErrorText error={error}/><button type="submit" className="primary wide">{existing?'Save changes':'Add connection'}</button>
  {onDelete&&<button type="button" className="danger wide" onClick={onDelete}>Delete connection</button>}
 </form>
}
function SelectorForm({label,diagram,value,onChange,types}:{label:string;diagram:Diagram;value:ResourceSelector;onChange:(s:ResourceSelector)=>void;types:Kind[]}){
 const matches=matchResources(diagram.resources,value);
 const scopes=diagram.resources.filter(r=>isGroup(r.kind));
 const scopeLabel=(r:Resource)=>ancestors(diagram.resources,r.id).map(a=>a.name).join(' / ');
 return <fieldset className="selector-fields"><legend>{label}</legend>
  <Field label="Resource type"><select aria-label={label+' type'} value={value.kind} onChange={e=>onChange({...value,kind:e.target.value as Kind})}>{types.map(k=><option key={k}>{k}</option>)}</select></Field>
  <Field label="Scope"><select aria-label={label+' scope'} value={value.scopeId??''} onChange={e=>onChange({...value,scopeId:e.target.value||undefined})}><option value="">Entire diagram</option>{scopes.map(r=><option key={r.id} value={r.id}>{scopeLabel(r)}</option>)}</select></Field>
  <Field label="Match labels"><textarea rows={2} aria-label={label+' match labels'} autoComplete="off" spellCheck={false} data-1p-ignore="true" data-lpignore="true" data-bwignore="true" value={value.labels} onChange={e=>onChange({...value,labels:e.target.value})} placeholder="app=example, tier=backend"/></Field>
  <div className="match-preview" aria-live="polite" title={matches.map(r=>r.name).join(', ')}><strong>{matches.length} matching {matches.length===1?'resource':'resources'}</strong>{matches.length>0&&<span>{matches.slice(0,3).map(r=>r.name).join(', ')}{matches.length>3?' +'+(matches.length-3)+' more':''}</span>}</div>
 </fieldset>
}
function PolicyForm({diagram,existing,subject,onSave,onDelete}:{diagram:Diagram;existing?:Policy;subject?:string;onSave:(p:Policy)=>void;onDelete?:()=>void}){
 const subjects=diagram.resources.filter(r=>subjectKinds.includes(r.kind));
 const peers=diagram.resources.filter(r=>peerKinds.includes(r.kind));
 const selectorFor=(id:string|undefined,types:Kind[]):ResourceSelector=>{
  const resource=diagram.resources.find(r=>r.id===id&&types.includes(r.kind));
  return resource?{kind:resource.kind,labels:resource.labels??'',scopeId:resource.parentId}:{kind:'Pod',labels:''};
 };
 const [p,setP]=useState<Policy>(existing??{id:uid(),subjectSelector:selectorFor(subject,subjectKinds),peerSelector:selectorFor(undefined,peerKinds),direction:'ingress',action:'allow',kind:'NetworkPolicy',transport:'TCP'});
 const [error,setError]=useState<string>();const patch=(v:Partial<Policy>)=>setP(a=>({...a,...v}));
 const selectorMode=!!p.subjectSelector;
 function save(){
  const clean=p.action==='default-deny'?{...p,peer:undefined,peerSelector:undefined,transport:undefined,port:undefined,method:undefined,path:undefined,host:undefined}:p;
  const err=policyError(diagram,clean);if(err)setError(err);else onSave(clean);
 }
 return <form autoComplete="off" onSubmit={e=>{e.preventDefault();save();}}>
  <Field label="Policy kind"><select aria-label="Policy kind" value={p.kind} onChange={e=>patch({kind:e.target.value as Policy['kind'],method:undefined,path:undefined,host:undefined})}><option>NetworkPolicy</option><option>CiliumNetworkPolicy</option></select><small>{p.kind==='NetworkPolicy'?'NP: L3/L4 selectors and ports.':'CNP: L3/L4 and HTTP method, path, host.'}</small></Field>
  <Field label="Direction"><select value={p.direction} onChange={e=>patch({direction:e.target.value as Policy['direction']})}><option value="ingress">Ingress</option><option value="egress">Egress</option></select></Field>
  <Field label="Rule"><select value={p.action} onChange={e=>patch({action:e.target.value as Policy['action'],...(e.target.value==='allow'&&selectorMode&&!p.peerSelector?{peerSelector:selectorFor(p.peer,peerKinds),peer:undefined}:{})})}><option value="allow">Allow</option><option value="default-deny">Default deny</option></select></Field>
  {!selectorMode&&<button type="button" className="wide selector-convert" onClick={()=>patch({subject:undefined,peer:undefined,subjectSelector:selectorFor(p.subject,subjectKinds),peerSelector:p.peerSelector??selectorFor(p.peer,peerKinds)})}>Use label selectors</button>}
  {p.subjectSelector?<SelectorForm label="Subject" diagram={diagram} value={p.subjectSelector} types={subjectKinds} onChange={subjectSelector=>patch({subjectSelector,subject:undefined})}/>:<EndpointSelect label="Subject" resources={subjects} value={p.subject} onChange={subject=>patch({subject})}/>}
  {p.action==='allow'&&<>{selectorMode||p.peerSelector?<SelectorForm label={p.direction==='ingress'?'From peer':'To peer'} diagram={diagram} value={p.peerSelector??selectorFor(p.peer,peerKinds)} types={peerKinds.filter(k=>k!=='Node'||p.peerSelector?.kind==='Node')} onChange={peerSelector=>patch({peerSelector,peer:undefined})}/>:<EndpointSelect label={p.direction==='ingress'?'From peer':'To peer'} resources={peers} value={p.peer} onChange={peer=>patch({peer})}/>}
  <Field label="Transport"><select value={p.transport??''} onChange={e=>patch({transport:(e.target.value||undefined) as Transport|undefined})}><option value="">Any</option><option>TCP</option><option>UDP</option><option>SCTP</option></select></Field>
  <Field label="Destination port"><PortInput value={p.port} onChange={port=>patch({port})}/></Field>
  {p.kind==='CiliumNetworkPolicy'&&<><Field label="HTTP method"><input value={p.method??''} onChange={e=>patch({method:e.target.value})}/></Field><Field label="HTTP path"><input value={p.path??''} onChange={e=>patch({path:e.target.value})}/></Field><Field label="HTTP host"><input value={p.host??''} onChange={e=>patch({host:e.target.value})}/></Field></>}</>}
  <ErrorText error={error}/><button type="submit" className="primary wide">{existing?'Save changes':'Add policy'}</button>
  {onDelete&&<button className="danger wide" type="button" onClick={onDelete}>Delete policy</button>}
 </form>
}
export function Inspector({diagram,selection,onSave,onDelete,onClose,open,onToggle}:{diagram:Diagram;selection?:Selection;onSave:(type:NewMode,item:Item)=>void;onDelete:()=>void;onClose:()=>void;open:boolean;onToggle:()=>void}){
 if(!open)return <aside className="inspector rail"><button className="rail-toggle" onClick={onToggle} aria-label="Show properties" title="Show properties"><span aria-hidden>«</span><span className="rail-label">Properties</span>{selection&&<i className="rail-dot" title="Something is selected"/>}</button></aside>;
 if(!selection)return <aside className="inspector"><div className="panel-head"><strong>Properties</strong><button className="icon-btn" aria-label="Hide properties" title="Hide properties" onClick={onToggle}>»</button></div><div className="empty-inspector"><div className="empty-icon">⌖</div><h3>Nothing selected</h3><p>Select a resource or link on the canvas to edit its properties.</p><p>Use the toolbar to add resources, connections or policy rules.</p></div></aside>;
 const s=selection;const existing=s.id?(s.type==='resource'?diagram.resources:s.type==='connection'?diagram.connections:diagram.policies).find(x=>x.id===s.id):undefined;
 return <aside className="inspector"><div className="panel-head"><strong>{s.id?'Edit':'New'} {s.type}</strong><div className="panel-actions"><button className="icon-btn" aria-label="Hide properties" title="Hide properties" onClick={onToggle}>»</button><button className="icon-btn" aria-label="Close properties" onClick={onClose}>×</button></div></div><div className="inspector-body" key={s.type+(s.id??'new')+(s.source??'')+(s.target??'')+(s.parentId??'')}>
 {s.type==='resource'?<ResourceForm diagram={diagram} existing={existing as Resource|undefined} parentId={s.parentId} onSave={r=>onSave(s.type,r)} onDelete={s.id?onDelete:undefined}/>:s.type==='connection'?<ConnectionForm diagram={diagram} existing={existing as Connection|undefined} source={s.source} target={s.target} onSave={r=>onSave(s.type,r)} onDelete={s.id?onDelete:undefined}/>:<PolicyForm diagram={diagram} existing={existing as Policy|undefined} subject={s.parentId} onSave={r=>onSave(s.type,r)} onDelete={s.id?onDelete:undefined}/>}
 </div></aside>
}
