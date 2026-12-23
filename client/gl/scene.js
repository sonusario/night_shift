// Per-frame dynamic scene: people, vehicles, devices, locks and room covers as
// instanced boxes, plus ground decals (shadows, the objective ring, path dots).
// Pure: takes the sim view and returns typed arrays, so Node can test it.
import {PROPS,DEVICES,person,car,bus,bike,rowboat,CARS} from './models.js'
import {DOOR,WALL,heightOf} from './build.js'
import {DOLL,STUB} from './cut.js'

const hexc=new Map()
const col=h=>{let c=hexc.get(h);if(!c){const n=parseInt(h.slice(1,7),16);c=[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];hexc.set(h,c)}return c}
const gold='#ffd170',mint='#66f6ca',red='#fa776f'
export const INST=22 // matrix, colour + glow, alpha, river clipping flag
// column-major 4×4 helpers
const mul=(a,b)=>{const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
const T=(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]
// turn in the ground plane: +x toward +z by a (radians), matching atan2(dz, dx)
const Ry=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,0,s,0,0,1,0,0,-s,0,c,0,0,0,0,1]}
const Rz=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1]}
// Wall-mounted devices, in the wall's frame: +x points out of the wall into the room.
// The camera's head turns toward `aim` (the head list is built per frame).
const MOUNTED={
 camera:{base:1.8,parts:[[0,1.84,-.09,.05,2.06,.09,'#7691a9'],[0,1.93,-.025,.2,1.97,.025,'#7691a9']]},
 reader:{base:.95,parts:[[0,.95,-.17,.06,1.32,.17,'#344766'],[.06,1.17,-.13,.07,1.26,.13,'#76cbff',{e:1}],[.06,1.0,-.08,.07,1.1,.08,'#101729']]}
}
const CAMERA_HEAD=[[-.06,-.09,-.09,.28,.07,.09,'#f8f0ce'],[.28,-.06,-.06,.32,.05,.06,'#38507a'],[.08,.07,-.02,.12,.1,.02,'#fa776f',{e:1}]]
// The wall beside tile (tx, ty) that a device hangs on: the one facing aim best.
export function mountFor(z,tx,ty,aim){
 const solid=new Set(z.solid??'#'),best={s:-Infinity}
 for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
  const ch=z.map[ty+dy]?.[tx+dx]
  if(!ch||!solid.has(ch))continue
  const nx=-dx,ny=-dy
  let sc=0
  if(aim){const ax=aim[0]+.5-(tx+.5),ay=aim[1]+.5-(ty+.5),l=Math.hypot(ax,ay)||1;sc=(nx*ax+ny*ay)/l}
  if(sc>best.s)Object.assign(best,{s:sc,wx:tx+dx,wz:ty+dy,x:tx+.5+dx*.5,z:ty+.5+dy*.5,yaw:Math.atan2(ny,nx)})
 }
 if(best.wx==null)return null
 best.aimYaw=aim?Math.atan2(aim[1]+.5-best.z,aim[0]+.5-best.x):best.yaw
 return best
}
export const hashId=s=>{let h=2166136261;for(const ch of String(s)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0)/4294967296}

// opts: cutter(fp,H,mode) → dollhouse cut; fade(key, boxes) → alpha for a dynamic
// occluder (fade.js); stride: the player's distance walked, which drives legs and
// pedals (so they stop when the player stops); birds: [{x,y,z,dx,dz,wing}].
export function frameScene(v,{time=0,moving=false,face=0,target=null,cull=34,focus=null,dark=false,skip=null,cutter=null,fade=null,stride=null,birds=null,critters=null}={}){
 let riverPart=0
 const inst=[],decals=[],lights=[],z=v.zone,p=v.player.pos,out=!!z.outdoor
 const fx=focus?.x??p.x,fz=focus?.z??p.y
 const near=(x,y,m=0)=>Math.abs(x-fx)<cull+m&&Math.abs(y-fz)<cull+m
 // rooms you are not in stay covered
 const px=Math.floor(p.x),py=Math.floor(p.y)
 let closed=0
 ;(z.rooms||[]).forEach((r,i)=>{if(!(px>=r.x&&px<r.x+r.w&&py>=r.y&&py<r.y+r.h))closed|=1<<i})
 const hidden=(x,y)=>(z.rooms||[]).some((r,i)=>(closed>>i&1)&&x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)
 // emit a part list under a base matrix; walk swings limbs
 // clamp: a cut device or door drops to the same stub as the walls; al: fade alpha
 // pose: {arms:[left,right],legs:[left,right]} extra swing (radians, + raises forward)
 function emit(parts,base,swing=0,e0=0,clamp=Infinity,al=1,pose=null){
  for(const q of parts){
   let [x0,y0,z0,x1,y1,z1,c,o]=q
   if(y0>=clamp)continue
   y1=Math.min(y1,clamp)
   // Compose translation and scale directly into the instance buffer.
   // Only articulated limbs need a rotated basis around a joint.
   let m=base
   if(o?.swing){
    const extra=pose?(o.pivot[1]>.6?pose.arms:pose.legs)[(z0+z1)/2<0?0:1]:0,ang=o.swing*swing+extra
    if(ang){
     const [a,b]=o.pivot,cs=Math.cos(ang),sn=Math.sin(ang)
     const x=x0-a,y=y0-b
     x0=a+x*cs-y*sn;y0=b+x*sn+y*cs
     m=mul(base,Rz(ang))
    }
   }
   const w=q[3]-q[0],h=y1-q[1],d=z1-z0,k=col(c)
   inst.push(m[0]*w,m[1]*w,m[2]*w,0,m[4]*h,m[5]*h,m[6]*h,0,m[8]*d,m[9]*d,m[10]*d,0,
    base[0]*x0+base[4]*y0+base[8]*z0+base[12],
    base[1]*x0+base[5]*y0+base[9]*z0+base[13],
    base[2]*x0+base[6]*y0+base[10]*z0+base[14],1,
    k[0],k[1],k[2],Math.max(e0,o?.e||0),al,riverPart)
  }
 }
 const shadow=(x,y,r,a=.34)=>decals.push(x,y,r,0,0,0,0,a)
 // how a parked car sits: in a car-park stall nose to the aisle, in a street bay along
 // the road, anywhere else along x
 const stalls=stallsOf(z)
 const parkPose=(x,y)=>{const tx=Math.floor(x),ty=Math.floor(y),q=stalls.get(tx+','+ty);if(q)return q
  if(z.map?.[ty]?.[tx]==='b'){const rd=c=>c==='=';return {yaw:rd(z.map[ty-1]?.[tx])||rd(z.map[ty+1]?.[tx])?0:Math.PI/2,oy:0,bay:true}}
  return {yaw:0,oy:0}}
 // a pale ring on the water round something moving through it
 const splash=(x,y,r)=>{
  if(z.map?.[Math.floor(y)]?.[Math.floor(x)]==='w')decals.push(x,y,r,1,.85,.93,1,.3)
 }
 const place=(x,y,yaw,lift=0)=>mul(T(x,lift,y),Ry(yaw))
 // Street bays are a single tile long. Fit compact cars between their lines.
 function parkedCar(x,y,q,color){
  const base=place(x,y+q.oy,q.yaw)
  const length=q.bay?.74:.95
  base[0]*=length;base[2]*=length
  emit(car(color,false),base)
  shadow(x,y+q.oy,q.bay?.48:.75,.3)
 }
 // rowing: a seated person facing the stern pulling two oars (phase ph, amount amp);
 // `own` draws a whole rowing boat under them
 function rower(x,y,yaw,ph,amp,look,color,own){
  if(own){emit(rowboat(color),place(x,y,yaw));if(amp>.05)splash(x,y,.7)}
  const pull=Math.sin(ph)*amp,dip=.03-.05*Math.cos(ph)*amp
  emit(person(look),place(x,y,yaw+Math.PI,-.3),0,0,Infinity,1,{arms:[1.3+pull*.5,1.3+pull*.5],legs:[1.45,1.45],lean:-pull*.22})
  for(const sd of [-1,1]){
   const M=mul(place(x,y,yaw,.22),mul(T(0,0,sd*.27),Ry(sd*pull*.55)))
   emit([[-.025,dip-.02,Math.min(0,sd*1.05),.025,dip+.02,Math.max(0,sd*1.05),'#d8c6ad'],[-.07,dip-.04,sd>0?.82:-1.05,.07,dip,sd>0?1.05:-.82,'#e8eef6']],M)
  }
 }
 // the club's eight: a long white shell, eight rowers and a cox in the stern
 function eight(x,y,yaw,ph,amp,sh){
  const base=place(x,y,yaw),c=sh.color||'#e8eef6'
  emit([[-3.1,-.04,-.2,3.1,.14,.2,c],[-3.4,0,-.08,3.4,.1,.08,c],[-2.95,.06,-.06,2.95,.15,.06,'#c25b3c']],base)
  if(amp>.05){splash(x+Math.cos(yaw)*2.8,y+Math.sin(yaw)*2.8,.5);splash(x-Math.cos(yaw)*2.6,y-Math.sin(yaw)*2.6,.9)}
  const kit=['#9fc5ff','#9fc5ff','#9fc5ff','#9fc5ff']
  for(let i=0;i<(sh.seats||8);i++){
   const f=2.3-i*.62,sd=i%2?1:-1,pull=Math.sin(ph)*amp,dip=.03-.05*Math.cos(ph)*amp
   const px=x+Math.cos(yaw)*f,py=y+Math.sin(yaw)*f
   emit(person('p:'+['#5e3424','#c98a5c','#8d5a3b','#f1c27d'][i%4]+',#211f2e,'+kit[i%4]),place(px,py,yaw+Math.PI,-.33),0,0,Infinity,1,{arms:[1.2+pull*.5,1.2+pull*.5],legs:[1.45,1.45],lean:-pull*.25})
   const M=mul(place(px,py,yaw,.18),mul(T(0,0,sd*.2),Ry(sd*pull*.5)))
   emit([[-.02,dip-.02,Math.min(0,sd*1.3),.02,dip+.02,Math.max(0,sd*1.3),'#d8c6ad'],[-.08,dip-.04,sd>0?1.05:-1.35,.08,dip,sd>0?1.35:-1.05,'#ffd170']],M)
  }
  emit(person('p:#f1c27d,#211f2e,#ff9184'),place(x-Math.cos(yaw)*2.7,y-Math.sin(yaw)*2.7,yaw,-.33),0,0,Infinity,1,{arms:[.4,.4],legs:[1.45,1.45]})
 }
 // devices and bus stops placed as props at their tiles. Cameras and badge readers
 // hang on the wall beside their tile, turned toward what they watch (`aim`).
 let defs=defMemo.get(z)
 if(!defs){defs=new Map((z.ents||[]).map(d=>['use:'+d.id,d]));defMemo.set(z,defs)}
 for(const e of v.ents){
  if(!e.use||e.npc||e.cit||e.temp)continue
  const look=e.use.kind==='travel'?'stop':e.look
  if(!DEVICES.has(look)||hidden(Math.floor(e.pos.x),Math.floor(e.pos.y))||!near(e.pos.x,e.pos.y))continue
  const tx=Math.floor(e.pos.x),ty=Math.floor(e.pos.y)
  const m=MOUNTED[look]&&mountFor(z,tx,ty,defs.get(e.id)?.aim)
  if(m){
   // a wall that the dollhouse lowered takes its camera down with it
   const low=cutter?.([m.wx,m.wz,m.wx+1,m.wz+1],WALL,DOLL)
   const lift=low?STUB+.02-MOUNTED[look].base:0
   emit(MOUNTED[look].parts,mul(T(m.x,lift,m.z),Ry(m.yaw)))
   if(look==='camera'){
    // the head sits at the end of the arm and looks at what the camera covers, tilted down
    const hx=m.x+Math.cos(m.yaw)*.22,hz=m.z+Math.sin(m.yaw)*.22,tilt=.35
    emit(CAMERA_HEAD,mul(mul(T(hx,1.95+lift,hz),Ry(m.aimYaw)),Rz(-tilt)))
   }
   continue
  }
  const parts=look==='pc'&&e.active?PROPS.pcLive:look==='lamp'&&!out?PROPS.floorlamp:PROPS[look]
  const H=Math.max(...parts.map(q=>q[4]))
  // tall devices fade out of the way like the walls round them
  const al=H>1&&fade?fade(e.id,[[tx+.3,0,ty+.3,tx+.7,H,ty+.7]]):1
  emit(parts,T(e.pos.x-.5,0,e.pos.y-.5),0,0,Infinity,al)
 }
 // a race course: posts and rope between the closed lane and the open road, an arch at the start
 if(out)for(const ev of v.events||[]){
  const c=ev.course;if(!c||c.z!==z.id)continue
  for(const [x,y,dx,dy] of c.ropes){
   if(!near(x+.5,y+.5,1))continue
   const red=(x+y)%2?'#ff6b6b':'#f4f1ea',post='#d9dde6'
   // the edge in tile-local coordinates: a line along z (dx) or along x (dy)
   const parts=dx?[[dx>0?.94:0,0,0,dx>0?1:.06,.55,.06,post],[dx>0?.95:.01,.44,0,dx>0?.99:.05,.48,1,red]]
                 :[[0,0,dy>0?.94:0,.06,.55,dy>0?1:.06,post],[0,.44,dy>0?.95:.01,1,.48,dy>0?.99:.05,red]]
   emit(parts,T(x,0,y))
  }
  const [sx,sy]=c.tiles[0];if(near(sx+.5,sy+.5,2))emit(PROPS.arch,T(sx,0,sy))
 }
 // Lantern Mesh nodes on the roofs of the buildings that host them (red light: needs a visit)
 if(out)for(const n of v.mesh?.nodes||[]){
  const b=(z.blocks||[]).find(q=>q.id===n.place);if(!b||!near(b.x+b.w/2,b.y+b.h/2,4))continue
  emit(PROPS[n.issue?'meshnodeDown':'meshnode'],T(b.x+b.w-1.4,heightOf(b),b.y+.6))
  if(dark&&!n.issue)lights.push({x:b.x+b.w-.9,y:heightOf(b)+1.5,z:b.y+1.1,r:1.6,rgb:[.4,1,.8]})
 }
 // Two overlapping pools ahead of the bumper, aligned with travel.
 function headlights(x,z,a,front){
  if(!dark||!out)return
  for(const side of [-.36,.36]){
   const d=front+1.05
   lights.push({x:x+Math.cos(a)*d-Math.sin(a)*side,z:z+Math.sin(a)*d+Math.cos(a)*side,y:.58,r:1.85,rgb:[1,.91,.66]})
  }
 }
 // vehicles
 const vehicleYaw=d=>Math.atan2(d[1]||0,d[0]||0)
 for(const e of v.ents){
  if(!near(e.pos.x,e.pos.y,3))continue
  if(e.veh){headlights(e.pos.x,e.pos.y,vehicleYaw(e.dir||[1,0]),1.3);emit(bus(dark),place(e.pos.x,e.pos.y,vehicleYaw(e.dir||[1,0])));shadow(e.pos.x,e.pos.y,1.3,.3);continue}
  if(e.parked){const q=parkPose(e.pos.x,e.pos.y);parkedCar(e.pos.x,e.pos.y,q,e.carColor);continue}
  if(e.cit&&e.driving){const d=e.path?.length?[e.path[0][0]-e.pos.x,e.path[0][1]-e.pos.y]:[1,0];headlights(e.pos.x,e.pos.y,vehicleYaw(d),.62);emit(car(e.carColor,dark),place(e.pos.x,e.pos.y,vehicleYaw(d)));shadow(e.pos.x,e.pos.y,.75,.3)}
 }
 // your parked vehicles, with a gold marker
 for(const pv of v.parked||[]){
  const x=pv.x+.5,y=pv.y+.5
  const q=pv.mode==='car'?parkPose(x,y):null,cy=y+(q?.oy||0)
  if(q)parkedCar(x,y,q,2);else emit(bike(),place(x,y,0))
  emit([[-.05,1.5,-.05,.05,1.7,.05,gold,{e:1}],[-.12,1.75,-.12,.12,1.95,.12,gold,{e:1}]],T(x,Math.sin(time*2.4)*.06,cy))
  if(!q)shadow(x,cy,.4,.3)
 }
 // people
 for(const e of v.ents){
  riverPart=e.shell||e.swim||e.id==='player'&&v.ride==='boat'?1:0
  // on the river: the club's eight, and swimmers in a race
  if(e.shell){if(!near(e.pos.x,e.pos.y,4))continue;eight(e.pos.x,e.pos.y,e.yaw||0,time*2.6,e.rowing?1:0,e.shell);continue}
  if(e.swim){if(!near(e.pos.x,e.pos.y))continue;const ph=time*5+hashId(e.id)*6.28,yw=e.path?.length?Math.atan2(e.path[0][1]-e.pos.y,e.path[0][0]-e.pos.x):0
   emit(person(e.look,e.role),mul(place(e.pos.x,e.pos.y,yw,-.12),Rz(-Math.PI/2+.12)),0,0,Infinity,1,{arms:[2.6+Math.sin(ph)*1.6,2.6-Math.sin(ph)*1.6],legs:[Math.sin(ph*2)*.25,-Math.sin(ph*2)*.25]})
   splash(e.pos.x,e.pos.y,.3);continue}
  const isPerson=(!e.use&&!e.veh&&!e.parked||e.npc||e.cit||e.temp)&&!e.driving
  if(!isPerson||skip===e.id)continue
  const x=e.pos.x,y=e.pos.y
  if(hidden(Math.floor(x),Math.floor(y))||!near(x,y))continue
  const me=e.id==='player',walking=me?moving:!!(e.path&&e.path.length)
  const riding=me&&out?v.ride:null
  if(riding==='boat'){const amp=Math.min(1,Math.max(0,+moving||0));rower(x,y,face,stride!=null?stride*1.8:time*2.6,amp,e.npc||e.look,'#c25b3c',true);continue}
  if(riding==='car'){headlights(x,y,face,.62);emit(car(2,dark),place(x,y,face));shadow(x,y,.75,.32);continue}
  let yaw=me?(e.sit?e.sit.yaw:face):e.path?.length?Math.atan2(e.path[0][1]-y,e.path[0][0]-x):e.yaw??((e.face??2)*Math.PI/4)
  // what they are doing (sim/life.js): a pose, sometimes a seat on a prop
  const act=me?(e.sit&&!riding?{pose:e.sit.pose}:null):!walking?e.act:null
  if(act?.pose&&act.pose!=='walk'){
   const ps=posed(act.pose,time+hashId(e.id)*9),at=act.at,sx=(at?at.x:x)+Math.cos(yaw)*(ps.fwd||0),sy=(at?at.y:y)+Math.sin(yaw)*(ps.fwd||0)
   yaw+=ps.turn||0
   let base=place(sx,sy,yaw,ps.lift||0)
   if(ps.lean)base=mul(base,Rz(-ps.lean))
   emit(person(e.npc||e.look,e.role),base,0,0,Infinity,1,ps)
   shadow(sx,sy,act.pose==='sleep'?.5:.32)
   continue
  }
  const cycle=me?riding==='bike':e.bike&&walking&&out
  // the player's legs and pedals follow the ground covered, so they stop when the
  // player stops (moving may be a 0..1 amount that eases limbs back to rest)
  const amp=me?Math.min(1,Math.max(0,+moving||0)):walking?1:0
  const phase=me&&stride!=null?stride*(cycle?3.6:5.6):time*(cycle?6:9.5)+hashId(e.id)*6.28
  const sw=cycle?0:Math.sin(phase)*.62*amp,bob=cycle?0:Math.abs(Math.cos(phase))*.035*amp
  if(cycle){emit(bike(me?mint:'#9aa4b5'),place(x,y,yaw));emit(person(e.npc||e.look,e.role),place(x,y,yaw,.18),Math.sin(phase)*.4*amp)}
  else emit(person(e.npc||e.look,e.role),place(x,y,yaw,bob),sw)
  shadow(x,y,me?.36:.32)
 }
 riverPart=0
 // locked doors: a red slab when shut, a mint frame when your badge opens them
 for(const l of z.locks||[]){
  if(!near(l.x,l.y))continue
  const open=v.access(l.need),wallX=(z.map[l.y]?.[l.x-1]==='#')||(z.map[l.y]?.[l.x+1]==='#')
  const base=wallX?T(l.x,0,l.y):mul(T(l.x+1,0,l.y),Ry(Math.PI/2))
  const cut=cutter?.([l.x,l.y,l.x+1,l.y+1],WALL,DOLL)
  // an open door is a frame you walk through: only a shut one can stand in the way
  const al=!cut&&!open&&fade?fade('lock:'+l.x+','+l.y,[[l.x,0,l.y,l.x+1,DOOR,l.y+1]]):1
  emit(open?[[0,0,.42,.08,DOOR,.58,mint,{e:.6}],[.92,0,.42,1,DOOR,.58,mint,{e:.6}],[.0,DOOR-.08,.42,1,DOOR,.58,mint,{e:.8}]]
   :[[.04,0,.44,.96,DOOR-.02,.56,'#623445'],[.1,1.3,.42,.9,1.4,.44,red,{e:1}],[.4,.7,.42,.6,.95,.43,gold,{e:.5}],[.4,.7,.56,.6,.95,.58,gold,{e:.5}]],base,0,0,cut?STUB:Infinity,al)
 }
 // covers over rooms you are not in (their furniture is hidden by the static pass)
 ;(z.rooms||[]).forEach((r,i)=>{if(closed>>i&1)emit([[0,0,0,r.w,.32,r.h,'#181f34']],T(r.x,0,r.y))})
 // where you are going: a ring on the objective, dots on the path
 if(target){
  const t=v.ents.find(e=>e.id===target)
  if(t&&!hidden(Math.floor(t.pos.x),Math.floor(t.pos.y))){const k=col(gold),s=.55+Math.sin(time*3)*.06;decals.push(t.pos.x,t.pos.y,s,1,k[0],k[1],k[2],.95)}
 }
 const gk=col(gold)
 for(const [x,y] of v.player.path||[])if(near(x,y))decals.push(x,y,.09,2,gk[0],gk[1],gk[2],.9)
 // birds (birds.js), drawn turned along their flight
 if(out&&!dark&&birds)for(const {x,y,z,dx,dz,wing} of birds){
  if(!near(x,z))continue
  emit([[-.17,0,-.06,.15,.095,.06,'#374263'],[.1,.04,-.05,.21,.14,.05,'#f3d1a2'],
   [-.1,wing,-.34,.055,wing+.055,-.04,'#7386a1'],[-.1,wing,.04,.055,wing+.055,.34,'#7386a1']],
   place(x,z,Math.atan2(dz,dx),y))
  shadow(x,z,.17,.17)
 }
 // park animals (critters.js)
 if(out&&critters)for(const c of critters){
  if(!near(c.x,c.z))continue
  emit(CRITTER[c.kind],place(c.x,c.z,c.yaw,c.lift))
  if(c.kind!=='duck')shadow(c.x,c.z,.12,.2)
 }
 // rain, or snowfall: one particle per cell of a grid that gets finer as it comes down harder
 const fallKind=out&&(v.snowfall?'snow':v.rain?'rain':null)
 if(fallKind){
  const amount=Math.max(.15,Math.min(1,fallKind==='snow'?v.snowfall:v.rain)),snowy=fallKind==='snow'
  const cell=snowy?3.2-1.6*amount:3.4-1.4*amount
  const tint=col(snowy?'#ffffff':'#91bad8')
  for(let i=Math.floor((fx-cull)/cell);i<=(fx+cull)/cell;i++)for(let j=Math.floor((fz-cull)/cell);j<=(fz+cull)/cell;j++){
   const seed=Math.imul(i,73856093)^Math.imul(j,19349663)
   const fall=time*(snowy?.22:1.9)+(seed&255)/256,u=fall-Math.floor(fall)
   // snow drifts sideways and wobbles as it falls; rain slants with the wind
   const sway=snowy?Math.sin(time*1.3+(seed&63))*.35:-u
   const x=i*cell+((seed>>>8)&255)/255*cell+sway,z=j*cell+((seed>>>16)&255)/255*cell+(snowy?Math.cos(time*.9+(seed&31))*.2:0)
   const size=snowy?.09:.028
   inst.push(size,0,0,0,0,snowy?.09:.21,0,0,0,0,size,0,x,6*(1-u),z,1,tint[0],tint[1],tint[2],snowy?1:.6,1,0)
  }
 }
 return {lights,inst:new Float32Array(inst),count:inst.length/INST,decals:new Float32Array(decals),decalCount:decals.length/8,closed}
}
export {CARS}
const stallMemo=new WeakMap(),defMemo=new WeakMap()
function stallsOf(z){let m=stallMemo.get(z);if(!m){m=new Map((z.stalls||[]).map(q=>[q.x+','+q.y,q]));stallMemo.set(z,m)}return m}
// small animals, facing +x
const CRITTER={
 duck:[[-.16,0,-.09,.15,.12,.09,'#8a6b4a'],[-.2,.06,-.05,-.14,.13,.05,'#6b5238'],[.07,.1,-.05,.17,.22,.05,'#2f6b3f'],[.17,.14,-.025,.24,.17,.025,'#f2b03c']],
 squirrel:[[-.1,0,-.05,.08,.1,.05,'#8a5a3b'],[.05,.06,-.04,.13,.14,.04,'#8a5a3b'],[-.19,.04,-.04,-.1,.24,.04,'#a0714e'],[.11,.1,-.02,.14,.12,.02,'#2a1d14']],
 rabbit:[[-.1,0,-.06,.1,.12,.06,'#c8b49a'],[.07,.07,-.045,.16,.16,.045,'#c8b49a'],[.08,.16,-.04,.11,.28,-.015,'#d8c6ad'],[.08,.16,.015,.11,.28,.04,'#d8c6ad'],[-.14,.05,-.03,-.09,.1,.03,'#f4f1ea']]
}
// Activity poses: extra limb swing (arms/legs [left,right], + is forward and up),
// a body lean (+ forward), lift off the floor, a turn of the whole body, a shift forward.
const S=Math.sin
export function posed(name,t){
 switch(name){
  case 'wave':return {arms:[0,2.8+S(t*9)*.35],legs:[0,0]}
  case 'look':return {arms:[.05,.05],legs:[0,0],turn:S(t*.9)*.6}
  case 'phone':return {arms:[.3,2.3],legs:[0,0],lean:.08}
  case 'drink':return {arms:[.1,1.3+.9*Math.max(0,S(t*1.4))],legs:[0,0]}
  case 'eat':return {arms:[1+.5*Math.max(0,S(t*2.2)),1+.5*Math.max(0,S(t*2.2+3.1))],legs:[0,0],lean:.1}
  case 'stretch':return {arms:[3.05,3.05],legs:[0,0],lift:.03}
  case 'yawn':return {arms:[.1,2.5],legs:[0,0],lean:-.08}
  case 'type':return {arms:[1.35+S(t*14)*.12,1.35+S(t*14+1.7)*.12],legs:[0,0],lean:.12}
  case 'browse':return {arms:[.2,1.9+S(t*.8)*.3],legs:[0,0],turn:S(t*.4)*.25}
  case 'sit':return {arms:[.5,.5],legs:[1.5,1.5]}
  case 'watch':return {arms:[.35,.35],legs:[0,0],lean:-.04}
  case 'order':return {arms:[.1,1.2+S(t*3)*.15],legs:[0,0]}
  case 'run':return {arms:[-S(t*12)*.8,S(t*12)*.8],legs:[S(t*12)*.9,-S(t*12)*.9],lift:.18+Math.abs(S(t*12))*.04,lean:.1}
  case 'lift':{const k=2.5*(.5+.5*S(t*2.4));return {arms:[.4+k,.4+k],legs:[0,0]}}
  case 'water':return {arms:[.2,1.1],legs:[0,0],lean:.25}
  case 'check':return {arms:[.2,1.5+S(t*1.1)*.2],legs:[0,0],lean:.1}
  case 'sleep':return {arms:[0,0],legs:[0,0],lean:-Math.PI/2,lift:.64,fwd:.43}
  case 'cheer':return {arms:[2.9+S(t*8)*.25,2.9+S(t*8+1)*.25],legs:[0,0],lift:Math.abs(S(t*8))*.08}
  case 'talk':return {arms:[.2,.9+S(t*3.1)*.35],legs:[0,0]}
  case 'listen':return {arms:[.1,.1],legs:[0,0],lean:S(t*1.7)*.04}
  default:return {arms:[.05,.05],legs:[0,0]}
 }
}
