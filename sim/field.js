// Field work: timed onsite jobs during the day, and tracing night-shift
// attacks to the machines and people behind them.
//
// Jobs (content kind 'call'): offered at rule 'callTimes' while there is no
// shift. The place is picked so the trip fits the time allowed with the
// transport the player has now (walk, bike, bus if they can pay, car): with
// only feet and a bike the job is close; with bus fare or a car it may be
// across the river. A person waits at the place until the deadline; talking
// to them in time runs the job's cards. s.field {day,offered,calls[],n}.
//
// Sources (content kind 'origin'): each campaign's traffic comes from a real
// machine in the city. `trace` on a campaign alert names it (s.traced). While
// the campaign runs in tonight's shift its machine is live and its people are
// at it. Using a live machine asks a forensics card; a right answer seizes it
// (counts as a fix on that campaign) and anyone at it is caught. A locked
// source needs a warrant: the detective grants its key for the night once
// the source is traced.
import {hash,rng,pick} from './core.js'
import {question} from './learn.js'

export function field(g,ui,W,T,N){
 const {reg}=g,R=id=>reg.rule(id),s=g.s
 s.field??={day:0,offered:0,calls:[],n:0};s.traced??={};s.seized??={};s.keys??={}
 const cardOf=c=>reg.cardsBy.concept[c]
 const now=()=>s.clock.min
 const clock=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(Math.floor(m%60)).padStart(2,'0')
 const holds=r=>!r||((r.quests||[]).every(q=>s.quests[q]?.done)&&s.night>=(r.night||0))
 // a free floor tile a few steps inside a zone's entrance (for people waiting at a place)
 function spotIn(zid){
  const z=W.zone(zid),ent=reg.get('zone','city').portals.find(p=>p.to===zid)
  const start=ent?{x:ent.tx,y:ent.ty}:{x:z.portals[0]?.tx,y:z.portals[0]?.ty}
  const seen=new Set([start.x+','+start.y]),q=[[start.x,start.y,0]],taken=new Set(z.def.ents.map(e=>e.x+','+e.y))
  for(let i=0;i<q.length;i++){const [x,y,d]=q[i];if(d>=3&&!taken.has(x+','+y)&&!z.block(x,y)&&!z.pmap.has(y*z.w+x)&&!z.lockAt(x,y))return {x,y}
   for(const [dx,dy] of [[0,-1],[1,0],[-1,0],[0,1]]){const nx=x+dx,ny=y+dy;if(seen.has(nx+','+ny)||z.block(nx,ny)||z.pmap.has(ny*z.w+nx))continue;seen.add(nx+','+ny);q.push([nx,ny,d+1])}}
  return start
 }
 function candidates(tpl){
  const out=[]
  for(const kind of tpl.place){
   if(kind==='own-flats'){for(const u of reg.all('unit'))if(u.building==='flat-home')out.push({place:'flat-home',zone:u.zone,spot:u.spot,unit:u.id,door:u.door})}
   else for(const p of reg.all('place'))if(kind==='client'?p.client:p.kind===kind)out.push({place:p.id,zone:p.id})
  }
  return out
 }
 // offer one job: the farthest place that still fits the time allowed by the best transport available
 function offer(){
  const r=rng(hash(s.seed,'call',s.field.n)),pl=g.ent('player'),list=reg.all('call').filter(c=>holds(c.requires))
  const budget=R('callBudget'),open=s.field.calls.filter(c=>c.state==='open').map(c=>c.place)
  for(let k=0;k<list.length;k++){
   const tpl=list[(s.field.n+k*3)%list.length]
   const options=candidates(tpl).filter(c=>!open.includes(c.place)).map(c=>({...c,...g.travel.best(pl.pos,c.place)})).filter(c=>c.min<Infinity)
   if(!options.length)continue
   const fit=options.filter(c=>c.min<=budget*.8).sort((a,b)=>b.min-a.min)
   const choice=fit.length?fit[Math.floor(r()*Math.min(3,fit.length))]:options.sort((a,b)=>a.min-b.min)[0]
   const due=Math.round(now()+Math.max(budget,choice.min*1.4+10))
   const p=reg.get('place',choice.place),who=tpl.who.neighbour?neighbour(choice.unit):tpl.who
   const spot=choice.spot||spotIn(choice.zone),id='F'+(++s.field.n)
   const fill=t=>t.replace('{place}',p.name).replace('{addr}',p.addr).replace('{due}',clock(due)).replace('{who}',who.name)
   const call={id,tpl:tpl.id,title:tpl.title,text:fill(tpl.text),place:choice.place,zone:choice.zone,spot,unit:choice.unit||null,due,until:due+R('callStay'),state:'open',mode:choice.mode,eta:choice.min,who}
   s.field.calls.push(call)
   if(call.unit)s.keys['unit:'+call.unit]=s.night
   g.emit('call',{id,title:call.title,text:call.text,due,mode:choice.mode,eta:choice.min,place:p.name})
   return call
  }
 }
 function neighbour(unit){const c=reg.all('cit').find(c=>c.unit===unit);return c?{name:c.name,role:'Neighbour',look:c.look}:{name:'Your neighbour',role:'Neighbour',look:'p:#c98a5c,#b2acb0,#618acb'}}
 // waiting people: entity 'fx:<id>' while a job is open
 function syncPeople(){
  for(const c of s.field.calls){
   const id='fx:'+c.id,live=c.state==='open'
   if(live&&!g.ent(id))g.s.e[id]={pos:{z:c.zone,x:c.spot.x+.5,y:c.spot.y+.5},temp:c.id,name:c.who.name,look:c.who.look,use:{kind:'call',ref:c.id}}
   if(!live&&g.ent(id))g.kill(id)
  }
 }
 g.system('field',()=>{
  if(g.paused())return
  const times=R('callTimes')
  if(s.field.day!==s.night){s.field.day=s.night;s.field.offered=0;s.field.calls=s.field.calls.filter(c=>c.state==='open')}
  if(!s.shift&&s.field.offered<times.length&&now()>=times[s.field.offered]&&now()<R('shiftStart')-30){s.field.offered++;offer()}
  for(const c of s.field.calls)if(c.state==='open'&&now()>c.until&&!s.shift||c.state==='open'&&s.shift){c.state='missed';if(c.unit&&s.keys['unit:'+c.unit]===s.night)delete s.keys['unit:'+c.unit];g.emit('callMissed',{id:c.id})}
  syncPeople()
 })
 function meet(id){
  const c=s.field.calls.find(x=>x.id===id);if(!c||c.state!=='open')return
  const tpl=reg.get('call',c.tpl)
  if(now()>c.due){c.state='late';g.kill('fx:'+c.id);g.emit('callMissed',{id,late:true});return ui.dialog({who:'fx',name:c.who.name,look:c.who.look,role:c.who.role,lines:['You’re past the time we agreed. We sorted it ourselves this time.']})}
  const r=rng(hash(s.seed,id)),ids=[...tpl.cards].sort(()=>r()-.5).slice(0,2).map(cardOf).filter(Boolean)
  ui.ask({title:c.title,questions:ids.map(cid=>question(g,cid,'auto',c.text)),pass:.5,onDone:res=>{
   const ok=res.ratio>=.5;c.state=ok?'done':'failed'
   if(ok){s.money+=tpl.reward?.money||0;s.rep+=tpl.reward?.rep||0}
   g.kill('fx:'+c.id);g.emit('callDone',{id,ok,reward:ok?tpl.reward:null})
  }})
 }

 // --- sources ------------------------------------------------------------
 const live=camp=>!!s.shift?.camps.some(c=>c.id===camp)
 g.on('tool',ev=>{
  if(ev.tool!=='trace')return
  const a=s.shift?.alerts[ev.id],o=a?.camp&&reg.get('origin',a.camp);if(!o)return
  const first=!s.traced[o.id];s.traced[o.id]=s.night
  g.emit('traced',{camp:o.id,zone:o.zone,place:o.place,first})
 })
 function machine(ref){
  const d=entDef(ref);if(!d)return
  if(!d.camp)return ui.notice(d.name+'. A locked screen and somebody’s abandoned game of cards. Nothing running that matters.')
  if(!live(d.camp))return ui.notice(d.name+'. Cold to the touch. Whatever runs here is not running now.')
  if(s.seized[d.camp]===s.night)return ui.notice('Already seized tonight. The evidence bag is sealed and signed.')
  const r=rng(hash(s.seed,ref,s.night)),concept=pick(r,['Acquisition','Chain of custody','Preservation','Digital forensics: legal hold'])
  ui.ask({title:'Seize '+d.name,questions:[question(g,cardOf(concept),'choice','The machine is live. Before you pull anything, get the procedure right.')],pass:1,onDone:res=>{
   if(res.ratio<1)return g.emit('seizeFailed',{camp:d.camp})
   s.seized[d.camp]=s.night
   const here=[...g.q('cit','pos')].filter(([,e])=>reg.get('cit',e.cit)?.actor===d.camp&&e.pos.z===g.ent('player').pos.z)
   if(here.length)s.flags['caught:'+d.camp]=true
   N.seize(d.camp,here.length)
   g.emit('seized',{camp:d.camp,caught:here.length})
  }})
 }
 const entDef=ref=>{for(const z of reg.all('zone'))for(const e of z.ents||[])if(e.id===ref)return e}
 function detective(){
  const want=reg.all('origin').filter(o=>o.warrantKey&&s.traced[o.id]&&!W.access(o.warrantKey))
  if(!want.length)return false
  for(const o of want)s.keys[o.warrantKey]=s.night+1
  g.emit('warrant',{camps:want.map(o=>o.id)})
  ui.dialog({who:'detective',lines:[`Your trace holds up. Warrant for ${want.map(o=>o.place).join(' and ')}.`,'Good until tomorrow night. Bag and tag what you find, and write down who touched it.']})
  return true
 }
 return {offer,meet,machine,detective,live,
  tracker:()=>s.field.calls.filter(c=>c.state==='open').map(c=>({quest:c.id,field:true,title:c.title,line:'call',do:'call',due:c.due,where:reg.get('place',c.place)?.name||c.place,target:'fx:'+c.id,mode:c.mode,eta:c.eta,blocked:false,text:c.text})),
  where:id=>{const c=s.field.calls.find(x=>x.id===id);return c&&{zone:c.zone,ent:'fx:'+c.id}},
  sources:()=>reg.all('origin').filter(o=>s.traced[o.id]).map(o=>({...o,live:live(o.id),seized:s.seized[o.id]===s.night}))
 }
}
