// Orthogonal link routing that keeps links off unrelated resources.
// Links run on a sparse grid built from obstacle edges and pick the shortest path with the fewest bends.
export type Side = 'left'|'right'|'top'|'bottom';
export interface Point {x:number;y:number}
export interface Box {x:number;y:number;width:number;height:number}
export const routeGeometry = {margin:14, stub:18, bend:60, corner:8};
type Dir = 0|1|2|3; // right, down, left, up
const sideDir:Record<Side,Dir> = {right:0,bottom:1,left:2,top:3};
const unit:Record<Dir,Point> = {0:{x:1,y:0},1:{x:0,y:1},2:{x:-1,y:0},3:{x:0,y:-1}};
const move=(p:Point,side:Side,d:number):Point=>({x:p.x+unit[sideDir[side]].x*d,y:p.y+unit[sideDir[side]].y*d});
const inside=(p:Point,b:Box)=>p.x>b.x&&p.x<b.x+b.width&&p.y>b.y&&p.y<b.y+b.height;

class Heap<T> {
  private items:{key:number;value:T}[]=[];
  get size(){return this.items.length;}
  push(key:number,value:T){const a=this.items;a.push({key,value});let i=a.length-1;while(i>0){const p=(i-1)>>1;if(a[p].key<=a[i].key)break;[a[p],a[i]]=[a[i],a[p]];i=p;}}
  pop():T{const a=this.items,top=a[0],last=a.pop()!;if(a.length){a[0]=last;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<a.length&&a[l].key<a[m].key)m=l;if(r<a.length&&a[r].key<a[m].key)m=r;if(m===i)break;[a[m],a[i]]=[a[i],a[m]];i=m;}}return top.value;}
}

/** Route from start (leaving through startSide) to end (entering through endSide) around the obstacles. */
export function route(start:Point,startSide:Side,end:Point,endSide:Side,obstacles:Box[]):Point[]{
  const {margin,stub,bend}=routeGeometry;
  const s=move(start,startSide,stub),e=move(end,endSide,stub);
  const boxes=obstacles.map(b=>({x:b.x-margin,y:b.y-margin,width:b.width+2*margin,height:b.height+2*margin}))
    .filter(b=>!inside(s,b)&&!inside(e,b)&&!inside(start,b)&&!inside(end,b));
  const xs=[...new Set([s.x,e.x,...boxes.flatMap(b=>[b.x,b.x+b.width])])].sort((a,b)=>a-b);
  const ys=[...new Set([s.y,e.y,...boxes.flatMap(b=>[b.y,b.y+b.height])])].sort((a,b)=>a-b);
  const xi=new Map(xs.map((x,i)=>[x,i])),yi=new Map(ys.map((y,i)=>[y,i]));
  const W=xs.length,H=ys.length;
  // Grid lines include every box edge, so a cell or segment is either fully inside a box or fully outside.
  const blockedPoint=new Uint8Array(W*H),blockedH=new Uint8Array(W*H),blockedV=new Uint8Array(W*H);
  for(const b of boxes){
    const x0=xi.get(b.x)!,x1=xi.get(b.x+b.width)!,y0=yi.get(b.y)!,y1=yi.get(b.y+b.height)!;
    for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
      const inX=i>x0&&i<x1,inY=j>y0&&j<y1;
      if(inX&&inY)blockedPoint[j*W+i]=1;
      if(inY&&i<x1)blockedH[j*W+i]=1;
      if(inX&&j<y1)blockedV[j*W+i]=1;
    }
  }
  const startIdx=yi.get(s.y)!*W+xi.get(s.x)!,endIdx=yi.get(e.y)!*W+xi.get(e.x)!;
  const firstDir=sideDir[startSide],lastDir=((sideDir[endSide]+2)%4) as Dir;
  const cost=new Float64Array(W*H*4).fill(Infinity),prev=new Int32Array(W*H*4).fill(-1);
  const heap=new Heap<number>();
  const h=(idx:number)=>Math.abs(xs[idx%W]-e.x)+Math.abs(ys[Math.floor(idx/W)]-e.y);
  cost[startIdx*4+firstDir]=0;heap.push(h(startIdx),startIdx*4+firstDir);
  let found=-1;
  while(heap.size){
    const state=heap.pop(),idx=state>>2,dir=(state&3) as Dir,c=cost[state];
    if(idx===endIdx){found=state;break;}
    const i=idx%W,j=Math.floor(idx/W);
    for(const nd of [0,1,2,3] as Dir[]){
      if(nd===((dir+2)%4))continue;
      const ni=i+unit[nd].x,nj=j+unit[nd].y;
      if(ni<0||nj<0||ni>=W||nj>=H)continue;
      const nIdx=nj*W+ni;
      if(blockedPoint[nIdx])continue;
      if(nd===0&&blockedH[idx]||nd===2&&blockedH[nIdx]||nd===1&&blockedV[idx]||nd===3&&blockedV[nIdx])continue;
      const next=nIdx*4+nd;
      const nc=c+Math.abs(xs[ni]-xs[i])+Math.abs(ys[nj]-ys[j])+(nd!==dir?bend:0)+(nIdx===endIdx&&nd!==lastDir?bend:0);
      if(nc<cost[next]){cost[next]=nc;prev[next]=state;heap.push(nc+h(nIdx),next);}
    }
  }
  const middle:Point[]=[];
  if(found<0)middle.push(s,{x:e.x,y:s.y},e);
  else for(let st=found;st>=0;st=prev[st])middle.unshift({x:xs[(st>>2)%W],y:ys[Math.floor((st>>2)/W)]});
  return simplify([start,...middle,end]);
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

/** SVG path with rounded corners, and the middle of the longest segment for the label. */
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
  let best=0,label={x:points[0].x,y:points[0].y};
  for(let k=1;k<points.length;k++){
    const a=points[k-1],b=points[k],len=Math.abs(b.x-a.x)+Math.abs(b.y-a.y);
    if(len>best){best=len;label={x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
  }
  return {path,...label};
}

/** Obstacles for a link: every resource except the endpoints and the groups that contain them.
 * Children of an endpoint stay obstacles: links end on the endpoint's boundary, never inside it. */
export function linkObstacles<T extends {id:string;parentId?:string}>(items:T[],box:(item:T)=>Box,source:string,target:string):Box[]{
  const byId=new Map(items.map(n=>[n.id,n]));
  const chain=(id:string)=>{const ids=new Set<string>();let cur=byId.get(id);while(cur&&!ids.has(cur.id)){ids.add(cur.id);cur=cur.parentId?byId.get(cur.parentId):undefined;}return ids;};
  const related=new Set([...chain(source),...chain(target)]);
  return items.filter(n=>!related.has(n.id)).map(box);
}
