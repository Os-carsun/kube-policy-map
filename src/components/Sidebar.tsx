import {useState} from 'react';
import type {Diagram} from '../domain/model';
import {kindCode} from '../diagram/ResourceNode';
import {connectionLabel} from '../domain/connections';
import {policyLabel,policyMatches} from '../domain/policies';
export function Sidebar({diagram,selected,onSelect,onAdd,open,onToggle}:{diagram:Diagram;selected?:string;onSelect:(id:string)=>void;onAdd:(id?:string)=>void;open:boolean;onToggle:()=>void}){
 const [collapsed,setCollapsed]=useState<Set<string>>(new Set());
 const [tab,setTab]=useState<'resources'|'links'>('resources');
 const toggle=(id:string)=>setCollapsed(v=>{const n=new Set(v);if(n.has(id))n.delete(id);else n.add(id);return n;});
 function tree(parentId?:string,depth=0){return diagram.resources.filter(r=>r.parentId===parentId).map(r=>{
  const children=diagram.resources.some(c=>c.parentId===r.id);
  return <div key={r.id}><div className={`tree-row ${selected===r.id?'active':''}`} style={{paddingLeft:10+depth*15}}><button className="disclosure" aria-label={collapsed.has(r.id)?'Expand':'Collapse'} style={{visibility:children?'visible':'hidden'}} onClick={()=>toggle(r.id)}>{collapsed.has(r.id)?'▸':'▾'}</button><button className="tree-item" onClick={()=>onSelect(r.id)}><span className="tree-kind">{kindCode[r.kind]}</span><span title={r.name}>{r.name}</span></button><button className="tree-add" aria-label={`Add child to ${r.name}`} onClick={()=>onAdd(r.id)}>+</button></div>{!collapsed.has(r.id)&&tree(r.id,depth+1)}</div>
 })}
 const name=(id?:string)=>diagram.resources.find(r=>r.id===id)?.name??'Unknown';
 const policyName=(p:Diagram['policies'][number],side:'subject'|'peer')=>{
  const selector=side==='subject'?p.subjectSelector:p.peerSelector;
  return selector?`${selector.kind}: ${selector.labels} (${policyMatches(diagram.resources,p,side).length})`:name(p[side]);
 };
 if(!open)return <aside className="sidebar rail"><button className="rail-toggle" onClick={onToggle} aria-label="Show explorer" title="Show explorer"><span aria-hidden>»</span><span className="rail-label">Explorer</span></button></aside>;
 return <aside className="sidebar">
 <div className="panel-head"><strong>Explorer</strong><div className="panel-actions"><button className="icon-btn" onClick={()=>onAdd()} aria-label="Add resource">+</button><button className="icon-btn" onClick={onToggle} aria-label="Hide explorer" title="Hide explorer">«</button></div></div>
 <div className="sidebar-tabs"><button className={tab==='resources'?'active':''} onClick={()=>setTab('resources')}>Resources <span>{diagram.resources.length}</span></button><button className={tab==='links'?'active':''} onClick={()=>setTab('links')}>Links <span>{diagram.connections.length+diagram.policies.length}</span></button></div>
 <div className="tree">{tab==='resources'?(diagram.resources.length?tree():<p className="muted inset">Add a resource to start.</p>):<>
 <div className="section-label">Connections</div>{diagram.connections.map(c=><button className={`link-row ${c.id===selected?'active':''}`} key={c.id} onClick={()=>onSelect(c.id)}><b className="link-color traffic"/><span><strong>{connectionLabel(c)}</strong><small>{name(c.source)} → {name(c.target)}</small></span></button>)}
 <div className="section-label">Policy rules</div>{diagram.policies.map(p=><button className={`link-row ${p.id===selected?'active':''}`} key={p.id} onClick={()=>onSelect(p.id)}><b className={`link-color ${p.direction}`}/><span><strong>{policyLabel(p)}</strong><small>{policyName(p,'subject')}{p.action==='allow'?' · '+policyName(p,'peer'):''}</small></span></button>)}
 </>}</div>
 <div className="sidebar-footer"><span>Local workspace</span><small>Diagrams stay in your browser.</small></div>
 </aside>
}
