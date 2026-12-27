import { allowedParent, isEndpoint, storedKinds, type Resource } from './resources';
import { connectionKinds, type Connection } from './connections';
import type { Policy } from './policies';
import { selectorError, subjectKinds, peerKinds } from './labels';
import type { Diagram, Bounds } from './model';

export function ancestors(resources: Resource[], id: string): Resource[] {
  const result: Resource[] = []; const seen = new Set<string>();
  let r = resources.find(r => r.id === id);
  while (r && !seen.has(r.id)) { result.push(r); seen.add(r.id); r = resources.find(a => a.id === r!.parentId); }
  return result;
}
export const namespaceOf = (d: Diagram, id: string) => ancestors(d.resources, id).find(r => r.kind === 'Namespace')?.id;
export const podOf = (d: Diagram, id: string) => ancestors(d.resources, id).find(r => r.kind === 'Pod')?.id;
export const validPort = (p: unknown) => Number.isInteger(p) && Number(p) >= 1 && Number(p) <= 65535;
export function connectionError(d: Diagram, c: Connection): string | undefined {
  const s = d.resources.find(r => r.id === c.source), t = d.resources.find(r => r.id === c.target);
  if (!s || !t || !isEndpoint(s) || !isEndpoint(t)) return 'Select two network endpoints.';
  if (s.id === t.id) return 'Choose different endpoints.';
  if (!connectionKinds.includes(c.kind)) return 'Unknown connection type.';
  if (c.port !== undefined && !validPort(c.port)) return 'Port must be between 1 and 65535.';
  if (c.kind === 'Localhost' && (s.kind !== 'Container' || t.kind !== 'Container' || !podOf(d,s.id) || podOf(d,s.id) !== podOf(d,t.id))) return 'Localhost requires two containers in the same Pod.';
  if (c.kind === 'Routing' && !((s.kind === 'Gateway' && t.kind === 'Service') || (s.kind === 'Service' && t.kind === 'Pod'))) return 'Routing links connect Gateway to Service or Service to Pod.';
}
export function policyError(d: Diagram, p: Policy): string | undefined {
  const s = d.resources.find(r => r.id === p.subject), t = d.resources.find(r => r.id === p.peer);
  if (p.subjectSelector) {const error=selectorError(d.resources,p.subjectSelector,subjectKinds);if(error)return 'Subject: '+error;}
  else if (!s || !subjectKinds.includes(s.kind)) return 'Policy subject must be a Pod, Workload, or Namespace.';
  if (!['NetworkPolicy','CiliumNetworkPolicy'].includes(p.kind) || !['ingress','egress'].includes(p.direction) || !['allow','default-deny'].includes(p.action)) return 'Unknown policy type.';
  if (p.action === 'allow') {
    if (p.peerSelector) {const error=selectorError(d.resources,p.peerSelector,peerKinds);if(error)return 'Peer: '+error;}
    else if (!t || !peerKinds.includes(t.kind) || t.id === s?.id) return 'Choose a different peer (not a container).';
  }
  if (p.port !== undefined && !validPort(p.port)) return 'Port must be between 1 and 65535.';
  if (p.kind === 'NetworkPolicy' && (p.method || p.path || p.host)) return 'HTTP criteria require CiliumNetworkPolicy.';
}
export function absoluteBounds(d: Diagram, id: string): Bounds {
  const b = d.layout[id]; if (!b) return {x:0,y:0,width:180,height:80};
  const parents = ancestors(d.resources,id).slice(1);
  return {...b, x: b.x + parents.reduce((sum,r)=>sum+(d.layout[r.id]?.x??0),0), y: b.y + parents.reduce((sum,r)=>sum+(d.layout[r.id]?.y??0),0)};
}
export function removeResource(d: Diagram, id: string): Diagram {
  const removed = new Set(d.resources.filter(r=>ancestors(d.resources,r.id).some(a=>a.id===id)).map(r=>r.id));
  return {...d, resources:d.resources.filter(r=>!removed.has(r.id)).map(r=>removed.has(r.nodeId??'')?{...r,nodeId:undefined}:r),
    connections:d.connections.filter(c=>!removed.has(c.source)&&!removed.has(c.target)), policies:d.policies.filter(p=>!removed.has(p.subject??'')&&!removed.has(p.peer??'')&&!removed.has(p.subjectSelector?.scopeId??'')&&!removed.has(p.peerSelector?.scopeId??'')),
    layout:Object.fromEntries(Object.entries(d.layout).filter(([id])=>!removed.has(id)))};
}
export function validateDiagram(value: unknown): Diagram {
  if (!value || typeof value !== 'object') throw Error('Invalid diagram.');
  const d = value as Diagram;
  if (d.version!==1 || typeof d.title!=='string' || !Array.isArray(d.resources) || !Array.isArray(d.connections) || !Array.isArray(d.policies) || !d.layout || typeof d.layout!=='object') throw Error('Unsupported diagram format.');
  const ids = new Set<string>();
  const addId = (id: unknown) => {if(typeof id!=='string'||!id||ids.has(id)) throw Error('Missing or duplicate ID.'); ids.add(id);};
  for (const r of d.resources) {
    if (!r || typeof r!=='object' || !storedKinds.includes(r.kind) || typeof r.name!=='string' || !r.name.trim() || !Array.isArray(r.ports) || r.ports.some(p=>!p||!validPort(p.port)||!['TCP','UDP','SCTP'].includes(p.protocol))) throw Error('Invalid resource or port.');
    addId(r.id);
    const parent = d.resources.find(a=>a?.id===r.parentId);
    if ((r.parentId && !parent)||!allowedParent(r.kind,parent)) throw Error('Invalid resource parent.');
    const b=d.layout[r.id]; if(!b||![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.width<=0||b.height<=0) throw Error('Invalid resource layout.');
  }
  for(const r of d.resources){if(r.parentId && ancestors(d.resources,r.parentId).some(a=>a.id===r.id))throw Error('Resource hierarchy contains a cycle.');}
  for(const c of d.connections){if(!c||typeof c!=='object')throw Error('Invalid connection.');addId(c.id);const e=connectionError(d,c);if(e)throw Error(e);}
  for(const p of d.policies){if(!p||typeof p!=='object')throw Error('Invalid policy.');addId(p.id);const e=policyError(d,p);if(e)throw Error(e);}
  return d;
}
