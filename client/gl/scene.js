// Per-frame dynamic scene: people, vehicles, devices, locks and room covers as
// instanced boxes, plus ground decals (shadows, the objective ring, path dots).
// Pure: takes the sim view and returns typed arrays, so Node can test it.
import {PROPS,DEVICES,person,car,bus,bike,CARS} from './models.js'
import {DOOR,WALL} from './build.js'
import {RAY,DOLL,STUB} from './cut.js'

const hexc=new Map()
const col=h=>{let c=hexc.get(h);if(!c){const n=parseInt(h.slice(1,7),16);c=[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];hexc.set(h,c)}return c}
const gold='#ffd170',mint='#66f6ca',red='#fa776f'
// column-major 4×4 helpers
const mul=(a,b)=>{const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
const T=(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]
// turn in the ground plane: +x toward +z by a (radians), matching atan2(dz, dx)
const Ry=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,0,s,0,0,1,0,0,-s,0,c,0,0,0,0,1]}
const Rz=a=>{const c=Math.cos(a),s=Math.sin(a);return [c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1]}
export const hashId=s=>{let h=2166136261;for(const ch of String(s)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0)/4294967296}

export function frameScene(v,{time=0,moving=false,face=0,target=null,cull=34,focus=null,dark=false,skip=null,cutter=null}={}){
 const inst=[],decals=[],lights=[],z=v.zone,p=v.player.pos,out=!!z.outdoor
 const fx=focus?.x??p.x,fz=focus?.z??p.y
 const near=(x,y,m=0)=>Math.abs(x-fx)<cull+m&&Math.abs(y-fz)<cull+m
 // rooms you are not in stay covered
 const px=Math.floor(p.x),py=Math.floor(p.y)
 let closed=0
 ;(z.rooms||[]).forEach((r,i)=>{if(!(px>=r.x&&px<r.x+r.w&&py>=r.y&&py<r.y+r.h))closed|=1<<i})
 const hidden=(x,y)=>(z.rooms||[]).some((r,i)=>(closed>>i&1)&&x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)
 // emit a part list under a base matrix; walk swings limbs
 // clamp: a cut device or door drops to the same stub as the walls
 function emit(parts,base,swing=0,e0=0,clamp=Infinity){
  for(const q of parts){
   let [x0,y0,z0,x1,y1,z1,c,o]=q
   if(y0>=clamp)continue
   y1=Math.min(y1,clamp)
   let M=mul(T(x0,y0,z0),[x1-x0,0,0,0,0,y1-y0,0,0,0,0,z1-z0,0,0,0,0,1])
   if(o?.swing&&swing){const [a,b,cc]=o.pivot;M=mul(mul(T(a,b,cc),mul(Rz(o.swing*swing),T(-a,-b,-cc))),M)}
   M=mul(base,M)
   const k=col(c)
   inst.push(...M,k[0],k[1],k[2],Math.max(e0,o?.e||0))
  }
 }
 const shadow=(x,y,r,a=.34)=>decals.push(x,y,r,0,0,0,0,a)
 const place=(x,y,yaw,lift=0)=>mul(T(x,lift,y),Ry(yaw))
 // devices and bus stops placed as props at their tiles
 for(const e of v.ents){
  if(!e.use||e.npc||e.cit||e.temp)continue
  const look=e.use.kind==='travel'?'stop':e.look
  if(!DEVICES.has(look)||hidden(Math.floor(e.pos.x),Math.floor(e.pos.y))||!near(e.pos.x,e.pos.y))continue
  const parts=look==='pc'&&e.active?PROPS.pcLive:look==='lamp'&&!out?PROPS.floorlamp:PROPS[look]
  const tx=Math.floor(e.pos.x),ty=Math.floor(e.pos.y),H=Math.max(...parts.map(q=>q[4]))
  // tall devices obey the cutaway like the walls round them
  const cut=H>1&&cutter?.([tx,ty,tx+1,ty+1],H,RAY)
  emit(parts,T(e.pos.x-.5,0,e.pos.y-.5),0,0,cut?STUB:Infinity)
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
  if(e.parked){emit(car(e.carColor,false),place(e.pos.x,e.pos.y,0));shadow(e.pos.x,e.pos.y,.75,.3);continue}
  if(e.cit&&e.driving){const d=e.path?.length?[e.path[0][0]-e.pos.x,e.path[0][1]-e.pos.y]:[1,0];headlights(e.pos.x,e.pos.y,vehicleYaw(d),.62);emit(car(e.carColor,dark),place(e.pos.x,e.pos.y,vehicleYaw(d)));shadow(e.pos.x,e.pos.y,.75,.3)}
 }
 // your parked vehicles, with a gold marker
 for(const pv of v.parked||[]){
  const x=pv.x+.5,y=pv.y+.5
  if(pv.mode==='car')emit(car(2,false),place(x,y,0));else emit(bike(),place(x,y,0))
  emit([[-.05,1.5,-.05,.05,1.7,.05,gold,{e:1}],[-.12,1.75,-.12,.12,1.95,.12,gold,{e:1}]],T(x,Math.sin(time*2.4)*.06,y))
  shadow(x,y,pv.mode==='car'?.75:.4,.3)
 }
 // people
 for(const e of v.ents){
  const isPerson=(!e.use&&!e.veh&&!e.parked||e.npc||e.cit||e.temp)&&!e.driving
  if(!isPerson||skip===e.id)continue
  const x=e.pos.x,y=e.pos.y
  if(hidden(Math.floor(x),Math.floor(y))||!near(x,y))continue
  const me=e.id==='player',walking=me?moving:!!(e.path&&e.path.length)
  const riding=me&&out?v.ride:null
  if(riding==='car'){headlights(x,y,face,.62);emit(car(2,dark),place(x,y,face));shadow(x,y,.75,.32);continue}
  const yaw=me?face:e.path?.length?Math.atan2(e.path[0][1]-y,e.path[0][0]-x):((e.face??2)*Math.PI/4)
  const cycle=me?riding==='bike':e.bike&&walking&&out
  const phase=time*(cycle?6:9.5)+hashId(e.id)*6.28,sw=walking&&!cycle?Math.sin(phase)*.62:0
  const bob=walking&&!cycle?Math.abs(Math.cos(phase))*.035:0
  if(cycle){emit(bike(me?mint:'#9aa4b5'),place(x,y,yaw));emit(person(e.npc||e.look,e.role),place(x,y,yaw,.18),Math.sin(phase)*.4)}
  else emit(person(e.npc||e.look,e.role),place(x,y,yaw,bob),sw)
  shadow(x,y,me?.36:.32)
 }
 // locked doors: a red slab when shut, a mint frame when your badge opens them
 for(const l of z.locks||[]){
  if(!near(l.x,l.y))continue
  const open=v.access(l.need),wallX=(z.map[l.y]?.[l.x-1]==='#')||(z.map[l.y]?.[l.x+1]==='#')
  const base=wallX?T(l.x,0,l.y):mul(T(l.x+1,0,l.y),Ry(Math.PI/2))
  const cut=cutter?.([l.x,l.y,l.x+1,l.y+1],WALL,RAY|DOLL)
  emit(open?[[0,0,.42,.08,DOOR,.58,mint,{e:.6}],[.92,0,.42,1,DOOR,.58,mint,{e:.6}],[.0,DOOR-.08,.42,1,DOOR,.58,mint,{e:.8}]]
   :[[.04,0,.44,.96,DOOR-.02,.56,'#623445'],[.1,1.3,.42,.9,1.4,.44,red,{e:1}],[.4,.7,.42,.6,.95,.43,gold,{e:.5}],[.4,.7,.56,.6,.95,.58,gold,{e:.5}]],base,0,0,cut?STUB:Infinity)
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
 // Instanced world particles. Camera focus selects cells only, never positions.
 if(out&&!dark)for(const bird of flock(time,fx,fz,cull)){
  const {x,y,z,dx,wing}=bird
  if(Math.hypot(x-p.x,z-p.y)<1.4)continue
  emit([[-.17,0,-.06,.15,.095,.06,'#374263'],[.1,.04,-.05,.21,.14,.05,'#f3d1a2'],
   [-.1,wing,-.34,.055,wing+.055,-.04,'#7386a1'],[-.1,wing,.04,.055,wing+.055,.34,'#7386a1']],
   place(x,z,dx>0?0:Math.PI,y))
  shadow(x,z,.17,.17)
 }
 if(out&&v.rain){
  const drop=[[0,0,0,.028,.21,.028,'#91bad8',{e:.6}]]
  for(let i=Math.floor((fx-cull)/3);i<=(fx+cull)/3;i++)for(let j=Math.floor((fz-cull)/3);j<=(fz+cull)/3;j++){
   const seed=Math.imul(i,73856093)^Math.imul(j,19349663)
   const fall=time*1.9+(seed&255)/256,u=fall-Math.floor(fall)
   const x=i*3+((seed>>>8)&255)/85-u,z=j*3+((seed>>>16)&255)/85
   emit(drop,T(x,6*(1-u),z))
  }
 }
 return {lights,inst:new Float32Array(inst),count:inst.length/20,decals:new Float32Array(decals),decalCount:decals.length/8,closed}
}
export {CARS}

// One flight every 30 seconds per band, crossing at 2.5 tiles/s.
export function* flock(t,x,z,r){
 for(let lane=Math.floor((z-r)/28);lane<=Math.floor((z+r)/28);lane++){
  const drift=hashId(lane)*75+(lane%2?-1:1)*t*2.5,dx=lane%2?-1:1
  for(let j=Math.ceil((x-r-5-drift)/75);j*75+drift<=x+r+5;j++){
   const seed=hashId(lane+','+j)
   for(let i=0;i<5;i++){
    const bx=j*75+drift-dx*Math.abs(i-2)*.85,bz=lane*28+3+seed*21+i*.7
    if(Math.abs(bx-x)<=r&&Math.abs(bz-z)<=r)
     yield {x:bx,z:bz,dx,y:3.6+seed+Math.sin(t*2+i)*.12,wing:.04+Math.sin(t*12+i)*.08}
   }
  }
 }
}
