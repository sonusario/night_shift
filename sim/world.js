// Open-world mechanism: zones (tile maps) joined by portals, movement with
// collision, click-to-walk paths across zones, NPC schedules, and "use".
// Units are tiles; positions are tile-centre floats. Maps come from content.
//
// Components: pos {z,x,y} · body {r} · walk {dx,dy} (held direction, -1..1)
// · goal {z,x,y} (click/route target) · path [[x,y]] · use {kind,ref}
// · npc (def id) · name · look (front-end sprite hint)
//
// Physical access: a zone's `locks` [{x,y,need,label,card}] are door tiles
// that are solid until the player holds `need` (a flag such as 'badge:soc',
// or 'visit:<client>' = signed the visitor log tonight). A portal may carry
// the same `lock`. Paths route round locked doors; if a locked door is the
// only way, the planner emits 'denied' with the lock so the UI can say why.

export function world(g){
 const {reg}=g,zones={}
 const access=need=>!need||(need.startsWith('visit:')?g.s.visits?.[need.slice(6)]===g.s.night:!!g.s.flags[need])
 for(const z of reg.all('zone')){
  const rows=z.map,solid=new Set(z.solid??'#'),locks=new Map((z.locks||[]).map(l=>[l.x+','+l.y,l]))
  const lockAt=(x,y)=>locks.get(Math.floor(x)+','+Math.floor(y))
  zones[z.id]={def:z,w:rows[0].length,h:rows.length,lockAt,portals:z.portals||[],
   block:(x,y,open=false)=>{const r=rows[Math.floor(y)];if(!r||x<0||x>=r.length||solid.has(r[Math.floor(x)]))return true;const l=lockAt(x,y);return !!l&&!open&&!access(l.need)}}
 }
 const zone=id=>{const z=zones[id];if(!z)throw Error('Unknown zone '+id);return z}
 const hits=(z,x,y,r)=>z.block(x-r,y-r)||z.block(x+r,y-r)||z.block(x-r,y+r)||z.block(x+r,y+r)
 // People are solid: the player walks round NPCs, and a walk that ends at one stops beside them.
 const npcAt=(zid,x,y,rad)=>{for(const [,o] of g.q('npc','pos'))if(o.pos.z===zid&&Math.hypot(o.pos.x-x,o.pos.y-y)<rad)return o}
 const npcTiles=zid=>{const t=new Set();for(const [,o] of g.q('npc','pos'))if(o.pos.z===zid)t.add(Math.floor(o.pos.x)+','+Math.floor(o.pos.y));return t}
 const portalAt=(z,x,y)=>z.portals.find(p=>Math.floor(x)===p.x&&Math.floor(y)===p.y)

 // BFS on tiles, 8-way without corner cutting. Returns tile centres.
 function path(zid,fx,fy,tx,ty,open=false){
  const z=zone(zid),w=z.w,key=(x,y)=>y*w+x,sx=Math.floor(fx),sy=Math.floor(fy),ex=Math.floor(tx),ey=Math.floor(ty)
  if(z.block(ex,ey,open))return null
  const prev=new Map([[key(sx,sy),-1]]),q=[[sx,sy]],people=npcTiles(zid)
  for(let i=0;i<q.length;i++){
   const [x,y]=q[i];if(x===ex&&y===ey)break
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
    const nx=x+dx,ny=y+dy,k=key(nx,ny)
    if((portalAt(z,nx,ny)&&(nx!==ex||ny!==ey))||prev.has(k)||(people.has(nx+','+ny)&&(nx!==ex||ny!==ey))||z.block(nx,ny,open)||(dx&&dy&&(z.block(x+dx,y,open)||z.block(x,y+dy,open)||people.has((x+dx)+','+y)||people.has(x+','+(y+dy)))))continue
    prev.set(k,key(x,y));q.push([nx,ny])
   }
  }
  if(!prev.has(key(ex,ey)))return null
  const out=[];for(let k=key(ex,ey);k!==key(sx,sy);k=prev.get(k))out.unshift([k%w+.5,Math.floor(k/w)+.5])
  if(out.length)out[out.length-1]=[tx,ty]
  return out
 }
 // Zone graph route: list of portals to cross to get from a to b.
 function route(a,b,open=false){
  const prev={[a]:null},q=[a]
  for(let i=0;i<q.length&&!(b in prev);i++)for(const p of zone(q[i]).portals)if(!(p.to in prev)&&(open||access(p.lock?.need))){prev[p.to]={from:q[i],p};q.push(p.to)}
  if(!(b in prev))return null
  const out=[];for(let z=b;prev[z];z=prev[z].from)out.unshift(prev[z].p)
  return out
 }
 function plan(id){
  const e=g.ent(id),goal=e.goal;if(!goal)return
  const target=open=>{const r=goal.z===e.pos.z?[]:route(e.pos.z,goal.z,open);if(!r)return null;const hop=r[0];return {hop,t:hop?[hop.x+.5,hop.y+.5]:[goal.x,goal.y]}}
  const go=target(false)
  e.path=go&&path(e.pos.z,e.pos.x,e.pos.y,...go.t)
  if(e.path&&!e.path.length){delete e.goal;g.emit('arrived',{id})}
  if(!e.path){
   delete e.goal
   // say which door is in the way, if a door is the reason
   const alt=target(true),p=alt&&path(e.pos.z,e.pos.x,e.pos.y,...alt.t,true)
   const lock=p?p.map(([x,y])=>zone(e.pos.z).lockAt(x,y)).find(l=>l&&!access(l.need))||(!access(alt.hop?.lock?.need)&&alt.hop.lock):null
   g.emit(lock?'denied':'blocked',{id,lock})
  }
 }
 function enter(id,p){
  const e=g.ent(id);e.pos={z:p.to,x:p.tx+.5,y:p.ty+.5};delete e.path
  g.emit('entered',{id,zone:p.to,from:p.from})
  if(e.goal?.z===p.from){delete e.goal;g.emit('arrived',{id})}
  else if(e.goal)plan(id)
 }

 g.system('move',dt=>{
  if(g.stack.length)return
  const speed=reg.rule('walkSpeed')
  for(const [id,e] of g.q('pos','body')){
   const z=zone(e.pos.z),gap=e.body.r+.32;let dx=e.walk?.dx||0,dy=e.walk?.dy||0
   const arrive=()=>{delete e.path;if(e.goal){delete e.goal;g.emit('arrived',{id})}}
   if(dx||dy){delete e.goal;delete e.path}
   else if(e.path?.length){
    // a waypoint within this step is reached exactly (no overshoot wobble)
    const [px,py]=e.path[0];dx=px-e.pos.x;dy=py-e.pos.y;const d=Math.hypot(dx,dy)
    if(e.path.length===1&&npcAt(e.pos.z,px,py,gap)&&d<=gap+speed*dt){arrive();continue}
    if(d<=speed*dt){e.pos.x=px;e.pos.y=py;e.path.shift()
     const p=portalAt(z,px,py);if(p){enter(id,{...p,from:e.pos.z});continue}
     if(!e.path.length&&e.goal&&e.goal.z===e.pos.z){delete e.goal;g.emit('arrived',{id})}
     continue}
    dx/=d;dy/=d}
   else continue
   const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}
   const step=speed*dt,r=e.body.r
   // axis-separated; a blocked axis slides toward the tile centre so corners don't catch
   const slip=(axis,other,d)=>{const c=Math.floor(e.pos[other])+.5,o=c-e.pos[other];if(Math.abs(o)>.01){const t={...e.pos,[axis]:e.pos[axis]+d*step,[other]:c};if(!hits(z,t.x,t.y,r))e.pos[other]+=Math.sign(o)*Math.min(Math.abs(o),step)}}
   const person=(x,y)=>{const o=npcAt(e.pos.z,x,y,gap);return o&&Math.hypot(o.pos.x-x,o.pos.y-y)<Math.hypot(o.pos.x-e.pos.x,o.pos.y-e.pos.y)?o:null}
   let bumped=null
   if(dx){const nx=e.pos.x+dx*step;if(bumped=person(nx,e.pos.y));else if(hits(z,nx,e.pos.y,r)){if(!dy)slip('x','y',dx)}else e.pos.x=nx}
   if(dy){const ny=e.pos.y+dy*step;if(bumped=bumped||person(e.pos.x,ny));else if(hits(z,e.pos.x,ny,r)){if(!dx)slip('y','x',dy)}else e.pos.y=ny}
   // bumping the person you were walking to counts as arriving
   if(bumped&&e.path?.length===1&&Math.hypot(bumped.pos.x-e.path[0][0],bumped.pos.y-e.path[0][1])<.6)arrive()
   // walking into a locked door says why (once a second); stepping through one beeps
   if(e.walk){const l=z.lockAt(e.pos.x+dx*(r+.2),e.pos.y+dy*(r+.2));if(l&&!access(l.need)&&Math.abs(g.s.clock.min-(e.denied??-99))>2){e.denied=g.s.clock.min;g.emit('denied',{id,lock:l})}}
   const on=z.lockAt(e.pos.x,e.pos.y),key=on?e.pos.z+on.x+','+on.y:null
   if(key!==e.onLock){e.onLock=key;if(on)g.emit('granted',{id,lock:on})}
   const p=portalAt(z,e.pos.x,e.pos.y);if(p)enter(id,{...p,from:e.pos.z})
  }
 })
 g.system('npcs',()=>{
  const hour=Math.floor(g.s.clock.min/60)%24,on=s=>s.from<=s.to?hour>=s.from&&hour<s.to:hour>=s.from||hour<s.to
  for(const [,e] of g.q('npc','pos')){const slot=reg.get('npc',e.npc).schedule?.find(on);if(slot&&(e.pos.z!==slot.zone||Math.floor(e.pos.x)!==slot.x||Math.floor(e.pos.y)!==slot.y))e.pos={z:slot.zone,x:slot.x+.5,y:slot.y+.5}}
 })

 g.handle('walk',({dx=0,dy=0})=>{const p=g.ent('player');if(dx||dy)p.walk={dx,dy};else delete p.walk})
 g.handle('walkTo',({z,x,y})=>{const p=g.ent('player');delete p.walk;p.goal={z:z??p.pos.z,x,y};plan('player');return !!p.path})
 g.handle('use',({id,quest}={})=>{
  const p=g.ent('player'),reach=reg.rule('reach')
  let best=null,bd=reach
  for(const [eid,e] of g.q('use','pos')){if(e.pos.z!==p.pos.z||(id&&eid!==id))continue;const d=Math.hypot(e.pos.x-p.pos.x,e.pos.y-p.pos.y);if(d<=bd){bd=d;best=eid}}
  if(best){delete p.path;delete p.goal;delete p.walk;g.emit('use',{id:best,quest,...g.ent(best).use})}
  return best
 })
 return {zones,zone,path,route,access,nearest:(z,x,y)=>{let b=null,bd=1e9;for(const [id,e] of g.q('use','pos'))if(e.pos.z===z){const d=Math.hypot(e.pos.x-x,e.pos.y-y);if(d<bd){bd=d;b=id}}return b}}
}
