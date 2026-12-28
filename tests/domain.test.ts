import test from 'node:test';
import assert from 'node:assert/strict';
import {example} from '../src/domain/example';
import {allowedParent,kinds} from '../src/domain/resources';
import {connectionError, policyError, validateDiagram, removeResource, namespaceOf, absoluteBounds} from '../src/domain/rules';
import {addResource,changeBounds} from '../src/domain/layout';
import {visibleLinks,toEdges,toNodes,policyGates,focusLinks,type Link} from '../src/diagram/mapper';
const ofPolicy=(l:Link,id:string)=>l.policyId===id||l.pairedPolicyId===id;
const onSide=(l:Link,dir:'ingress'|'egress')=>l.category===dir||l.category==='pair';
import {defaultFilters} from '../src/domain/model';
import {diagramSvg,mermaid,selectLinks} from '../src/export';
import {parseLabels,matchResources} from '../src/domain/labels';
import {policyMatches} from '../src/domain/policies';
test('example passes structural checks',()=>{assert.deepEqual(validateDiagram(example),example);assert.equal(namespaceOf(example,'c1'),'ns1');assert.equal(absoluteBounds(example,'cluster').x,22);});
test('only valid parents and types',()=>{assert.equal(allowedParent('Container',example.resources.find(r=>r.id==='pod1')),true);assert.equal(allowedParent('Cluster',example.resources.find(r=>r.id==='c1')),false);const d=structuredClone(example);d.resources[1].parentId='c1';assert.throws(()=>validateDiagram(d),/parent/);});
test('localhost only joins containers within a pod',()=>{const d=structuredClone(example);assert.match(connectionError(d,{id:'local',source:'c1',target:'c2',kind:'Localhost'})??'',/same Pod/);const c={id:'c3',kind:'Container' as const,name:'Container C',parentId:'pod1',ports:[]};const next=addResource(d,c);assert.equal(connectionError(next,{id:'local',source:'c1',target:'c3',kind:'Localhost'}),undefined);});
test('policy directions are independent and L7 requires Cilium',()=>{const d=structuredClone(example);assert.equal(policyError(d,d.policies[1]),undefined);assert.match(policyError(d,{...d.policies[1],method:'GET'})??'',/Cilium/);assert.equal(visibleLinks(d,defaultFilters).filter(l=>onSide(l,'ingress')).length,3);assert.equal(visibleLinks(d,{...defaultFilters,ingress:false}).filter(l=>onSide(l,'ingress')).length,0);assert.equal(visibleLinks(d,{...defaultFilters,intra:false}).some(l=>l.id==='route1'),false);});
test('deleting a resource removes descendants and references',()=>{const d=removeResource(example,'ns2');assert.equal(d.resources.some(r=>r.id==='c2'),false);assert.deepEqual(d.policies.map(p=>p.id),['deny1','deny2']);assert.equal(d.connections.length,0);validateDiagram(d);});
test('adding and moving resources expands ancestor groups',()=>{const d=addResource(example,{id:'extra',kind:'Container',name:'Extra',parentId:'pod1',ports:[]});assert.ok(d.layout.pod1.height>d.layout.extra.y+d.layout.extra.height);const moved=changeBounds(d,'extra',{x:1000,y:1000});assert.ok(moved.layout.dc.width>1000);});
test('export honors filters, escapes text, and keeps groups',()=>{const d={...example,title:'<Example>'};assert.ok(diagramSvg(d,defaultFilters).includes('&lt;Example&gt;'));assert.ok(mermaid(d,defaultFilters).includes('subgraph'));assert.ok(!mermaid(d,{...defaultFilters,traffic:false}).includes('HTTPS'));});

test('Node is not a new resource type, but legacy diagrams retain nodes and their references',()=>{
 assert.ok(!kinds.some(kind=>String(kind)==='Node'));
 const d=addResource(structuredClone(example),{id:'legacy-node',kind:'Node',name:'Legacy node',parentId:'cluster',ports:[]});
 d.resources.find(r=>r.id==='pod1')!.nodeId='legacy-node';
 d.connections.push({id:'legacy-link',kind:'TCP',source:'legacy-node',target:'pod1'});
 assert.deepEqual(validateDiagram(d),d);
 const removed=removeResource(d,'legacy-node');
 assert.equal(removed.resources.find(r=>r.id==='pod1')?.nodeId,undefined);
 assert.ok(!removed.connections.some(c=>c.id==='legacy-link'));
 validateDiagram(removed);
});

test('label rules match by kind, scope and all labels; edges update on label changes',()=>{
 let d=structuredClone(example);
 d=addResource(d,{id:'replica',kind:'Pod',name:'Replica',labels:'app=backend,tier=api',parentId:'ns2',ports:[]});
 d=addResource(d,{id:'other',kind:'Pod',name:'Other namespace',labels:'app=backend,tier=api',parentId:'ns1',ports:[]});
 const rule=d.policies.find(p=>p.id==='p1')!;
 assert.deepEqual(policyMatches(d.resources,rule,'subject').map(r=>r.id),['pod2','replica']);
 assert.deepEqual(matchResources(d.resources,{kind:'Pod',labels:'app=backend, tier=api',scopeId:'ns2'}).map(r=>r.id),['replica']);
 const links=toEdges(d,defaultFilters,'p1').filter(e=>ofPolicy(e.data as Link,'p1'));
 assert.equal(links.length,2);assert.ok(links.every(e=>e.selected));assert.notEqual(links[0].id,links[1].id);
 d.resources.find(r=>r.id==='replica')!.labels='app=other';
 assert.equal(visibleLinks(d,defaultFilters).filter(l=>ofPolicy(l,'p1')).length,1);
 d=removeResource(d,'pod2');
 assert.equal(visibleLinks(d,defaultFilters).filter(l=>ofPolicy(l,'p1')).length,0);
 assert.ok(d.policies.some(p=>p.id==='p1'));
 assert.equal(policyError(d,rule),undefined);
 validateDiagram(d);
});
test('selector validation, legacy rules and default-deny rendering',()=>{
 const d=structuredClone(example);
 assert.throws(()=>parseLabels('app=a,app=b'),/unique/);
 assert.match(policyError(d,{...d.policies[1],subjectSelector:{kind:'Pod',labels:''}})??'',/at least one/);
 assert.match(policyError(d,{...d.policies[1],subjectSelector:{kind:'Pod',labels:'app=backend',scopeId:'missing'}})??'',/scope/);
 assert.equal(toNodes(d).find(n=>n.id==='ns2')?.data.denies[0],'ingress');
 assert.ok(diagramSvg(d,defaultFilters).includes('DENY IN'));
 assert.ok(mermaid(d,defaultFilters).includes('team=backend'));
 d.policies=[{id:'old',subject:'pod1',peer:'pod2',direction:'egress',action:'allow',kind:'NetworkPolicy'}];
 assert.deepEqual(validateDiagram(d),d);
 assert.ok(visibleLinks(d,defaultFilters).some(l=>l.id==='old'&&l.source==='pod1'&&l.target==='pod2'));
 assert.equal(removeResource(d,'pod2').policies.length,0);
});

test('ingress and egress attach to their subject gate only and follow filters',()=>{
 const d=structuredClone(example);
 const edges=toEdges(d,defaultFilters);
 const ingress=edges.find(e=>e.data?.policyId==='p3')!,egress=edges.find(e=>e.data?.policyId==='p5')!;
 assert.equal(ingress.target,'pod2');assert.equal(ingress.targetHandle,'policy-ingress');assert.notEqual(ingress.sourceHandle,'policy-egress');
 assert.equal(egress.source,'pod2');assert.equal(egress.sourceHandle,'policy-egress');assert.notEqual(egress.targetHandle,'policy-ingress');
 assert.ok(String(ingress.data?.detail).includes('NP'));assert.equal(ingress.data?.label,'tcp:8443');
 const gates=policyGates(d,defaultFilters);
 assert.equal(gates.get('pod2')?.ingress?.length,3);assert.equal(gates.get('pod1')?.egress?.length,1);
 assert.equal(gates.get('ns2')?.ingress?.[0].action,'default-deny');
 const hidden={...defaultFilters,ingress:false};
 assert.equal(policyGates(d,hidden).get('pod2')?.ingress,undefined);assert.equal(policyGates(d,hidden).get('pod2')?.egress?.length,3);
 assert.deepEqual(toNodes(d,undefined,hidden).find(n=>n.id==='ns2')?.data.denies,['egress']);
 assert.ok(!toEdges(d,hidden).some(e=>e.targetHandle==='policy-ingress'));
 assert.ok(diagramSvg(d,defaultFilters).includes('>INGRESS</text>'));
 assert.ok(!diagramSvg(d,hidden).includes('>INGRESS</text>'));
 assert.ok(mermaid(d,defaultFilters).includes('_ingress["Ingress"]'));
 d.policies[1].kind='CiliumNetworkPolicy';d.policies[1].method='GET';d.policies[1].path='/health';
 assert.ok(visibleLinks(d,defaultFilters).find(l=>l.policyId==='p1')?.detail.includes('CNP · TCP 8443 GET /health'));
});

test('default deny directions coexist and are filtered independently',()=>{
 const d=structuredClone(example);
 const both=toNodes(d).find(n=>n.id==='pod2')!.data.denies;
 assert.deepEqual(both,['ingress','egress']);
 const ingressOnly={...defaultFilters,egress:false};
 const egressOnly={...defaultFilters,ingress:false};
 assert.deepEqual(toNodes(d,undefined,ingressOnly).find(n=>n.id==='pod2')!.data.denies,['ingress']);
 assert.deepEqual(toNodes(d,undefined,egressOnly).find(n=>n.id==='pod2')!.data.denies,['egress']);
 assert.ok(diagramSvg(d,defaultFilters).includes('DENY IN')&&diagramSvg(d,defaultFilters).includes('DENY OUT'));
 assert.ok(!diagramSvg(d,ingressOnly).includes('DENY OUT'));
 assert.ok(!diagramSvg(d,egressOnly).includes('DENY IN'));
 assert.equal(visibleLinks(d,defaultFilters).filter(l=>onSide(l,'egress')).length,3);
 assert.equal(visibleLinks(d,defaultFilters).filter(l=>onSide(l,'ingress')).length,3);
});

test('matching egress and ingress rules are drawn as one link between both gates',()=>{
 const d=structuredClone(example);
 const pairs=visibleLinks(d,defaultFilters).filter(l=>l.category==='pair');
 assert.deepEqual(pairs.map(l=>[l.policyId,l.pairedPolicyId,l.source,l.target]),[['p2','p1','pod1','pod2'],['p4','p6','pod2','pod3']]);
 const edge=toEdges(d,defaultFilters,'p1').find(e=>e.data?.category==='pair'&&e.data?.pairedPolicyId==='p1')!;
 assert.equal(edge.sourceHandle,'policy-egress');assert.equal(edge.targetHandle,'policy-ingress');assert.ok(edge.selected);
 assert.match(mermaid(d,defaultFilters),/_egress -- "tcp:8443" -->  n\d+_ingress/);
 d.policies.find(p=>p.id==='p1')!.port=9443;
 assert.ok(!visibleLinks(d,defaultFilters).some(l=>ofPolicy(l,'p1')&&l.category==='pair'));
 const egressOnly=visibleLinks(structuredClone(example),{...defaultFilters,ingress:false});
 assert.ok(egressOnly.every(l=>l.category!=='pair')&&egressOnly.some(l=>l.policyId==='p2'));
});

test('gates sit on the side that faces their peers',()=>{
 const d=structuredClone(example);
 assert.deepEqual(toNodes(d).find(n=>n.id==='pod2')!.data.sides,{ingress:'left',egress:'right'});
 d.layout.ns1.x=1700;
 assert.deepEqual(toNodes(d).find(n=>n.id==='pod2')!.data.sides,{ingress:'right',egress:'right'});
 assert.equal(toNodes(d).find(n=>n.id==='pod1')!.data.sides.egress,'left');
 assert.ok(diagramSvg(d,defaultFilters).includes('>EGRESS</text>'));
});

test('selecting a resource shows only links of it and its descendants',()=>{
 const d=structuredClone(example);
 const all=toEdges(d,defaultFilters);
 const ns=toEdges(d,defaultFilters,'ns1'),pod=toEdges(d,defaultFilters,'pod1');
 const under=(id:string,root:string)=>id===root||d.resources.find(r=>r.id===id)?.parentId===root||d.resources.find(r=>r.id===d.resources.find(x=>x.id===id)?.parentId)?.parentId===root;
 assert.ok(ns.length>0&&ns.length<all.length);
 assert.ok(ns.every(e=>under(e.source,'ns1')||under(e.target,'ns1')));
 assert.ok(pod.length<=ns.length&&pod.every(e=>under(e.source,'pod1')||under(e.target,'pod1')));
 assert.equal(toEdges(d,defaultFilters,'p1').length,all.length);
});

test('egress and ingress rules that select the same traffic at different levels merge into one link',()=>{
 const d=structuredClone(example);
 const p1=d.policies.find(p=>p.id==='p1')!;
 p1.subjectSelector={kind:'Namespace',labels:'team=backend',scopeId:'cluster'};
 const pair=visibleLinks(d,defaultFilters).find(l=>l.category==='pair'&&l.pairedPolicyId==='p1')!;
 assert.equal(pair.source,'pod1');assert.equal(pair.target,'ns2');
 assert.deepEqual(pair.via,{source:'pod1',target:'pod2'});
 assert.equal(pair.label,'tcp:8443');assert.match(pair.detail,/ · Pod A → Pod B$/);
 assert.ok(toEdges(d,defaultFilters,'pod2').some(e=>e.id===pair.id),'focus on the narrower pod keeps the link');
});

test('selecting a Pod also keeps the rules on its namespace, marked inherited; selecting the namespace does not',()=>{
 const d=structuredClone(example);
 d.policies.push({id:'nsRule',subjectSelector:{kind:'Namespace',labels:'team=frontend',scopeId:'cluster'},peerSelector:{kind:'Pod',labels:'app=storage',scopeId:'ns3'},direction:'egress',action:'allow',kind:'NetworkPolicy',transport:'TCP',port:9000});
 const visible=visibleLinks(d,defaultFilters);
 const nsLink=visible.find(l=>l.policyId==='nsRule')!;
 assert.equal(nsLink.source,'ns1');
 const podFocus=focusLinks(d,visible,'pod1');
 assert.equal(podFocus.find(l=>l.policyId==='nsRule')?.inherited,true);
 const nsFocus=focusLinks(d,visible,'ns1');
 assert.ok(nsFocus.some(l=>l.policyId==='nsRule'));
 assert.equal(nsFocus.find(l=>l.policyId==='nsRule')?.inherited,undefined);
});

test('exports can keep only connections or only policy rules',()=>{
 const d=structuredClone(example);
 const traffic=selectLinks(d,{...defaultFilters,ingress:false,egress:false});
 assert.equal(traffic.policies.length,0);assert.equal(traffic.connections.length,d.connections.length);
 const policies=selectLinks(d,{...defaultFilters,traffic:false});
 assert.equal(policies.connections.length,0);assert.equal(policies.policies.length,d.policies.length);
 const ingress=selectLinks(d,{...defaultFilters,traffic:false,egress:false});
 assert.ok(ingress.policies.length>0&&ingress.policies.every(p=>p.direction==='ingress'));
 assert.deepEqual(validateDiagram(policies),policies);
 assert.ok(!diagramSvg(d,{...defaultFilters,ingress:false,egress:false}).includes('>INGRESS</text>'));
});
