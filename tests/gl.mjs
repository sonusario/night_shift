// 3D client checks that need no GPU: camera maths for all eight headings, every
// zone's geometry, model coverage, the dynamic scene, the see-through promise
// (nothing solid ever hides the player completely; fades start only when the
// player is fully hidden), wall-mounted cameras and the bird flock.
// tools/shots.mjs checks the same promise on the real GPU by probing pixels.
import assert from 'node:assert/strict'
import {createGame} from '../sim/game.js'
import {packs} from '../content/index.js'
import {visibleChunk,rig,yawOf,walkVector,compass,snapFocus,basis,extent} from '../client/gl/camera.js'
import {buildZone,walkableFn,WALL,DOOR,LAYOUT} from '../client/gl/build.js'
import {cutBox,DOLL} from '../client/gl/cut.js'
import {createFader,occlusion,sightLines,crosses,GHOST} from '../client/gl/fade.js'
import {createFlock} from '../client/gl/birds.js'
import {PROPS,DEVICES,person,CAST} from '../client/gl/models.js'
import {frameScene,mountFor,INST} from '../client/gl/scene.js'
import {environment,rayBox} from '../client/gl/world.js'

const t0=Date.now()
// ---- camera ------------------------------------------------------------------
for(let h=0;h<8;h++){
 const yaw=yawOf(h)
 for(const [W,H,ppt] of [[390,844,30],[1280,800,36],[640,360,24]]){
  const cam=rig({yaw,focus:{x:40.3,z:22.7},ppt,W,H,cy:H*.45})
  for(const [x,y,z] of [[41,0,20],[38.5,1.2,25],[60,3,3]]){
   const s=cam.project(x,y,z)
   // the GL matrix agrees with project()
   const M=cam.matrix,c=[0,1,2].map(i=>M[i]*x+M[4+i]*y+M[8+i]*z+M[12+i])
   assert(Math.abs((c[0]+1)/2*W-s[0])<1e-3&&Math.abs((1-c[1])/2*H-s[1])<1e-3,'matrix '+h)
   assert(Math.abs(c[2])<1,'depth in range')
   if(y===0){const g=cam.ground(s[0],s[1]);assert(Math.abs(g.x-x)<1e-6&&Math.abs(g.z-z)<1e-6,'ground pick '+h)}
  }
  // screen up walks away from the camera: the player rises on screen
  const [wx,wz]=walkVector(0,-1,yaw),a=cam.project(40,0,22),b=cam.project(40+wx,0,22+wz)
  assert(Math.abs(b[0]-a[0])<1e-6&&b[1]<a[1],'up is up at heading '+h)
  const [rx,rz]=walkVector(1,0,yaw),c=cam.project(40+rx,0,22+rz)
  assert(c[0]>a[0]&&Math.abs(c[1]-a[1])<1e-6,'right is right at heading '+h)
  assert.equal(compass(wx,wz),h,'heading '+h+' looks '+h)
 }
 // snapping moves the world by whole render pixels
 const f=snapFocus({x:12.345,z:67.891},yaw,33,2),cam=rig({yaw,focus:f,ppt:66,W:800,H:600,cx:0,cy:0}),o=cam.project(0,0,0)
 assert(Math.abs(o[0]-Math.round(o[0]))<1e-6&&Math.abs(o[1]-Math.round(o[1]))<1e-6,'snapped focus '+h)
}
assert(extent(0,0,10,10,2,0).w>extent(0,0,10,10,2,0).h*0.5)
console.log('ok camera: matrix, picking, camera-relative input, snapping for all 8 headings')

// ---- environment -------------------------------------------------------------
assert(environment(12*60,false).day>.99&&environment(23*60,false).dark>.99&&environment(3*60,false).dark>.99)
assert(environment(7*60+30,false).day>0&&environment(7*60+30,false).day<=1)
assert(rayBox([0,5,0],[0,-1,0],-1,0,-1,1,1,1)===4)

// ---- every look has a model -----------------------------------------------------
const g=createGame({packs,seed:20261220})
const zones=g.reg.all('zone')
for(const z of zones){
 for(const p of z.props||[])assert(p.kind==='car'||PROPS[p.kind]||p.kind==='lamp','no model for prop '+p.kind+' in '+z.id)
 for(const d of z.decor||[])assert(PROPS[d.kind],'no model for decor '+d.kind)
 for(const e of z.ents||[]){const look=e.look||e.kind;if(DEVICES.has(look))assert(PROPS[look],'device '+look)}
}
for(const n of g.reg.all('npc'))assert(person(n.look||n.id).length>10)
for(const id of Object.keys(CAST))assert(person(id).every(p=>p.slice(0,6).every(Number.isFinite)))
console.log('ok models for every prop, decor, device and person')

// ---- geometry -------------------------------------------------------------------
let verts=0
const meshes=new Map()
for(const z of zones){
 const m=buildZone(z,{season:'winter'});meshes.set(z.id,m);verts+=m.count
 for(let i=0;i<m.verts.length;i++)if(!Number.isFinite(m.verts[i]))throw Error('NaN in '+z.id)
 assert.equal(m.tiles.length,m.w*m.h*4)
 const walk=walkableFn(m),zone=g.world.zone(z.id)
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)assert.equal(walk(x+.5,y+.5),!zone.grid[y*m.w+x],'walkable mirror '+z.id+' '+x+','+y)
 // every masonry tile of an interior is a wall
 if(!z.outdoor){
  const props=new Set((z.props||[]).map(p=>p.y*m.w+p.x))
  const walls=new Set(m.boxes.filter(b=>b.kind==='wall'||b.kind==='core').map(b=>Math.floor(b.z0)*m.w+Math.floor(b.x0)))
  for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)if(z.map[y][x]==='#'&&!props.has(y*m.w+x))assert(walls.has(y*m.w+x),'wall missing '+z.id+' '+x+','+y)
 }
 // nothing solid stands where you walk (lintels sit above door height)
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
  if(zone.grid[y*m.w+x])continue
  const cx=x+.5,cz=y+.5
  for(const b of m.boxes){
   if(b.kind==='decor'||b.y0>=DOOR-.05||b.y1<=.06)continue
   if(cx+.2>b.x0&&cx-.2<b.x1&&cz+.2>b.z0&&cz-.2<b.z1)assert.fail(`${b.kind} box in the way at ${z.id} ${x},${y}`)
  }
 }
}
assert(verts<1.6e6,'vertex budget '+verts)
assert(meshes.get('city').count<260000,'city vertex budget '+meshes.get('city').count)
console.log('ok geometry for '+zones.length+' zones: walls, clear walkways, '+verts+' vertices')

// ---- the player is never hidden by anything that cannot fade ----------------------------
// Solid boxes (no fade group) must never cross the sight line from the player's
// head, wherever they stand and whichever way the camera faces. Everything else
// may hide them, and then fades (checked below).
const closedAt=(z,px,pz)=>{let c=0;(z.rooms||[]).forEach((q,i)=>{if(!(px>=q.x&&px<q.x+q.w&&pz>=q.y&&pz<q.y+q.h))c|=1<<i});return c}
function solidOver(z,m,px,pz,h){
 const cam=basis(yawOf(h)),walk=z.outdoor?null:walkableFn(m),closed=closedAt(z,Math.floor(px),Math.floor(pz))
 const head=sightLines(px,pz,cam.r)[7]
 for(let i=1;i<m.solids.length;i++){
  const q=m.solids[i]
  if(q.room>=0&&(closed>>q.room&1))continue
  if(q.mode&DOLL&&cutBox(q.fp,q.H,DOLL,{x:px,z:pz},cam.fh,cam.r,walk))continue
  if(crosses(q.boxes[0],head,cam.fh))return q
 }
 return null
}
let checked=0,fullSpots=0
for(const z of zones){
 const m=meshes.get(z.id),zone=g.world.zone(z.id),spots=[]
 // doors are passed through, never stood in: arrival puts you on the tile in front
 const doors=new Set(z.portals.map(p=>p.y*m.w+p.x))
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)if(!zone.grid[y*m.w+x]&&!doors.has(y*m.w+x))spots.push([x+.5,y+.5])
 const sample=z.outdoor?spots.filter((_,i)=>i%23===0):spots
 for(let h=0;h<8;h++)for(const [x,y] of sample){
  const b=solidOver(z,m,x,y,h);checked++
  if(b)assert.fail(`player hidden by a solid box (${b.boxes[0].map(n=>n.toFixed(2))}) in ${z.id} at ${x},${y} heading ${h}`)
  // where the player is fully hidden, everything that hides them can fade
  const cam=basis(yawOf(h)),o=occlusion(m,{x,z:y},cam,{walk:z.outdoor?null:walkableFn(m),closed:closedAt(z,Math.floor(x),Math.floor(y))})
  if(o.full){fullSpots++;assert(o.hits.size>0)}
 }
}
assert(fullSpots>0,'some spots are fully hidden (and so fade)')
console.log('ok nothing solid hides the player: '+checked+' standing spots × 8 headings, '+fullSpots+' fully hidden spots fade')

// ---- fading: only when fully hidden, smooth both ways ---------------------------------
{
 const city=meshes.get('city'),zone=g.world.zone('city'),cam=basis(yawOf(0))
 // a spot right behind a tall building (camera looks north, so behind = north of it)
 const b=g.reg.get('zone','city').blocks.find(q=>q.kind==='office'||q.kind==='flats')
 let spot=null,partial=null
 for(let dz=1;dz<b.h&&!spot;dz++)for(let x=b.x;x<b.x+b.w;x++){
  const z0=b.y-dz+.5;if(z0<0||zone.grid[Math.floor(z0)*city.w+x])continue
  if(occlusion(city,{x:x+.5,z:z0},cam).full){spot={x:x+.5,z:z0};break}
 }
 assert(spot,'found a spot hidden behind '+b.id)
 const f=createFader(city),id=[...occlusion(city,spot,cam).hits.keys()].find(k=>typeof k==='number')
 f.update(spot,cam,1/60)
 assert(f.level(id)<1&&f.level(id)>GHOST,'fading starts gradually')
 f.settle(spot,cam)
 assert(Math.abs(f.level(id)-GHOST)<1e-6&&f.alpha[id]<255&&f.ghosts(),'settles as a ghost')
 // walk well clear: it comes back, gradually
 let clear=null
 for(let d=6;d<60&&!clear;d++)for(const [dx,dz] of [[0,-d],[d,0],[-d,0],[0,d]]){const q={x:spot.x+dx,z:spot.z+dz};if(q.x>0&&q.z>0&&q.x<city.w&&q.z<city.h&&!occlusion(city,q,cam).all){clear=q;break}}
 f.update(clear,cam,1/60);assert(f.level(id)>GHOST&&f.level(id)<1,'returning gradually')
 f.settle(clear,cam);assert.equal(f.alpha[id],255);assert(!f.ghosts())
 // partly hidden (head clear) never starts a fade
 // at the building's side edge, part of the body shows past the corner
 for(let x=b.x-.5;x<=b.x+.5&&!partial;x+=.02){
  const p={x,z:spot.z};if(zone.grid[Math.floor(p.z)*city.w+Math.floor(x)])continue
  const o=occlusion(city,p,cam);if(o.all&&!o.full)partial=p
 }
 assert(partial,'found a partly hidden spot')
 const f2=createFader(city);f2.settle(partial,cam);assert(!f2.ghosts(),'partly hidden: nothing fades')
 // dynamic occluders (tall devices, doors) fade the same way
 const f3=createFader(city);for(let i=0;i<20;i++){f3.dyn('pole',[[spot.x-.2,0,spot.z+.3,spot.x+.2,9,spot.z+.6]]);f3.update(spot,cam,1/30)}
 assert(f3.level('pole')<1)
}
console.log('ok see-through: starts only when fully hidden, fades in and out over time, devices too')

// ---- cameras hang on a wall next to what they watch ----------------------------------
for(const z of zones)for(const e of z.ents||[])if(e.look==='camera'){
 const m=mountFor(z,e.x,e.y,e.aim)
 assert(m,'camera '+e.id+' has a wall to hang on in '+z.id)
 assert(e.aim,'camera '+e.id+' says what it watches')
 assert(Math.hypot(e.aim[0]-e.x,e.aim[1]-e.y)<8,'camera '+e.id+' is near what it watches')
 // it faces into the room, toward its subject
 const turn=Math.abs(((m.aimYaw-m.yaw)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI)
 assert(turn<=Math.PI/2+.01,'camera '+e.id+' looks into the room')
}
console.log('ok cameras on walls beside what they watch')

// ---- dynamic scene ----------------------------------------------------------------
{
 const v=g.view()
 const s=frameScene(v,{time:3.2,moving:true,face:1})
 assert(s.count>15&&s.inst.length===s.count*INST&&s.decals.length===s.decalCount*8)
 for(const n of s.inst)assert(Number.isFinite(n))
 g.do({t:'debug',op:'teleport',zone:'city'});g.step(1)
 const c=frameScene(g.view(),{time:9,dark:true})
 assert(c.count>15)
 // other flats stay covered: nothing of theirs is drawn, and the cover is
 const flat=zones.find(z=>z.rooms?.length)
 const at=flat.portals[0]
 g.ent('player').pos={z:flat.id,x:at.x+.5,y:at.y-.5}
 const f=frameScene(g.view(),{})
 assert(f.closed>0,'rooms closed from the corridor')
}
console.log('ok dynamic scene: people, vehicles, room covers, decals')
console.log('gl tests',((Date.now()-t0)/1000).toFixed(1)+'s')

{
 const city=meshes.get('city')
 assert.equal(city.chunks.reduce((n,b)=>n+b.count,0),city.count)
 for(let h=0;h<8;h++){
  const cam=rig({yaw:yawOf(h),focus:{x:city.w/2,z:city.h/2},ppt:35,W:390,H:844})
  let submitted=0
  for(const b of city.chunks){
   if(visibleChunk(cam,b)){submitted+=b.count;continue}
   for(let j=b.start*LAYOUT.stride;j<(b.start+b.count)*LAYOUT.stride;j+=LAYOUT.stride){
    const [x,y]=cam.project(city.verts[j],city.verts[j+1],city.verts[j+2])
    assert(x<0||y<0||x>390||y>844)
   }
  }
  assert(submitted>0&&submitted<city.count/2)
 }
 // birds: a minute of flight over the city never enters a building, and the flock holds together
 const fl=createFlock(city,7),focus={x:city.w/2,z:city.h/2}
 let spread=0,frames=0
 for(let i=0;i<1800;i++){
  const bs=fl.step(1/30,focus)
  for(const b of bs){
   const i0=Math.floor(b.x),j0=Math.floor(b.z)
   if(i0>=0&&j0>=0&&i0<city.w&&j0<city.h)assert(b.y>fl.field[j0*city.w+i0],'bird inside a building at '+b.x.toFixed(1)+','+b.z.toFixed(1))
  }
  const cx=bs.reduce((a,b)=>a+b.x,0)/bs.length,cz=bs.reduce((a,b)=>a+b.z,0)/bs.length
  spread+=bs.reduce((a,b)=>a+Math.hypot(b.x-cx,b.z-cz),0)/bs.length;frames++
  if(i%600===599)focus.x+=20
 }
 assert(spread/frames<4,'flock holds together: '+(spread/frames).toFixed(2))
 const pos={x:50,y:50},player={pos,id:'player'}
 const v={zone:{outdoor:true},player,ride:'car',ents:[player]}
 const night=frameScene(v,{dark:true,face:Math.PI/2})
 assert.equal(night.lights.length,2);assert(night.lights.every(l=>l.z>51))
 assert.equal(frameScene(v).lights.length,0)
 assert(frameScene({...v,rain:true},{dark:true}).count>night.count)
 // a stopped rider doesn't pedal, a stopped walker doesn't swing; moving ones do
 const still=t=>frameScene({...v,ride:'bike'},{time:t,moving:0,stride:5}).inst
 assert.deepEqual(still(1),still(2.37),'no pedalling when the bike is stopped')
 const step=(t,st)=>frameScene({...v,ride:null},{time:t,moving:1,stride:st}).inst
 assert.deepEqual(step(1,3),step(9,3),'legs follow distance walked, not the clock')
 assert.notDeepEqual(step(1,3),step(1,3.2),'legs move as the player walks')
 const ride=(st)=>frameScene({...v,ride:'bike'},{time:1,moving:1,stride:st}).inst
 assert.notDeepEqual(ride(3),ride(3.3),'pedals turn while riding')
 assert(meshes.get('lantern-2').lights.some(l=>l.r===2.1))
}
console.log('ok city culling, bird flock round buildings, rain, headlights and SOC lighting')

// Compare the actual headboards and backrests with the simulation's facing.
{
 let n=0
 for(const z of zones){
  const mesh=meshes.get(z.id)
  for(const seat of z.props.filter(p=>['bench','bed','sofa'].includes(p.kind))){
   const f=g.world.seatFacing(z.id,seat)
   const rear=mesh.boxes.find(b=>b.kind===seat.kind&&b.y1>.69&&Math.floor((b.x0+b.x1)/2)===seat.x&&Math.floor((b.z0+b.z1)/2)===seat.y)
   assert(rear,z.id+' missing backrest')
   assert(((rear.x0+rear.x1)/2-seat.x-.5)*f.dx+((rear.z0+rear.z1)/2-seat.y-.5)*f.dy<-.1,z.id+' reversed '+seat.kind)
   n++
  }
 }
 assert(n>10)
 const yard=meshes.get('brightwater-yard')
 for(const h of [1,7])assert(occlusion(yard,{x:10.5,z:8.5},basis(yawOf(h))).full,`yard diagonal ${h} must trigger the fade`)
 assert(yard.boxes.some(b=>b.kind==='plant-door'&&b.grp))
 assert(yard.boxes.filter(b=>b.kind==='fence'&&b.y1>1).every(b=>b.grp))
 const city=g.reg.get('zone','city'),mesh=meshes.get('city')
 for(const q of city.stalls){
  const flags=mesh.tiles[(q.y*mesh.w+q.x)*4]
  assert.equal(flags&96,q.yaw<0?32:64)
 }
 console.log('ok '+n+' backrests, plant doorway, fence fades and stall directions')
}
{
 const pos={x:3.5,y:3.5},player={id:'player',look:'player',pos}
 const zone={outdoor:true,map:Array(8).fill('wwwwwwww')}
 const shell={pos,shell:{seats:8},rowing:true,yaw:Math.PI/2}
 for(const t of [0,1.2]){
  const {inst}=frameScene({zone,player,ents:[player,shell],ride:'boat'},{time:t,moving:true})
  for(let i=0;i<inst.length;i+=INST){
   assert.equal(inst[i+21],1)
   const [a,b,c,,d,e,f,,h,j,k]=inst.subarray(i,i+11)
   assert(a*(e*k-f*j)-d*(b*k-c*j)+h*(b*f-c*e)>0,'inverted hull or oar')
  }
 }
 const bay={outdoor:true,map:['====','bbbb','++++']}
 const s=frameScene({zone:bay,player,ents:[{pos:{x:1.5,y:1.5},parked:true}]})
 for(let i=0;i<s.inst.length;i+=INST){
  assert(s.inst[i+12]>=1&&s.inst[i+12]+s.inst[i]<=2,'parked car crosses bay')
 }
}
console.log('ok river instance clipping flag, oar winding and parallel parking clearance')
