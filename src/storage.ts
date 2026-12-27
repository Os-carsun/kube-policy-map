import type { Diagram } from './domain/model';
import { validateDiagram } from './domain/rules';
const key = 'kube-policy-map:v1';
export function loadDiagram(): Diagram | undefined {
  try { const data=localStorage.getItem(key);return data?validateDiagram(JSON.parse(data)):undefined; } catch { return undefined; }
}
export function saveDiagram(d: Diagram) {localStorage.setItem(key,JSON.stringify(d));}
export function parseDiagram(text: string) {return validateDiagram(JSON.parse(text));}
export interface Panels {explorer: boolean; inspector: boolean}
const panelKey = 'kube-policy-map:panels';
export function loadPanels(): Panels {
  try { const p=JSON.parse(localStorage.getItem(panelKey)??'{}');return {explorer:p.explorer!==false,inspector:p.inspector!==false}; } catch { return {explorer:true,inspector:true}; }
}
export function savePanels(p: Panels) {localStorage.setItem(panelKey,JSON.stringify(p));}
