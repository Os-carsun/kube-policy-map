import type { Resource } from './resources';
import type { Connection } from './connections';
import type { Policy } from './policies';
export interface Bounds { x: number; y: number; width: number; height: number }
export interface Diagram {
  version: 1; title: string; resources: Resource[]; connections: Connection[]; policies: Policy[];
  layout: Record<string, Bounds>;
}
export interface Filters { traffic: boolean; ingress: boolean; egress: boolean; intra: boolean }
export const defaultFilters: Filters = { traffic: true, ingress: true, egress: true, intra: true };
export const emptyDiagram = (): Diagram => ({version: 1, title: 'Untitled diagram', resources: [], connections: [], policies: [], layout: {}});
