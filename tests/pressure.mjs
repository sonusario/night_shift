// The full PLAN.md experiment. Run with node tests/pressure.mjs.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cases} from '../cases.js'
import {createShift,update,tag,label,respond} from '../shift.js'
const {cards}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))
const totals={fix:0,ignore:0,weak:0,bad:0}
for(const night of [1,6,12]){
 const hits={}
 for(const mode of Object.keys(totals)){
  let damaged=0,stopped=0,first=0
  for(let seed=1;seed<=100;seed++){
   const sh=createShift({night,cards,seed,story:2,caseRow:{row:cases[2],client:1}})
   let impact=null
   while(!sh.done){
    update(sh,.25)
    if(mode!=='ignore')for(const a of [...sh.queue])if(a.type==='alert'){
     tag(sh,a,label(cards[a.card]))
     respond(sh,a,a.responses.findIndex(([kind])=>kind===mode))
    }
    if(sh.stats.impacts)impact??=sh.t
   }
   if(impact!=null){damaged++;first+=impact}
   stopped+=sh.stats.stopped
  }
  totals[mode]+=damaged
  hits[mode]=damaged
  console.log('Night',night,mode,'damaged',damaged,'stopped',stopped,'mean first impact',damaged?(first/damaged).toFixed(2)+'s':'none')
 }
 assert.equal(hits.fix,0)
 assert(hits.weak<=hits.ignore&&hits.ignore<=hits.bad)
 if(night===12)assert(hits.ignore>50)
}
assert(totals.weak<totals.ignore&&totals.ignore<totals.bad)
