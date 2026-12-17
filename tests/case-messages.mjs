import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cases} from '../cases.js'
import {frameCase} from '../framing.js'
import {clients} from '../threats.js'
import {createShift,update,casePrompt,replyToCase,submitCase,grades,CASE_LIMIT} from '../shift.js'
import {game,storage,text,tick,press,resize,send,canvas,pointer} from './canvas.mjs'

const {cards,scenes}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))
function spawn(story,seen={}){
 const caseRow={id:scenes[story].id,row:cases[story],client:story%5}
 const sh=createShift({story,caseRow,cards,seen,night:story+1,seed:200})
 while(sh.t<60)update(sh,.25)
 return [sh,sh.queue.find(a=>a.type==='case')]
}
for(const [story,scene] of scenes.entries()){
 const [sh,a]=spawn(story)
 const [skip]=spawn(story)
 const before=JSON.stringify([sh.stats.asked,sh.rep,sh.trust,sh.t,a.picked,sh.focus])
 const used=new Set()
 assert(a.prompts.length,scene.id+' needs a linked card')
 for(let p;(p=casePrompt(sh,a));){
  assert.equal(casePrompt(sh,a),p)
  assert(!used.has(p.card)&&!sh.asked[p.card])
  assert(!sh.queue.some(other=>other.card===p.card))
  const card=cards[p.card]
  assert(card[2].includes(scene.id))
  const {lead,ask}=frameCase(card,clients[a.client],scene.id)
  assert(lead&&ask&&ask!==lead)
  if(story!==2)assert(lead.includes(clients[a.client].short))
  assert.equal(p.choices.filter(x=>x===card[4]).length,1)
  const ok=used.size!==0
  const pick=p.choices.find(x=>(x===card[4])===ok)
  assert.equal(replyToCase(sh,a,p,pick),ok)
  assert.equal(replyToCase(sh,a,p,pick),null,'no double reply')
  assert.equal(sh.asked[p.card].right,ok)
  used.add(p.card)
 }
 assert.equal(used.size,sh.stats.caseReplies)
 assert.equal(grades(sh).length,used.size)
 assert(used.size<=CASE_LIMIT)
 if(used.size)assert.equal(sh.stats.caseCorrect,used.size-1)
 assert.equal(before,JSON.stringify([sh.stats.asked,sh.rep,sh.trust,sh.t,a.picked,sh.focus]))
 assert.equal(sh.r(),skip.r(),'opening messages cannot advance the simulation RNG')
 a.picked=cases[story][3].split(';')
 assert(submitCase(sh,a))
 assert.equal(casePrompt(sh,a),null)
}
for(const card of cards.filter(c=>c[2].includes('S03'))){
 const {lead,ask}=frameCase(card,clients[1],'S03')
 assert(lead.length>20&&ask!==card[3]&&(ask.includes('___')||ask.endsWith('?')))
}
const [old,done]=spawn(0,Object.fromEntries(cards.map((_,i)=>[i,{last:1}])))
assert.equal(casePrompt(old,done),null)
assert.equal(old.stats.caseReplies,0)

// S03, through the canvas. Opening the panel, reading and answering keep
// the queue frozen. Leaving early preserves the evidence and selection.
resize(390,844)
const key=k=>{press(k);tick(2)}
const tap=prefix=>{
 const label=[...text.keys()].find(t=>t.startsWith(prefix))
 assert(label,'Missing '+prefix)
 let [x,y]=text.get(label)
 if(y<115||y>innerHeight-65){
  send(canvas,'wheel',{clientX:x,clientY:innerHeight/2,deltaY:y-innerHeight/2});tick(2)
  ;[x,y]=text.get(label)
 }
 assert(y>66&&y<innerHeight-20,label+' offscreen')
 pointer('down',x+3,y+3,'touch');pointer('up',x+3,y+3,'touch');tick(2)
}
key('3');tick(120);key('Enter')
const sh=game.sh
while(sh.t<60)update(sh,.25)
tick();tap('Case · The USB')
const a=sh.queue.find(a=>a.type==='case'),clock=sh.t,save=storage.get('lantern.v2')
tap('Case messages')
const title=()=>game.modals.at(-1)?.title
assert.equal(title(),'Case messages')
const first=a.prompt
assert(first)
tick(40,250)
key('Escape');key('f')
assert.equal(a.prompt,first)
key(String(first.choices.indexOf(cards[first.card][4])+1))
assert.equal(sh.stats.caseCorrect,1)
key('Enter')
assert.notEqual(a.prompt,first)
const pad={index:0,id:'test',mapping:'standard',axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
const hit=i=>{pad.buttons[i].pressed=true;tick(3);pad.buttons[i].pressed=false;tick(2)}
tick()
hit(13);hit(13);hit(0)
assert.equal(sh.stats.caseReplies,2)
hit(1)
assert(!title()&&text.has('Drive to Copperline'))
assert.equal(sh.t,clock)
assert.equal(storage.get('lantern.v2'),save)
assert(!sh.caseDone&&sh.inv&&!sh.inv.graded)
key('Escape');tap('End the shift now')
assert([...text.keys()].some(k=>k.includes('Case messages ·')))
assert.equal(game.s.seen[first.card].count,1)
console.log('PASS 60 case links, isolated practice, skip, touch, keyboard, controller and dawn grading')
