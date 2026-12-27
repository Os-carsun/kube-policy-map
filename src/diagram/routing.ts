// Orthogonal link routing that keeps links off resources and away from each other.
// All links share one sparse grid built from obstacle edges plus parallel lanes beside them. Links are routed one
// after another, shortest first; a link pays extra for bends, for running along an earlier link and for crossing one.
export type Side = 'left'|'right'|'top'|'bottom';
export interface Point {x:number;y:number}
export interface Box {x:number;y:number;width:number;height:number}
export interface Obstacle extends Box {margin:number}
/** A place where a link may attach: a point on a resource or gate edge and the side it leaves through. */
export interface Endpoint {point:Point;side:Side}
export interface RouteRequest {id:string;starts:Endpoint[];ends:Endpoint[];obstacles:Obstacle[]}
export interface Route {points:Point[];start:Endpoint;end:Endpoint}
export const routeGeometry = {margin:14, tight:4, stub:18, lane:10, lanes:2, bend:60, overlap:160, cross:90, corner:8};
type Dir = 0|1|2|3; // right, down, left, up
const sideDir:Record<Side,Dir> = {right:0,bottom:1,left:2,top:3};
const unit:Record<Dir,Point> = {0:{x:1,y:0},1:{x:0,y:1},2:{x:-1,y:0},3:{x:0,y:-1}};
const move=(p:Point,side:Side,d:number):Point=>({x:p.x+unit[sideDir[side]].x*d,y:p.y+unit[sideDir[side]].y*d});
const inside=(p:Point,b:Box)=>p.x>b.x&&p.x<b.x+b.width&&p.y>b.y&&p.y<b.y+b.height;
const grow=(o:Obstacle):Box=>({x:o.x-o.margin,y:o.y-o.margin,width:o.width+2*o.margin,height:o.height+2*o.margin});
const distance=(a:Point,b:Point)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);

class Heap {
  private keys:number[]=[];private values:number[]=[];
  get size(){return this.keys.length;}
  push(key:number,value:number){const k=this.keys,v=this.values;k.push(key);v.push(value);let i=k.length-1;while(i>0){const p=(i-1)>>1;if(k[p]<=k[i])break;[k[p],k[i]]=[k[i],k[p]];[v[p],v[i]]=[v[i],v[p]];i=p;}}
  pop():number{const k=this.keys,v=this.values,top=v[0],lk=k.pop()!,lv=v.pop()!;if(k.length){k[0]=lk;v[0]=lv;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<k.length&&k[l]<k[m])m=l;if(r<k.length&&k[r]<k[m])m=r;if(m===i)break;[k[m],k[i]]=[k[i],k[m]];[v[m],v[i]]=[v[i],v[m]];i=m;}}return top;}
}

export function routeAll(requests:RouteRequest[]):Map<string,Route>{
  const {stub,lane,lanes,bend,overlap,cross}=routeGeometry;
  const result=new Map<string,Route>();
  if(!requests.length)return result;
  const xset=new Set<number>(),yset=new Set<number>();
  for(const r of requests){
    for(const c of [...r.starts,...r.ends]){const s=move(c.point,c.side,stub);xset.add(s.x);yset.add(s.y);}
    for(const o of r.obstacles){
      const b=grow(o);
      for(let k=0;k<=lanes;k++){xset.add(b.x-k*lane);xset.add(b.x+b.width+k*lane);yset.add(b.y-k*lane);yset.add(b.y+b.height+k*lane);}
    }
  }
  const xs=[...xset].sort((a,b)=>a-b),ys=[...yset].sort((a,b)=>a-b);
  const xi=new Map(xs.map((x,i)=>[x,i])),yi=new Map(ys.map((y,i)=>[y,i]));
  const W=xs.length,H=ys.length,N=W*H;
  const at=(p:Point)=>yi.get(p.y)!*W+xi.get(p.x)!;
  const usedH=new Uint8Array(N),usedV=new Uint8Array(N),throughH=new Uint8Array(N),throughV=new Uint8Array(N);
  const blockedPoint=new Uint8Array(N),blockedH=new Uint8Array(N),blockedV=new Uint8Array(N);
  const cost=new Float64Array(N*4),prev=new Int32Array(N*4);
  const span=(r:RouteRequest)=>Math.min(...r.starts.flatMap(s=>r.ends.map(e=>distance(s.point,e.point))));
  const order=requests.map((_,i)=>i).sort((a,b)=>span(requests[a])-span(requests[b])||requests[a].id.localeCompare(requests[b].id));
  const mark=(obstacles:Obstacle[],skip:(b:Box)=>boolean)=>{
    blockedPoint.fill(0);blockedH.fill(0);blockedV.fill(0);
    // Grid lines include every grown box edge, so a cell or segment is either fully inside a box or fully outside.
    for(const o of obstacles){
      const b=grow(o);if(skip(b))continue;
      const x0=xi.get(b.x)!,x1=xi.get(b.x+b.width)!,y0=yi.get(b.y)!,y1=yi.get(b.y+b.height)!;
      for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
        const inX=i>x0&&i<x1,inY=j>y0&&j<y1,idx=j*W+i;
        if(inX&&inY)blockedPoint[idx]=1;
        if(inY&&i<x1)blockedH[idx]=1;
        if(inX&&j<y1)blockedV[idx]=1;
      }
    }
  };
  for(const k of order){
    const r=requests[k];
    const stubOf=(c:Endpoint)=>move(c.point,c.side,stub);
    mark(r.obstacles,()=>false);
    let starts=r.starts.filter(c=>!blockedPoint[at(stubOf(c))]),ends=r.ends.filter(c=>!blockedPoint[at(stubOf(c))]);
    if(!starts.length||!ends.length){
      // No free attachment point: ignore the obstacles that cover one.
      const stubs=[...r.starts,...r.ends].map(stubOf);
      mark(r.obstacles,b=>stubs.some(s=>inside(s,b)));
      starts=r.starts;ends=r.ends;
    }
    const endDir=new Map<number,{dir:Dir;end:Endpoint}>();
    for(const c of ends){const idx=at(stubOf(c));if(!endDir.has(idx))endDir.set(idx,{dir:((sideDir[c.side]+2)%4) as Dir,end:c});}
    const endStubs=ends.map(stubOf);
    const h=(idx:number)=>{const p={x:xs[idx%W],y:ys[(idx/W)|0]};let best=Infinity;for(const e of endStubs)best=Math.min(best,distance(p,e));return best;};
    cost.fill(Infinity);prev.fill(-1);
    const heap=new Heap(),root=new Map<number,Endpoint>();
    for(const c of starts){const state=at(stubOf(c))*4+sideDir[c.side];if(cost[state]===0)continue;cost[state]=0;root.set(state,c);heap.push(h(state>>2),state);}
    let found=-1;
    while(heap.size){
      const state=heap.pop(),idx=state>>2,dir=(state&3) as Dir,c=cost[state];
      if(endDir.has(idx)){found=state;break;}
      const i=idx%W,j=(idx/W)|0;
      for(let nd=0 as Dir;nd<4;nd=(nd+1) as Dir){
        if(nd===((dir+2)%4))continue;
        const ni=i+unit[nd].x,nj=j+unit[nd].y;
        if(ni<0||nj<0||ni>=W||nj>=H)continue;
        const nIdx=nj*W+ni;
        if(blockedPoint[nIdx])continue;
        const horizontal=nd===0||nd===2,edge=nd===0||nd===1?idx:nIdx;
        if(horizontal?blockedH[edge]:blockedV[edge])continue;
        const len=Math.abs(xs[ni]-xs[i])+Math.abs(ys[nj]-ys[j]);
        let nc=c+len+(nd!==dir?bend:0);
        if(horizontal?usedH[edge]:usedV[edge])nc+=overlap+len;
        if(horizontal?throughV[nIdx]:throughH[nIdx])nc+=cross;
        const target=endDir.get(nIdx);
        if(target&&target.dir!==nd)nc+=bend;
        const next=nIdx*4+nd;
        if(nc<cost[next]){cost[next]=nc;prev[next]=state;heap.push(nc+h(nIdx),next);}
      }
    }
    if(found<0){
      const s=starts[0],e=ends[0],a=stubOf(s),b=stubOf(e);
      result.set(r.id,{points:[s.point,a,{x:b.x,y:a.y},b,e.point],start:s,end:e});
      continue;
    }
    const states:number[]=[];for(let st=found;st>=0;st=prev[st])states.unshift(st);
    const start=root.get(states[0])!,end=endDir.get(found>>2)!.end;
    const points:Point[]=[start.point];
    for(let n=0;n<states.length;n++){
      const idx=states[n]>>2;points.push({x:xs[idx%W],y:ys[(idx/W)|0]});
      if(n>0){
        const a=states[n-1]>>2,dir=states[n]&3;
        if(dir===0||dir===2){usedH[Math.min(a,idx)]=1;throughH[idx]=1;throughH[a]=1;}
        else{usedV[Math.min(a,idx)]=1;throughV[idx]=1;throughV[a]=1;}
      }
    }
    points.push(end.point);
    result.set(r.id,{points:simplify(points),start,end});
  }
  return result;
}

/** Route one link between two fixed endpoints around boxes with the default margin. */
export function route(start:Point,startSide:Side,end:Point,endSide:Side,obstacles:Box[]):Point[]{
  return routeAll([{id:'link',starts:[{point:start,side:startSide}],ends:[{point:end,side:endSide}],obstacles:obstacles.map(b=>({...b,margin:routeGeometry.margin}))}]).get('link')!.points;
}

/** Drop repeated and collinear points. */
export function simplify(points:Point[]):Point[]{
  const out:Point[]=[];
  for(const p of points){
    if(out.length&&out[out.length-1].x===p.x&&out[out.length-1].y===p.y)continue;
    if(out.length>=2){const a=out[out.length-2],b=out[out.length-1];if((a.x===b.x&&b.x===p.x)||(a.y===b.y&&b.y===p.y)){out[out.length-1]=p;continue;}}
    out.push(p);
  }
  return out;
}

/** Replace the route ends with the rendered handle positions and keep every segment axis-aligned. */
export function attachEnds(points:Point[],start:Point,end:Point):Point[]{
  const p=[start,...points.slice(1,-1),end],out:Point[]=[p[0]];
  for(let k=1;k<p.length;k++){
    const a=out[out.length-1],b=p[k];
    if(a.x!==b.x&&a.y!==b.y)out.push(k===1?{x:b.x,y:a.y}:{x:a.x,y:b.y});
    out.push(b);
  }
  return simplify(out);
}

/** SVG path with rounded corners. The label sits on the longest horizontal segment, which has room for text. */
export function polylinePath(points:Point[]):{path:string;x:number;y:number}{
  const r=routeGeometry.corner;
  let path=`M ${points[0].x},${points[0].y}`;
  for(let k=1;k<points.length-1;k++){
    const a=points[k-1],b=points[k],c=points[k+1];
    const d1=Math.min(r,Math.hypot(b.x-a.x,b.y-a.y)/2),d2=Math.min(r,Math.hypot(c.x-b.x,c.y-b.y)/2);
    const p1={x:b.x-Math.sign(b.x-a.x)*d1,y:b.y-Math.sign(b.y-a.y)*d1},p2={x:b.x+Math.sign(c.x-b.x)*d2,y:b.y+Math.sign(c.y-b.y)*d2};
    path+=` L ${p1.x},${p1.y} Q ${b.x},${b.y} ${p2.x},${p2.y}`;
  }
  const last=points[points.length-1];path+=` L ${last.x},${last.y}`;
  let best=-1,label={x:points[0].x,y:points[0].y};
  for(let k=1;k<points.length;k++){
    const a=points[k-1],b=points[k],len=Math.abs(b.x-a.x)+Math.abs(b.y-a.y),score=len*(a.y===b.y?3:1);
    if(score>best){best=score;label={x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
  }
  return {path,...label};
}
