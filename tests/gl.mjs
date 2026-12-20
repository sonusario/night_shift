// 3D client checks that need no GPU: camera maths for all eight headings, every
// zone's geometry, model coverage, the dynamic scene, and the cutaway promise
// that walls and buildings never hide the player. tools/shots.mjs checks the
// same promise on the real GPU by probing pixels.
import assert from 'node:assert/strict'
import {createGame} from '../sim/game.js'
import {packs} from '../content/index.js'
import {visibleChunk,rig,yawOf,walkVector,compass,snapFocus,basis,extent} from '../client/gl/camera.js'
import {buildZone,walkableFn,WALL,DOOR} from '../client/gl/build.js'
import {cutBox,STUB,EYE} from '../client/gl/cut.js'
import {PROPS,DEVICES,person,CAST} from '../client/gl/models.js'
import {flock,frameScene} from '../client/gl/scene.js'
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

// ---- the player is never hidden by walls or buildings ----------------------------------
// From the player's head, the sight line to the camera must leave the scene without
// passing through a box the cutaway left standing.
function hiddenAt(z,m,px,pz,h){
 const yaw=yawOf(h),{fh,r,fwd}=basis(yaw),walk=z.outdoor?null:walkableFn(m)
 const inRoom=i=>i>=0&&(()=>{const q=z.rooms[i];return px>=q.x&&px<q.x+q.w&&pz>=q.y&&pz<q.y+q.h})()
 const o=[px,EYE+.05,pz],d=[-fwd[0],-fwd[1],-fwd[2]]
 for(const b of m.boxes){
  if(b.room>=0&&!inRoom(b.room))continue
  if(b.y1<=o[1])continue
  const t=rayBox(o,d,b.x0,b.y0,b.z0,b.x1,b.y1,b.z1)
  if(t===null||t<=.02)continue
  if(b.H>STUB&&cutBox(b.fp,b.H,b.mode,{x:px,z:pz},fh,r,walk))continue
  return b
 }
 return null
}
let checked=0
for(const z of zones){
 const m=meshes.get(z.id),zone=g.world.zone(z.id),spots=[]
 // doors are passed through, never stood in: arrival puts you on the tile in front
 const doors=new Set(z.portals.map(p=>p.y*m.w+p.x))
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)if(!zone.grid[y*m.w+x]&&!doors.has(y*m.w+x))spots.push([x+.5,y+.5])
 const sample=z.outdoor?spots.filter((_,i)=>i%23===0):spots
 for(let h=0;h<8;h++)for(const [x,y] of sample){
  const b=hiddenAt(z,m,x,y,h);checked++
  if(b)assert.fail(`player hidden by ${b.kind} in ${z.id} at ${x},${y} heading ${h}`)
 }
}
console.log('ok player visible from all 8 headings at '+checked+' standing spots')

// ---- dynamic scene ----------------------------------------------------------------
{
 const v=g.view()
 const s=frameScene(v,{time:3.2,moving:true,face:1})
 assert(s.count>15&&s.inst.length===s.count*20&&s.decals.length===s.decalCount*8)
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
   for(let j=b.start*15;j<(b.start+b.count)*15;j+=15){
    const [x,y]=cam.project(city.verts[j],city.verts[j+1],city.verts[j+2])
    assert(x<0||y<0||x>390||y>844)
   }
  }
  assert(submitted>0&&submitted<city.count/2)
 }
 const birds=(x,z)=>[...flock(12,x,z,90)].filter(b=>b.x>20&&b.x<130&&b.z>20&&b.z<130)
 assert(birds(75,75).length);assert.deepEqual(birds(75,75),birds(78,77))
 const pos={x:50,y:50},player={pos,id:'player'}
 const v={zone:{outdoor:true},player,ride:'car',ents:[player]}
 const night=frameScene(v,{dark:true,face:Math.PI/2})
 assert.equal(night.lights.length,2);assert(night.lights.every(l=>l.z>51))
 assert.equal(frameScene(v).lights.length,0)
 assert(frameScene({...v,rain:true},{dark:true}).count>night.count)
 assert(meshes.get('lantern-2').lights.some(l=>l.r===2.1))
}
console.log('ok city culling, world-space flock, rain, headlights and SOC lighting')
