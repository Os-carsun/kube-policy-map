import type { Transport } from './resources';
export type Direction = 'ingress' | 'egress';
export interface Policy {
  id: string; subject: string; peer?: string; direction: Direction;
  action: 'allow' | 'default-deny'; kind: 'NetworkPolicy' | 'CiliumNetworkPolicy';
  transport?: Transport; port?: number; method?: string; path?: string; host?: string;
}
export function policyLabel(p: Policy) {
  return [p.direction === 'ingress' ? 'Ingress' : 'Egress', p.transport, p.port, p.method, p.path, p.host].filter(Boolean).join(' ');
}
export function policyEndpoints(p: Policy) {
  return p.direction === 'ingress' ? { source: p.peer!, target: p.subject } : { source: p.subject, target: p.peer! };
}
