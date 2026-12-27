import type { Diagram } from './model';
export const example: Diagram = {
  version:1, title:'Example topology',
  resources:[
    {id:'dc',kind:'Datacenter',name:'Datacenter A',labels:'region=region-a',ports:[]},
    {id:'cluster',kind:'Cluster',name:'Cluster A',labels:'environment=demo',parentId:'dc',ports:[]},
    {id:'ns1',kind:'Namespace',name:'Namespace A',labels:'team=frontend',parentId:'cluster',ports:[]},
    {id:'ns2',kind:'Namespace',name:'Namespace B',labels:'team=backend',parentId:'cluster',ports:[]},
    {id:'pod1',kind:'Pod',name:'Pod A',labels:'app=frontend',parentId:'ns1',ports:[]},
    {id:'pod2',kind:'Pod',name:'Pod B',labels:'app=backend',parentId:'ns2',ports:[]},
    {id:'c1',kind:'Container',name:'Container A',labels:'component=web',parentId:'pod1',ports:[{port:8080,protocol:'TCP'}]},
    {id:'c2',kind:'Container',name:'Container B',labels:'component=worker',parentId:'pod2',ports:[{port:8443,protocol:'TCP'}]},
    {id:'ns3',kind:'Namespace',name:'Namespace C',labels:'team=storage',parentId:'cluster',ports:[]},
    {id:'pod3',kind:'Pod',name:'Pod C',labels:'app=storage',parentId:'ns3',ports:[{port:5432,protocol:'TCP'},{port:8080,protocol:'TCP'}]},
    {id:'pod4',kind:'Pod',name:'Pod D',labels:'app=monitor',parentId:'ns1',ports:[]},
    {id:'s1',kind:'Service',name:'Service A',labels:'app=backend',parentId:'ns2',ports:[{port:443,protocol:'TCP'}],serviceType:'ClusterIP'},
  ],
  connections:[{id:'traffic1',source:'pod1',target:'s1',kind:'HTTPS',transport:'TCP',port:443,method:'GET',path:'/health'},{id:'route1',source:'s1',target:'pod2',kind:'Routing'}],
  policies:[{id:'deny1',subjectSelector:{kind:'Namespace',labels:'team=backend',scopeId:'cluster'},kind:'NetworkPolicy',direction:'ingress',action:'default-deny'},{id:'p1',subjectSelector:{kind:'Pod',labels:'app=backend',scopeId:'ns2'},peerSelector:{kind:'Pod',labels:'app=frontend',scopeId:'ns1'},direction:'ingress',action:'allow',kind:'NetworkPolicy',transport:'TCP',port:8443},{id:'p2',subjectSelector:{kind:'Pod',labels:'app=frontend',scopeId:'ns1'},peerSelector:{kind:'Pod',labels:'app=backend',scopeId:'ns2'},direction:'egress',action:'allow',kind:'NetworkPolicy',transport:'TCP',port:8443},
    {id:'deny2',subjectSelector:{kind:'Namespace',labels:'team=backend',scopeId:'cluster'},kind:'NetworkPolicy',direction:'egress',action:'default-deny'},
    {id:'deny3',subjectSelector:{kind:'Pod',labels:'app=backend',scopeId:'ns2'},kind:'NetworkPolicy',direction:'ingress',action:'default-deny'},
    {id:'deny4',subjectSelector:{kind:'Pod',labels:'app=backend',scopeId:'ns2'},kind:'NetworkPolicy',direction:'egress',action:'default-deny'},
    {id:'p3',subjectSelector:{kind:'Pod',labels:'app=backend',scopeId:'ns2'},peerSelector:{kind:'Pod',labels:'app=monitor',scopeId:'ns1'},direction:'ingress',action:'allow',kind:'CiliumNetworkPolicy',transport:'TCP',port:8443,method:'GET',path:'/health'},
    {id:'p4',subjectSelector:{kind:'Pod',labels:'app=backend',scopeId:'ns2'},peerSelector:{kind:'Pod',labels:'app=storage',scopeId:'ns3'},direction:'egress',action:'allow',kind:'NetworkPolicy',transport:'TCP',port:5432},
    {id:'p5',subjectSelector:{kind:'Pod',labels:'app=backend',scopeId:'ns2'},peerSelector:{kind:'Pod',labels:'app=storage',scopeId:'ns3'},direction:'egress',action:'allow',kind:'CiliumNetworkPolicy',transport:'TCP',port:8080,method:'GET',path:'/ready'},
    {id:'p6',subjectSelector:{kind:'Pod',labels:'app=storage',scopeId:'ns3'},peerSelector:{kind:'Pod',labels:'app=backend',scopeId:'ns2'},direction:'ingress',action:'allow',kind:'NetworkPolicy',transport:'TCP',port:5432}
  ],
  layout:{
    dc:{x:0,y:0,width:1665,height:660},cluster:{x:22,y:50,width:1621,height:588},
    ns1:{x:24,y:54,width:315,height:506},ns2:{x:620,y:54,width:365,height:506},ns3:{x:1270,y:54,width:325,height:506},
    pod1:{x:18,y:90,width:279,height:155},pod2:{x:18,y:187,width:315,height:185},pod3:{x:25,y:187,width:275,height:155},pod4:{x:18,y:325,width:279,height:110},
    c1:{x:18,y:47,width:243,height:88},c2:{x:18,y:47,width:279,height:88},
    s1:{x:30,y:57,width:245,height:88}
  }
};
