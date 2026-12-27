import type { Transport, Resource } from './resources';
import { matchResources, type ResourceSelector } from './labels';
export type Direction = 'ingress' | 'egress';
export interface Policy {
  id: string; subject?: string; peer?: string; direction: Direction;
  subjectSelector?: ResourceSelector; peerSelector?: ResourceSelector;
  action: 'allow' | 'default-deny'; kind: 'NetworkPolicy' | 'CiliumNetworkPolicy';
  transport?: Transport; port?: number; method?: string; path?: string; host?: string;
}
export function policyCriteria(p: Policy) {
  const kind=p.kind==='CiliumNetworkPolicy'?'CNP':'NP';
  const criteria=[p.transport,p.port,p.method,p.path,p.host].filter(Boolean).join(' ');
  return kind+' · '+(p.action==='default-deny'?'Default deny':criteria||'Any');
}
export function policyLabel(p: Policy) {
  return (p.direction==='ingress'?'Ingress':'Egress')+' · '+policyCriteria(p);
}
export function policyMatches(resources: Resource[], p: Policy, side: 'subject'|'peer'): Resource[] {
  const selector = side==='subject'?p.subjectSelector:p.peerSelector;
  return selector ? matchResources(resources,selector) : resources.filter(r=>r.id===p[side]);
}
export function policyEndpoints(resources: Resource[], p: Policy) {
  const subjects=policyMatches(resources,p,'subject'), peers=policyMatches(resources,p,'peer');
  return subjects.flatMap(s=>peers.filter(t=>s.id!==t.id).map(t=>p.direction==='ingress'?{source:t.id,target:s.id}:{source:s.id,target:t.id}));
}
export function denyDirections(resources: Resource[], policies: Policy[], id: string) {
  return [...new Set(policies.filter(p=>p.action==='default-deny'&&policyMatches(resources,p,'subject').some(r=>r.id===id)).map(p=>p.direction))];
}
