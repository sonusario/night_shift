import {SEATS,seatFacing as facingOf,seatCentre} from './seats.js'
// Open-world mechanism: zones (tile maps) joined by portals, movement with
// collision, click-to-walk paths across zones, NPC schedules, and "use".
// Units are tiles; positions are tile-centre floats. Maps come from content.
//
// Components: pos {z,x,y} · body {r} · walk {dx,dy} (held direction, -1..1)
// · goal {z,x,y} (click/route target) · path [[x,y]] · use {kind,ref}
// · npc (story person) · cit (citizen) · speed (× walk speed) · name · look
//
// Physical access: a zone's `locks` [{x,y,need,label,card}] are door tiles
// that are solid until the player holds `need`: a flag ('badge:soc'),
// 'visit:<client>' (signed the visitor log tonight) or a key in s.keys
// (true, or the last night it is valid). Citizens carry their own keys, so
// their routes ignore locks. Paths route round locked doors; if a locked door
// is the only way, the planner emits 'denied' with the lock so the UI can say why.
//
// Portals never bounce: arrival keeps the player's direction of travel where
// the far side allows, and a held direction cannot re-enter a portal until it
// changes or is released.
//
// Vehicles: s.ride ('bike','car' or null) multiplies the player's speed on
// outdoor zones by the tile under them (policy: rule 'vehicles'). A vehicle
// you are not riding is parked somewhere real (s.parked[mode] = {z,x,y}); you
// mount it by walking up to it. A vehicle with `only` (the car) keeps to those
// tiles: a click-to-walk drives to the nearest of them, parks, and walks on.
//
// Paths are the fastest, not the shortest: Dijkstra over tile costs for the
// mover's mode (walkers prefer pavements, bikes roads, cars stay on roads),
// then string-pulled so diagonal travel is a straight line, not a staircase.

export function world(g){
 const {reg}=g,zones={}
 const access=need=>{
  if(!need)return true
  if(need.startsWith('visit:'))return g.s.visits?.[need.slice(6)]===g.s.day
  if(need.startsWith('owned:'))return g.s.owned.includes(need.slice(6))
  const k=g.s.keys?.[need]
  return !!g.s.flags[need]||k===true||(typeof k==='number'&&k>=g.s.night)
 }
 function addZone(z){
  const rows=z.map,w=rows[0].length,h=rows.length,solid=new Set(z.solid??'#'),locks=new Map((z.locks||[]).map(l=>[l.x+','+l.y,l]))
  const grid=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)grid[y*w+x]=solid.has(rows[y][x])?1:0
  const lockAt=(x,y)=>locks.size?locks.get(Math.floor(x)+','+Math.floor(y)):undefined
  const portals=z.portals||[],pmap=new Map(portals.map(p=>[p.y*w+p.x,p]))
  zones[z.id]={def:z,w,h,lockAt,portals,pmap,grid,
   block:(x,y,open=false)=>{x=Math.floor(x);y=Math.floor(y);if(x<0||y<0||x>=w||y>=h||grid[y*w+x])return true;if(!locks.size||open)return false;const l=locks.get(x+','+y);return !!l&&!access(l.need)}}
 }
 for(const z of reg.all('zone'))addZone(z)
 const zone=id=>{const z=zones[id];if(!z)throw Error('Unknown zone '+id);return z}
 const hitsAny=(z,x,y,r)=>z.block(x-r,y-r)||z.block(x+r,y-r)||z.block(x-r,y+r)||z.block(x+r,y+r)
 // Story people are solid: the player walks round them, and a walk that ends at one stops beside them.
 const npcAt=(zid,x,y,rad)=>{for(const [,o] of g.q('npc','pos'))if(o.pos.z===zid&&Math.hypot(o.pos.x-x,o.pos.y-y)<rad)return o}
 const citAt=(zid,x,y,rad)=>{for(const [,o] of g.q('cit','pos'))if(o.pos.z===zid&&Math.hypot(o.pos.x-x,o.pos.y-y)<rad)return o}
 // Cars are solid to someone on foot or on a bike: parked ones (yours and
 // citizens'), buses and citizens driving. A car is about a tile long.
 const carAt=(zid,x,y,rad)=>{
  const near=(p,kind)=>p&&p.z===zid&&Math.abs(p.x-x)<rad+.45&&Math.abs(p.y-y)<rad+.2
  const own=g.s.parked?.car;if(own&&near({z:own.z,x:own.x+.5,y:own.y+.5}))return {pos:{x:own.x+.5,y:own.y+.5},vehicle:'own'}
  for(const id in g.s.e){const o=g.s.e[id];if((o.parked||o.veh||o.cit&&o.driving)&&near(o.pos))return {pos:o.pos,vehicle:id}}
  return null
 }
 const npcTiles=zid=>{const t=new Set(),w=zone(zid).w,add=p=>t.add(Math.floor(p.y)*w+Math.floor(p.x))
  for(const [,o] of g.q('npc','pos'))if(o.pos.z===zid)add(o.pos)
  if(zone(zid).def.outdoor){for(const id in g.s.e){const o=g.s.e[id];if(o.parked&&o.pos.z===zid)add(o.pos)};const own=g.s.parked?.car;if(own?.z===zid)add(own)}
  return t}
 const portalAt=(z,x,y)=>z.pmap.get(Math.floor(y)*z.w+Math.floor(x))

 // Fastest path on tiles, 8-way without corner cutting. Returns tile centres.
 // mode: null (indoors / uniform), 'walk', or a vehicle id. Citizen routes
 // (open, no people) are cached: they walk the same legs every day.
 // Citizen routes are cached across games of the same seed (a reload, the test bots).
 const memo=MEMO,seedKey=g.s.seed+'|',costs={}
 const WALK={'+':1,'v':1,':':1.05,'b':1.1,'.':1.1,',':1.15,'_':1,'=':1.7,'D':1}
 // Citizens on foot ('ped') keep to pavements and parks, cross roads only at zebra
 // crossings (zone.cross) and cut a corner only where a desire path is worn (zone.desire).
 const PED={'+':1,'v':1.05,':':1.3,'b':2.5,'.':1.15,',':4,'_':1.1,'=':Infinity,'D':1}
 // Road closures (a fun run's course): tiles vehicles may not enter for a while.
 // Changing them re-plans any vehicle whose route crossed a closed tile.
 const closures=new Map();let closeVer=0
 function closeRoad(key,tiles){
  if(closures.has(key))return
  closures.set(key,{z:tiles.z,set:new Set(tiles.list.map(([x,y])=>y*zone(tiles.z).w+x))});closeVer++
  const z=zone(tiles.z),hit=closures.get(key).set
  for(const id in g.s.e){const o=g.s.e[id];if(!(o.veh||o.cit&&o.driving||id==='player'&&g.s.ride==='car')||o.pos.z!==tiles.z||!o.path)continue
   if(o.path.some(([x,y])=>hit.has(Math.floor(y)*z.w+Math.floor(x)))){delete o.path;if(o.cit||id==='player'){if(o.goal)plan(id)}}}
 }
 function openRoad(key){if(closures.delete(key))closeVer++}
 const closed=(zid,x,y)=>{for(const c of closures.values())if(c.z===zid&&c.set.has(Math.floor(y)*zone(zid).w+Math.floor(x)))return true;return false}
 function costOf(zid,mode){
  const vk=zid+'|'+mode,base=costs[vk]||baseCost(zid,mode)
  if(!closures.size||mode==='walk'||mode==='ped'||!mode)return base
  const key=vk+'|'+closeVer;if(costs[key])return costs[key]
  for(const k in costs)if(k.startsWith(vk+'|'))delete costs[k]
  const c=new Float32Array(base);c.min=base.min
  for(const cl of closures.values())if(cl.z===zid)for(const i of cl.set)c[i]=Infinity
  return costs[key]=c
 }
 function baseCost(zid,mode){
  const key=zid+'|'+mode
  const z=zone(zid),c=new Float32Array(z.w*z.h),v=mode&&mode!=='walk'&&mode!=='ped'?vehicles()[mode]:null,T=mode==='ped'?PED:WALK
  for(let y=0;y<z.h;y++)for(let x=0;x<z.w;x++){const ch=z.def.map[y][x];c[y*z.w+x]=v?(v.only&&!v.only.includes(ch)?Infinity:1/(v.speed[ch]??v.base??1)):T[ch]??1}
  if(mode==='ped'){for(const [x,y] of z.def.cross||[])c[y*z.w+x]=1.15;for(const [x,y] of z.def.desire||[])c[y*z.w+x]=1.2}
  let min=Infinity;for(const v of c)if(v<min)min=v
  c.min=min===Infinity?1:min
  return costs[key]=c
 }
 const modeFor=(zid,mode)=>zone(zid).def.outdoor?mode||'walk':null
 // opt.near {r, ok(x,y)}: stop on the cheapest tile within r of the target (and ok);
 // opt.closest: if the target can't be reached, go to the reachable tile nearest it
 // (the answer carries .partial); opt.dyn: extra tiles to avoid this time (traffic).
 function path(zid,fx,fy,tx,ty,open=false,people=!open,mode=null,opt={}){
  const z0=zone(zid),w=z0.w,sx=Math.floor(fx),sy=Math.floor(fy),ex=Math.floor(tx),ey=Math.floor(ty),near=opt.near
  // on a boat the water is the open ground and everything else is the wall
  const z=mode==='boat'?Object.assign(Object.create(z0),{block:(x,y)=>!boatable(z0,x,y)}):z0
  if(z.block(ex,ey,open)&&!near&&!opt.closest)return null
  const md=modeFor(zid,mode),cost=md&&mode!=='boat'?costOf(zid,md):null
  const mk=!people&&open&&!near&&!opt.closest&&!opt.dyn?seedKey+zid+'|'+md+'|'+(closures.size?'c'+closeVer+'|':'')+sx+'|'+sy+'|'+ex+'|'+ey:null
  if(mk&&memo.has(mk)){const p=memo.get(mk);return p&&p.map(q=>[...q])}
  const ppl=people?npcTiles(zid):new Set(),start=sy*w+sx,N=w*z.h
  if(opt.dyn)for(const t of opt.dyn)if(t!==start)ppl.add(t)
  // with `near` there is no single end tile: a tile is the end when it is close enough
  const end=near||z.block(ex,ey,open)?-1:ey*w+ex
  const done=near?n=>{const x=n%w,y=(n-x)/w;return Math.hypot(x+.5-tx,y+.5-ty)<=near.r&&!z.pmap.has(n)&&!ppl.has(n)&&!z.block(x,y,open)&&(!near.ok||near.ok(x,y))}:n=>n===end
  // scratch arrays are kept per zone; a generation stamp marks which entries are this search's
  const sc=z.scratch||(z.scratch={prev:new Int32Array(N),dist:new Float64Array(N),gen:new Uint32Array(N),n:0}),gen=++sc.n,prev=sc.prev,dist=sc.dist,stamp=sc.gen
  const seen=n=>stamp[n]===gen,get=n=>seen(n)?dist[n]:Infinity
  stamp[start]=gen;prev[start]=start;dist[start]=0
  // A*: octile distance × the cheapest tile is a lower bound on the remaining cost
  const hmin=cost?cost.min:1,slack=near?near.r:0,H=n=>{const ax=Math.abs(n%w-ex),ay=Math.abs(Math.floor(n/w)-ey);return hmin*Math.max(0,Math.max(ax,ay)+.4142*Math.min(ax,ay)-slack)}
  const heap=sc.heap||(sc.heap=new Heap(N));heap.size=0;heap.push(start,H(start))
  const free=(x,y)=>!z.block(x,y,open)&&!ppl.has(y*w+x)
  let found=-1
  while(heap.size){
   const k=heap.pop();if(done(k)){found=k;break}
   const x=k%w,y=(k-x)/w,dk=dist[k]
   for(let d=0;d<8;d++){
    const dx=DX8[d],dy=DY8[d],nx=x+dx,ny=y+dy,n=ny*w+nx
    if(nx<0||ny<0||nx>=w||ny>=z.h)continue
    if(n!==end&&(z.pmap.has(n)||ppl.has(n)))continue
    if(z.block(nx,ny,open)||(dx&&dy&&(!free(x+dx,y)||!free(x,y+dy))))continue
    if(cost&&dx&&dy&&(cost[y*w+x+dx]===Infinity||cost[(y+dy)*w+x]===Infinity))continue
    const step=(cost?cost[n]:1)*(dx&&dy?1.4142:1);if(step===Infinity&&n!==end)continue
    const nd=dk+(step===Infinity?50:step);if(nd>=get(n))continue
    stamp[n]=gen;dist[n]=nd;prev[n]=k;heap.push(n,nd+H(n))
   }
  }
  let out=null,partial=false
  if(found<0&&opt.closest){
   // everything reachable was searched: take the reachable tile nearest the target
   let bd=Infinity
   for(let n=0;n<N;n++)if(seen(n)&&!z.pmap.has(n)&&!ppl.has(n)){const x=n%w,y=(n-x)/w,d=Math.hypot(x+.5-tx,y+.5-ty)+dist[n]*1e-3;if(d<bd){bd=d;found=n}}
   partial=found>=0
  }
  if(found>=0){
   const tiles=[];for(let k=found;k!==start;k=prev[k])tiles.push(k);tiles.reverse()
   out=(mode==='boat'?tiles:smooth(z,start,tiles,open,ppl,found)).map(k=>[k%w+.5,Math.floor(k/w)+.5]);if(out.length&&found===end)out[out.length-1]=[tx,ty]
   if(partial)out.partial=true
  }
  if(mk){if(memo.size>20000)memo.clear();memo.set(mk,out&&out.map(q=>[...q]))}
  return out
 }
 // String-pulling: drop a waypoint when the straight line past it stays on the same
 // kinds of ground the route used and clears walls by a body's width.
 function smooth(z,start,tiles,open,ppl,end){
  if(tiles.length<3)return tiles
  const w=z.w,ch=k=>z.def.map[Math.floor(k/w)][k%w],out=[]
  const clear=(a,b,kinds)=>{
   const ax=a%w+.5,ay=Math.floor(a/w)+.5,bx=b%w+.5,by=Math.floor(b/w)+.5,n=Math.ceil(Math.hypot(bx-ax,by-ay)/.25)
   for(let i=1;i<n;i++){const x=ax+(bx-ax)*i/n,y=ay+(by-ay)*i/n
    for(const [ox,oy] of [[-.32,-.32],[.32,-.32],[-.32,.32],[.32,.32]]){const tx=Math.floor(x+ox),ty=Math.floor(y+oy),t=ty*w+tx
     if(z.block(tx,ty,open)||(z.pmap.has(t)&&t!==b)||(ppl.has(t)&&t!==end)||!kinds.has(z.def.map[ty][tx]))return false}}
   return true
  }
  let at=start,i=0
  while(i<tiles.length){
   // ground kinds used by the route up to each waypoint, then try the farthest first
   const sets=[],last=Math.min(tiles.length,i+12);let kinds=new Set([ch(at)])
   for(let k=i;k<last;k++){kinds=new Set(kinds);kinds.add(ch(tiles[k]));sets.push(kinds);if(z.pmap.has(tiles[k])&&k<tiles.length-1)break}
   let j=i
   for(let k=i+sets.length-1;k>i;k--)if(clear(at,tiles[k],sets[k-i])){j=k;break}
   out.push(tiles[j]);at=tiles[j];i=j+1
  }
  return out
 }
 // Zone graph route: list of portals to cross to get from a to b.
 function route(a,b,open=false){
  const prev={[a]:null},q=[a]
  for(let i=0;i<q.length&&!(b in prev);i++)for(const p of zone(q[i]).portals){
   const lk=zone(q[i]).lockAt(p.x,p.y)
   if(!(p.to in prev)&&(open||access(p.lock?.need)&&(!lk||access(lk.need)))){prev[p.to]={from:q[i],p};q.push(p.to)}
  }
  if(!(b in prev))return null
  const out=[];for(let z=b;prev[z];z=prev[z].from)out.unshift(prev[z].p)
  return out
 }
 const modeOf=(id,e)=>id==='player'?g.s.ride||null:e.driving?'car':e.bike?'bike':null
 // nearest tile to (x,y) whose ground passes ok(ch), over open ground
 function nearestTile(zid,x,y,ok,limit=6000){
  const z=zone(zid),w=z.w,s0=Math.floor(y)*w+Math.floor(x),seen=new Uint8Array(w*z.h),q=[s0];seen[s0]=1
  for(let i=0;i<q.length&&i<limit;i++){const k=q[i],cx=k%w,cy=(k-cx)/w;if(!z.grid[k]&&ok(z.def.map[cy][cx],cx,cy))return {z:zid,x:cx,y:cy}
   for(const [dx,dy] of DIR4){const nx=cx+dx,ny=cy+dy,n=ny*w+nx;if(nx<0||ny<0||nx>=w||ny>=z.h||seen[n])continue;seen[n]=1;if(z.grid[n]&&!z.pmap.has(n))continue;q.push(n)}}
  return null
 }
 const ground=(z,x,y)=>z.def.map[Math.floor(y)]?.[Math.floor(x)]
 // a boat keeps to the river (open water and under the bridges), never the park ponds
 const boatable=(z,x,y)=>{const r=z.def.river,fx=Math.floor(x);return !!r&&fx>=r.x0&&fx<=r.x1&&(ground(z,x,y)==='w'||ground(z,x,y)==='_')}
 const docked=(z,x,y,r=1.6)=>{let best=null,bd=r;for(const d of z.def.river?.docks||[])for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const tx=d.x+i,ty=d.y+j;if(ground(z,tx,ty)!=='k'&&ground(z,tx,ty)!=='r')continue;const dd=Math.hypot(tx+.5-x,ty+.5-y);if(dd<bd){bd=dd;best={x:tx,y:ty}}}
  // the slipways on the far bank count too
  const rv=z.def.river;if(rv)for(let ty=Math.floor(y)-2;ty<=Math.floor(y)+2;ty++)for(let tx=rv.x1-1;tx<=rv.x1+1;tx++)if(ground(z,tx,ty)==='r'){const dd=Math.hypot(tx+.5-x,ty+.5-y);if(dd<bd){bd=dd;best={x:tx,y:ty}}}
  return best}
 // the nearest street bay or car-park space with no car in it, within a short walk
 const stallSets={},stallSet=zid=>stallSets[zid]??=new Set((zone(zid).def.stalls||[]).map(q=>q.x+','+q.y))
 function freeBay(zid,x,y,self){
  const taken=new Set(),key=(px,py)=>Math.floor(px)+','+Math.floor(py)
  for(const id in g.s.e){const o=g.s.e[id];if(o.parked&&o.pos.z===zid)taken.add(key(o.pos.x,o.pos.y));else if(id!==self&&o.cit&&o.leg==='park'&&o.parkAt)taken.add(o.parkAt)}
  const own=g.s.parked?.car;if(own?.z===zid&&self!=='player')taken.add(key(own.x,own.y))
  // a car park only in its marked stalls (the aisles stay clear)
  const st=stallSet(zid)
  const d=nearestTile(zid,x,y,(c,cx,cy)=>(c==='b'||c===':'&&st.has(cx+','+cy))&&!taken.has(cx+','+cy),2500)
  return d&&Math.hypot(d.x-x,d.y-y)<=20?d:null
 }
 function plan(id){
  const e=g.ent(id),goal=e.goal;if(!goal)return
  const open=!!e.cit,z=zone(e.pos.z)
  const target=o=>{const r=goal.z===e.pos.z?[]:route(e.pos.z,goal.z,o);if(!r)return null;const hop=r[0];return {hop,t:hop?[hop.x+.5,hop.y+.5]:[goal.x,goal.y]}}
  const go=target(open)
  let mode=modeOf(id,e);delete e.leg;delete e.parkAt
  // rowing: go as near the target as the river allows (you get out at a jetty)
  if(mode==='boat'){e.path=go&&path(e.pos.z,e.pos.x,e.pos.y,...go.t,false,false,'boat',{closest:true});if(e.path&&!e.path.length){delete e.goal;g.emit('arrived',{id})};return}
  if(go&&z.def.outdoor){
   const only=mode&&vehicles()[mode]?.only
   if(only&&!only.includes(ground(z,...go.t))){
    // a car parks in a free bay or car park near where you are going (never on the
    // road itself, where it would block traffic); a bike stops at the nearest kerb
    const d=(mode==='car'&&freeBay(e.pos.z,...go.t,id))||nearestTile(e.pos.z,...go.t,c=>only.includes(c)),far=d&&Math.hypot(d.x+.5-e.pos.x,d.y+.5-e.pos.y)>1.5
    const dp=far&&only.includes(ground(z,e.pos.x,e.pos.y))&&path(e.pos.z,e.pos.x,e.pos.y,d.x+.5,d.y+.5,open,false,mode)
    if(dp&&dp.length){e.path=dp;e.leg='park';e.parkAt=d.x+','+d.y;return}
    park(id,e);mode=modeOf(id,e)
   }else if(e.cit&&e.car&&!e.driving&&Math.hypot(go.t[0]-e.pos.x,go.t[1]-e.pos.y)>14){
    // a driver walks to their car first (where they left it, or the nearest kerb)
    const carOnly=vehicles().car.only,car=e.carAt?.z===e.pos.z?e.carAt:nearestTile(e.pos.z,e.pos.x,e.pos.y,c=>carOnly.includes(c),800)
    const wp=car&&(path(e.pos.z,e.pos.x,e.pos.y,car.x+.5,car.y+.5,true,false,'ped')||path(e.pos.z,e.pos.x,e.pos.y,car.x+.5,car.y+.5,true,false,null))
    if(wp){e.path=wp;e.leg='drive';if(!wp.length)legDone(id,e);return}
   }
  }
  // the last leg: `near` stops within reach of what you are walking to, on a tile that can see it
  const last=go&&!go.hop,dyn=e.avoid?trafficTiles(e):null
  const near=last&&goal.near?{r:goal.near,ok:(x,y)=>visibleFrom(goal.z,x+.5,y+.5,goal)}:null
  const pm=mode||(e.cit&&z.def.outdoor?'ped':null)
  e.path=go&&path(e.pos.z,e.pos.x,e.pos.y,...go.t,open,!open,pm,{near,dyn})
  if(!e.path&&pm==='ped')e.path=path(e.pos.z,e.pos.x,e.pos.y,...go.t,open,!open,null,{near,dyn})
  // traffic in the way of every route: go as near as you can and try again from there
  if(!e.path&&dyn)e.path=path(e.pos.z,e.pos.x,e.pos.y,...go.t,open,!open,mode,{near})
  if(e.path&&!e.path.length){delete e.goal;g.emit('arrived',{id})}
  if(!e.path){
   if(open){delete e.goal;e.pos={z:goal.z,x:goal.x,y:goal.y};e.driving=false;return} // a citizen who cannot route simply turns up
   // say which door is in the way, if a door is the reason
   const alt=target(true),p=alt&&path(e.pos.z,e.pos.x,e.pos.y,...alt.t,true)
   const along=[];if(p){let [ax,ay]=[e.pos.x,e.pos.y];for(const [bx,by] of p){const n=Math.ceil(Math.hypot(bx-ax,by-ay)*4);for(let i=1;i<=n;i++)along.push([ax+(bx-ax)*i/n,ay+(by-ay)*i/n]);ax=bx;ay=by}}
   const lock=p?along.map(([x,y])=>zone(e.pos.z).lockAt(x,y)).find(l=>l&&!access(l.need))||(alt.hop&&!access(zone(e.pos.z).lockAt(alt.hop.x,alt.hop.y)?.need)&&zone(e.pos.z).lockAt(alt.hop.x,alt.hop.y))||null:null
   // a wall, a prop or a closed-off spot on this floor: walk as close as the floor allows
   const part=!lock&&last&&path(e.pos.z,e.pos.x,e.pos.y,...go.t,open,!open,mode,{closest:true})
   if(part?.length){e.path=part;goal.partial=true;g.emit('partial',{id});return}
   delete e.goal
   g.emit(lock?'denied':'blocked',{id,lock})
  }
 }
 // end of a vehicle leg: get in (citizens) or park and walk on
 function legDone(id,e){
  const leg=e.leg;delete e.leg;delete e.parkAt
  if(leg==='drive'){e.driving=true;delete e.carAt;delete g.s.e['car:'+e.cit]}
  else if(leg==='park')park(id,e)
  plan(id)
 }
 // Leave the vehicle you are on where you stand (a bike goes in a nearby rack).
 function park(id,e,soft=false){
  if(e.cit){
   if(!e.driving)return
   e.driving=false;e.carAt={z:e.pos.z,x:Math.floor(e.pos.x),y:Math.floor(e.pos.y)}
   g.s.e['car:'+e.cit]={pos:{z:e.pos.z,x:e.carAt.x+.5,y:e.carAt.y+.5},parked:true,carColor:e.carColor??0}
   return
  }
  const mode=g.s.ride;if(!mode)return
  // a hired boat: step out onto a jetty or slipway; asked out in open water, it says so
  // (a trip somewhere else rows you back first, so you are never left on the water)
  if(mode==='boat'){
   const z=zone(e.pos.z),at=docked(z,e.pos.x,e.pos.y)
   if(!at&&soft){g.emit('ride',{mode:'boat',noDock:true});return false}
   const to=at||(()=>{const ds=z.def.river.docks;const d=ds.reduce((a,b)=>Math.hypot(a.x-e.pos.x,a.y-e.pos.y)<Math.hypot(b.x-e.pos.x,b.y-e.pos.y)?a:b);return {x:d.x-1,y:d.y}})()
   Object.assign(e.pos,{x:to.x+.5,y:to.y+.5});delete e.path;delete e.goal
   g.s.ride=null;g.emit('ride',{mode:null,parked:'boat'});return true
  }
  // a folding bike is folded and carried, never left behind
  if(carried(mode)){delete g.s.parked[mode];g.s.ride=null;g.emit('ride',{mode:null,folded:mode});return}
  let at={z:e.pos.z,x:Math.floor(e.pos.x),y:Math.floor(e.pos.y)}
  if(mode==='bike'){const rack=(zone(e.pos.z).def.decor||[]).filter(d=>d.kind==='bikerack').sort((a,b)=>Math.hypot(a.x-at.x,a.y-at.y)-Math.hypot(b.x-at.x,b.y-at.y))[0];if(rack&&Math.hypot(rack.x-at.x,rack.y-at.y)<=4)at={z:at.z,x:rack.x,y:rack.y}}
  g.s.parked[mode]=at;g.s.ride=null
  g.emit('ride',{mode:null,parked:mode})
 }
 // where a vehicle is: parked somewhere, or at home (a new purchase waits at home)
 const homePlace=()=>g.s.owned.includes('house')&&reg.get('place','myhouse')?'myhouse':'flat-home'
 // a vehicle you carry (rule vehicles[mode].carry names the item) is always with you
 function carried(mode){const c=vehicles()[mode]?.carry;return !!c&&g.s.owned.includes(c)}
 function vehicleAt(mode){
  if(g.s.ride===mode||carried(mode)){const p=g.ent('player').pos;return {z:p.z,x:Math.floor(p.x),y:Math.floor(p.y)}}
  if(g.s.parked?.[mode])return g.s.parked[mode]
  const pl=reg.get('place',homePlace());if(!pl)return null
  const only=vehicles()[mode]?.only,z=zone('city')
  if(!only){const rack=(z.def.decor||[]).filter(d=>d.kind==='bikerack').sort((a,b)=>Math.hypot(a.x-pl.city.x,a.y-pl.city.y)-Math.hypot(b.x-pl.city.x,b.y-pl.city.y))[0];return rack&&Math.hypot(rack.x-pl.city.x,rack.y-pl.city.y)<6?{z:'city',x:rack.x,y:rack.y}:{z:'city',...pl.city}}
  return nearestTile('city',pl.city.x,pl.city.y,c=>only.includes(c))
 }
 function enter(id,p){
  const e=g.ent(id),z=zone(p.to)
  if(id==='player'&&g.s.ride&&!z.def.outdoor){const back=z.portals.find(q=>q.to===p.from);park(id,back?{pos:{z:p.from,x:back.tx+.5,y:back.ty+.5}}:e)}
  let x=p.tx,y=p.ty
  // keep going the way you were going if the far side has room
  const d=e.walk?[Math.sign(e.walk.dx),Math.sign(e.walk.dy)]:null
  if(d&&(d[0]===0)!==(d[1]===0)){
   const rev=z.portals.find(q=>q.to===p.from&&Math.abs(q.x-p.tx)<=1&&Math.abs(q.y-p.ty)<=1)
   if(rev){const ax=rev.x+d[0],ay=rev.y+d[1];if(!z.block(ax,ay)&&!portalAt(z,ax,ay)){x=ax;y=ay}}
  }
  e.pos={z:p.to,x:x+.5,y:y+.5};delete e.path
  if(e.walk)e.guard=[Math.sign(e.walk.dx),Math.sign(e.walk.dy)]
  if(!e.cit)g.emit('entered',{id,zone:p.to,from:p.from})
  if(e.goal?.z===p.from&&!e.cit){delete e.goal;g.emit('arrived',{id})}
  else if(e.goal)plan(id)
 }
 const vehicles=()=>reg.rule('vehicles')
 function speedOf(id,e,z){
  let k=e.speed||1
  if(z.def.outdoor){
   const ride=modeOf(id,e)
   if(ride){const t=z.def.map[Math.floor(e.pos.y)]?.[Math.floor(e.pos.x)],v=vehicles()[ride];k*=v?.speed[t]??v?.base??1}
  }
  return reg.rule('walkSpeed')*k
 }

 // Traffic: buses and citizens' cars as they drive, with a velocity measured from
 // the last step. Someone following a route looks ahead along it and either lets a
 // moving vehicle pass or plans round one that has stopped; the route's goal (and
 // so the trip estimate) never changes.
 const vel=new Map()
 let traffic=[]
 function measureTraffic(dt,zid){
  traffic=[]
  for(const id in g.s.e){const o=g.s.e[id];if(!(o.veh||o.cit&&o.driving)){if(vel.has(id))vel.delete(id);continue}
   const l=vel.get(id),v=l&&l.z===o.pos.z&&dt>0?{x:(o.pos.x-l.px)/dt,y:(o.pos.y-l.py)/dt}:{x:0,y:0}
   if(Math.hypot(v.x,v.y)>40){v.x=v.y=0}
   vel.set(id,{z:o.pos.z,px:o.pos.x,py:o.pos.y,x:v.x,y:v.y})
   if(o.pos.z===zid)traffic.push({id,o,v})}
 }
 // tiles a vehicle near e holds now or within a second
 function trafficTiles(e){
  const z=zone(e.pos.z),w=z.w,out=new Set()
  for(const {o,v} of traffic){
   if(o.pos.z!==e.pos.z||Math.hypot(o.pos.x-e.pos.x,o.pos.y-e.pos.y)>14)continue
   const rad=o.veh?1.1:.7
   for(const t of [0,.5,1]){const cx=o.pos.x+v.x*t,cy=o.pos.y+v.y*t
    for(let y=Math.floor(cy-rad);y<=Math.floor(cy+rad);y++)for(let x=Math.floor(cx-rad);x<=Math.floor(cx+rad);x++)if(x>=0&&y>=0&&x<w&&y<z.h)out.add(y*w+x)}
  }
  return out
 }
 // the first vehicle that would meet e within 1.2 s if e kept walking (ux,uy per second)
 function hazard(e,ux,uy){
  let best=null
  for(const c of traffic){
   if(c.o.pos.z!==e.pos.z)continue
   const rx=c.o.pos.x-e.pos.x,ry=c.o.pos.y-e.pos.y;if(rx*rx+ry*ry>49)continue
   const wx=c.v.x-ux,wy=c.v.y-uy,rad=(c.o.veh?1.2:.85)+e.body.r
   // already close but drawing apart: not a threat
   if(rx*rx+ry*ry<rad*rad&&rx*wx+ry*wy>0)continue
   for(let t=0;t<=1.2;t+=.1){const qx=rx+wx*t,qy=ry+wy*t;if(qx*qx+qy*qy<rad*rad){if(!best||t<best.t)best={t,o:c.o,moving:Math.hypot(c.v.x,c.v.y)>.4};break}}
  }
  return best
 }
 g.system('move',dt=>{
  if(g.stack.length)return
  const P=g.ent('player')
  measureTraffic(dt,P.pos.z)
  if(P.sit&&(P.walk?.dx||P.walk?.dy||P.goal))stand()
  // moved some other way (a bus, a debug jump, a load): no longer on the seat
  if(P.sit&&(P.sit.z!==P.pos.z||Math.hypot(P.pos.x-P.sit.x-.5,P.pos.y-P.sit.y-.5)>1))delete P.sit
  for(const [id,e] of g.q('pos','body')){
   if(id==='player'&&P.sit)continue
   const z=zone(e.pos.z),gap=e.body.r+.32,speed=speedOf(id,e,z);let dx=e.walk?.dx||0,dy=e.walk?.dy||0
   const arrive=()=>{delete e.path;if(e.goal){delete e.goal;if(!e.cit)g.emit('arrived',{id})}}
   if(dx||dy){delete e.goal;delete e.path}
   else if(e.path?.length){
    // a citizen waits a moment for the player instead of walking through them
    // a driver stops for the player in front of the car (and creeps past after a long wait)
    const [px,py]=e.path[0];dx=px-e.pos.x;dy=py-e.pos.y;const d=Math.hypot(dx,dy)
    if(e.cit){const rx=P.pos.x-e.pos.x,ry=P.pos.y-e.pos.y,pd=Math.hypot(rx,ry),same=P.pos.z===e.pos.z
     const inWay=same&&!(g.s.ride==='bike'&&!e.driving)&&(e.driving?pd<1.8&&(rx*dx+ry*dy)/(d||1)>-.3&&Math.abs(rx*dy-ry*dx)/(d||1)<1:pd<.7)
     if(inWay){const was=e.wait||0;e.wait=was+dt
      if(e.driving)for(const t of [.7,3.5])if(was<t&&e.wait>=t)g.emit('honk',{z:e.pos.z,x:e.pos.x,y:e.pos.y,long:t>1})
      if(e.wait<(e.driving?8:1.2))continue}else e.wait=0}
    let cap=Infinity
    if(!e.cit&&e.path.length===1&&npcAt(e.pos.z,px,py,gap)){if(d<=gap+.05){arrive();continue}cap=d-gap}
    if(d<=speed*dt){e.pos.x=px;e.pos.y=py;e.path.shift()
     const p=portalAt(z,px,py);if(p){enter(id,{...p,from:e.pos.z});continue}
     if(!e.path.length&&e.leg){legDone(id,e);continue}
     if(!e.path.length&&e.goal&&e.goal.z===e.pos.z)arrive()
     continue}
    if(e.cit){e.pos.x+=dx/d*speed*dt;e.pos.y+=dy/d*speed*dt;continue}
    dx/=d;dy/=d;e.cap=cap
    // look ahead for traffic: wait for a moving vehicle to pass, plan round a stopped one
    if(id==='player'&&z.def.outdoor&&g.s.ride!=='car'&&g.s.ride!=='boat'&&e.goal){
     e.replanT=Math.max(0,(e.replanT||0)-dt)
     const h=hazard(e,dx*speed,dy*speed)
     if(h){
      if(h.moving&&(e.yieldT||0)<2.5){if(!e.yieldT)g.emit('yield',{id});e.yieldT=(e.yieldT||0)+dt;continue}
      if(!e.replanT){e.replanT=.6;e.yieldT=0;e.avoid=true;plan(id);delete e.avoid;continue}
     }else e.yieldT=0
    }}
   else continue
   const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}
   const step=Math.min(speed*dt,e.cap??Infinity),r=e.body.r;delete e.cap
   // a car keeps to its tiles (roads, car parks, driveways)
   const boat=id==='player'&&g.s.ride==='boat'&&z.def.outdoor
   const only=id==='player'&&g.s.ride&&!boat&&z.def.outdoor?vehicles()[g.s.ride]?.only:null
   const hits=boat?(z,x,y,r)=>[[x-r,y-r],[x+r,y-r],[x-r,y+r],[x+r,y+r]].some(([a,b])=>!boatable(z,a,b)):only?(z,x,y,r)=>hitsAny(z,x,y,r)||[[x-r,y-r],[x+r,y-r],[x-r,y+r],[x+r,y+r]].some(([a,b])=>!only.includes(ground(z,a,b))):hitsAny
   if(only&&e.walk&&hits(z,e.pos.x+dx*step*2,e.pos.y+dy*step*2,r)&&!hitsAny(z,e.pos.x+dx*step*2,e.pos.y+dy*step*2,r)&&Math.abs(g.s.clock.min-(e.offroad??-99))>3){e.offroad=g.s.clock.min;g.emit('offroad',{})}
   // axis-separated; a blocked axis slides toward the tile centre so corners don't catch
   const slip=(axis,other,d)=>{const c=Math.floor(e.pos[other])+.5,o=c-e.pos[other];if(Math.abs(o)>.01){const t={...e.pos,[axis]:e.pos[axis]+d*step,[other]:c};if(!hits(z,t.x,t.y,r))e.pos[other]+=Math.sign(o)*Math.min(Math.abs(o),step)}}
   const closer=(o,x,y)=>o&&Math.hypot(o.pos.x-x,o.pos.y-y)<Math.hypot(o.pos.x-e.pos.x,o.pos.y-e.pos.y)?o:null
   // citizens step aside when the player walks into them
   const nudge=o=>{const vx=o.pos.x-e.pos.x,vy=o.pos.y-e.pos.y,n=Math.hypot(vx,vy)||1;for(const [ux,uy] of [[vx/n,vy/n],[-vy/n,vx/n],[vy/n,-vx/n]]){const nx=o.pos.x+ux*.35,ny=o.pos.y+uy*.35;if(!hitsAny(z,nx,ny,o.body.r)){o.pos.x=nx;o.pos.y=ny;return}}}
   // if a citizen can't step aside (a one-wide stair), squeeze past after a moment
   if(e.ghost>0)e.ghost-=dt
   const onFoot=id==='player'&&g.s.ride!=='car'&&!boat&&z.def.outdoor
   // on a bike you weave through people on foot (story people and citizens alike)
   const weave=id==='player'&&g.s.ride==='bike'&&z.def.outdoor
   const person=(x,y)=>{if(boat)return null;if(weave){const v=onFoot?closer(carAt(e.pos.z,x,y,r),x,y):null;return v||null}const o=closer(npcAt(e.pos.z,x,y,gap),x,y);if(o)return o;if(onFoot){const v=closer(carAt(e.pos.z,x,y,r),x,y);if(v)return v}if(e.ghost>0)return null;const c=closer(citAt(e.pos.z,x,y,gap),x,y);if(c){nudge(c);if((e.stuck=(e.stuck||0)+dt)>.8){e.stuck=0;e.ghost=.7}return c}return null}
   let bumped=null
   // following a route: take the straight diagonal step when it is clear (corners would stop an axis-by-axis move)
   if(dx&&dy&&!e.walk){const nx=e.pos.x+dx*step,ny=e.pos.y+dy*step;if(!hits(z,nx,ny,r)&&(weave||boat||!npcAt(e.pos.z,nx,ny,gap)&&!citAt(e.pos.z,nx,ny,gap))&&!(onFoot&&carAt(e.pos.z,nx,ny,r))){e.pos.x=nx;e.pos.y=ny;dx=dy=0}}
   if(dx){const nx=e.pos.x+dx*step;if(bumped=person(nx,e.pos.y));else if(hits(z,nx,e.pos.y,r)){if(!dy)slip('x','y',dx)}else e.pos.x=nx}
   if(dy){const ny=e.pos.y+dy*step;if(bumped=bumped||person(e.pos.x,ny));else if(hits(z,e.pos.x,ny,r)){if(!dx)slip('y','x',dy)}else e.pos.y=ny}
   // stuck behind a story person who stepped into the route: plan round them (at most every 2 s)
   if(bumped&&!bumped.cit&&e.path?.length&&!e.walk&&e.goal){if((e.stall=(e.stall||0)+dt)>(bumped.vehicle?.35:1)){e.stall=-1;e.avoid=!!bumped.vehicle;plan(id);delete e.avoid}}else if(e.stall>0)e.stall=0
   // bumping the person (or the car) you were walking to counts as arriving
   if(bumped?.vehicle&&e.goal?.z===e.pos.z&&Math.hypot(bumped.pos.x-e.goal.x,bumped.pos.y-e.goal.y)<1.5)arrive()
   if(bumped&&!bumped.cit&&e.goal?.z===e.pos.z&&e.path?.length===1&&Math.hypot(bumped.pos.x-e.path[0][0],bumped.pos.y-e.path[0][1])<.6)arrive()
   // walking into a locked door says why (once a second); stepping through one beeps
   if(e.walk){const l=z.lockAt(e.pos.x+dx*(r+.2),e.pos.y+dy*(r+.2));if(l&&!access(l.need)&&Math.abs(g.s.clock.min-(e.denied??-99))>2){e.denied=g.s.clock.min;g.emit('denied',{id,lock:l})}}
   const on=z.lockAt(e.pos.x,e.pos.y),key=on?e.pos.z+on.x+','+on.y:null
   if(key!==e.onLock){e.onLock=key;if(on)g.emit('granted',{id,lock:on})}
   const p=portalAt(z,e.pos.x,e.pos.y)
   const held=e.guard&&e.walk&&Math.sign(e.walk.dx)===e.guard[0]&&Math.sign(e.walk.dy)===e.guard[1]
   if(p&&!held)enter(id,{...p,from:e.pos.z})
  }
 })
 g.system('npcs',()=>{
  const hour=Math.floor(g.s.clock.min/60)%24,on=s=>s.from<=s.to?hour>=s.from&&hour<s.to:hour>=s.from||hour<s.to
  for(const [,e] of g.q('npc','pos')){const slot=reg.get('npc',e.npc).schedule?.find(on);if(slot&&(e.pos.z!==slot.zone||Math.floor(e.pos.x)!==slot.x||Math.floor(e.pos.y)!==slot.y))e.pos={z:slot.zone,x:slot.x+.5,y:slot.y+.5}}
 })

 g.handle('walk',({dx=0,dy=0})=>{
  const p=g.ent('player')
  if(dx||dy){p.walk={dx,dy};if(p.guard&&(Math.sign(dx)!==p.guard[0]||Math.sign(dy)!==p.guard[1]))delete p.guard}
  else{delete p.walk;delete p.guard}
 })
 // near: stop within that many tiles of (x,y), on a tile that can see it (walking up to a person or a thing)
 g.handle('walkTo',({z,x,y,near})=>{const p=g.ent('player');delete p.walk;delete p.guard;p.goal={z:z??p.pos.z,x,y,...(near?{near}:{})};plan('player');return !!p.path||!p.goal&&!!near&&Math.hypot(p.pos.x-x,p.pos.y-y)<=near+.5})
 // The USE prompt and the interaction must agree with the room mask.
 function visibleFrom(zid,x,y,pos){
  if(pos.z!==zid)return false
  const rooms=zone(zid).def.rooms
  if(!rooms?.length)return true
  const inside=(r,u,v)=>u>=r.x&&u<r.x+r.w&&v>=r.y&&v<r.y+r.h
  return !rooms.some(r=>inside(r,pos.x,pos.y)&&!inside(r,x,y))
 }
 g.handle('use',({id,quest}={})=>{
  const p=g.ent('player'),reach=reg.rule('reach')
  if(p.sit&&!id){stand();return 'stand'}
  let best=null,bd=reach
  for(const [eid,e] of g.q('use','pos')){if((id&&eid!==id)||!visibleFrom(p.pos.z,p.pos.x,p.pos.y,e.pos))continue;const d=Math.hypot(e.pos.x-p.pos.x,e.pos.y-p.pos.y);if(d<=bd){bd=d;best=eid}}
  if(best){delete p.path;delete p.goal;delete p.walk;g.emit('use',{id:best,quest,...g.ent(best).use})}
  else if(!id){const s=seatNear();if(s)return sit(s)}
  return best
 })
 // ---- sitting: any bench, sofa or bed you can reach (not one someone is on) ----
 // which way a seat faces (sim/seats.js), shared with the 3D build
 function seatFacing(zid,p){const z=zone(zid),sol=new Set(z.def.solid??'#'),solid=c=>c==null||sol.has(c);return facingOf(z.def.map,solid,z.def.props||[],p,seatCentre(z.def,solid,p))}
 function seatNear(){
  const P=g.ent('player');if(g.s.ride)return null
  const z=zone(P.pos.z),reach=reg.rule('reach');let best=null,bd=reach
  for(const p of z.def.props||[]){
   if(!SEATS.has(p.kind))continue
   const d=Math.hypot(p.x+.5-P.pos.x,p.y+.5-P.pos.y);if(d>bd||!visibleFrom(P.pos.z,P.pos.x,P.pos.y,{z:P.pos.z,x:p.x+.5,y:p.y+.5}))continue
   if(g.life?.taken(P.pos.z,p))continue
   bd=d;best=p
  }
  return best
 }
 function sit(p){
  const P=g.ent('player'),f=seatFacing(P.pos.z,p)
  P.sit={key:P.pos.z+':'+p.x+','+p.y,z:P.pos.z,kind:p.kind,pose:p.kind==='bed'?'sleep':'sit',yaw:Math.atan2(f.dy,f.dx),from:{x:P.pos.x,y:P.pos.y},x:p.x,y:p.y}
  P.pos.x=p.x+.5+f.dx*.08;P.pos.y=p.y+.5+f.dy*.08;delete P.path;delete P.goal;delete P.walk
  g.emit('sat',{kind:p.kind});return 'sit'
 }
 // getting up puts you back on the floor in front of the seat (or where you were)
 function stand(){
  const P=g.ent('player'),s=P.sit;if(!s)return
  const z=zone(P.pos.z),f=seatFacing(P.pos.z,{x:s.x,y:s.y,kind:s.kind}),fx=s.x+f.dx,fy=s.y+f.dy
  const to=!z.block(fx,fy)?{x:fx+.5,y:fy+.5}:s.from
  P.pos.x=to.x;P.pos.y=to.y;delete P.sit
 }
 // ride: 'bike', 'car' or null (get off and park). You mount a vehicle you own by
 // standing next to it; otherwise the answer says where it is ({far:{z,x,y}}).
 // the rowing boats at a jetty: free to take out, and you can only get out at a jetty
 function board(){
  const P=g.ent('player'),z=zone(P.pos.z);if(!z.def.river||g.s.ride==='boat')return false
  const d=z.def.river.docks.find(d=>Math.hypot(d.x+.5-P.pos.x,d.y+.5-P.pos.y)<=reg.rule('reach')+1)
  if(!d)return false
  if(g.s.ride)park('player',P)
  Object.assign(P.pos,{x:d.water.x+.5,y:d.water.y+.5});delete P.path;delete P.goal;delete P.walk
  g.s.ride='boat';g.emit('ride',{mode:'boat'});return true
 }
 g.handle('ride',({mode=null})=>{
  const P=g.ent('player'),z=zone(P.pos.z)
  if(!mode)return park('player',P,true)!==false
  if(mode==='boat')return board()
  if(!g.s.owned.includes(vehicles()[mode]?.item))return false
  if(g.s.ride===mode)return true
  if(!z.def.outdoor)return false
  const at=vehicleAt(mode);if(!at)return false
  if(at.z!==P.pos.z||Math.hypot(at.x+.5-P.pos.x,at.y+.5-P.pos.y)>reg.rule('reach')+.4)return {far:at}
  if(g.s.ride)park('player',P)
  // get in where the vehicle is (a car is on the road, you may be on the pavement)
  if(!carried(mode))Object.assign(P.pos,{x:at.x+.5,y:at.y+.5})
  delete P.path;delete P.goal
  delete g.s.parked[mode];g.s.ride=mode;g.emit('ride',{mode});return true
 })
 return {zones,zone,path,route,plan,access,portalAt,park,board,seatFacing,seatNear,sit,stand,boatable,docked,vehicleAt,carried,homePlace,nearestTile,visibleFrom,closeRoad,openRoad,closed,
  nearest:(z,x,y)=>{let b=null,bd=1e9;for(const [id,e] of g.q('use','pos'))if(visibleFrom(z,x,y,e.pos)){const d=Math.hypot(e.pos.x-x,e.pos.y-y);if(d<bd){bd=d;b=id}}return b}}
}
const DX8=[1,-1,0,0,1,1,-1,-1],DY8=[0,0,1,-1,1,-1,1,-1],DIR4=[[1,0],[-1,0],[0,1],[0,-1]]
const MEMO=new Map()
// binary min-heap of (index, priority) for Dijkstra
class Heap{
 constructor(n){this.k=new Int32Array(Math.max(16,n*2));this.p=new Float64Array(Math.max(16,n*2));this.size=0}
 push(k,p){if(this.size>=this.k.length){const k2=new Int32Array(this.k.length*2),p2=new Float64Array(this.k.length*2);k2.set(this.k);p2.set(this.p);this.k=k2;this.p=p2}
  let i=this.size++;while(i>0){const j=(i-1)>>1;if(this.p[j]<=p)break;this.k[i]=this.k[j];this.p[i]=this.p[j];i=j}this.k[i]=k;this.p[i]=p}
 pop(){const top=this.k[0],k=this.k[--this.size],p=this.p[this.size];let i=0
  for(;;){let c=2*i+1;if(c>=this.size)break;if(c+1<this.size&&this.p[c+1]<this.p[c])c++;if(this.p[c]>=p)break;this.k[i]=this.k[c];this.p[i]=this.p[c];i=c}
  this.k[i]=k;this.p[i]=p;return top}
}
