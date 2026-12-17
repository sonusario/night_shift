// Plan 2G. Simulate one shift per day with correct tags, calls and
// answers, and 20 drill cards a day in the office (plan 2F). Compare the same seeds with and without optional replies.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {cases} from '../cases.js'
import {createShift,update,tag,label,respond,answer,grades,casePrompt,replyToCase,closeCase} from '../shift.js'
import {schedule} from '../model.js'

const {cards,scenes}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))
const day=864e5,start=Date.UTC(2027,0,1)
export const BACKLOG=40,LATE=3*day,DRILLS=+(process.env.DRILLS??20)
let last={reviewNights:0,cases:0}

export function campaign(seed=1,nights=40,participate=true){
 const seen={},met=new Set()
 let next=0,reviewNights=0
 for(let night=1;night<=nights;night++){
  const now=start+night*day
  // Plan 2F: past the backlog limit the case is held for a review shift.
  // The player works DRILLS due cards in the office before each shift.
  for(const [id,r] of Object.entries(seen).filter(([,r])=>r.due<=now).slice(0,DRILLS))seen[id]=schedule(r,2,now)
  const review=Object.values(seen).filter(r=>r.due<=now-LATE).length>BACKLOG
  if(review)reviewNights++
  const story=review?null:next<40?next:40+night%20
  if(!review&&next<40)next++
  const sh=createShift({night,cards,seen,seed:seed*1000+night,now,story,review,caseRow:story==null?null:{row:cases[story],id:scenes[story].id,client:0}})
  while(!sh.done){
   update(sh,.25)
   for(const a of [...sh.queue]){
    if(a.type==='alert'){tag(sh,a,label(cards[a.card]));respond(sh,a,a.responses.findIndex(([k])=>k==='fix'))}
    else if(a.type==='ask'){answer(sh,a,cards[a.card][4])}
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
 last={reviewNights,cases:next}
 return met.size
}
export function reach(seeds=5,nights=40,participate=true){
 const sizes=[],reviews=[];for(let s=1;s<=seeds;s++){sizes.push(campaign(s,nights,participate));reviews.push(last.reviewNights)}
 const mean=sizes.reduce((a,b)=>a+b,0)/sizes.length
 return {mean,min:Math.min(...sizes),max:Math.max(...sizes),share:mean/cards.length,total:cards.length,reviewNights:Math.max(...reviews)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 for(const participate of [false,true]){
  const r=reach(5,40,participate)
  console.log(`${participate?'All case replies':'No case replies'} over 40 nights: ${r.mean.toFixed(1)} of ${r.total} (${(100*r.share).toFixed(1)}%), range ${r.min}–${r.max}, review nights ${r.reviewNights}`)
 }
}
