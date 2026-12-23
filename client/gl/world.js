// The world view for the 2D client: renders the 3D scene (or, without WebGL,
// nothing but the HUD-facing maths), draws world labels on the 2D canvas and
// returns the picker that ui.tap uses. Camera state lives in ui.cam.
import {rig,yawOf,snapFocus,extent,approach,turn} from './camera.js'
import {buildZone,WALL,heightOf,walkableFn,stairGoesUp} from './build.js'
import {cutBox} from './cut.js'
import {createFader} from './fade.js'
import {createFlock} from './birds.js'
import {createCritters} from './critters.js'
import {frameScene} from './scene.js'

const meshes=new Map(),zoneIds=new WeakMap()
let nextZone=0
export function meshFor(z,opts){
 if(!zoneIds.has(z))zoneIds.set(z,++nextZone)
 const key=[zoneIds.get(z),z.id,opts.season||'',opts.snowy?1:0,opts.soldHouse?1:0,opts.homePlace||''].join('|')
 let m=meshes.get(key)
 if(!m){m=buildZone(z,opts);m.key=key;meshes.set(key,m);while(meshes.size>6)meshes.delete(meshes.keys().next().value)}
 return m
}
const faders=new WeakMap(),flocks=new WeakMap(),herds=new WeakMap()
// Where birds land: park grass, roof edges (the front row of each roof) and the
// pavement outside cafés and eateries.
function perchesOf(z){
 const out=[]
 for(const r of z.parks||[])for(let i=0;i<4;i++){const x=r.x+1+((i*7+3)%Math.max(1,r.w-2)),y=r.y+1+((i*5+2)%Math.max(1,r.h-2));if(z.map[y]?.[x]==='.')out.push({x:x+.5,z:y+.5})}
 for(const b of z.blocks||[])if(b.w>=3&&b.kind!=='house')out.push({x:b.x+b.w/2,z:b.face==='up'?b.y+.08:b.y+b.h-.08,roof:true,len:b.w-1})
 for(const pt of z.portals||[]){const b=(z.blocks||[]).find(q=>q.id===pt.to);if(b&&['cafe','grocery','netcafe'].includes(b.kind))out.push({x:pt.x+.5,z:pt.y+(b.face==='up'?-1.5:2.5)})}
 return out
}
export const faderFor=m=>{let f=faders.get(m);if(!f){f=createFader(m);faders.set(m,f)}return f}
const smooth=(a,b,t)=>a+(b-a)*Math.min(1,Math.max(0,t))
const step=(e0,e1,x)=>{const t=Math.min(1,Math.max(0,(x-e0)/(e1-e0)));return t*t*(3-2*t)}
// lighting from the clock: 0 = day, 1 = night
export function environment(clock,indoor){
 const m=((clock%1440)+1440)%1440,day=step(360,450,m)*(1-step(1110,1200,m)),dark=1-day
 const mix=(a,b)=>a.map((v,i)=>v+(b[i]-v)*day)
 if(indoor)return {day,dark,amb:[.66,.64,.68],sun:[.4,.38,.36],sunDir:[-.38,.86,.34],glow:.55,clear:[.047,.075,.137],vig:.32,lamp:.55}
 return {day,dark,amb:mix([.2,.24,.42],[.64,.67,.72]),sun:mix([.1,.12,.24],[.72,.66,.56]),sunDir:[-.42,.82,.38],glow:.28+.72*dark,clear:mix([.027,.043,.09],[.1,.14,.22]),vig:.3+.2*dark,lamp:step(.15,.6,dark)}
}
// Footprints: per zone, a ring of [x, y, time] dropped left and right of each
// walker's line every half tile on snow (grass and parks), drawn as fading decals.
const prints=new WeakMap(),PRINT_LIFE=100,SNOW=new Set([',','.'])
export function stepPrints(z,v,time,focus,cull,dark=0){
 const out=[]
 let st=prints.get(z);if(!st){st={list:[],last:new Map(),worn:new Set((z.desire||[]).map(([x,y])=>y*z.map[0].length+x))};prints.set(z,st)}
 const ground=(x,y)=>z.map[Math.floor(y)]?.[Math.floor(x)]
 for(const e of v.ents){
  const person=e.id==='player'?!v.ride||v.ride==='bike':(e.cit||e.npc||e.temp)&&!e.driving
  if(!person)continue
  const l=st.last.get(e.id),x=e.pos.x,y=e.pos.y
  if(!l){st.last.set(e.id,{x,y,side:1});continue}
  const d=Math.hypot(x-l.x,y-l.y)
  if(d>3){st.last.set(e.id,{x,y,side:1});continue}
  const bike=e.id==='player'?v.ride==='bike':e.bike&&e.path?.length
  if(d<(bike?.22:.42))continue
  if(SNOW.has(ground(x,y))||st.worn.has(Math.floor(y)*z.map[0].length+Math.floor(x))){
   const ux=(x-l.x)/d,uy=(y-l.y)/d,off=bike?0:.09*l.side
   st.list.push([x-uy*off,y+ux*off,time,bike?1:0])
  }
  st.last.set(e.id,{x,y,side:-l.side})
 }
 while(st.list.length&&(time-st.list[0][2]>PRINT_LIFE||st.list.length>900))st.list.shift()
 for(const [x,y,t,bike] of st.list){
  if(Math.abs(x-focus.x)>cull||Math.abs(y-focus.z)>cull)continue
  // pressed snow: a crisp blue-grey dot that fades as fresh snow fills it
  const a=.6*Math.min(1,1-(time-t)/PRINT_LIFE)
  // decals are not lit, so the print darkens with the evening like the snow round it
  const k=1-.78*dark;out.push(x,y,bike?.06:.085,2,.55*k,.62*k,.74*k,a)
 }
 return out
}
// pixels per tile on screen
export function zoomFor(z,W,H,zoom=1){
 const base=z.outdoor?Math.max(28,Math.min(44,Math.min(W/11,H/11))):Math.max(28,Math.min(76,Math.min(W/11,H/9.5)))
 return base*zoom
}
export function worldView(ui,c,W,H,time,{renderer=null,glCanvas=null}={}){
 const v=ui.view,z=v.zone,p=v.player.pos,cam=ui.cam
 const settings=ui.g.s.settings,gfx=ui.autoLow?'chunky':settings.gfx||'pixel'
 const dpr=typeof devicePixelRatio==='number'?devicePixelRatio:1
 const scale=gfx==='sharp'?Math.min(2,dpr):gfx==='chunky'?.5:1
 // yaw eases toward the chosen heading; the focus follows the player
 const target=yawOf(cam.heading)
 cam.yaw=cam.yaw==null?target:approach(cam.yaw,target,Math.min(.1,time-(cam.t??time)))
 const settled=Math.abs(turn(cam.yaw,target))<1e-3
 cam.t=time
 const ppt=zoomFor(z,W,H,cam.zoom||1)
 const cx=W/2,cy=ui.page||v.activity?H/2:56+(H-114)/2
 const rows=z.map.length,cols=z.map[0].length
 let want={x:p.x,z:p.y}
 if(!z.outdoor){
  const e=extent(0,0,cols,rows,WALL,cam.yaw)
  if(e.w*ppt<=W-12&&e.h*ppt<=H-118)want={x:cols/2,z:rows/2}
 }
 if(cam.zone!==z.id||!cam.focus){cam.focus={...want};cam.zone=z.id}
 else{const k=1-Math.exp(-9*Math.min(.1,time-(cam.ft??time)));cam.focus={x:smooth(cam.focus.x,want.x,k),z:smooth(cam.focus.z,want.z,k)}}
 cam.ft=time
 const focus=settled?snapFocus(cam.focus,cam.yaw,ppt,scale):cam.focus
 const screen=rig({yaw:cam.yaw,focus,ppt,W,H,cx,cy})
 const season=v.season||null,home=v.home?.place
 // snow on roofs and trees comes with the weather (hysteresis so it doesn't flicker)
 const snow=v.weather?.snow??(season==='winter'?.8:0)
 cam.snowy=cam.snowy?snow>.25:snow>.4
 const mesh=meshFor(z,{season,snowy:cam.snowy,soldHouse:v.owned?.includes('house'),homePlace:home})
 const env=environment(v.clock,!z.outdoor)
 const walk=z.outdoor?null:walkableFn(mesh)
 const cutter=(fp,H,mode)=>cutBox(fp,H,mode,{x:p.x,z:p.y},screen.fh,screen.r,walk)
 // the player's own motion, measured: legs, pedals and bob follow real movement
 const dt=Math.min(.1,Math.max(0,time-(cam.mt??time)));cam.mt=time
 const last=cam.last,moved=last&&last.z===z.id?Math.hypot(p.x-last.x,p.y-last.y):0
 cam.last={x:p.x,y:p.y,z:z.id}
 const going=moved>1e-4&&moved<1.5
 if(going)cam.stride=(cam.stride||0)+moved
 cam.amp=approachTo(cam.amp||0,going?1:0,dt*(going?8:5))
 // things hiding the player fade to ghosts, and back, over time
 const fader=faderFor(mesh)
 fader.update({x:p.x,z:p.y},screen,dt,{walk,closed:cam.closed||0})
 // birds: a flock that steers round buildings (outdoors, by day)
 let birds=null
 if(z.outdoor&&env.dark<.5){let fl=flocks.get(mesh);if(!fl){fl=createFlock(mesh,hashSeed(z.id),perchesOf(z));flocks.set(mesh,fl)}birds=fl.step(dt,focus,{x:p.x,z:p.y});ui.flock=fl}
 else ui.flock=null
 let critters=null
 if(z.outdoor&&(z.parks||[]).length){let cr=herds.get(z);if(!cr){cr=createCritters(z,hashSeed(z.id+'animals'));herds.set(z,cr)}critters=cr.step(Math.min(.1,dt),{x:p.x,z:p.y})}
 const sc=frameScene(v,{cutter,fade:fader.dyn,stride:cam.stride||0,birds,time,moving:cam.amp,face:ui.faceYaw??0,target:ui.target3d,focus,skip:ui.debugHide,cull:Math.max(W,H)/ppt*.9+6,dark:env.dark>.5,critters})
 cam.closed=sc.closed
 // footprints in the snow: everyone on foot leaves a trail that fills in over a minute or two
 if(snow>.3&&z.outdoor){const extra=stepPrints(z,v,time,focus,Math.max(W,H)/ppt*.9+6,env.dark);if(extra.length){const d=new Float32Array(sc.decals.length+extra.length);d.set(extra);d.set(sc.decals,extra.length);sc.decals=d;sc.decalCount=d.length/8}}
 cam.closed=sc.closed
 // draw
 let drew=false
 if(renderer&&glCanvas){
  const rw=Math.max(1,Math.round(W*scale)),rh=Math.max(1,Math.round(H*scale))
  const rcam=rig({yaw:cam.yaw,focus,ppt:ppt*scale,W:rw,H:rh,cx:cx*scale,cy:cy*scale})
  const lights=pickLights(mesh.lights.concat(sc.lights),focus,env,sc.closed)
  drew=renderer.draw({mesh,cam:rcam,w:rw,h:rh,env,lights,inst:{data:sc.inst,count:sc.count},decals:{data:sc.decals,count:sc.decalCount},
   player:{x:p.x,z:p.y},closed:sc.closed,time,indoor:!z.outdoor,snow,clear:env.clear,outline:.32/420,fade:fader,ghosts:fader.ghosts()})
  if(drew){c.imageSmoothingEnabled=false;c.drawImage(glCanvas,0,0,W,H)}
 }
 if(!drew){c.fillStyle='#0c1323';c.fillRect(0,0,W,H)}
 if(v.rain&&z.outdoor){
  c.fillStyle='#16375330';c.fillRect(0,0,W,H)
 }
 const hits=overlay(ui,c,W,H,screen,mesh,sc)
 return {cam:screen,mesh,hits,closed:sc.closed,fader,
  // the tile under a screen point; a building in the way answers with its block
  tileAt(x,y){
   const {o,d}=screen.ray(x,y)
   let best=null,bt=Infinity
   for(const b of z.blocks||[]){
    const t=rayBox(o,d,b.x,0,b.y,b.x+b.w,heightOf(b)+(b.kind==='house'?1.3:0),b.y+b.h)
    if(t!==null&&t<bt){bt=t;best=b}
   }
   const g=screen.ground(x,y),tg=(0-o[1])/d[1]
   if(best&&bt<tg)return {x:Math.floor(g.x),y:Math.floor(g.z),block:best.id}
   return {x:Math.floor(g.x),y:Math.floor(g.z)}
  }}
}
const approachTo=(a,b,k)=>a<b?Math.min(b,a+k):Math.max(b,a-k)
const hashSeed=s=>{let h=2166136261;for(const ch of String(s)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function pickLights(all,focus,env,closed){
 if(env.lamp<=.01||!all.length)return new Float32Array(0)
 const near=all.filter(l=>!(l.room>=0&&(closed>>l.room&1))).map(l=>[(l.x-focus.x)**2+(l.z-focus.z)**2,l]).sort((a,b)=>a[0]-b[0]).slice(0,16)
 const out=new Float32Array(near.length*8)
 near.forEach(([,l],i)=>out.set([l.x,l.y,l.z,l.r,l.rgb[0],l.rgb[1],l.rgb[2],env.lamp*1.25],i*8))
 return out
}
export function rayBox(o,d,x0,y0,z0,x1,y1,z1){
 let t0=-Infinity,t1=Infinity
 for(const [a,b,lo,hi] of [[o[0],d[0],x0,x1],[o[1],d[1],y0,y1],[o[2],d[2],z0,z1]]){
  if(Math.abs(b)<1e-9){if(a<lo||a>hi)return null;continue}
  let u=(lo-a)/b,w=(hi-a)/b;if(u>w)[u,w]=[w,u]
  t0=Math.max(t0,u);t1=Math.min(t1,w);if(t0>t1)return null
 }
 return t0
}
// A speech bubble (tail) or thought bubble (two dots) above someone's head.
function bubble(c,text,x,y,thought,labels,W,top){
 c.font='11px monospace';c.textAlign='left';c.textBaseline='top'
 const words=text.split(' '),lines=[];let line=''
 for(const w of words){const t=line?line+' '+w:w;if(t.length>24&&line){lines.push(line);line=w}else line=t}
 if(line)lines.push(line)
 const tw=Math.max(...lines.map(l=>c.measureText(l).width)),bw=tw+12,bh=lines.length*13+8
 let u=Math.max(3,Math.min(W-bw-3,x-bw/2)),l=y-bh-10
 while(labels.some(b=>u<b.x+b.w&&u+bw>b.x&&l<b.y+b.h&&l+bh>b.y)&&l>top)l-=8
 if(l<top)return
 c.fillStyle=thought?'#c9d3e6':'#eef2fa'
 c.fillRect(u,l,bw,bh)
 if(thought){c.fillRect(x-3,l+bh+2,5,4);c.fillRect(x-1,l+bh+8,3,3)}
 else{c.beginPath();c.moveTo(x-5,l+bh);c.lineTo(x+5,l+bh);c.lineTo(x,l+bh+7);c.fill()}
 c.fillStyle=thought?'#3a4663':'#101729'
 lines.forEach((t,i)=>c.fillText(t,u+6,l+5+i*13))
 labels.push({x:u,y:l,w:bw,h:bh})
}
// Labels drawn over the world, and the tap targets that go with them.
function overlay(ui,c,W,H,cam,mesh,sc){
 const v=ui.view,z=v.zone,out=z.outdoor,hits=[],labels=[],ink='#101729',gold='#ffd27c',mint='#65f0c8'
 const xy=(x,y,h=0)=>{const s=cam.project(x,h,y);return [s[0],s[1]]}
 const hidden=(x,y)=>(z.rooms||[]).some((r,i)=>(sc.closed>>i&1)&&x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)
 const top=ui.page||v.activity?0:52,bottom=ui.page||v.activity?H:H-62
 const tag=(text,x,y,bg,fg,entry)=>{
  c.font='bold 12px monospace';c.textAlign='center';c.textBaseline='middle'
  const w=Math.min(W-8,c.measureText(text).width+14)
  let u=Math.min(W-w-3,Math.max(3,x-w/2)),l=Math.max(top+2,Math.min(bottom-22,y-20))
  // keep clear of the camera turn buttons in the top-right corner
  if(top&&u+w>W-62&&l<200)u=Math.max(3,W-62-w)
  while(labels.some(b=>u<b.x+b.w&&u+w>b.x&&l<b.y+b.h&&l+20>b.y))l-=22
  if(l<top)return null
  c.fillStyle=bg;c.fillRect(u,l,w,20);c.fillStyle=fg;c.fillText(text,u+w/2,l+10,w-10)
  const b={x:u,y:l,w,h:20,...entry};labels.push(b);return b
 }
 // your parked vehicles
 for(const pv of v.parked||[]){const [x,y]=xy(pv.x+.5,pv.y+.5,.4);hits.push({x:x-22,y:y-30,w:44,h:48,mode:pv.mode})}
 // interior doors and stairs say where they go
 const floor=n=>{const m=/floor (\d+)/.exec(n||'');return m?'Floor '+m[1]:'Ground'}
 if(!(out&&z.id==='city'))for(const portal of z.portals){
  const ch=z.map[portal.y]?.[portal.x]
  const name=({'lantern-2':'Up · SOC',lantern:'Down · Lobby','brightwater-yard':'Back door · Yard',brightwater:'Back door · Plant'})[portal.to]
   ||(ch==='H'?'Home':ch==='U'||ch==='S'?(stairGoesUp(z,portal.x,portal.y)?'Up · ':'Down · ')+floor(v.zoneName?.(portal.to)):portal.to==='city'?'Exit':null)
  if(!name)continue
  const [x,y]=xy(portal.x+.5,portal.y+.5,2.3)
  if(x<0||x>W||y<top||y>bottom)continue
  const b=tag(name,x,y+10,ink,gold,{portal});if(b)hits.push(b)
 }
 // where you live
 const home=out&&(z.blocks||[]).find(b=>b.id===v.home?.place)
 if(home){
  const [hx,hy]=xy(home.x+home.w/2,home.y+home.h/2,heightOf(home)+1.6)
  const mx=Math.max(54,Math.min(W-96,hx)),pad=v.padArea // keep clear of the turn buttons
  const low=pad&&mx-44<pad.x+pad.s*1.5?pad.y-pad.s*1.5-10:H-146
  const my=Math.max(88,Math.min(low,hy)),off=mx!==hx||my!==hy
  c.font='bold 12px monospace';c.textAlign='center';c.textBaseline='middle'
  const tw=c.measureText('Home').width+16
  c.fillStyle=gold;c.fillRect(mx-tw/2,my-22,tw,20);c.fillStyle=ink;c.fillText('Home',mx,my-12)
  if(off){const a=Math.atan2(hy-my,hx-mx),ex=mx+Math.cos(a)*(tw/2+8),ey=my-12+Math.sin(a)*16
   c.fillStyle=gold;c.beginPath();c.moveTo(ex+Math.cos(a)*8,ey+Math.sin(a)*8);c.lineTo(ex+Math.cos(a+2.3)*7,ey+Math.sin(a+2.3)*7);c.lineTo(ex+Math.cos(a-2.3)*7,ey+Math.sin(a-2.3)*7);c.fill()}
  hits.unshift({x:mx-tw/2,y:my-30,w:tw,h:38,home:true});labels.push({x:mx-tw/2,y:my-22,w:tw,h:20})
 }
 // building signs close to you
 if(out)for(const l of mesh.labels){
  if(!l.text||l.text==='Home')continue
  if(Math.abs(l.x-v.player.pos.x)>14||Math.abs(l.z-v.player.pos.y)>12)continue
  const [x,y]=xy(l.x,l.z,l.y)
  if(x<20||x>W-20||y<top+10||y>bottom-10)continue
  c.font='bold 10px monospace';c.textAlign='center';c.textBaseline='middle'
  const w=c.measureText(l.text).width+10
  if(labels.some(b=>x-w/2<b.x+b.w&&x+w/2>b.x&&y-8<b.y+b.h&&y+8>b.y))continue
  c.fillStyle='#101729d0';c.fillRect(x-w/2,y-8,w,16);c.fillStyle=l.color;c.fillText(l.text,x,y,w)
  labels.push({x:x-w/2,y:y-8,w,h:16})
 }
 // people and things you can use
 for(const e of v.ents)if(e.use){
  if(e.cit&&e.id!==v.nearest||hidden(Math.floor(e.pos.x),Math.floor(e.pos.y)))continue
  const person=e.npc||e.cit||e.temp,[x,y]=xy(e.pos.x,e.pos.y,person?1.45:1.9),main=e.id===ui.target3d
  const name=person?e.name.split(' ')[0]:e.use.kind==='tv'&&v.tv?'TV · '+v.tv.show:e.name
  if(x>=0&&x<=W&&y>top&&y<bottom+40){
   const b=tag(name,x,y+6,main?gold:ink,main?ink:mint,{id:e.id})
   if(b)hits.unshift(b)
  }
  const [bx,by]=xy(e.pos.x,e.pos.y,0),[,ty]=xy(e.pos.x,e.pos.y,person?1.2:1)
  const s=cam.ppt*.8
  hits.push({x:bx-s/2,y:ty,w:s,h:Math.max(s,by-ty+s*.3),id:e.id})
 }
 // what people are saying and thinking (sim/life.js), nearest first, a few at a time
 const P=v.player.pos
 if(v.ride==='boat'&&z.map[Math.floor(P.y)]?.[Math.floor(P.x)]==='_'){
  const [x,y]=xy(P.x,P.y)
  tag('Under bridge',x,y-8,ink,mint)
  c.fillStyle=mint;c.fillRect(x-3,y-3,6,6)
 }
 const talkers=v.ents.filter(e=>(e.say||e.think)&&(e.npc||e.cit)&&!e.driving&&!hidden(Math.floor(e.pos.x),Math.floor(e.pos.y))&&Math.hypot(e.pos.x-P.x,e.pos.y-P.y)<11)
  .sort((a,b)=>Math.hypot(a.pos.x-P.x,a.pos.y-P.y)-Math.hypot(b.pos.x-P.x,b.pos.y-P.y)).slice(0,5)
 for(const e of talkers){
  const at=e.act?.at||e.pos,[x,y]=xy(at.x,at.y,1.55)
  if(x<0||x>W||y<top+20||y>bottom)continue
  bubble(c,e.say?e.say.text:e.think.text,x,y,!e.say,labels,W,top)
 }
 return hits
}
