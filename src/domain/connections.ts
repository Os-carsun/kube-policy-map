import type { Transport } from './resources';
export const connectionKinds = ['TCP', 'UDP', 'SCTP', 'HTTP', 'HTTPS', 'gRPC', 'Localhost', 'Generic', 'Routing'] as const;
export type ConnectionKind = typeof connectionKinds[number];
export interface Connection {
  id: string; source: string; target: string; kind: ConnectionKind;
  transport?: Transport; port?: number; method?: string; path?: string; host?: string; service?: string; label?: string;
}
export const defaultTransport = (kind: ConnectionKind): Transport | undefined =>
  kind === 'Generic' || kind === 'Routing' ? undefined : kind === 'UDP' ? 'UDP' : kind === 'SCTP' ? 'SCTP' : 'TCP';
export function connectionLabel(c: Connection) {
  if (c.kind === 'Generic' || c.kind === 'Routing') return c.label || c.kind;
  if (['HTTP', 'HTTPS'].includes(c.kind)) return [c.kind, c.port, c.method, c.host, c.path].filter(Boolean).join(' ');
  if (c.kind === 'gRPC') return [c.kind, c.port, c.service, c.method].filter(Boolean).join(' ');
  return [c.kind, c.kind === 'Localhost' ? c.transport : '', c.port].filter(Boolean).join(' ');
}
