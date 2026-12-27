import type { NodeChange } from '@xyflow/react';
import type { ResourceNode } from './mapper';

// Copy React Flow's measured sizes onto the nodes it reports, so later node updates keep them.
// A node without measurements loses its handles until it is measured again, and its links blink for a frame.
export function applyMeasurements(nodes: ResourceNode[], changes: NodeChange<ResourceNode>[]): ResourceNode[] {
  const sizes = new Map<string, {width:number;height:number}>();
  for (const change of changes) if (change.type === 'dimensions' && change.dimensions) sizes.set(change.id, change.dimensions);
  let changed = false;
  const next = nodes.map(node => {
    const size = sizes.get(node.id);
    if (!size || (node.measured?.width === size.width && node.measured?.height === size.height)) return node;
    changed = true;
    return {...node, measured: size};
  });
  return changed ? next : nodes;
}

// Rebuilt nodes keep the measurements of the nodes they replace when their size did not change.
export function carryMeasurements(next: ResourceNode[], previous: ResourceNode[]): ResourceNode[] {
  const old = new Map(previous.map(n => [n.id, n]));
  return next.map(node => {
    const before = old.get(node.id);
    const same = before?.measured && before.style?.width === node.style?.width && before.style?.height === node.style?.height;
    return same ? {...node, measured: before.measured} : node;
  });
}
