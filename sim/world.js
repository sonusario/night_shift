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
// outdoor zones by the tile under them (policy: rule 'vehicles').

export function world(g){
 const {reg}=g,zones={}
 const access=need=>{
  if(!need)return true
  if(need.startsWith('visit:'))return g.s.visits?.[need.slice(6)]===g.s.night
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
 const hits=(z,x,y,r)=>z.block(x-r,y-r)||z.block(x+r,y-r)||z.block(x-r,y+r)||z.block(x+r,y+r)
 // Story people are solid: the player walks round them, and a walk that ends at one stops beside them.
 const npcAt=(zid,x,y,rad)=>{for(const [,o] of g.q('npc','pos'))if(o.pos.z===zid&&Math.hypot(o.pos.x-x,o.pos.y-y)<rad)return o}
 const citAt=(zid,x,y,rad)=>{for(const [,o] of g.q('cit','pos'))if(o.pos.z===zid&&Math.hypot(o.pos.x-x,o.pos.y-y)<rad)return o}
 const npcTiles=zid=>{const t=new Set();for(const [,o] of g.q('npc','pos'))if(o.pos.z===zid)t.add(Math.floor(o.pos.y)*zone(zid).w+Math.floor(o.pos.x));return t}
 const portalAt=(z,x,y)=>z.pmap.get(Math.floor(y)*z.w+Math.floor(x))

 // BFS on tiles, 8-way without corner cutting. Returns tile centres.
 // Citizen routes (open, no people) are cached: they walk the same legs every day.
 const memo=new Map()
 function path(zid,fx,fy,tx,ty,open=false,people=!open){
  const z=zone(zid),w=z.w,sx=Math.floor(fx),sy=Math.floor(fy),ex=Math.floor(tx),ey=Math.floor(ty)
  if(z.block(ex,ey,open))return null
  const mk=!people&&open?zid+'|'+sx+'|'+sy+'|'+ex+'|'+ey:null
  if(mk&&memo.has(mk)){const p=memo.get(mk);return p&&p.map(q=>[...q])}
  const ppl=people?npcTiles(zid):new Set(),start=sy*w+sx,end=ey*w+ex
  const prev=new Int32Array(w*z.h).fill(-1);prev[start]=start
  const q=new Int32Array(w*z.h);let head=0,tail=0;q[tail++]=start
  const free=(x,y)=>!z.block(x,y,open)&&!ppl.has(y*w+x)
  while(head<tail){
   const k=q[head++];if(k===end)break
   const x=k%w,y=(k-x)/w
   for(let d=0;d<8;d++){
    const dx=DX8[d],dy=DY8[d],nx=x+dx,ny=y+dy,n=ny*w+nx
    if(nx<0||ny<0||nx>=w||ny>=z.h||prev[n]>=0)continue
    if(n!==end&&(z.pmap.has(n)||ppl.has(n)))continue
    if(z.block(nx,ny,open)||(dx&&dy&&(!free(x+dx,y)||!free(x,y+dy))))continue
    prev[n]=k;q[tail++]=n
   }
  }
  let out=null
  if(prev[end]>=0){out=[];for(let k=end;k!==start;k=prev[k])out.push([k%w+.5,Math.floor(k/w)+.5]);out.reverse();if(out.length)out[out.length-1]=[tx,ty]}
  if(mk){if(memo.size>4000)memo.clear();memo.set(mk,out&&out.map(q=>[...q]))}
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
 function plan(id){
  const e=g.ent(id),goal=e.goal;if(!goal)return
  const open=!!e.cit
  const target=o=>{const r=goal.z===e.pos.z?[]:route(e.pos.z,goal.z,o);if(!r)return null;const hop=r[0];return {hop,t:hop?[hop.x+.5,hop.y+.5]:[goal.x,goal.y]}}
  const go=target(open)
  e.path=go&&path(e.pos.z,e.pos.x,e.pos.y,...go.t,open)
  if(e.path&&!e.path.length){delete e.goal;g.emit('arrived',{id})}
  if(!e.path){
   delete e.goal
   if(open){e.pos={z:goal.z,x:goal.x,y:goal.y};return} // a citizen who cannot route simply turns up
   // say which door is in the way, if a door is the reason
   const alt=target(true),p=alt&&path(e.pos.z,e.pos.x,e.pos.y,...alt.t,true)
   const lock=p?p.map(([x,y])=>zone(e.pos.z).lockAt(x,y)).find(l=>l&&!access(l.need))||(alt.hop&&!access(zone(e.pos.z).lockAt(alt.hop.x,alt.hop.y)?.need)&&zone(e.pos.z).lockAt(alt.hop.x,alt.hop.y))||null:null
   g.emit(lock?'denied':'blocked',{id,lock})
  }
 }
 function enter(id,p){
  const e=g.ent(id),z=zone(p.to)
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
   const ride=id==='player'?g.s.ride:e.bike?'bike':null
   if(ride){const t=z.def.map[Math.floor(e.pos.y)]?.[Math.floor(e.pos.x)],v=vehicles()[ride];k*=v?.speed[t]??v?.base??1}
  }
  return reg.rule('walkSpeed')*k
 }

 g.system('move',dt=>{
  if(g.stack.length)return
  const P=g.ent('player')
  for(const [id,e] of g.q('pos','body')){
   const z=zone(e.pos.z),gap=e.body.r+.32,speed=speedOf(id,e,z);let dx=e.walk?.dx||0,dy=e.walk?.dy||0
   const arrive=()=>{delete e.path;if(e.goal){delete e.goal;if(!e.cit)g.emit('arrived',{id})}}
   if(dx||dy){delete e.goal;delete e.path}
   else if(e.path?.length){
    // a citizen waits a moment for the player instead of walking through them
    if(e.cit){if(P.pos.z===e.pos.z&&Math.hypot(P.pos.x-e.pos.x,P.pos.y-e.pos.y)<.7){if((e.wait=(e.wait||0)+dt)<1.2)continue}else e.wait=0}
    // a waypoint within this step is reached exactly (no overshoot wobble)
    const [px,py]=e.path[0];dx=px-e.pos.x;dy=py-e.pos.y;const d=Math.hypot(dx,dy)
    if(!e.cit&&e.path.length===1&&npcAt(e.pos.z,px,py,gap)&&d<=gap+speed*dt){arrive();continue}
    if(d<=speed*dt){e.pos.x=px;e.pos.y=py;e.path.shift()
     const p=portalAt(z,px,py);if(p){enter(id,{...p,from:e.pos.z});continue}
     if(!e.path.length&&e.goal&&e.goal.z===e.pos.z)arrive()
     continue}
    if(e.cit){e.pos.x+=dx/d*speed*dt;e.pos.y+=dy/d*speed*dt;continue}
    dx/=d;dy/=d}
   else continue
   const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}
   const step=speed*dt,r=e.body.r
   // axis-separated; a blocked axis slides toward the tile centre so corners don't catch
   const slip=(axis,other,d)=>{const c=Math.floor(e.pos[other])+.5,o=c-e.pos[other];if(Math.abs(o)>.01){const t={...e.pos,[axis]:e.pos[axis]+d*step,[other]:c};if(!hits(z,t.x,t.y,r))e.pos[other]+=Math.sign(o)*Math.min(Math.abs(o),step)}}
   const closer=(o,x,y)=>o&&Math.hypot(o.pos.x-x,o.pos.y-y)<Math.hypot(o.pos.x-e.pos.x,o.pos.y-e.pos.y)?o:null
   // citizens step aside when the player walks into them
   const nudge=o=>{const vx=o.pos.x-e.pos.x,vy=o.pos.y-e.pos.y,n=Math.hypot(vx,vy)||1;for(const [ux,uy] of [[vx/n,vy/n],[-vy/n,vx/n],[vy/n,-vx/n]]){const nx=o.pos.x+ux*.35,ny=o.pos.y+uy*.35;if(!hits(z,nx,ny,o.body.r)){o.pos.x=nx;o.pos.y=ny;return}}}
   // if a citizen can't step aside (a one-wide stair), squeeze past after a moment
   if(e.ghost>0)e.ghost-=dt
   const person=(x,y)=>{const o=closer(npcAt(e.pos.z,x,y,gap),x,y);if(o)return o;if(e.ghost>0)return null;const c=closer(citAt(e.pos.z,x,y,gap),x,y);if(c){nudge(c);if((e.stuck=(e.stuck||0)+dt)>.8){e.stuck=0;e.ghost=.7}return c}return null}
   let bumped=null
   if(dx){const nx=e.pos.x+dx*step;if(bumped=person(nx,e.pos.y));else if(hits(z,nx,e.pos.y,r)){if(!dy)slip('x','y',dx)}else e.pos.x=nx}
   if(dy){const ny=e.pos.y+dy*step;if(bumped=bumped||person(e.pos.x,ny));else if(hits(z,e.pos.x,ny,r)){if(!dx)slip('y','x',dy)}else e.pos.y=ny}
   // bumping the person you were walking to counts as arriving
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
 g.handle('walkTo',({z,x,y})=>{const p=g.ent('player');delete p.walk;delete p.guard;p.goal={z:z??p.pos.z,x,y};plan('player');return !!p.path})
 g.handle('use',({id,quest}={})=>{
  const p=g.ent('player'),reach=reg.rule('reach')
  let best=null,bd=reach
  for(const [eid,e] of g.q('use','pos')){if(e.pos.z!==p.pos.z||(id&&eid!==id))continue;const d=Math.hypot(e.pos.x-p.pos.x,e.pos.y-p.pos.y);if(d<=bd){bd=d;best=eid}}
  if(best){delete p.path;delete p.goal;delete p.walk;g.emit('use',{id:best,quest,...g.ent(best).use})}
  return best
 })
 // ride: 'bike', 'car' or null (walk). Only vehicles the player owns.
 g.handle('ride',({mode=null})=>{if(mode&&!g.s.owned.includes(vehicles()[mode]?.item))return false;g.s.ride=mode;g.emit('ride',{mode});return true})
 return {zones,zone,path,route,plan,access,portalAt,
  nearest:(z,x,y)=>{let b=null,bd=1e9;for(const [id,e] of g.q('use','pos'))if(e.pos.z===z){const d=Math.hypot(e.pos.x-x,e.pos.y-y);if(d<bd){bd=d;b=id}}return b}}
}
const DX8=[1,-1,0,0,1,1,-1,-1],DY8=[0,0,1,-1,1,-1,1,-1]
