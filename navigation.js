// Stage coordinates describe feet, in pixels. Only the parts resting on
// the floor are solid. A player can overlap the artwork above them.
export const desks={
 reception:[35,151,76], consoles:[143,135,145],
 reviews:[29,230,79], station:[332,204,73]
}
export const plants=[[26,135],[23,182],[406,251],[318,228],[19,283],[303,283],[396,283]]
export const chairs=[[234,169],[365,236],[61,262]]
export const operatorSeat=[179,166]
export const parkedCars=[55,211,367]
export const lampPosts=[20,123,350,409]

// Expand floor footprints once by the player's half-width and half-depth.
// The outer edge is walkable, so a path can graze (but never cut) a corner.
const solid=(l,t,r,b)=>[l-7,t-3,r+7,b+3]
const office=[
 ...Object.values(desks).map(([x,y,w])=>solid(x,y+9,x+w,y+26)),
 ...[...chairs,operatorSeat].map(([x,y])=>solid(x-8,y-6,x+8,y+5)),
 ...plants.map(([x,y])=>solid(x-6,y-4,x+7,y+2)),
 solid(59,147,75,156),    // guide behind reception
 solid(299,146,333,162),  // Records
 solid(348,120,406,137),  // against the back wall
 ...[145,260].map(x=>solid(x,272,x+28,281)) // floor lights by the door
]
const yard=[
 solid(59,147,75,152),
 ...lampPosts.map(x=>solid(x-4,151,x+7,158)),
 ...parkedCars.map(x=>solid(x-26,242,x+26,275))
]
function layout(top,boxes){
 const bounds=[20,top,412,278]
 // Sweep the walls too. Clamping only at the end could slide the player
 // back into a prop that touches the edge of the room.
 const [l,t,r,b]=bounds
 return {bounds,boxes,barriers:[...boxes,[-1,-1,l,289],[r,-1,433,289],[-1,-1,433,t],[-1,b,433,289]]}
}
const normal=layout(126,office)
const bank=layout(126,[...office,solid(25,208,117,213)]) // queue barrier
const lot=layout(140,[...yard,solid(283,148,329,153),solid(385,150,388,154)])
const dock=layout(140,[...yard,solid(296,148,336,160),
 ...[47,92,147,260,385].map(x=>solid(x-2,144,x+8,148))])
const scene=(outside,site)=>outside?(outside==='Loading dock'?dock:lot):site===2?bank:normal

export function exteriorFor(id,stage){
 if(stage>=2)return null
 if(id==='S03')return 'Parking lot'
 return ['S10','S37','T09'].includes(id)?'Loading dock':null
}

// Tapping a visible station or its label requests an interaction. Leave
// exposed floor between the board, monitors and desks available for walking.
const deskHit=([x,y,w])=>[x,y,x+w,y+26]
const host={stand:[68,188],pin:[67,112],hits:[[55,118,79,151]]}
const interiorStations=[
 {...host,hits:[...host.hits,deskHit(desks.reception),[39,135,53,151],[79,139,100,151]]},
 {stand:[312,176],pin:[316,106],hits:[[299,122,333,162]]},
 {stand:[364,256],pin:[365,180],hits:[deskHit(desks.station),[341,192,386,204],[389,189,403,204],[356,230,374,241]]},
 {stand:[212,184],pin:[212,50],hits:[[156,64,269,112],deskHit(desks.consoles),[152,123,197,135],[224,123,269,135]]},
 {stand:[64,272],pin:[65,201],hits:[deskHit(desks.reviews),[39,214,104,230],[52,256,70,267]]}
]
const exteriorStations=[host,{stand:[316,188],pin:[316,109],hits:[[286,117,337,160]]}]
export const stationsFor=outside=>outside?exteriorStations:interiorStations
export function stationAt(stations,x,y){
 return stations.findIndex(({hits})=>hits.some(([l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b))
}
// From behind a desk the nearest stand can belong to another station.
// Account for the visible equipment as well as the arrival point.
export function stationDistance({stand:[u,v],hits},x,y){
 let d=Math.hypot(u-x,v-y)
 for(const [l,t,r,b] of hits)d=Math.min(d,Math.hypot(Math.max(l-x,0,x-r),Math.max(t-y,0,y-b)))
 return d
}

function open({bounds:[l,t,r,b],boxes},x,y){
 return x>=l&&x<=r&&y>=t&&y<=b&&!boxes.some(([a,c,d,e])=>x>a&&x<d&&y>c&&y<e)
}
export function walkable(x,y,outside=false,site=0){
 return open(scene(outside,site),x,y)
}

// Sweep the entire segment against each rectangle. The overlap of the x
// and y time intervals must be positive, so tangency is legal. The first
// wall and its axis are also used for sliding during direct control.
function sweep(map,[x,y],dx,dy){
 let hit=null
 for(const [l,t,r,b] of map.barriers){
  if(!dx&&(x<=l||x>=r)||!dy&&(y<=t||y>=b))continue
  const wallX=dx>0?l:r,wallY=dy>0?t:b
  const tx=dx?(wallX-x)/dx:-Infinity,ty=dy?(wallY-y)/dy:-Infinity
  const exitX=dx?((dx>0?r:l)-x)/dx:Infinity,exitY=dy?((dy>0?b:t)-y)/dy:Infinity
  const enter=Math.max(0,tx,ty)
  if(enter>=Math.min(1,exitX,exitY)||hit&&hit.time<=enter)continue
  hit={time:enter,axis:tx>=ty?0:1,wall:tx>=ty?wallX:wallY}
 }
 return hit
}
const clear=(map,a,b)=>!sweep(map,a,b[0]-a[0],b[1]-a[1])
export function canWalk(a,b,outside=false,site=0){
 const map=scene(outside,site)
 return open(map,...a)&&open(map,...b)&&clear(map,a,b)
}

const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
function slide(map,start,[dx,dy],distance){
 let p=start,delta=[dx*distance,dy*distance]
 // One contact leaves at most one axis to travel along the wall.
 for(let i=0;i<2;i++){
  const hit=sweep(map,p,...delta),f=hit?.time??1
  p=[p[0]+delta[0]*f,p[1]+delta[1]*f]
  if(!hit)break
  p[hit.axis]=hit.wall
  delta[hit.axis]=0
  delta[1-hit.axis]*=1-f
 }
 return p
}
// How far the player may be off a corner and still slip round it.
export const CORNER=7
export function steer(start,[dx,dy],distance,outside=false,site=0){
 const length=Math.hypot(dx,dy)
 if(!length||!distance)return start
 const map=scene(outside,site),dir=[dx/length,dy/length]
 const p=slide(map,start,dir,distance),moved=Math.hypot(p[0]-start[0],p[1]-start[1])
 if(moved>distance*.5)return p
 // Mostly blocked. If the push is close to one axis and a gap opens a few
 // pixels to the side, step toward the gap instead of grinding on the edge.
 const main=Math.abs(dir[0])>=Math.abs(dir[1])?0:1,side=1-main
 if(Math.abs(dir[side])>.5)return p
 const ahead=[0,0];ahead[main]=Math.sign(dir[main])*4
 const lean=Math.sign(dir[side])
 for(let o=1;o<=CORNER;o++)for(const sign of lean?[lean,-lean]:[1,-1]){
  const q=[start[0],start[1]];q[side]+=sign*o
  if(!open(map,...q)||!clear(map,start,q))continue
  const r=[q[0]+ahead[0],q[1]+ahead[1]]
  if(!open(map,...r)||!clear(map,q,r))continue
  const s=[0,0];s[side]=sign
  const n=slide(map,start,s,Math.min(distance,o))
  return Math.hypot(n[0]-start[0],n[1]-start[1])>moved?n:p
 }
 return p
}

const distance=([x,y],[u,v])=>Math.hypot(u-x,v-y)
// For a tap inside furniture, try the closest edge or exposed intersection
// of overlapping footprints. Break ties in favour of the player's side.
function destination(map,start,[u,v]){
 const [l,t,r,b]=map.bounds,x=clamp(u,l,r),y=clamp(v,t,b)
 if(open(map,x,y))return [x,y]
 const xs=new Set([x,l,r]),ys=new Set([y,t,b])
 for(const [left,top,right,bottom] of map.boxes){
  xs.add(left).add(right);ys.add(top).add(bottom)
 }
 let best=start,score=Infinity
 for(const a of xs)for(const c of ys){
  const d=(a-u)**2+(c-v)**2
  if(d>score||!open(map,a,c))continue
  if(d<score||distance(start,[a,c])<distance(start,best)){score=d;best=[a,c]}
 }
 return best
}

// On these small static maps a shortest walk turns only at exposed
// corners. Cache their visibility graph, then connect the exact (often
// fractional) start and target at click time. Edge costs are real lengths.
function graph(map){
 if(map.graph)return map.graph
 const points=[],edges=[]
 for(const [l,t,r,b] of map.boxes)for(const x of [l,r])for(const y of [t,b]){
  if(!open(map,x,y))continue
  const p=[x,y],i=points.length
  edges.push([])
  points.forEach((q,j)=>{
   if(!clear(map,p,q))return
   const d=distance(p,q)
   edges[i].push([j,d]);edges[j].push([i,d])
  })
  points.push(p)
 }
 return map.graph={points,edges}
}

export function route(start,target,outside=false,site=0){
 const map=scene(outside,site),end=destination(map,start,target)
 if(!distance(start,end))return []
 if(clear(map,start,end))return [end]
 const {points,edges}=graph(map)
 const cost=points.map(p=>clear(map,start,p)?distance(start,p):Infinity)
 const prev=points.map(()=>-1),seen=new Set()
 let best=Infinity,last=-1
 while(true){
  let i=-1
  for(let j=0;j<points.length;j++)
   if(!seen.has(j)&&cost[j]<best&&(i<0||cost[j]<cost[i]))i=j
  if(i<0)break
  seen.add(i)
  const total=cost[i]+distance(points[i],end)
  if(total<best&&clear(map,points[i],end)){best=total;last=i}
  for(const [j,d] of edges[i])if(cost[i]+d<cost[j]){
   cost[j]=cost[i]+d;prev[j]=i
  }
 }
 if(last<0)return []
 const path=[end]
 for(let i=last;i>=0;i=prev[i])path.push(points[i])
 return path.reverse()
}

// Consume a distance budget across as many bends as this frame crosses.
// The actor retains subpixel coordinates until the sprite is drawn.
export function follow(actor,budget){
 let moved=0
 while(actor.path.length&&budget>0){
  const [u,v]=actor.path[0],dx=u-actor.x,dy=v-actor.y,d=Math.hypot(dx,dy)
  if(d>budget){
   actor.x+=dx*budget/d;actor.y+=dy*budget/d
   return moved+budget
  }
  actor.x=u;actor.y=v;actor.path.shift()
  moved+=d;budget-=d
 }
 return moved
}
