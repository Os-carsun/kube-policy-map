import { isGroup, type Kind, type Resource } from './resources';

export interface ResourceSelector {
  kind: Kind;
  labels: string;
  scopeId?: string;
}

// Equality selectors: comma or newline separated key=value pairs.
export function parseLabels(text: string): Map<string,string> {
  const labels = new Map<string,string>();
  for (const entry of text.split(/[,\n]/).map(s=>s.trim()).filter(Boolean)) {
    const match = entry.match(/^([^\s=,]+)\s*=\s*([^\s=,]*)$/);
    if (!match || labels.has(match[1])) throw Error('Use unique key=value labels, separated by commas or newlines.');
    labels.set(match[1],match[2]);
  }
  return labels;
}
export const subjectKinds: Kind[] = ['Pod','Workload','Namespace'];
export const peerKinds: Kind[] = ['Pod','Workload','Namespace','Service','Gateway','External resource','Node'];

export function selectorError(resources: Resource[], selector: ResourceSelector, kinds: Kind[]): string|undefined {
  if (!selector || !kinds.includes(selector.kind) || typeof selector.labels !== 'string') return 'Choose a valid selector type.';
  if (selector.scopeId !== undefined && !resources.some(r=>r.id===selector.scopeId&&isGroup(r.kind))) return 'Choose a valid selector scope.';
  try {
    if (!parseLabels(selector.labels).size) return 'Enter at least one label to match.';
  } catch(e) {return (e as Error).message;}
}
export function matchResources(resources: Resource[], selector: ResourceSelector): Resource[] {
  let expected: Map<string,string>;
  try {expected=parseLabels(selector.labels);} catch {return [];}
  if (!expected.size) return [];
  const byId=new Map(resources.map(r=>[r.id,r]));
  function inScope(r: Resource) {
    if (!selector.scopeId) return true;
    const seen=new Set<string>();
    let parent=r.parentId;
    while(parent&&!seen.has(parent)){
      if(parent===selector.scopeId)return true;
      seen.add(parent);parent=byId.get(parent)?.parentId;
    }
    return false;
  }
  return resources.filter(r=>{
    if(r.kind!==selector.kind||!inScope(r))return false;
    try {
      const actual=parseLabels(r.labels??'');
      return [...expected].every(([key,value])=>actual.get(key)===value);
    } catch {return false;}
  });
}
