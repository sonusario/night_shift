// Plan 2F: a large review backlog turns the night into a review shift and
// holds the story case. A follow-up is never held. Clearing the backlog
// brings the case back the next night.
import assert from 'node:assert/strict'
import {game,world,text,tick,press} from './canvas.mjs'
import {createShift,update} from '../shift.js'
import {readFileSync} from 'node:fs'
const {cards}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))

// The simulation: review shifts ask more and only from due cards first.
const count=review=>{const sh=createShift({night:6,cards,seed:7,review});while(!sh.done)update(sh,.25);return sh.stats.asked}
assert(count(true)>=1.8*count(false),'review shifts ask more questions')

tick()
const overdue=n=>{game.s.seen={};for(let i=0;i<n;i++)game.s.seen[i]={interval:1,due:Date.now()-4*864e5,last:Date.now()-6*864e5,count:1,grade:2}}
function play(){
 world.walk(2);tick(90);press('Enter');tick()
 const sh=game.sh
 while(!sh.done)update(sh,.25)
 tick(2);while(game.modals.length){press('Enter');tick(2);if(game.modals.at(-1)?.title?.startsWith('How'))press('Escape')}
 return sh
}
game.s.followUp=null
const story=game.s.story
overdue(45)
let sh=play()
assert.equal(sh.caseRow,null,'case held');assert(sh.review)
assert.equal(game.s.story,story,'story does not advance on a review shift')
overdue(10)
sh=play()
assert(sh.caseRow,'case returns once the pile is under the limit');assert(!sh.review)
// The case went unanswered, so it returns as a follow-up, which is never held.
assert(game.s.followUp,'missed case becomes a follow-up')
overdue(45)
sh=play()
assert(sh.caseRow&&sh.followUp,'follow-up is not held')
console.log('PASS 2F review load: backlog holds the case, review shifts ask more, the case returns after clearing, follow-ups are never held')
