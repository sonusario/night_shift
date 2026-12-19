// A headless player that drives the game only through commands, the way the
// front end does. Used by tests and tools to prove the game can be finished.
import {label} from '../sim/net.js'

// untilNextNight: return at the first quiet moment after a shift ends (for save/load tests).
export function bot(g,{untilNextNight=false,acc=1,rand=Math.random,sideQuests=true,dt=.5,maxSteps=4e5,onNight=null}={}){
 let steps=0,lastNight=g.s.night
 const tick=()=>{g.step(dt);steps++;if(steps>maxSteps)throw Error('bot ran out of steps at night '+g.s.night+' quest '+JSON.stringify(g.quests.tracker()[0]))}
 const right=()=>rand()<acc
 const walkTo=(id,signed=false)=>{
  const e=g.ent(id),near=()=>{const p=g.ent('player');return p.pos.z===e.pos.z&&Math.hypot(p.pos.x-e.pos.x,p.pos.y-e.pos.y)<1.5}
  let ok=g.do({t:'walkTo',z:e.pos.z,x:e.pos.x,y:e.pos.y})
  for(let i=0;ok&&i<4000;i++){if(near()||g.stack.length)return;const p=g.ent('player');if(!p.goal&&!p.path?.length){ok=false;break}tick()}
  if(near())return
  // a staff door on the way: sign the visitor log in that building, then try again
  const log=!signed&&Object.keys(g.s.e).find(k=>g.s.e[k].use?.kind==='visitor'&&g.s.e[k].pos.z===e.pos.z)
  if(!log)throw Error('no route to '+id+' from '+JSON.stringify(g.ent('player').pos))
  walkTo(log,true);g.do({t:'use',id:log});while(g.stack.length)activity(g.stack.at(-1))
  return walkTo(id,true)
 }
 const goZone=z=>{const t=g.world.zone(z).portals[0];g.do({t:'walkTo',z,x:t.x+.5,y:t.y-1.5});for(let i=0;i<4000&&g.ent('player').pos.z!==z;i++)tick()}
 function activity(a){
  if(a.kind==='dialog'||a.kind==='report'||a.kind==='notice')return g.do({t:'next'})
  if(a.kind==='shop'||a.kind==='travel')return g.do({t:'close'})
  if(a.kind==='ask'){
   if(a.done||a.feedback)return g.do({t:'next'})
   const q=a.questions[a.i],ok=right()
   const wrong=q.mode==='select'?[]:q.options?.find(o=>o!==q.answer)??'no idea'
   return g.do({t:'answer',value:ok?q.answer:wrong})
  }
  if(a.kind==='terminal')return work(a)
 }
 // Night work at the terminal: tag typed, respond with the fix, do duties.
 function work(t){
  if(!g.s.shift){g.do({t:'term',line:'exit'});return}
  const open=g.net.list()
  for(const a of open){
   if(a.type==='duty'){
    const bad=a.items.map((it,i)=>it.bad&&right()?i+1:0).filter(Boolean)
    if(bad.length)g.do({t:'term',line:`flag ${a.id} ${bad.join(' ')}`})
    g.do({t:'term',line:'submit '+a.id});continue
   }
   if(a.tag===null){const c=g.reg.get('card',a.card);g.do({t:'term',line:`tag ${a.id} ${right()?label(c.concept):'zzz'}`})}
   const fix=a.responses.findIndex(r=>r[0]==='fix')+1,pick=right()?fix:(fix%3)+1
   g.do({t:'term',line:`respond ${a.id} ${pick}`})
  }
  tick()
 }
 function day(){
  const tr=g.quests.tracker(),main=tr.find(q=>q.line==='main')
  if(!main)return false
  let q=main
  if(main.do==='shift'||main.blocked){
   const side=sideQuests&&tr.find(x=>x.line!=='main')
   if(side)q=side
   else{walkTo('use:console');g.do({t:'clockIn'});if(!g.s.shift)g.do({t:'sleep'});g.do({t:'use',id:'use:console'});return true}
  }
  const w=g.quests.where(q.quest)
  if(!w)throw Error('no target for '+q.quest)
  if(w.ent){walkTo(w.ent);if(!g.stack.length)g.do({t:'use',id:w.ent})}
  else goZone(w.zone)
  return true
 }
 for(;;){
  if(g.s.night!==lastNight&&!g.stack.length){if(untilNextNight)return {steps,nights:g.s.night};lastNight=g.s.night;onNight?.(g)}
  if(g.s.flags.ending)return {steps,nights:g.s.night}
  const a=g.stack.at(-1)
  if(a){activity(a);continue}
  if(g.s.shift){walkTo('use:console');if(!g.stack.length)g.do({t:'use',id:'use:console'});continue}
  if(!day())tick()
 }
}
