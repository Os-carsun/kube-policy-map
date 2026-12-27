export const kinds = ['Datacenter', 'Cluster', 'Namespace', 'Workload', 'Pod', 'Container', 'Service', 'Gateway', 'External resource'] as const;
// Preserve Node in existing diagrams without offering it for new resources.
export const storedKinds = [...kinds, 'Node'] as const;
export type Kind = typeof storedKinds[number];
export type Transport = 'TCP' | 'UDP' | 'SCTP';
export interface Port { name?: string; port: number; protocol: Transport }
export interface Resource {
  id: string; kind: Kind; name: string; parentId?: string;
  ports: Port[]; labels?: string; image?: string; workloadKind?: 'Deployment' | 'StatefulSet' | 'DaemonSet';
  address?: string; serviceType?: string; selector?: string; nodeId?: string;
}
export const parentKinds: Record<Kind, readonly (Kind | null)[]> = {
  Datacenter: [null], Cluster: ['Datacenter'], Namespace: ['Cluster'], Node: ['Cluster'],
  Workload: ['Namespace'], Pod: ['Namespace', 'Workload'], Container: ['Pod'],
  Service: ['Namespace'], Gateway: ['Namespace'], 'External resource': [null, 'Datacenter'],
};
export const groupKinds: Kind[] = ['Datacenter', 'Cluster', 'Namespace', 'Workload', 'Pod'];
export const isGroup = (kind: Kind) => groupKinds.includes(kind);
export const hasPorts = (kind: Kind) => ['Container', 'Pod', 'Service', 'Gateway', 'External resource'].includes(kind);
export const endpointKinds: Kind[] = ['Node', 'Workload', 'Pod', 'Container', 'Service', 'Gateway', 'External resource'];
export const isEndpoint = (r: Resource) => endpointKinds.includes(r.kind);
export const uid = () => crypto.randomUUID();
export function allowedParent(kind: Kind, parent?: Resource) { return parentKinds[kind].includes(parent?.kind ?? null); }
