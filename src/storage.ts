import type { Diagram } from './domain/model';
import { validateDiagram } from './domain/rules';
const key = 'kube-policy-map:v1';
export function loadDiagram(): Diagram | undefined {
  try { const data=localStorage.getItem(key);return data?validateDiagram(JSON.parse(data)):undefined; } catch { return undefined; }
}
export function saveDiagram(d: Diagram) {localStorage.setItem(key,JSON.stringify(d));}
export function parseDiagram(text: string) {return validateDiagram(JSON.parse(text));}
