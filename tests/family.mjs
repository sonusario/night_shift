// Plan 5E: help at home after a scam.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {quests,emptyFamily,questDue,questText,optionsFor,finishQuest,validFamily,castFor,REWARD,FIRST_NIGHT,EVERY} from '../family.js'
import {validSave2} from '../model.js'
import {update} from '../shift.js'
import {game,world,text,tick,press,pointer,send,canvas,storage} from './canvas.mjs'

const {cards,objectives}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))
const cardOf=n=>cards.find(c=>c[1]===n)
for(const q of quests){
 assert(objectives[q.objective],q.id+' names an objective')
 assert(q.steps.some(st=>cardOf(st.card)?.[0]===q.objective),q.id+' teaches its objective')
 assert(q.steps.length===3)
 for(const st of q.steps){assert(cardOf(st.card),st.card);assert.equal(new Set(st.options).size,3);assert(st.why&&st.ask)}
 for(const t of [q.story,q.title,...q.steps.flatMap(st=>[st.ask,st.why,...st.options])])assert(!/\b(she|he|her|his|him)\b/i.test(t),q.id+' uses a gendered pronoun: '+t)
}
// The 5B generator: names vary with the save's seed, the right answers don't.
{
 const names=new Set()
 for(let seed=1;seed<=200;seed++){
  const f=emptyFamily(seed*7919)
  assert(validFamily(f))
  quests.forEach((q,qi)=>{
   const {who,story}=questText(q,f);names.add(who.name)
   assert(!story.includes('{'));assert.equal(who.role,['grandmother','brother','partner','father'][q.who])
   q.steps.forEach((st,si)=>{const o=optionsFor(f,qi,si);assert.equal(o.filter(([,r])=>r).length,1);assert.equal(o.find(([,r])=>r)[0],st.options[0])})
  })
 }
 assert(names.size>50,'family names vary: '+names.size)
 // The right option isn't always in the same place.
 const spots=new Set();for(let seed=1;seed<=50;seed++)spots.add(optionsFor(emptyFamily(seed),0,0).findIndex(([,r])=>r))
 assert.equal(spots.size,3)
}
// Schedule: first quest on night 3, then every 3 nights; a wrong one gets one retry.
{
 let f=emptyFamily(5)
 assert.equal(questDue(f,1),null);assert.equal(questDue(f,2),null);assert.equal(questDue(f,4),null)
 const seen=[]
 for(let night=FIRST_NIGHT;night<40;night+=EVERY){
  const id=questDue(f,night);if(!id)break
  seen.push(id)
  f=finishQuest(f,id,id==='smish'?[false,false,true]:[true,true,id!=='takeover']).family
 }
 assert.deepEqual(seen,['giftcard','takeover','smish','popup','smish'])
 assert.equal(f.done.giftcard,'right');assert.equal(f.done.takeover,'partial');assert.equal(f.done.smish,'wrong')
 assert.equal(f.savings,REWARD.right*2+REWARD.partial)
 assert.equal(questDue(f,FIRST_NIGHT+EVERY*9),null,'one retry only')
 assert(validFamily(f))
 assert(!validFamily({...f,done:{nope:'right'}}))
 assert(!validFamily({...f,savings:-5}))
}

// Through the game: night 3 ends, the report says someone needs help, the
// briefing opens the conversation, and the save keeps the result.
const tap=prefix=>{
 const label=[...text.keys()].find(t=>t.startsWith(prefix))
 assert(label,'Missing '+prefix)
 let [x,y]=text.get(label)
 if(y<115||y>innerHeight-65){send(canvas,'wheel',{clientX:x,clientY:innerHeight/2,deltaY:y-innerHeight/2});tick(2);[x,y]=text.get(label)}
 pointer('down',x+3,y+3,'touch');pointer('up',x+3,y+3,'touch');tick(2)
}
const key=k=>{press(k);tick(2)}
game.s.night=3
key('3');tick(120);key('Enter')
assert.equal(game.mode,'shift')
key('Escape');tap('End the shift now')
assert.equal(game.s.family.pending,'giftcard')
assert([...text.keys()].some(t=>t.startsWith('Message from home')))
key('Enter')
const saved=JSON.parse(storage.get('lantern.v2'))
assert.equal(saved.family.pending,'giftcard','the pending message is saved')
world.walk(0);tick(240)
const who=questText(quests[0],game.s.family).who.name.split(' ')[0]
tap('Reply to '+who)
assert.equal(game.modals.at(-1).title,'Message from '+who)
key('Enter')
const reviews=game.s.reviews,paid=game.s.family.savings
for(let si=0;si<3;si++){
 const right=optionsFor(game.s.family,0,si).findIndex(([,r])=>r)
 key(String(right+1))
 key('Enter')
}
assert.equal(game.s.family.done.giftcard,'right')
assert.equal(game.s.family.pending,null)
assert.equal(game.s.family.savings,paid+REWARD.right)
assert.equal(game.s.reviews,reviews+3,'each step grades its card')
const stored=JSON.parse(storage.get('lantern.v2'))
assert(validSave2(stored,cards.length)&&stored.family.savings===paid+REWARD.right,'the reward is in the save')
console.log('PASS 5E home: four quests teach named objectives, names vary by seed with the same answers, schedule and one retry, report, briefing, grading and savings in the save')
