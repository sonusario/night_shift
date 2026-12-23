// Composition root. createGame() is the whole back end: the front end sends
// commands (g.do) every frame, calls g.step(dt), reads g.view() and drains
// g.drain() events for sound, effects and story beats.
//
// Activities (g.stack, top = what has input) are plain data the front end
// renders: dialog · ask · terminal · report · shop · travel · notice.
// Clock: day minutes run at dayMinPerSec; 22:00 starts the shift wherever the
// player is (be at the console); the shift ends at 06:00.
// Calendar: s.day counts days from a Monday (day 0). Nights off (rule
// 'nightsOff', weekday numbers 0 = Monday) have no shift: the clock runs on
// through midnight and the city has its evening. g.calendar() says where in the
// week we are; 'newDay' fires each morning.
import {engine,hash} from './core.js'
import {registry} from './registry.js'
import {world} from './world.js'
import {net} from './net.js'
import {terminal,label} from './term.js'
import {quests} from './quests.js'
import {grade,question,pickCards,review,mastery,correct,maskAnswer} from './learn.js'
import {people} from './people.js'
import {travel} from './travel.js'
import {field} from './field.js'
import {debug} from './debug.js'
import {traffic} from './traffic.js'
import {life} from './life.js'
import {events} from './events.js'
import {river} from './river.js'
import {mesh} from './mesh.js'
import {weather} from './weather.js'

export const SAVE_VERSION=3

export function createGame({packs,save=null,seed=(Math.random()*2**32)>>>0,now=()=>Date.now()}={}){
 const reg=registry();for(const p of packs)p(reg);reg.freeze()
 const s=save?load(save):fresh(seed,reg)
 // Generators (kind 'gen') build content from the save seed: the city, its
 // people and buildings. Same seed, same city.
 for(const gen of reg.all('gen')){const out=gen.make(s.seed);for(const [kind,list] of Object.entries(out))if(Array.isArray(list))reg.add(kind,list,'gen:'+gen.id)}
 if(reg.all('gen').length)reg.freeze()
 // JSON encodes the disabled duty timer (Infinity) as null.
 if(s.shift?.dutyAt===null)s.shift.dutyAt=Infinity
 for(const [k,v] of Object.entries({visits:{},notes:{},coach:{},keys:{},traced:{},seized:{},buffs:{},parked:{},lives:{},events:{},mesh:{nodes:{},log:[]}}))s[k]??=v
 // older saves: one day per night worked so far
 s.day??=Math.max(0,s.night-1)
 // the starter bike (older saves get it too)
 for(const i of reg.rule('starterItems'))if(!s.owned.includes(i))s.owned.push(i)
 const g=engine(s);g.reg=reg;g.now=now;g.stack=[]
 const DAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
 g.calendar=(day=s.day)=>{const dow=day%7;return {day,dow,name:DAYS[dow],short:DAYS[dow].slice(0,3),off:reg.rule('nightsOff').includes(dow),weekend:dow>=5}}
 const top=()=>g.stack.at(-1)
 g.paused=()=>g.stack.some(a=>a.pause)
 sync(g)
 g.weather=weather(g)
 const W=world(g),N=net(g),T=terminal(g,N),EV=events(g,W),RV=river(g,W),P=people(g,W),TR=travel(g,W)
 g.travel=TR;g.events=EV;g.people=P
 P.spawn()
 traffic(g,W).spawn()
 const L=life(g,W);g.life=L
 // home: your flat, or the house once you have bought it
 g.home=()=>{const place=W.homePlace();return {place,zone:place==='myhouse'?'myhouse':'home'}}
 // An expired day badge must not strand the player behind a staff gate.
 function checkExit(){
  const p=g.ent('player'),pos=p.pos,z=W.zone(pos.z)
  if(!z.def.client)return
  const entry=reg.get('zone','city').portals.find(d=>d.to===pos.z)
  if(!entry||W.path(pos.z,pos.x,pos.y,entry.tx+.5,entry.ty+.5))return
  Object.assign(pos,{x:entry.tx+.5,y:entry.ty+.5})
  delete p.path;delete p.goal;delete p.walk
  g.emit('returnedToLobby',{})
 }
 checkExit()
 const push=a=>{g.stack.push(a);g.emit('activity',{kind:a.kind});return a}
 const pop=()=>{const a=g.stack.pop();a?.onDone?.(a.result);g.emit('activity',{kind:top()?.kind||null})}

 // --- activities -----------------------------------------------------------
 const ui={
  dialog({who,lines,choices,onDone,quest,name,look,role}){push({kind:'dialog',pause:true,who,name:name||reg.get('npc',who)?.name||who,look,role:role||reg.get('npc',who)?.role,lines,i:0,choices,quest,onDone})},
  ask({title,who,questions,pass=.67,exam=false,quest,onDone,pause=true,partial=false}){
   // a title or framing line never names the answer it asks for
   for(const q of questions)if(q.kind==='card'){title=maskAnswer(title,q.answer);q.framing=maskAnswer(q.framing,q.answer)}
   push({kind:'ask',pause,title,who,questions,i:0,results:[],feedback:null,pass,exam,quest,done:false,partial,leavable:true,onDone})},
  notice(text){push({kind:'notice',pause:true,text})}
 }
 const Q=quests(g,ui)
 const MS=mesh(g,ui,W);g.mesh=MS
 const F=field(g,ui,W,T,N);g.field=F
 function openTerminal(){const t=top()?.kind==='terminal'?top():push({kind:'terminal',pause:false,lines:['Lantern SOC · type help'],input:''});t.lines.push(...pending.splice(0));return t}
 // First-time guidance, once per save, written into the console (and as an event for toasts).
 const pending=[]
 function coach(key,text){
  if(s.coach[key])return;s.coach[key]=true
  const t=g.stack.find(a=>a.kind==='terminal');(t?t.lines:pending).push('· '+text);g.emit('coach',{key,text})
 }
 g.on('shiftStart',()=>{
  const tools=s.shift.tools||[]
  coach('shift','Shift is live. Alerts land in the queue. Tap one, or type ls and open <id>.')
  if(tools.includes('trace'))coach('trace','New tool: trace follows an alert back to its source. Tools cost 1 focus.')
  if(tools.includes('hash'))coach('hash','New tool: hash checks a file against the threat feed. Duties start tonight too.')
 })
 g.on('alert',ev=>{
  const a=s.shift?.alerts[ev.id];if(!a)return
  if(a.type==='attack')coach('attack',`[${a.id}] is part of a campaign (${reg.get('campaign',a.camp).actor}). Fix it three times and the campaign ends.`)
  if(a.type==='duty')coach('duty',`[${a.id}] is a duty: flag every line that breaks the rule, then submit.`)
 })
 g.on('settled',()=>coach('settled','Closed. Bad calls and missed alerts move a campaign toward impact; impacts cost client trust.'))
 const termOut=lines=>{const t=g.stack.find(a=>a.kind==='terminal');if(t){t.lines.push(...lines);if(t.lines.length>400)t.lines.splice(0,t.lines.length-400)}}

 // --- clock ----------------------------------------------------------------
 g.system('clock',dt=>{
  if(g.paused())return
  if(s.shift){s.clock.min=reg.rule('shiftStart')+s.shift.t;return}
  const before=s.clock.min;s.clock.min+=dt*reg.rule('dayMinPerSec')
  if(before<reg.rule('shiftStart')&&s.clock.min>=reg.rule('shiftStart')){if(g.calendar().off)g.emit('nightOff',{day:s.day});else startShift()}
  if(s.clock.min>=1440)newDay(s.clock.min-1440)
 },0)
 function startShift(){s.clock.min=reg.rule('shiftStart');N.start()}
 // a new calendar day starts at midnight on a night off, or when the shift ends
 function newDay(min){s.clock.min=min;s.day++;g.emit('newDay',{day:s.day,...g.calendar()})}
 g.on('shiftEnd',sum=>{
  newDay(6*60)
  checkExit()
  // dawn closes the console and any tag prompt; paused story activities stay
  g.stack=g.stack.filter(a=>a.pause&&!a.questions?.some(q=>q.kind==='tag'))
  push({kind:'report',pause:true,title:`Night ${sum.night} report`,summary:sum,rows:[
   ['Fixed',sum.fixed],['Partial',sum.weak],['Bad calls',sum.bad],['Missed',sum.missed],['Impacts',sum.impacts],['Tags right',`${sum.tagsRight}/${sum.tags}`],['Duty',sum.duty||'none'],['Pay','$'+sum.pay]]})
 })
 g.on('questDone',ev=>{if(ev.quest==='END'){s.flags.ending=reg.rule('ending')(s);g.emit('ending',{variant:s.flags.ending})}})

 // --- use dispatch (quests listen too; they run first) -------------------------
 g.on('use',ev=>{
  if(top())return // a quest opened something
  const kind=ev.kind
  if(kind==='console')openTerminal()
  else if(kind==='study')study()
  else if(kind==='shop')push({kind:'shop',pause:true,ref:ev.shop||ev.ref,items:shopItems(ev.shop||ev.ref)})
  else if(kind==='chat'){const t=P.talk(ev.ref),now=L.doing(ev.ref);if(now?.length)t.lines=[t.lines[0],...now].slice(0,3);ui.dialog({who:'cit',...t})}
  else if(kind==='call')F.meet(ev.ref)
  else if(kind==='machine')F.machine(ev.ref)
  else if(kind==='bed')sleep()
  else if(kind==='inspect')inspect(ev.ref)
  else if(kind==='visitor')signIn(ev.ref)
  else if(kind==='travel')push({kind:'travel',pause:true,zones:busList()})
  else if(kind==='tv')watch()
  else if(kind==='event')EV.use(ev.ref,ui)
  else if(kind==='mesh')MS.open(entDef(ev.ref)?.place)
  else if(kind==='river')RV.use(ev.ref,ui)
  else if(kind==='boat'){if(!W.board())ui.notice('The boats are tied up at the end of the jetty. Stand on the jetty to take one out.')}
 })
 // Television: what's on now, the same on every set. A program with a card asks it once.
 const program=()=>{const list=reg.all('program');return list.length?list[Math.floor(s.clock.min/reg.rule('tvSlot'))%list.length]:null}
 function watch(){
  const p=program();if(!p)return ui.notice('Nothing on.')
  ui.dialog({who:'tv',name:p.show,role:p.title,look:'tv',lines:p.lines,onDone:()=>{
   const card=p.card&&reg.cardsBy.concept[p.card],key='tv:'+p.id
   if(!card||s.notes[key])return
   ui.ask({title:p.show,questions:[question(g,card,'choice',p.lines.join(' '))],pass:0,onDone:r=>{s.notes[key]=true;if(r.ratio>=1)s.rep+=1;g.emit('fieldNote',{id:key,ok:r.ratio>=1})}})
  }})
 }
 // a new vehicle waits outside the shop that sold it
 g.on('bought',ev=>{
  // a folding upgrade replaces the parked one: it is with you from now on
  for(const [m,v] of Object.entries(reg.rule('vehicles')))if(v.carry&&'item:'+v.carry===ev.id)delete s.parked[m]
  const mode=Object.entries(reg.rule('vehicles')).find(([,v])=>'item:'+v.item===ev.id)?.[0];if(!mode)return
  const at=TR.street(g.ent('player').pos),only=reg.rule('vehicles')[mode].only
  s.parked[mode]=at&&(only?W.nearestTile('city',at.x,at.y,c=>only.includes(c)):{z:'city',x:at.x,y:at.y})||null
 })
 // The bus goes to every public place, client site and your own building.
 function busList(){
  const p=g.ent('player')
  return reg.all('place').filter(pl=>pl.kind!=='flats'&&pl.kind!=='house'||pl.id===W.homePlace()).map(pl=>({id:pl.id,name:pl.name,kind:pl.kind,addr:pl.addr,min:Math.ceil(TR.eta(p.pos,pl.id,'bus'))})).sort((a,b)=>(b.kind==='story')-(a.kind==='story')||a.min-b.min)
 }
 g.on('idleTalk',ev=>{if(ev.npc==='detective'&&F.detective())return;const n=reg.get('npc',ev.npc);ui.dialog({who:ev.npc,lines:n.idle||[`${n.name} is busy.`]})})
 // Physical controls in the world. First look asks the control's card (a field
 // note, +1 rep); afterwards it just describes what the player is looking at.
 function inspect(ref){
  const d=entDef(ref),card=reg.cardsBy.concept[d.card]
  const note=()=>ui.notice(d.note||d.name)
  if(s.notes[ref]||!card)return note()
  ui.ask({title:d.name,questions:[question(g,card,'choice',d.note||'')],pass:0,onDone:r=>{s.notes[ref]=true;if(r.ratio>=1)s.rep+=1;g.emit('fieldNote',{id:ref,ok:r.ratio>=1})}})
 }
 // Client reception: sign the visitor log for a day badge to the staff side.
 function signIn(ref){
  const d=entDef(ref),c=d.client
  if(s.visits[c]===s.day)return ui.notice('You are signed in for today. Your visitor badge opens the staff doors.')
  s.visits[c]=s.day;g.emit('signedIn',{client:c})
  ui.notice(d.note||'You sign the visitor log and clip on a day badge. Staff doors will open for you until tomorrow.')
 }
 const entDef=ref=>{for(const z of reg.all('zone'))for(const e of z.ents||[])if(e.id===ref)return e}
 function study(){
  const ids=pickCards(g,{objs:reg.all('objective').map(o=>o.id),n:reg.rule('studyN'),key:'study'+s.night+':'+(s.studied=(s.studied||0)+1)})
  ui.ask({title:'Study',questions:ids.map(id=>question(g,id)),pass:0,partial:true,onDone:r=>g.emit('studied',r)})
 }
 function sleep(){
  if(s.shift)return ui.notice('You are on shift.')
  // before the shift: skip to 22:00 and the shift starts; after (or on a night off): skip to morning
  const start=reg.rule('dayStart')
  if(s.clock.min>=start&&s.clock.min<reg.rule('shiftStart')&&!g.calendar().off)startShift()
  else if(s.clock.min>=start)newDay(start)
  else s.clock.min=start
  g.emit('slept',{})
 }
 const shopItems=ref=>ref==='controls'
  ?reg.all('control').map(c=>({id:'control:'+c.id,name:c.name,price:c.cost*reg.rule('controlPrice'),owned:s.controls.includes(c.id),note:c.effect,card:reg.cardsBy.concept[c.tag]}))
  :reg.all('item').filter(i=>(i.shop||'laptop')===ref).map(i=>({id:'item:'+i.id,name:i.name,price:i.price,owned:!i.consumable&&s.owned.includes(i.id),note:i.note,needs:i.needs||[],card:i.card?reg.cardsBy.concept[i.card]:null}))
 function buy(id){
  const [type,key]=id.split(':'),list=type==='control'?s.controls:s.owned,def=reg.get(type,key)
  const price=type==='control'?def.cost*reg.rule('controlPrice'):def.price,card=reg.cardsBy.concept[type==='control'?def.tag:def.card]
  if(list.includes(key)&&!def.consumable)return 'owned'
  if((def.needs||[]).some(n=>!s.owned.includes(n)))return 'needs'
  if(s.money<price)return 'money'
  const refresh=()=>{const sh=g.stack.find(a=>a.kind==='shop');if(sh)sh.items=shopItems(sh.ref)}
  // no card to answer: a plain purchase (coffee, a car)
  if(!card){s.money-=price;if(def.consumable)for(const [k,v] of Object.entries(def.buff||{}))s.buffs[k]=(s.buffs[k]||0)+v;else list.push(key);g.emit('bought',{id});refresh();return 'bought'}
  ui.ask({title:'Set up: '+(def.name),questions:[question(g,card,'choice')],pass:1,onDone:r=>{
   if(r.ratio>=1){s.money-=price;list.push(key);g.emit('bought',{id})}else g.emit('buyFailed',{id})
   const sh=g.stack.find(a=>a.kind==='shop');if(sh)sh.items=shopItems(sh.ref)
  }})
  return 'asking'
 }

 // --- commands -------------------------------------------------------------
 g.handle('next',()=>{
  const a=top();if(!a)return
  if(a.kind==='dialog'){if(++a.i>=a.lines.length)pop()}
  else if(a.kind==='ask'){
   if(a.done){pop();return}
   if(!a.feedback)return
   a.feedback=null;if(++a.i>=a.questions.length)finishAsk(a)
  }else if(a.kind==='report'||a.kind==='notice')pop()
 })
 g.handle('answer',({value})=>{
  const a=top();if(a?.kind!=='ask'||a.feedback||a.done)return
  const q=a.questions[a.i]
  let ok
  if(q.kind==='tag'){ok=correct(q,value);try{termOut(N.tag(q.alert,ok?q.answer:'(wrong)'))}catch(e){termOut([e.message])}}
  else ok=a.exam?correct(q,value):grade(g,q,value)
  if(a.exam&&q.kind==='card')review(g,q.card,ok?3:1)
  a.results.push({ok,value})
  a.feedback={ok,answer:q.answer,why:q.why||null}
  g.emit('answered',{ok,kind:q.kind})
  if(a.exam){a.feedback=null;if(++a.i>=a.questions.length)finishAsk(a)}
  return ok
 })
 function finishAsk(a){
  const right=a.results.filter(r=>r.ok).length,total=a.partial?a.results.length:a.questions.length
  a.result={right,total,ratio:right/Math.max(1,total)};a.done=true
 }
 g.handle('term',({line})=>{
  const t=top();if(t?.kind!=='terminal')return
  t.lines.push('> '+line)
  const r=T.run(line),cmd=line.trim().split(/\s+/)[0]
  if(cmd==='open')coach('open','Read the evidence, then name it: tap a tag, or type tag <id> <name>. Typing it from memory counts for more.')
  if(cmd==='tag'||cmd==='pick')coach('tag','Now act: tap a response, or type respond <id> <n>.')
  if(Array.isArray(r))t.lines.push(...r)
  else if(r?.clear)t.lines.length=0
  else if(r?.exit)pop()
  else if(r?.ask?.kind==='tag')ui.ask({title:'Tag alert '+r.ask.alert,pause:false,questions:[{kind:'tag',alert:r.ask.alert,mode:'choice',prompt:N.tagKind(r.ask.alert)==='event'?'What is this attack or event?':'Which practice does this fall under?',options:r.ask.options,answer:label(reg.get('card',s.shift.alerts[r.ask.alert].card).concept)}],pass:1})
  else if(r?.ask?.kind==='control')t.lines.push(buy('control:'+r.ask.control)==='asking'?'Configuring…':'Cannot deploy.')
  return r
 })
 // close on an ask leaves it: study keeps what was answered, a quest step or
 // exam is simply not attempted (no score, no retry wait), answers already
 // given stay graded.
 g.handle('close',()=>{
  const a=top();if(!a)return
  if(a.kind!=='ask')return pop()
  if(a.done)return pop()
  if(a.partial&&a.results.length){finishAsk(a);return pop()}
  g.stack.pop();g.emit('askLeft',{quest:a.quest||null,exam:a.exam,study:a.partial,kind:a.questions[a.i]?.kind,answered:a.results.length});g.emit('activity',{kind:top()?.kind||null})
 })
 g.handle('buy',({id})=>buy(id))
 g.handle('travel',({zone})=>{
  if(!reg.get('place',zone)||s.money<reg.rule('travelCost'))return false
  if(top()?.kind==='travel')pop()
  const min=TR.ride(zone)
  if(!s.shift&&s.clock.min>=reg.rule('shiftStart'))startShift()
  return min
 })
 g.handle('sleep',()=>sleep())
 g.handle('clockIn',()=>{
  if(s.shift||s.clock.min>=reg.rule('shiftStart'))return false
  if(g.calendar().off){g.emit('nightOff',{day:s.day,asked:true});return false}
  startShift();return true})

 // --- read side --------------------------------------------------------------
 g.view=()=>{
  const p=g.ent('player'),z=p.pos.z
  return {zone:reg.get('zone',z),player:{id:'player',...p},
   ents:Object.entries(s.e).filter(([,e])=>e.pos?.z===z).map(([id,e])=>{const d=e.use?.kind==='machine'&&entDef(e.use.ref);return {id,...e,active:d?.camp?F.live(d.camp):undefined}}),
   clock:s.clock.min,night:s.night,act:s.act,money:s.money,rep:s.rep,trust:s.trust,focus:s.shift?.focus??null,
   shift:s.shift?{t:s.shift.t,open:N.list().length}:null,
   activity:top()||null,tracker:[...Q.tracker(),...F.tracker()],ride:s.ride||null,rides:Object.entries(reg.rule('vehicles')).filter(([,v])=>s.owned.includes(v.item)).map(([k])=>k),
   parked:Object.entries(reg.rule('vehicles')).filter(([m,v])=>s.owned.includes(v.item)&&s.ride!==m&&!W.carried(m)).map(([mode])=>({mode,...W.vehicleAt(mode)})).filter(p=>p.z===z),
   home:g.home(),owned:s.owned,tv:program(),cal:g.calendar(),weather:g.weather.now(),seat:g.ent('player').sit?null:W.seatNear()?.kind||null,sitting:!!g.ent('player').sit,events:EV.today(),mesh:MS.view(),nearest:W.nearest(z,p.pos.x,p.pos.y),ending:s.flags.ending||null,access:need=>W.access(need)}
 }
 // citizens and waiting people are rebuilt from the seed and clock, so they are not saved
 g.save=()=>{const e={};for(const id in s.e)if(!/^(cit|fx|veh|car|ev):/.test(id)){const o=s.e[id];if(o.act||o.say||o.yaw!=null){const {act,say,think,yaw,...rest}=o;e[id]=rest}else e[id]=o}return JSON.stringify({...s,e})}
 Object.assign(g,{ui,world:W,net:N,term:T,quests:Q,people:P,mastery:o=>mastery(g,o)})
 debug(g,{N,Q,sync,people:P,W,T})
 for(const t of ['flag','questDone'])g.on(t,()=>sync(g))
 Q.syncAct()
 g.flush()
 return g
}

function fresh(seed,reg){
 const start=reg.rule('start')
 return {v:SAVE_VERSION,seed,nextId:0,e:{player:{pos:{...start,x:start.x+.5,y:start.y+.5},body:{r:.3},name:'You',look:'player'}},
  clock:{min:reg.rule('dayStart')},day:0,night:1,act:0,money:0,rep:0,trust:Object.fromEntries(reg.all('client').map(c=>[c.id,70])),
  seen:{},quests:{},flags:{},camp:{},visits:{},notes:{},coach:{},keys:{},traced:{},seized:{},buffs:{},parked:{},lives:{},events:{},mesh:{nodes:{},log:[]},controls:[],owned:[],ride:null,exams:[],examTries:{},history:[],shift:null,settings:{}}
}
export function load(text){
 const s=typeof text==='string'?JSON.parse(text):text
 if(s?.v!==SAVE_VERSION||typeof s.seed!=='number'||!s.e?.player)throw Error('Not a Night Shift v3 save')
 return s
}
// Content entities: spawned from zone/npc defs by stable id, removed if their def is gone.
// Content entities: spawned from zone/npc defs by stable id, removed if their
// def is gone. `requires` {flags,quests} hides an entity until it holds (a
// camera installed after the lobby audit). NPC `moves` [{flags,zone,x,y}]
// relocate them as the story goes on (the last satisfied entry wins).
export const holds=(s,r)=>!r||((r.flags||[]).every(f=>s.flags[f])&&(r.quests||[]).every(q=>s.quests[q]?.done))
function sync(g){
 const want={},s=g.s
 for(const z of g.reg.all('zone'))for(const e of z.ents||[])if(holds(s,e.requires))want['use:'+e.id]={pos:{z:z.id,x:e.x+.5,y:e.y+.5},use:{kind:e.kind,ref:e.id,...(e.shop?{shop:e.shop}:{})},name:e.name,look:e.look||e.kind}
 for(const n of g.reg.all('npc')){
  const at=[n,...(n.moves||[]).filter(m=>holds(s,m))].at(-1)
  want['npc:'+n.id]={pos:{z:at.zone,x:at.x+.5,y:at.y+.5},npc:n.id,use:{kind:'talk',ref:n.id},name:n.name,look:n.look||n.id}
 }
 for(const id in s.e)if((id.startsWith('use:')||id.startsWith('npc:'))&&!want[id])delete s.e[id]
 for(const [id,e] of Object.entries(want))s.e[id]=e
}

// Study progress from the archived main-branch game (lantern.v2): seen is
// keyed by legacy card index, which is the order of content/cards.js.
export function importLegacy(g,old){
 const cards=g.reg.all('card')
 let n=0
 for(const [i,r] of Object.entries(old?.seen||{})){const c=cards[+i];if(!c||!r?.last)continue;g.s.seen[c.id]={S:Math.max(.1,r.interval||1),D:5,last:r.last,due:r.due||r.last,reps:r.count||1,lapses:0};n++}
 return n
}
export {hash}
