import test from 'node:test';
import assert from 'node:assert/strict';
import {example} from '../src/domain/example';
import {allowedParent,kinds} from '../src/domain/resources';
import {connectionError, policyError, validateDiagram, removeResource, namespaceOf, absoluteBounds} from '../src/domain/rules';
import {addResource,changeBounds} from '../src/domain/layout';
import {visibleLinks} from '../src/diagram/mapper';
import {defaultFilters} from '../src/domain/model';
import {diagramSvg,mermaid} from '../src/export';
test('example passes structural checks',()=>{assert.deepEqual(validateDiagram(example),example);assert.equal(namespaceOf(example,'c1'),'ns1');assert.equal(absoluteBounds(example,'cluster').x,22);});
test('only valid parents and types',()=>{assert.equal(allowedParent('Container',example.resources.find(r=>r.id==='pod1')),true);assert.equal(allowedParent('Cluster',example.resources.find(r=>r.id==='c1')),false);const d=structuredClone(example);d.resources[1].parentId='c1';assert.throws(()=>validateDiagram(d),/parent/);});
test('localhost only joins containers within a pod',()=>{const d=structuredClone(example);assert.match(connectionError(d,{id:'local',source:'c1',target:'c2',kind:'Localhost'})??'',/same Pod/);const c={id:'c3',kind:'Container' as const,name:'Container C',parentId:'pod1',ports:[]};const next=addResource(d,c);assert.equal(connectionError(next,{id:'local',source:'c1',target:'c3',kind:'Localhost'}),undefined);});
test('policy directions are independent and L7 requires Cilium',()=>{const d=structuredClone(example);assert.equal(policyError(d,d.policies[1]),undefined);assert.match(policyError(d,{...d.policies[1],method:'GET'})??'',/Cilium/);assert.equal(visibleLinks(d,defaultFilters).filter(l=>l.category==='ingress').length,1);assert.equal(visibleLinks(d,{...defaultFilters,ingress:false}).filter(l=>l.category==='ingress').length,0);assert.equal(visibleLinks(d,{...defaultFilters,intra:false}).some(l=>l.id==='route1'),false);});
test('deleting a resource removes descendants and references',()=>{const d=removeResource(example,'ns2');assert.equal(d.resources.some(r=>r.id==='c2'),false);assert.equal(d.policies.length,0);assert.equal(d.connections.length,0);validateDiagram(d);});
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
