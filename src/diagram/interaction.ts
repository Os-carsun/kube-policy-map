import type { NodeChange } from '@xyflow/react';
import type { Diagram } from '../domain/model';
import { changeBounds } from '../domain/layout';
import type { ResourceNode } from './mapper';

export interface LayoutInteraction {
  diagram: Diagram;
  active: ReadonlySet<string>;
}

export function applyLayoutChanges(state: LayoutInteraction, changes: NodeChange<ResourceNode>[]): LayoutInteraction {
  let diagram = state.diagram;
  const active = new Set(state.active);
  for (const change of changes) {
    if (change.type === 'position') {
      if (change.dragging === true) active.add('drag:' + change.id);
      if (change.dragging === false) active.delete('drag:' + change.id);
      if (change.position) diagram = changeBounds(diagram, change.id, change.position);
    } else if (change.type === 'dimensions' && change.resizing !== undefined) {
      if (change.resizing) active.add('resize:' + change.id);
      else active.delete('resize:' + change.id);
      if (change.dimensions) diagram = changeBounds(diagram, change.id, change.dimensions);
    }
  }
  if (diagram === state.diagram && active.size === state.active.size && [...active].every(id => state.active.has(id))) return state;
  return { diagram, active };
}

export function updateLayoutNodes(nodes: ResourceNode[], state: LayoutInteraction): ResourceNode[] {
  let changed = false;
  const next = nodes.map(node => {
    const b = state.diagram.layout[node.id];
    if (!b) return node;
    const dragging = state.active.has('drag:' + node.id);
    const resizing = state.active.has('resize:' + node.id);
    const moved = node.position.x !== b.x || node.position.y !== b.y;
    const resized = node.style?.width !== b.width || node.style?.height !== b.height;
    if (!moved && !resized && !!node.dragging === dragging && !!node.resizing === resizing) return node;
    changed = true;
    return {
      ...node,
      position: moved ? {x:b.x,y:b.y} : node.position,
      style: resized ? {...node.style,width:b.width,height:b.height} : node.style,
      dragging,
      resizing,
    };
  });
  return changed ? next : nodes;
}

// Copy React Flow's measured sizes onto the nodes it reports, so later node updates keep them.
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
