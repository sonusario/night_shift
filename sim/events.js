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
  return venues
 }
 const parkName=i=>['Ferry Green','Kettle Park','Lantern Common','Ash Gardens','Mill Fields','Reed Park','Orchard Green','Quarry Park'][i%8]
 // the day's programme
 function plan(day){
  if(memo.has(day))return memo.get(day)
  const r=rng(hash(s.seed,'events',day)),cal=g.calendar(day),V=venueList()
  const n=cal.weekend?3:r()<.55?2:1
  const pool=shuffle(r,reg.all('event').filter(e=>(!e.days||e.days.includes(cal.dow))&&e.venue.some(k=>V[k]?.length)))
  const out=[]
  for(const def of pool){
   if(out.length>=n)break
   // no two events at once in the same kind of venue
   if(out.some(o=>o.from<def.hours[1]&&def.hours[0]<o.to&&def.venue.includes(o.venue.kind)))continue
   const opts=def.venue.flatMap(k=>V[k]||[]),venue=opts[Math.floor(r()*opts.length)]
   out.push({key:day+':'+def.id,id:def.id,def,venue,from:def.hours[0],to:def.hours[1]})
  }
  if(memo.size>20)memo.clear()
  memo.set(day,out);return out
 }
 const live=e=>{const h=hour();return h>=e.from&&h<e.to}
 const running=()=>plan(s.day).filter(live)
 // free standing tiles at a venue, in a fixed shuffled order
 function spots(e){
  if(spotMemo.has(e.key))return spotMemo.get(e.key)
  const z=W.zone(e.venue.zone),out=[],taken=new Set((z.def.ents||[]).map(q=>q.x+','+q.y))
  const r=rng(hash(s.seed,'spots',e.key))
  if(e.venue.rect){const q=e.venue.rect;for(let y=q.y;y<q.y+q.h;y++)for(let x=q.x;x<q.x+q.w;x++)if(!z.block(x,y)&&z.def.map[y][x]==='.')out.push({x,y})}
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
 function attend(c,L){
  const list=running();if(!list.length)return null
  for(const e of list){
   if(L.ev===e.key){const sp=spots(e);if(sp.length>6)return {zone:e.venue.zone,...sp[6+hash(c.id,e.key)%(sp.length-6)],event:e.key}}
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
   if(e.def.sec&&!s.events[e.key])want.set('ev:'+e.key+':sec',at(1,{name:e.def.sec.name,look:e.def.sec.look,use:{kind:'event',ref:e.key+'|sec'},task:true}))
   ;(e.def.props||[]).forEach((look,i)=>{if(sp[2+i])want.set('ev:'+e.key+':p'+i,at(2+i,{name:e.def.name,look,use:{kind:'event',ref:e.key+'|prop'}}))})
  }
  for(const id in s.e)if(id.startsWith('ev:')&&!want.has(id))delete s.e[id]
  for(const [id,o] of want)if(!s.e[id])s.e[id]=o
 })
 const find=key=>{const day=+key.split(':')[0];return plan(day).find(e=>e.key===key)}
 function use(ref,ui){
  const [key,part]=ref.split('|'),e=find(key);if(!e)return
  const d=e.def,where=e.venue.name
  if(part==='host')return ui.dialog({who:'event',name:d.host.name,role:d.host.role,look:d.host.look,lines:[`${d.name} at ${where} until ${String(e.to).padStart(2,'0')}:00.`,...d.host.lines]})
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
   at:e.venue.rect?{x:Math.floor(e.venue.rect.x+e.venue.rect.w/2),y:Math.floor(e.venue.rect.y+e.venue.rect.h/2)}:null}))
 }
 return {plan,running,attend,today,use,spots}
}
