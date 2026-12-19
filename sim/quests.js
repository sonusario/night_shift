// Quest engine. Quests are data (content/story.js); steps are generic.
// Main line: one at a time, in registry line order. Side lines: any open
// quest whose `requires` hold. Every quest's progress is s.quests[id].
//
// Step kinds (policy may add more through registry kind 'step'):
//  talk {npc}            use that NPC          · go {zone}     enter the zone
//  ask {links,objs,n,pass} answer n cards       · case {case}   solve a PBQ
//  exam {exam}           sit an exam           · shift {}      finish a night shift
//  flag {flag}           wait for a flag       · use {ent}     use an entity
//  grant {flags}         set flags right away (a badge handed over mid-quest)
// repeat:true reopens a finished quest at dawn (daily client requests).
// ask/case/exam start right after the step before them, or when the player
// uses the step's `at` entity (default: the quest giver).
import {pickCards,question,caseQuestion,examQuestions,scaled} from './learn.js'

export function quests(g,ui){
 const {reg}=g,st=id=>g.s.quests[id]??={step:0,done:false,tries:0}
 const main=()=>reg.line('quest','main')
 const met=q=>{
  const r=q.requires||{}
  if(q.line==='main'){const l=main(),i=l.indexOf(q.id);if(i>0&&!g.s.quests[l[i-1]]?.done)return false}
  return (r.quests||[]).every(id=>g.s.quests[id]?.done)&&(r.flags||[]).every(f=>g.s.flags[f])&&g.s.night>=(r.night||0)&&(r.act==null||g.s.act>=r.act)
 }
 const open=()=>reg.all('quest').filter(q=>!g.s.quests[q.id]?.done&&met(q))
 const cur=q=>q.steps[st(q.id).step]
 const giver=q=>q.giver
 const at=(q,s)=>s.at||s.npc||giver(q)

 function syncAct(){
  const next=main().map(id=>reg.get('quest',id)).find(q=>!g.s.quests[q.id]?.done)
  const a=next?next.act:g.s.act
  if(a!==g.s.act){g.s.act=a;g.emit('act',{act:a})}
 }
 function advance(q){
  const p=st(q.id);p.step++;p.tries=0
  g.emit('step',{quest:q.id,step:p.step})
  if(p.step>=q.steps.length){
   p.done=true;const r=q.reward||{}
   g.s.money+=r.money||0;g.s.rep+=r.rep||0
   for(const [c,n] of Object.entries(r.trust||{}))g.s.trust[c]=Math.min(100,(g.s.trust[c]||0)+n)
   for(const f of r.flags||[])setFlag(f)
   g.emit('questDone',{quest:q.id});syncAct();return
  }
  const s=cur(q)
  if(s.do==='go'&&g.ent('player').pos.z===s.zone)return advance(q)
  if(s.do==='flag'&&g.s.flags[s.flag])return advance(q)
  if(s.do==='grant'){for(const f of s.flags)setFlag(f);return advance(q)}
  if(['ask','case','exam'].includes(s.do)&&!s.at)begin(q,s)
 }
 function begin(q,s){
  const done=ok=>{if(ok)advance(q);else{st(q.id).tries++;g.emit('stepFailed',{quest:q.id,step:st(q.id).step})}}
  if(s.do==='ask'){
   const ids=pickCards(g,{links:s.links||[q.id],objs:s.objs||q.objs||[],n:s.n||3,fresh:s.fresh||0,key:q.id+':'+st(q.id).tries,avoid:q.title+' '+(s.framing||'')})
   ui.ask({title:q.title,who:s.who||giver(q),questions:ids.map(id=>question(g,id,'auto',s.framing||'')),pass:s.pass??.67,quest:q.id,onDone:r=>done(r.ratio>=(s.pass??.67))})
  }else if(s.do==='case')ui.ask({title:q.title,who:s.who||giver(q),questions:[caseQuestion(g,s.case)],pass:1,quest:q.id,onDone:r=>done(r.ratio>=1)})
  else if(s.do==='exam'){
   const e=reg.get('exam',s.exam)
   if(blocked(s))return ui.notice(`You can retake the ${e.name||e.id} after tonight's shift. Study at a desk until then.`)
   g.s.examTries[e.id]=(g.s.examTries[e.id]||0)+1
   ui.ask({title:e.name||e.id,exam:true,questions:examQuestions(g,e),quest:q.id,onDone:r=>{const score=scaled(r.right,r.total);g.s.exams.push({id:e.id,score,right:r.right,total:r.total,night:g.s.night});g.emit('examDone',{exam:e.id,score,pass:score>=e.pass});done(score>=e.pass)}})
  }
 }
 // a failed exam can be retaken on a later night (policy: examRetryNights)
 const blocked=s=>s.do==='exam'&&g.s.exams.some(x=>x.id===s.exam&&g.s.night-x.night<reg.rule('examRetryNights'))
 function setFlag(f){if(g.s.flags[f])return;g.s.flags[f]=true;g.emit('flag',{flag:f})}

 g.on('use',ev=>{
  let handled=false,wait=null
  for(const q of open().sort((a,b)=>(b.id===ev.quest)-(a.id===ev.quest))){
   const s=cur(q)
   if(s.do==='talk'&&ev.ref===s.npc){handled=true;ui.dialog({who:s.npc,lines:s.say||q.text?.[st(q.id).step]||[q.summary||q.title],quest:q.id,onDone:()=>advance(q)});break}
   if(s.do==='use'&&ev.id===s.ent){handled=true;advance(q);break}
   if(['ask','case','exam'].includes(s.do)&&(ev.ref===at(q,s)||ev.id===at(q,s))){if(blocked(s)){wait=wait||[q,s];continue}handled=true;begin(q,s);break}
  }
  // a blocked exam only speaks up when nothing else here needs this person
  if(!handled&&wait){handled=true;begin(...wait)}
  if(!handled&&ev.kind==='talk')g.emit('idleTalk',{npc:ev.ref})
 })
 g.on('entered',ev=>{if(ev.id!=='player')return;for(const q of open()){const s=cur(q);if(s.do==='go'&&s.zone===ev.zone)advance(q)}})
 // repeat:true quests (daily requests) reopen each morning
 g.on('shiftEnd',()=>{for(const q of reg.all('quest'))if(q.repeat&&g.s.quests[q.id])g.s.quests[q.id]={step:0,done:false,tries:0}})
 g.on('shiftEnd',()=>{for(const q of open()){const s=cur(q);if(s.do==='shift'&&(!s.beat||g.s.flags['beat:'+s.beat]))advance(q)}})
 g.on('flag',ev=>{for(const q of open()){const s=cur(q);if(s.do==='flag'&&s.flag===ev.flag)advance(q)}})
 g.on('beat',()=>{for(const q of open()){const s=cur(q);if(s.do==='shift'&&s.beat&&g.s.flags['beat:'+s.beat]&&!g.s.shift)advance(q)}})

 return {open,cur,setFlag,syncAct,
  // What the HUD shows: the next thing to do for each open quest, main first.
  tracker:()=>open().sort((a,b)=>(b.line==='main')-(a.line==='main')).map(q=>{const s=cur(q);return {quest:q.id,title:q.title,line:q.line,step:st(q.id).step,of:q.steps.length,do:s.do,target:s.npc||s.zone||s.at||s.ent||giver(q),where:(t=>reg.get('npc',t)?.name||reg.get('zone',t)?.name||t)(s.npc||s.zone||s.at||giver(q)),hint:s.hint||null,tries:st(q.id).tries,blocked:blocked(s)}}),
  // Where the player should go for a quest's current step (zone + entity), for markers and routing.
  where(qid){const q=reg.get('quest',qid),s=cur(q),id=s.do==='go'?null:s.do==='talk'?'npc:'+s.npc:s.do==='use'?s.ent:'npc:'+at(q,s);if(s.do==='go')return {zone:s.zone};if(s.do==='shift')return {ent:'use:console'};if(s.do==='flag')return null;const e=g.ent(id);return e?{zone:e.pos.z,ent:id}:null}
 }
}
