// Plan 2G: how many cards a player meets in play (alert tags and client
// questions), not only in drills, over a simulated campaign. One night a
// day, every alert tagged and fixed, every question answered correctly.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {cases} from '../cases.js'
import {createShift,update,tag,label,respond,answer} from '../shift.js'
import {schedule} from '../model.js'

const {cards}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))
const day=864e5,start=Date.UTC(2027,0,1)

export function campaign(seed=1,nights=40){
 const seen={},met=new Set()
 for(let night=1;night<=nights;night++){
  const now=start+night*day,story=night-1
  const sh=createShift({night,cards,seen,seed:seed*1000+night,now,story,caseRow:{row:cases[story],client:0}})
  while(!sh.done){
   update(sh,.25)
   for(const a of [...sh.queue]){
    if(a.type==='alert'){met.add(a.card);tag(sh,a,label(cards[a.card]));respond(sh,a,a.responses.findIndex(([k])=>k==='fix'))}
    else if(a.type==='ask'){met.add(a.card);answer(sh,a,cards[a.card][4])}
   }
  }
  const g=new Map();for(const [id,v] of sh.reviews)g.set(id,Math.min(g.get(id)??v,v))
  for(const [id,v] of g)seen[id]=schedule(seen[id],v,now)
 }
 return met.size
}
export function reach(seeds=5,nights=40){
 const sizes=[];for(let s=1;s<=seeds;s++)sizes.push(campaign(s,nights))
 const mean=sizes.reduce((a,b)=>a+b,0)/sizes.length
 return {mean,min:Math.min(...sizes),max:Math.max(...sizes),share:mean/cards.length,total:cards.length}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const r=reach()
 console.log(`Cards met in play over 40 nights: ${Math.round(r.mean)} of ${r.total} (${Math.round(100*r.share)}%), range ${r.min}–${r.max}`)
}
