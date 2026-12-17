// Plan 2G. Simulate one shift per day with correct tags, calls and
// answers, and 20 drill cards a day in the office (plan 2F). Compare the same seeds with and without optional replies.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {cases} from '../cases.js'
import {createShift,update,tag,label,respond,answer,grades,casePrompt,replyToCase,closeCase,toggleFlag,submitDuty} from '../shift.js'
import {schedule,day,reviewLoad,oldestDue} from '../model.js'

const {cards,scenes}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))
const start=Date.UTC(2027,0,1)
function simulate(seed,nights,participate,drills){
 const seen={},met=new Set()
 let next=0,reviewNights=0
 for(let night=1;night<=nights;night++){
  const now=start+night*day
  // Plan 2F: past the backlog limit the case is held for a review shift.
  for(const id of oldestDue(cards,seen,now).slice(0,drills))seen[id]=schedule(seen[id],2,now)
  const review=reviewLoad({seen},now).excess>0
  if(review)reviewNights++
  const story=review?null:next<40?next:40+night%20
  if(!review&&next<40)next++
  const sh=createShift({night,cards,seen,seed:seed*1000+night,now,story,review,caseRow:story==null?null:{row:cases[story],id:scenes[story].id,client:0}})
  while(!sh.done){
   update(sh,.25)
   for(const a of [...sh.queue]){
    if(a.type==='alert'){tag(sh,a,label(cards[a.card]));respond(sh,a,a.responses.findIndex(([k])=>k==='fix'))}
    else if(a.type==='ask'){answer(sh,a,cards[a.card][4])}
    else if(a.type==='duty'){a.duty.items.forEach((it,i)=>{if(it.bad)toggleFlag(a,i)});submitDuty(sh,a)}
    else if(a.type==='case'){
     // Model a correct submission. Count only replies actually graded.
     if(participate)for(let p;(p=casePrompt(sh,a));){
      if(!replyToCase(sh,a,p,cards[p.card][4]))throw Error('Could not answer case prompt')
     }
     closeCase(sh,a,true,[])
    }
   }
  }
  for(const [id,v] of grades(sh)){met.add(id);seen[id]=schedule(seen[id],v,now)}
 }
 return {count:met.size,reviewNights}
}
export function campaign(seed=1,nights=40,participate=true,drills=20){
 return simulate(seed,nights,participate,drills).count
}
export function reach(seeds=5,nights=40,participate=true,drills=20){
 const runs=Array.from({length:seeds},(_,i)=>simulate(i+1,nights,participate,drills))
 const sizes=runs.map(r=>r.count),reviews=runs.map(r=>r.reviewNights)
 const avg=a=>a.reduce((sum,n)=>sum+n,0)/a.length,mean=avg(sizes)
 return {drills,mean,min:Math.min(...sizes),max:Math.max(...sizes),share:mean/cards.length,total:cards.length,meanReviews:avg(reviews),maxReviews:Math.max(...reviews)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const drills=Number(process.env.DRILLS??20)
 if(!Number.isSafeInteger(drills)||drills<0)throw Error('DRILLS must be a nonnegative integer')
 for(const participate of [false,true]){
  const r=reach(5,40,participate,drills)
  console.log(`${participate?'All case replies':'No case replies'} over 40 nights (up to ${drills} drills/day): ${r.mean.toFixed(1)} of ${r.total} (${(100*r.share).toFixed(1)}%), range ${r.min}–${r.max}, review nights ${r.meanReviews.toFixed(1)} mean, ${r.maxReviews} max`)
 }
}
