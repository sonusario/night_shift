// Getting around: walking, the player's bike or car, and the bus. Estimates
// use real path lengths over the city (a distance field per destination,
// cached), so a timed job can be placed where the transport the player
// actually has can reach it. Places (kind 'place') are buildings with a city
// door; `place.city` is the street tile in front of it.
//
// Policy: rules walkSpeed, dayMinPerSec, vehicles {mode:{item,avg}},
// travelCost (fare), busWait (minutes), busSpeed (tiles per minute).

export function travel(g,W){
 const R=id=>g.reg.rule(id),fields=new Map()
 const city=()=>W.zone('city')
 // BFS distance (4-way, tiles) from a city tile to every open city tile
 function field(x,y){
  const k=x+','+y;if(fields.has(k))return fields.get(k)
  const z=city(),w=z.w,d=new Int32Array(w*z.h).fill(-1),q=new Int32Array(w*z.h);let h=0,t=0
  d[y*w+x]=0;q[t++]=y*w+x
  while(h<t){const c=q[h++],cx=c%w,cy=(c-cx)/w
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=cx+dx,ny=cy+dy,n=ny*w+nx;if(nx<0||ny<0||nx>=w||ny>=z.h||d[n]>=0)continue;if(z.grid[n]&&!z.pmap.has(n))continue;d[n]=d[c]+1;q[t++]=n}}
  if(fields.size>300)fields.clear()
  fields.set(k,d);return d
 }
 const placeOf=zid=>{let z=g.reg.get('zone',zid);const b=z?.building||zid;return g.reg.get('place',b)||g.reg.get('place',zid)}
 // the street tile a position counts as (inside a building = its front door)
 function street(pos){
  if(pos.z==='city')return {x:Math.floor(pos.x),y:Math.floor(pos.y),inside:0}
  const p=placeOf(pos.z)
  if(p)return {x:p.city.x,y:p.city.y,inside:2}
  // an inner zone (upper floor, yard, your flat): find the building through its portals
  const r=W.route(pos.z,'city',true);if(!r)return null
  const last=r.at(-1);return {x:last.tx,y:last.ty,inside:r.length*2}
 }
 const tilesPerMin=k=>R('walkSpeed')*k/R('dayMinPerSec')
 function tiles(from,placeId){
  const p=g.reg.get('place',placeId),a=street(from);if(!p||!a)return Infinity
  const d=field(p.city.x,p.city.y)[a.y*city().w+a.x]
  return d<0?Infinity:d+a.inside+3
 }
 const owns=item=>g.s.owned.includes(item)
 function modes(){
  const v=R('vehicles'),out=['walk']
  for(const [m,def] of Object.entries(v))if(owns(def.item))out.push(m)
  if(g.s.money>=R('travelCost'))out.push('bus')
  return out
 }
 function nearestStop(from){
  let best=null,bd=Infinity;const a=street(from);if(!a)return null
  // The closest stop across a river can be a long walk via the bridge.
  for(const e of g.reg.get('zone','city').ents)if(e.kind==='travel'){
   const steps=field(e.x,e.y)[a.y*city().w+a.x]
   if(steps>=0&&steps+a.inside<bd){bd=steps+a.inside;best=e}
  }
  return best&&{stop:best,d:bd}
 }
 // minutes from a position to a place by one mode
 function eta(from,placeId,mode){
  const v=R('vehicles')[mode]
  if(mode==='bus'){
   const s=nearestStop(from),p=g.reg.get('place',placeId);if(!s||!p)return Infinity
   return s.d/tilesPerMin(1)+R('busWait')+(Math.abs(p.city.x-s.stop.x)+Math.abs(p.city.y-s.stop.y))/R('busSpeed')
  }
  if(!v||g.s.ride===mode)return tiles(from,placeId)/tilesPerMin(v?v.avg:1)
  // walk to where the vehicle is parked first
  const at=W.vehicleAt(mode),a=street(from),p=g.reg.get('place',placeId)
  if(!at||at.z!=='city'||!a||!p)return tiles(from,placeId)/tilesPerMin(v.avg)
  const toCar=field(at.x,at.y)[a.y*city().w+a.x],drive=field(p.city.x,p.city.y)[at.y*city().w+at.x]
  if(toCar<0||drive<0)return Infinity
  return (toCar+a.inside)/tilesPerMin(1)+(drive+3)/tilesPerMin(v.avg)
 }
 function best(from,placeId,list=modes()){
  let b={mode:'walk',min:Infinity};for(const m of list){const t=eta(from,placeId,m);if(t<b.min)b={mode:m,min:t}}
  return {mode:b.mode,min:Math.ceil(b.min)}
 }
 // the bus: fare, wait and ride time; you step off at the place's front door
 function ride(placeId){
  const p=g.reg.get('place',placeId),pl=g.ent('player')
  if(!p||g.s.money<R('travelCost'))return false
  const min=Math.ceil(eta(pl.pos,placeId,'bus'))
  g.s.money-=R('travelCost')
  if(g.s.ride)W.park('player',pl) // your own ride stays where you got off it
  if(!g.s.shift)g.s.clock.min+=min
  pl.pos={z:'city',x:p.city.x+.5,y:p.city.y+.5};delete pl.path;delete pl.goal;delete pl.walk;delete pl.guard
  g.emit('entered',{id:'player',zone:'city',from:'travel'});g.emit('rode',{place:placeId,min})
  return min
 }
 return {modes,eta,best,ride,street,tiles,placeOf,nearestStop}
}
