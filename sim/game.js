// Composition root. createGame() is the whole back end: the front end sends
// commands (g.do) every frame, calls g.step(dt), reads g.view() and drains
// g.drain() events for sound, effects and story beats.
//
// Activities (g.stack, top = what has input) are plain data the front end
// renders: dialog · ask · terminal · report · shop · travel · notice.
// Clock: day minutes run at dayMinPerSec; 22:00 starts the shift wherever the
// player is (be at the console); the shift ends at 06:00.
import {engine,hash} from './core.js'
import {registry} from './registry.js'
import {world} from './world.js'
import {net} from './net.js'
import {terminal,label} from './term.js'
import {quests} from './quests.js'
import {grade,question,pickCards,review,mastery,correct} from './learn.js'

export const SAVE_VERSION=3

export function createGame({packs,save=null,seed=(Math.random()*2**32)>>>0,now=()=>Date.now()}={}){
 const reg=registry();for(const p of packs)p(reg);reg.freeze()
 const s=save?load(save):fresh(seed,reg)
 // JSON encodes the disabled duty timer (Infinity) as null.
 if(s.shift?.dutyAt===null)s.shift.dutyAt=Infinity
 const g=engine(s);g.reg=reg;g.now=now;g.stack=[]
 const top=()=>g.stack.at(-1)
 g.paused=()=>g.stack.some(a=>a.pause)
 sync(g)
 const W=world(g),N=net(g),T=terminal(g,N)
 const push=a=>{g.stack.push(a);g.emit('activity',{kind:a.kind});return a}
 const pop=()=>{const a=g.stack.pop();a?.onDone?.(a.result);g.emit('activity',{kind:top()?.kind||null})}

 // --- activities -----------------------------------------------------------
 const ui={
  dialog({who,lines,choices,onDone,quest}){push({kind:'dialog',pause:true,who,name:reg.get('npc',who)?.name||who,lines,i:0,choices,quest,onDone})},
  ask({title,who,questions,pass=.67,exam=false,quest,onDone,pause=true}){push({kind:'ask',pause,title,who,questions,i:0,results:[],feedback:null,pass,exam,quest,done:false,onDone})},
  notice(text){push({kind:'notice',pause:true,text})}
 }
 const Q=quests(g,ui)
 function openTerminal(){return top()?.kind==='terminal'?top():push({kind:'terminal',pause:false,lines:['Lantern SOC · type help'],input:''})}
 const termOut=lines=>{const t=g.stack.find(a=>a.kind==='terminal');if(t){t.lines.push(...lines);if(t.lines.length>400)t.lines.splice(0,t.lines.length-400)}}

 // --- clock ----------------------------------------------------------------
 g.system('clock',dt=>{
  if(g.paused())return
  if(s.shift){s.clock.min=reg.rule('shiftStart')+s.shift.t;return}
  const before=s.clock.min;s.clock.min+=dt*reg.rule('dayMinPerSec')
  if(before<reg.rule('shiftStart')&&s.clock.min>=reg.rule('shiftStart'))startShift()
 },0)
 function startShift(){s.clock.min=reg.rule('shiftStart');N.start()}
 g.on('shiftEnd',sum=>{
  s.clock.min=6*60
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
  else if(kind==='shop')push({kind:'shop',pause:true,ref:ev.ref,items:shopItems(ev.ref)})
  else if(kind==='bed')sleep()
  else if(kind==='travel')push({kind:'travel',pause:true,zones:reg.all('zone').filter(z=>z.id!=='city').map(z=>({id:z.id,name:z.name}))})
 })
 g.on('idleTalk',ev=>{const n=reg.get('npc',ev.npc);ui.dialog({who:ev.npc,lines:n.idle||[`${n.name} is busy.`]})})
 function study(){
  const ids=pickCards(g,{objs:reg.all('objective').map(o=>o.id),n:reg.rule('studyN'),key:'study'+s.night+':'+(s.studied=(s.studied||0)+1)})
  ui.ask({title:'Study',questions:ids.map(id=>question(g,id)),pass:0,onDone:r=>g.emit('studied',r)})
 }
 function sleep(){
  if(s.shift)return ui.notice('You are on shift.')
  // before the shift: skip to 22:00 and the shift starts; after: skip to morning
  if(s.clock.min>=reg.rule('dayStart')&&s.clock.min<reg.rule('shiftStart'))startShift()
  else s.clock.min=reg.rule('dayStart')
  g.emit('slept',{})
 }
 const shopItems=ref=>ref==='controls'
  ?reg.all('control').map(c=>({id:'control:'+c.id,name:c.name,price:c.cost*reg.rule('controlPrice'),owned:s.controls.includes(c.id),note:c.effect,card:reg.cardsBy.concept[c.tag]}))
  :reg.all('item').map(i=>({id:'item:'+i.id,name:i.name,price:i.price,owned:s.owned.includes(i.id),note:i.note,needs:i.needs||[],card:reg.cardsBy.concept[i.card]}))
 function buy(id){
  const [type,key]=id.split(':'),list=type==='control'?s.controls:s.owned,def=reg.get(type,key)
  const price=type==='control'?def.cost*reg.rule('controlPrice'):def.price,card=reg.cardsBy.concept[type==='control'?def.tag:def.card]
  if(list.includes(key))return 'owned'
  if((def.needs||[]).some(n=>!s.owned.includes(n)))return 'needs'
  if(s.money<price)return 'money'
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
  const right=a.results.filter(r=>r.ok).length
  a.result={right,total:a.questions.length,ratio:right/a.questions.length};a.done=true
 }
 g.handle('term',({line})=>{
  const t=top();if(t?.kind!=='terminal')return
  t.lines.push('> '+line)
  const r=T.run(line)
  if(Array.isArray(r))t.lines.push(...r)
  else if(r?.clear)t.lines.length=0
  else if(r?.exit)pop()
  else if(r?.ask?.kind==='tag')ui.ask({title:'Tag alert '+r.ask.alert,pause:false,questions:[{kind:'tag',alert:r.ask.alert,mode:'choice',prompt:'What is it?',options:r.ask.options,answer:label(reg.get('card',s.shift.alerts[r.ask.alert].card).concept)}],pass:1})
  else if(r?.ask?.kind==='control')t.lines.push(buy('control:'+r.ask.control)==='asking'?'Configuring…':'Cannot deploy.')
  return r
 })
 g.handle('close',()=>{const a=top();if(a&&a.kind!=='ask')pop()})
 g.handle('buy',({id})=>buy(id))
 g.handle('travel',({zone})=>{
  if(top()?.kind==='travel')pop()
  const z=reg.get('zone',zone),cost=reg.rule('travelCost');if(!z||zone==='city'||s.money<cost)return false
  s.money-=cost
  if(!s.shift){
   s.clock.min+=reg.rule('travelMinutes')
   if(s.clock.min>=reg.rule('shiftStart'))startShift()
  }
  const p=g.ent('player'),door=W.zone(zone).portals[0];p.pos={z:zone,x:door?door.x+.5:2.5,y:door?door.y-1.5:2.5};delete p.path;delete p.goal
  g.emit('entered',{id:'player',zone,from:'travel'});return true
 })
 g.handle('sleep',()=>sleep())
 g.handle('clockIn',()=>{if(!s.shift&&s.clock.min<reg.rule('shiftStart')){startShift();return true}return false})

 // --- read side --------------------------------------------------------------
 g.view=()=>{
  const p=g.ent('player'),z=p.pos.z
  return {zone:reg.get('zone',z),player:{id:'player',...p},
   ents:Object.entries(s.e).filter(([,e])=>e.pos?.z===z).map(([id,e])=>({id,...e})),
   clock:s.clock.min,night:s.night,act:s.act,money:s.money,rep:s.rep,trust:s.trust,focus:s.shift?.focus??null,
   shift:s.shift?{t:s.shift.t,open:N.list().length}:null,
   activity:top()||null,tracker:Q.tracker(),nearest:W.nearest(z,p.pos.x,p.pos.y),ending:s.flags.ending||null}
 }
 g.save=()=>JSON.stringify(s)
 Object.assign(g,{world:W,net:N,term:T,quests:Q,mastery:o=>mastery(g,o)})
 Q.syncAct()
 g.flush()
 return g
}

function fresh(seed,reg){
 const start=reg.rule('start')
 return {v:SAVE_VERSION,seed,nextId:0,e:{player:{pos:{...start,x:start.x+.5,y:start.y+.5},body:{r:.3},name:'You',look:'player'}},
  clock:{min:reg.rule('dayStart')},night:1,act:0,money:0,rep:0,trust:Object.fromEntries(reg.all('client').map(c=>[c.id,70])),
  seen:{},quests:{},flags:{},camp:{},controls:[],owned:[],exams:[],examTries:{},history:[],shift:null,settings:{}}
}
export function load(text){
 const s=typeof text==='string'?JSON.parse(text):text
 if(s?.v!==SAVE_VERSION||typeof s.seed!=='number'||!s.e?.player)throw Error('Not a Night Shift v3 save')
 return s
}
// Content entities: spawned from zone/npc defs by stable id, removed if their def is gone.
function sync(g){
 const want={}
 for(const z of g.reg.all('zone'))for(const e of z.ents||[])want['use:'+e.id]={pos:{z:z.id,x:e.x+.5,y:e.y+.5},use:{kind:e.kind,ref:e.id},name:e.name,look:e.look||e.kind}
 for(const n of g.reg.all('npc'))want['npc:'+n.id]={pos:{z:n.zone,x:n.x+.5,y:n.y+.5},npc:n.id,use:{kind:'talk',ref:n.id},name:n.name,look:n.look||n.id}
 for(const id in g.s.e)if((id.startsWith('use:')||id.startsWith('npc:'))&&!want[id])delete g.s.e[id]
 for(const [id,e] of Object.entries(want))g.s.e[id]={...e,...(g.s.e[id]?{pos:g.s.e[id].pos}:{})}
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
