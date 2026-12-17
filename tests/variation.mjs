// Plan 5B: cosmetic details vary by seed, deciding facts never do.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {alerts,noise} from '../threats.js'
import {shiftNames,alertText,fill} from '../names.js'
import {createShift,update,tag,respond,answer,label,TWIN_SHARE} from '../shift.js'

const {cards}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))
const all={...alerts,...noise}
const tokens=t=>[...JSON.stringify([t.lines,t.hidden,t.fix,t.weak,t.bad]).matchAll(/\{(\w+)\}/g)].map(m=>m[1])
const used=new Set(Object.values(all).flatMap(tokens))
const varied=Object.keys(all).filter(k=>tokens(all[k]).length)
assert(varied.length>=24,'most templates carry cosmetic tokens: '+varied.length)
const labels=Object.values(all).map(t=>label(cards[cards.findIndex(c=>c[1]===t.tag)]).toLowerCase()).filter(l=>l.length>3)

for(const k of varied){
 const seen=new Set()
 for(let seed=1;seed<=400;seed++){
  const n=shiftNames(seed),t=alertText(all[k],n),flat=JSON.stringify(t)
  const strings=[...t.lines,...Object.values(t.hidden),...t.fix,...t.weak,...t.bad]
  assert(!strings.some(x=>/[{}]/.test(x)),k+' left a token unfilled')
  seen.add(flat)
 }
 assert(seen.size>=5,k+' barely varies: '+seen.size)
}
for(let seed=1;seed<=400;seed++){
 const n=shiftNames(seed)
 // A cosmetic value must never name the concept the player has to tag.
 for(const key of used){const v=n[key].toLowerCase();for(const l of labels)assert(!v.includes(l),key+'='+v+' gives away '+l)}
 // Linked alerts agree within a shift.
 assert(alertText(alerts.lateral,n).hidden.logs.endsWith(n.ws))
 assert(alertText(alerts.trojan,n).fix[0].includes(n.ws))
 assert(alertText(alerts.ransom,n).hidden.logs.endsWith(n.fs))
 assert(alertText(noise.travel,n).hidden.trace.startsWith(n.cityA))
 for(const [c,staff] of n.staff.entries()){assert.equal(new Set(staff.map(s=>s.user)).size,staff.length);assert(staff.every(s=>s.name&&s.role),'client '+c)}
}
assert.throws(()=>fill('{nope}',shiftNames(1)),/Unknown token/)

// Renamed twin shifts: same seed, a different cast. Everything the player
// decides on (items, tags offered, response order, outcomes) is identical.
function play(seed,rename){
 const sh=createShift({night:12,cards,seed})
 if(rename)sh.names=shiftNames(rename)
 const log=[]
 while(!sh.done){
  update(sh,.25)
  for(const a of [...sh.queue]){
   if(a.type==='alert'){
    log.push([a.key,a.card,a.choices.join(),a.responses.map(r=>r[0]).join(),a.text.lines.join('|')])
    tag(sh,a,label(cards[a.card]));respond(sh,a,a.responses.findIndex(([k])=>k==='fix'))
   }else if(a.type==='ask')answer(sh,a,cards[a.card][4])
  }
 }
 return {log,rep:sh.rep,trust:sh.trust.join(),stopped:sh.stats.stopped}
}
for(const seed of [3,42,200]){
 const a=play(seed),b=play(seed,seed+999)
 assert.deepEqual(a.log.map(x=>x.slice(0,4)),b.log.map(x=>x.slice(0,4)),'decisions differ for seed '+seed)
 assert.deepEqual([a.rep,a.trust,a.stopped],[b.rep,b.trust,b.stopped])
 assert(a.log.some((x,i)=>x[4]!==b.log[i][4]),'renaming changed no text for seed '+seed)
}
// Twins: same title, tag and cast, one deciding fact flipped, a different right call.
const twins=Object.entries(noise).filter(([,t])=>t.twin)
assert(twins.length>=5,'at least five twins')
for(const [k,t] of twins){
 assert(!t.twin.title&&!t.twin.tag,k+' twin must look the same in the queue')
 const merged={...t,...t.twin,hidden:{...t.hidden,...t.twin.hidden}}
 assert.deepEqual(Object.keys(merged.hidden).sort(),Object.keys(t.hidden).sort(),k+' twin uses the same tools')
 for(let seed=1;seed<=400;seed++){
  const n=shiftNames(seed),a=alertText(t,n),b=alertText(merged,n)
  const ev=x=>[...x.lines,...Object.values(x.hidden)]
  assert(ev(a).some((l,i)=>l!==ev(b)[i]),k+' twin has no flipped fact')
  assert.notEqual(a.fix[0],b.fix[0],k+' twin keeps the same right call')
  for(const x of [...a.lines,...b.lines,...Object.values(a.hidden),...Object.values(b.hidden)])assert(!/[{}]/.test(x),k)
 }
}
{
 let base=0,flipped=0
 for(let seed=1;seed<=200;seed++){
  const sh=createShift({night:6,cards,seed})
  while(!sh.done){update(sh,1);for(const a of [...sh.queue])if(a.type==='alert'&&!a.camp&&a.tpl.title){if(noise[a.key].twin)a.twin?flipped++:base++;sh.queue.splice(sh.queue.indexOf(a),1)}}
 }
 const share=flipped/(base+flipped)
 assert(Math.abs(share-TWIN_SHARE)<.08,'twin share '+share.toFixed(2))
}
console.log('PASS 5B variation: '+varied.length+' of '+Object.keys(all).length+' templates vary over 400 seeds, '+twins.length+' twins flip one fact and the right call, no token leaks a tag, linked alerts agree, renamed twin shifts play identically')
