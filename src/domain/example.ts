import type { Diagram } from './model';
export const example: Diagram = {
  version:1, title:'Example topology',
  resources:[
    {id:'dc',kind:'Datacenter',name:'Datacenter A',ports:[]},
    {id:'cluster',kind:'Cluster',name:'Cluster A',parentId:'dc',ports:[]},
    {id:'ns1',kind:'Namespace',name:'Namespace A',parentId:'cluster',ports:[]},
    {id:'ns2',kind:'Namespace',name:'Namespace B',parentId:'cluster',ports:[]},
    {id:'pod1',kind:'Pod',name:'Pod A',parentId:'ns1',ports:[]},
    {id:'pod2',kind:'Pod',name:'Pod B',parentId:'ns2',ports:[]},
    {id:'c1',kind:'Container',name:'Container A',parentId:'pod1',ports:[{port:8080,protocol:'TCP'}]},
    {id:'c2',kind:'Container',name:'Container B',parentId:'pod2',ports:[{port:8443,protocol:'TCP'}]},
    {id:'s1',kind:'Service',name:'Service A',parentId:'ns2',ports:[{port:443,protocol:'TCP'}],serviceType:'ClusterIP'},
  ],
  connections:[{id:'traffic1',source:'pod1',target:'s1',kind:'HTTPS',transport:'TCP',port:443,method:'GET',path:'/health'},{id:'route1',source:'s1',target:'pod2',kind:'Routing'}],
  policies:[{id:'deny1',subject:'ns2',kind:'NetworkPolicy',direction:'ingress',action:'default-deny'},{id:'p1',subject:'pod2',peer:'pod1',direction:'ingress',action:'allow',kind:'NetworkPolicy',transport:'TCP',port:8443},{id:'p2',subject:'pod1',peer:'pod2',direction:'egress',action:'allow',kind:'NetworkPolicy',transport:'TCP',port:8443}],
  layout:{
    dc:{x:0,y:0,width:920,height:505},cluster:{x:22,y:50,width:876,height:433},
    ns1:{x:24,y:54,width:315,height:348},ns2:{x:485,y:54,width:365,height:348},
    pod1:{x:18,y:90,width:279,height:155},pod2:{x:18,y:167,width:315,height:155},
    c1:{x:18,y:47,width:243,height:88},c2:{x:18,y:47,width:279,height:88},
    s1:{x:30,y:57,width:245,height:88}
  }
};
