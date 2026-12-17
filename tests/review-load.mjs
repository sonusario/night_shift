// Plan 2F: a large review backlog turns the night into a review shift and
// holds the story case. A follow-up is never held. Clearing the backlog
// brings the case back the next night.
import assert from 'node:assert/strict'
import {game,text,tick,press,storage,clickLabel} from './canvas.mjs'
import {reviewLoad,day,validSave2} from '../model.js'
import {createShift,update,answer} from '../shift.js'
import {readFileSync} from 'node:fs'
const {cards}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))

// The simulation: review shifts ask more and only from due cards first.
const count=review=>{const sh=createShift({night:6,cards,seed:7,review});while(!sh.done)update(sh,.25);return sh.stats.asked}
assert(count(true)>=1.8*count(false),'review shifts ask more questions')

tick()
const overdue=n=>{game.s.seen={};for(let i=0;i<n;i++)game.s.seen[i]={interval:1,due:Date.now()-4*864e5,last:Date.now()-6*864e5,count:1,grade:2}}
const shown=()=>[...text.keys()].join(' ')
const station=key=>{press(key);tick(120)}
const now=Date.now()
overdue(41)
game.s.seen[40].due=now-3*day+1
assert.deepEqual(reviewLoad(game.s,now),{late:40,limit:40,excess:0})
assert.equal(reviewLoad(game.s,now+1).excess,1)
assert(validSave2(game.s,cards.length))
for(const reviewLimit of [false,-1,'40',null,41])assert(!validSave2({...game.s,reviewLimit},cards.length))

// Regression: v28 asked about none of these 41 cards in 12 questions.
const seen=Object.fromEntries(cards.map((_,i)=>[i,{last:1,due:now-(i>=649?4:1)*day}]))
seen[689].due-=day
const mixed=createShift({night:12,cards,seen,review:true,seed:7,now})
const asked=[]
while(!mixed.done){
 update(mixed,.25)
 for(const a of [...mixed.queue])if(a.type==='ask'){
  asked.push(a.card)
  answer(mixed,a,cards[a.card][4])
 }
}
assert.equal(asked[0],689)
assert(asked.length>8&&asked.every(i=>i>=649))
assert.equal(new Set(asked).size,asked.length)
assert(mixed.campaigns.some(c=>c.hit),'unattended campaigns still progress')

// Direct clock-in can restore S03 without spending a night.
overdue(45)
game.s.seen[44].due-=day
station('1');assert.match(shown(),/Review shift · 45 cards at least 3 days late/)
press('Escape');station('3')
assert.match(shown(),/Review 5 cards to reach the limit of 40 and bring back S03/)
clickLabel('Drill 5 cards before clocking in')
const night=game.s.night
for(let i=0;i<5;i++){
 press(' ');tick();press('3');tick(2)
 if(!i)assert.equal(game.s.seen[44].count,2)
}
assert.equal(game.s.night,night);assert.equal(game.s.focusBonus,5)
assert.match(shown(),/Tonight’s case · S03 · 40 cards/)
press('Escape')

// The desk distinguishes all due cards from the smaller group that counts.
overdue(46)
game.s.seen[0].due=now-day
game.s.seen[45].due-=day
station('5')
assert.match(shown(),/46 due 45 cards at least 3 days late/)
clickLabel('Work due cards · oldest first')
press(' ');tick();press('3');tick(2);press('Escape');tick(2)
assert.equal(game.s.seen[45].count,2);assert.equal(game.s.seen[0].count,1)
for(const [from,to,excess] of [[40,20,24],[20,0,0],[0,80,0],[80,40,4]]){
 clickLabel('Review shifts · '+(from?'over '+from+' late cards':'off'))
 clickLabel(to?'Over '+to+' late cards':'Off')
 const saved=JSON.parse(storage.get('lantern.v2'))
 assert(validSave2(saved,cards.length));assert.equal(saved.reviewLimit,to)
 assert.equal(reviewLoad(saved).excess,excess)
 if(!to){
  press('Escape');station('3')
  assert.match(shown(),/Tonight’s case · S03/);assert(!text.has('Start review shift'))
  press('Escape');station('5')
 }
}
press('Escape');tick()

function play(){
 station('3');press('Enter');tick()
 const sh=game.sh
 while(!sh.done){
  update(sh,.25)
  for(const a of [...sh.queue])if(a.type==='ask')answer(sh,a,cards[a.card][4])
 }
 tick(2)
 if(sh.review){
  assert.equal(game.s.history.at(-1).review,true)
  assert.match(shown(),/Review shift · [0-9]+ cards at least 3 days late/)
  assert.match(shown(),/S03 is available again/)
 }
 while(game.modals.length){press('Enter');tick(2);if(game.modals.at(-1)?.title?.startsWith('How'))press('Escape')}
 return sh
}
game.s.followUp=null
const story=game.s.story
overdue(45)
let sh=play()
assert.equal(sh.caseRow,null,'case held');assert(sh.review)
assert.equal(game.s.story,story,'story does not advance on a review shift')
assert(reviewLoad(game.s).late<=40,'the shift itself brought the case back')
sh=play()
assert(sh.caseRow,'case returns once the pile is under the limit');assert(!sh.review)
// The case went unanswered, so it returns as a follow-up, which is never held.
assert(game.s.followUp,'missed case becomes a follow-up')
overdue(45)
sh=play()
assert(sh.caseRow&&sh.followUp,'follow-up is not held')
console.log('PASS 2F review load: limit, oldest first, desk, pre-shift catch-up, campaigns, report, return and follow-ups')
