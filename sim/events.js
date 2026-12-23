// Community events: a few things on somewhere in the city each day (more at
// weekends), drawn from content kind 'event'. The schedule is a function of the
// save seed and the day, so it is not saved; only which Security+ moments the
// player has resolved is (s.events[key] = true).
//
// While an event runs, its organiser, its props and (if it has one) its
// Security+ moment are entities 'ev:<key>:…' at the venue, and citizens who are
// free and in the mood go there (people.js asks attend()). Venues are places of
// the event's kinds, or a city park ('park').
import {rng,hash,shuffle} from './core.js'
import {question} from './learn.js'

export function events(g,W){
 const {reg}=g,s=g.s
 const hour=()=>Math.floor(s.clock.min/60)%24
 const memo=new Map(),spotMemo=new Map()
 // every venue in the city, by kind
 let venues=null
 function venueList(){
  if(venues)return venues
  venues={}
  for(const p of reg.all('place'))if(p.kind!=='story'&&p.kind!=='house')(venues[p.kind]??=[]).push({kind:p.kind,zone:p.id,name:p.name,addr:p.addr})
  const city=reg.get('zone','city')
  ;(city?.parks||[]).forEach((r,i)=>(venues.park??=[]).push({kind:'park',zone:'city',rect:r,name:parkName(i),addr:''}))
  // the river: the open banks round the north jetty, where the swim starts and finishes
  const rv=city?.river;if(rv)(venues.river??=[]).push({kind:'river',zone:'city',rect:{x:rv.x0-5,y:1,w:rv.x1-rv.x0+11,h:4},ground:',k',name:'the north jetty',addr:''})
  return venues
 }
 const parkName=i=>['Ferry Green','Kettle Park','Lantern Common','Ash Gardens','Mill Fields','Reed Park','Orchard Green','Quarry Park'][i%8]
 // the day's programme
 function plan(day){
  if(memo.has(day))return memo.get(day)
  const r=rng(hash(s.seed,'events',day)),cal=g.calendar(day),V=venueList()
  const n=cal.weekend?3:r()<.55?2:1
  const pool=shuffle(r,reg.all('event').filter(e=>(!e.days||e.days.includes(cal.dow))&&e.venue.some(k=>V[k]?.length)&&warmEnough(e,day)))
  const out=[]
  for(const def of pool){
   if(out.length>=n)break
   // no two events at once in the same kind of venue
   if(out.some(o=>o.from<def.hours[1]&&def.hours[0]<o.to&&def.venue.includes(o.venue.kind)))continue
   const opts=def.venue.flatMap(k=>V[k]||[]).filter(v=>!def.course||courseAt(v)),venue=opts[Math.floor(r()*opts.length)]
   if(!venue)continue
   out.push({key:day+':'+def.id,id:def.id,def,venue,from:def.hours[0],to:def.hours[1]})
  }
  if(memo.size>20)memo.clear()
  memo.set(day,out);return out
 }
 // an outdoor swim (`warm`: the lowest temperature at the start) is never on in winter
 function warmEnough(def,day){
  if(!def.warm)return true
  const w=g.weather;if(!w||[11,0,1].includes(w.now().month))return false
  return w.at(day*24+def.hours[0]+(def.race?.[0]||0)).temp>=def.warm
 }
 const live=e=>{const h=hour();return h>=e.from&&h<e.to}
 const running=()=>plan(s.day).filter(live)
 // free standing tiles at a venue, in a fixed shuffled order
 function spots(e){
  if(spotMemo.has(e.key))return spotMemo.get(e.key)
  const z=W.zone(e.venue.zone),out=[],taken=new Set((z.def.ents||[]).map(q=>q.x+','+q.y))
  const r=rng(hash(s.seed,'spots',e.key))
  if(e.venue.rect){const q=e.venue.rect;for(let y=q.y;y<q.y+q.h;y++)for(let x=q.x;x<q.x+q.w;x++)if(!z.block(x,y)&&(e.venue.ground||'.').includes(z.def.map[y][x]))out.push({x,y})}
  else{
   const door=z.portals.find(p=>p.to==='city')
   for(let y=0;y<z.h;y++)for(let x=0;x<z.w;x++){
    if(z.block(x,y,true)||z.pmap.has(y*z.w+x)||taken.has(x+','+y)||z.lockAt(x,y))continue
    if(door&&Math.hypot(x-door.x,y-door.y)<2)continue
    if(z.def.rooms?.some(q=>x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h))continue
    out.push({x,y})
   }
  }
  const list=shuffle(r,out)
  if(spotMemo.size>40)spotMemo.clear()
  spotMemo.set(e.key,list);return list
 }
 // Citizens: go if the event meets a need they feel (and the dice agree). The
 // choice is remembered for the event (L.ev / L.evSkip) so they don't dither.
 // each person who comes gets a spot of their own (the first six are the host's,
 // the Sec+ moment's and the props'), so a crowd spreads over the venue
 const placed=new Map()
 function place(e,cid,n,fixed){
  let m=placed.get(e.key);if(!m){m={by:new Map(),used:new Set()};placed.set(e.key,m);if(placed.size>12)placed.delete(placed.keys().next().value)}
  if(m.by.has(cid))return m.by.get(cid)
  let i=fixed??6+hash(cid,e.key)%(n-6);for(let k=0;k<n-6&&m.used.has(i);k++)i=6+(i-6+1)%(n-6)
  m.by.set(cid,i);m.used.add(i);return i
 }
 function attend(c,L){
  const list=running();if(!list.length)return null
  for(const e of list){
   if(L.ev===e.key){const sp=spots(e);if(sp.length>6)return {zone:e.venue.zone,...sp[place(e,c.id,sp.length)],event:e.key}}
  }
  for(const e of list){
   if(L.ev===e.key||(L.evSkip||[]).includes(e.key))continue
   const want=Math.max(0,...Object.entries(e.def.draw||{}).map(([k,w])=>(L[k]||0)*w))
   const chance=Math.min(.85,e.def.pull*(.3+.9*want)+(g.calendar().weekend?.1:0))
   if(hash(c.id,e.key,'go')/4294967296<chance){L.ev=e.key;return attend(c,L)}
   L.evSkip=[...(L.evSkip||[]).slice(-4),e.key]
  }
  return null
 }
 // ---- a race course: the road lane all round the venue's block ------------------
 // The block is everything reachable from the park without crossing a road; the
 // course is the ring of road tiles touching it, in walking order. Ropes go on
 // every edge between the course and the rest of the road.
 const courses=new Map()
 function courseAt(venue){
  if(!venue?.rect)return null
  const ck=venue.zone+':'+venue.rect.x+','+venue.rect.y;if(courses.has(ck))return courses.get(ck)
  const z=W.zone(venue.zone),m=z.def.map,q=venue.rect,road=(x,y)=>m[y]?.[x]==='='
  // the first road tile out from the middle of each side of the park: those lines
  // make the rectangle of road the course runs on
  const cx=q.x+(q.w>>1),cy=q.y+(q.h>>1),reach=(x,y,dx,dy)=>{for(let i=0;i<14;i++){x+=dx;y+=dy;if(road(x,y))return dx?x:y}return null}
  const N=reach(cx,q.y,0,-1),S=reach(cx,q.y+q.h-1,0,1),Wx=reach(q.x,cy,-1,0),E=reach(q.x+q.w-1,cy,1,0)
  let out=null
  if(N!=null&&S!=null&&Wx!=null&&E!=null&&S-N>=4&&E-Wx>=4){
   const pts=[];for(let x=Wx;x<E;x++)pts.push([x,N]);for(let y=N;y<S;y++)pts.push([E,y]);for(let x=E;x>Wx;x--)pts.push([x,S]);for(let y=S;y>N;y--)pts.push([Wx,y])
   if(pts.every(([x,y])=>road(x,y))){
    const ring=new Set(pts.map(([x,y])=>x+','+y)),ropes=[]
    for(const [x,y] of pts)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(road(x+dx,y+dy)&&!ring.has((x+dx)+','+(y+dy)))ropes.push([x,y,dx,dy])
    out={z:venue.zone,tiles:pts,path:pts,ropes,len:pts.length}
   }
  }
  courses.set(ck,out);return out
 }
 const course=e=>e.def.course?courseAt(e.venue):null
 // the race window in game minutes, inside the event's hours
 const raceOf=e=>e.def.race?{from:Math.round((e.from+e.def.race[0])*60),to:Math.round((e.to+e.def.race[1])*60)}:null
 const racing=e=>{const r=raceOf(e),t=s.clock.min%1440;return r&&t>=r.from&&t<r.to}
 // runners: where each is along the course is a function of the clock, so nothing is saved
 const closedRoads=new Set()
 function runners(dt){
  const minPerSec=reg.rule('dayMinPerSec')||2,now=new Set()
  for(const e of plan(s.day)){
   if(e.def.swim&&racing(e)){swimmers(e,minPerSec);continue}
   const c=course(e);if(!c||!racing(e))continue
   const key='race:'+e.key;now.add(key)
   if(!closedRoads.has(key)){closedRoads.add(key);W.closeRoad(key,{z:c.z,list:c.tiles})}
   const t=(s.clock.min%1440)-raceOf(e).from
   for(let i=0;i<(e.def.runners||10);i++){
    const id='ev:'+e.key+':run'+i,pace=2.2+((hash(e.key,i)%1000)/1000)*1.4 // tiles per real second
    const along=((t/minPerSec)*pace+i*c.len/(e.def.runners||10))%c.len,j=Math.floor(along),f=along-j
    const a=c.path[j],b=c.path[(j+1)%c.len],x=a[0]+.5+(b[0]-a[0])*f,y=a[1]+.5+(b[1]-a[1])*f
    const lane=((hash(e.key,i,'lane')%5)-2)*.12 // spread across the lane
    const ux=b[0]-a[0],uy=b[1]-a[1],ul=Math.hypot(ux,uy)||1
    const o=s.e[id]||(s.e[id]={temp:e.key,event:e.key,name:'Runner',look:'p:'+['#5e3424','#c98a5c','#8d5a3b','#f1c27d','#3b2219'][i%5]+',#211f2e,'+['#55c8be','#ffd170','#ff9184','#9fc5ff'][i%4],role:'Runner',pos:{z:c.z,x,y}})
    o.pos.x=x-uy/ul*lane;o.pos.y=y+ux/ul*lane;o.path=[[o.pos.x+ux/ul,o.pos.y+uy/ul]];o.runner=true
   }
  }
  for(const key of closedRoads)if(!now.has(key)){closedRoads.delete(key);W.openRoad(key)}
  for(const id in s.e)if(s.e[id].runner){const k=id.split(':').slice(1,3).join(':'),e=find(k);if(!e||!racing(e))delete s.e[id]}
 }
 // swimmers: off the north jetty, down the river to a buoy and back, each at their own
 // pace; the ones who finish wait on the jetty
 function swimmers(e,minPerSec){
  const rv=W.zone('city').def.river,n=e.def.swim.swimmers||10,t=(s.clock.min%1440)-raceOf(e).from
  const y0=rv.docks[0].y+1.2,len=Math.min(36,rv.y1-rv.y0-8),wide=rv.x1-rv.x0+1
  for(let i=0;i<n;i++){
   const id='ev:'+e.key+':swim'+i,pace=.8+((hash(e.key,i,'swim')%1000)/1000)*.6 // tiles per real second
   const along=Math.min(2*len,(t/minPerSec)*pace),back=along>len,done=along>=2*len
   const x=rv.x0+.6+(i+.5)*(wide-1.2)/n,y=done?y0:back?y0+2*len-along:y0+along
   const o=s.e[id]||(s.e[id]={temp:e.key,event:e.key,name:'Swimmer',look:'p:'+['#5e3424','#c98a5c','#8d5a3b','#f1c27d','#3b2219'][i%5]+',#211f2e,'+['#ff9184','#ffd170','#55c8be','#9fc5ff'][i%4],role:'Swimmer',pos:{z:'city',x,y}})
   o.pos.x=x;o.pos.y=y;o.runner=true;o.swim=!done;o.path=done?null:[[x,y+(back?-1:1)]]
   if(done){o.pos.x=rv.x0-1.5-(i%3)*.8;o.pos.y=y0-1.4+Math.floor(i/3)*.8;o.act={pose:'cheer'}}else delete o.act
  }
 }
 g.system('race',dt=>{if(!g.stack.length)runners(dt)})
 // ---- entities -------------------------------------------------------------
 let check=0
 g.system('events',dt=>{
  if((check-=dt)>0)return;check=1
  const want=new Map()
  for(const e of running()){
   const sp=spots(e);if(sp.length<4)continue
   const at=(i,o)=>({pos:{z:e.venue.zone,x:sp[i].x+.5,y:sp[i].y+.5},event:e.key,...o})
   const h=e.def.host
   want.set('ev:'+e.key+':host',at(0,{temp:e.key,name:h.name,look:h.look,role:h.role,use:{kind:'event',ref:e.key+'|host'}}))
   // a Sec+ moment tied to something in the venue (the arena's ticket gate) stands beside it
   const tied=e.def.sec?.near&&(W.zone(e.venue.zone).def.ents||[]).find(q=>q.id.endsWith(e.def.sec.near))
   let si=1
   if(tied&&sp.length>7){si=sp.reduce((b,q,i)=>i<6?b:Math.hypot(q.x-tied.x,q.y-tied.y)<Math.hypot(sp[b].x-tied.x,sp[b].y-tied.y)?i:b,6);si=place(e,'sec',sp.length,si)}
   if(e.def.sec&&!s.events[e.key])want.set('ev:'+e.key+':sec',at(si,{name:e.def.sec.name,look:e.def.sec.look,use:{kind:'event',ref:e.key+'|sec'},task:true}))
   ;(e.def.props||[]).forEach((look,i)=>{if(sp[2+i])want.set('ev:'+e.key+':p'+i,at(2+i,{name:e.def.name,look,use:{kind:'event',ref:e.key+'|prop'}}))})
  }
  for(const id in s.e)if(id.startsWith('ev:')&&!want.has(id)&&!s.e[id].runner&&!s.e[id].river)delete s.e[id]
  for(const [id,o] of want)if(!s.e[id])s.e[id]=o
 })
 const find=key=>{const day=+key.split(':')[0];return plan(day).find(e=>e.key===key)}
 function use(ref,ui){
  const [key,part]=ref.split('|'),e=find(key);if(!e)return
  const d=e.def,where=e.venue.name
  const race=raceOf(e),hm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
  if(part==='host')return ui.dialog({who:'event',name:d.host.name,role:d.host.role,look:d.host.look,lines:[`${d.name} at ${where} until ${String(e.to).padStart(2,'0')}:00.`+(race?` The race starts at ${hm(race.from)} and the road reopens at ${hm(race.to)}.`:''),...d.host.lines]})
  if(part==='prop'||!d.sec)return ui.notice(`${d.name} · ${where}. ${d.host.lines[0]}`)
  if(s.events[key])return ui.notice(d.sec.done)
  ui.dialog({who:'event',name:d.sec.name,role:d.name,look:d.host.look,lines:d.sec.lines,onDone:()=>{
   const r=rng(hash(s.seed,key,s.clock.min|0)),cards=shuffle(r,d.sec.cards.map(c=>reg.cardsBy.concept[c]).filter(Boolean)).slice(0,2)
   if(!cards.length)return
   ui.ask({title:d.sec.name,questions:cards.map(id=>question(g,id,'choice',d.sec.lines.join(' '))),pass:.5,onDone:res=>{
    const ok=res.ratio>=.5
    if(ok){s.events[key]=true;s.money+=d.sec.reward.money||0;s.rep+=d.sec.reward.rep||0;delete s.e['ev:'+key+':sec']}
    g.emit('eventDone',{key,name:d.sec.name,ok,reward:ok?d.sec.reward:null,text:ok?d.sec.done:null})
   }})
  }})
 }
 // for the phone and the map
 function today(){
  return plan(s.day).map(e=>({key:e.key,name:e.def.name,place:e.venue.name,zone:e.venue.zone,rect:e.venue.rect||null,from:e.from,to:e.to,live:live(e),past:hour()>=e.to,sec:!!e.def.sec,done:!!s.events[e.key],
   at:e.venue.rect?{x:Math.floor(e.venue.rect.x+e.venue.rect.w/2),y:Math.floor(e.venue.rect.y+e.venue.rect.h/2)}:null,
   race:raceOf(e),racing:racing(e),course:racing(e)?course(e):null}))
 }
 return {plan,running,attend,today,use,spots,course,racing}
}
