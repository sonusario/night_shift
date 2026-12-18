// Plan 5I: the director leans toward weak objectives and leaves pressure alone.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {weakness,weight,twinShare,pickWeighted,TWIN_MIN,TWIN_SPAN,BOOST} from '../director.js'
import {schedule} from '../model.js'
import {noise} from '../threats.js'
import {DUTIES,dutyFor,dutyCards} from '../duties.js'
import {createShift,update,tag,label,respond,TWIN_SHARE} from '../shift.js'

const {cards,objectives}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))
const objs=Object.keys(objectives),objOf=t=>cards.find(c=>c[1]===t)[0]
const known=new Set(objs.filter(o=>o<'3'))   // domains 1 and 2 mastered
function seenFor(set){
 const seen={},now=Date.now()
 cards.forEach((c,i)=>{if(set.has(c[0])){let r;for(let k=0;k<4;k++)r=schedule(r,3,now);seen[i]=r}})
 return seen
}
const empty=weakness(cards,{}),half=weakness(cards,seenFor(known)),all=weakness(cards,seenFor(new Set(objs)))
assert(objs.every(o=>empty[o]===1))
assert(objs.every(o=>known.has(o)?half[o]<.2:half[o]===1))
assert(objs.every(o=>all[o]<.2))
assert.equal(pickWeighted(0,['a','b'],[1,3]),'a');assert.equal(pickWeighted(.3,['a','b'],[1,3]),'b');assert.equal(pickWeighted(.9999,['a','b'],[1,3]),'b')

// Routine items: count which objectives turn up over 150 shifts.
function tally(director){
 const n={}
 for(let seed=1;seed<=150;seed++){
  const sh=createShift({night:6,cards,seed,director})
  while(!sh.done){update(sh,1);for(const a of [...sh.queue])if(a.type==='alert'&&!a.camp){const o=objOf(a.tpl.tag);n[o]=(n[o]||0)+1;sh.queue.splice(sh.queue.indexOf(a),1)}}
 }
 const total=Object.values(n).reduce((a,b)=>a+b,0),weakShare=Object.entries(n).filter(([o])=>!known.has(o)).reduce((a,[,v])=>a+v,0)/total
 return {n,total,weakShare}
}
const base=tally(null),lean=tally(half),done=tally(all)
// Expected weak share with weights 1 (known) and 1+BOOST (weak).
const tpl=Object.values(noise).map(t=>objOf(t.tag)),weakT=tpl.filter(o=>!known.has(o)).length,knownT=tpl.length-weakT
const expected=weakT*(1+BOOST)/(weakT*(1+BOOST)+knownT)
assert(lean.weakShare>base.weakShare+.08,'weak objectives turn up more: '+base.weakShare.toFixed(2)+' → '+lean.weakShare.toFixed(2))
assert(Math.abs(lean.weakShare-expected)<.06,'close to the expected share '+expected.toFixed(2))
assert(Math.abs(done.weakShare-base.weakShare)<.06,'once everything is mastered the mix returns to normal: '+done.weakShare.toFixed(2))

// Twins: more for strong objectives, fewer for weak ones.
assert.equal(twinShare(1),TWIN_MIN);assert(Math.abs(twinShare(0)-(TWIN_MIN+TWIN_SPAN))<1e-9)
assert(twinShare(1)<TWIN_SHARE&&twinShare(0)>TWIN_SHARE)

// Duties: rotation for three nights, then the weakest duty.
for(let night=1;night<=3;night++){const sh=createShift({night,cards,seed:4,director:half});while(!sh.queue.some(a=>a.type==='duty'))update(sh,1);assert.equal(sh.queue.find(a=>a.type==='duty').duty.kind,dutyFor(night))}
let picked=0
for(const target of DUTIES){
 const mine=new Set(dutyCards(target).map(objOf))
 const w=weakness(cards,seenFor(new Set(objs.filter(o=>!mine.has(o)))))
 const others=DUTIES.filter(k=>k!==target).map(k=>new Set(dutyCards(k).map(objOf)))
 if(others.some(set=>[...set].every(o=>mine.has(o))))continue // can't separate a duty whose objectives are a subset
 const sh=createShift({night:8,cards,seed:4,director:w})
 while(!sh.queue.some(a=>a.type==='duty'))update(sh,1)
 assert.equal(sh.queue.find(a=>a.type==='duty').duty.kind,target,'weakest duty '+target);picked++
}
assert(picked>=2,'duty choice tested for '+picked+' duties')

// Pressure: campaigns are untouched, so correct and partial play never take damage.
for(const night of [6,12])for(const mode of ['fix','weak'])for(let seed=1;seed<=60;seed++){
 const sh=createShift({night,cards,seed,director:half})
 while(!sh.done){update(sh,.25);for(const a of [...sh.queue])if(a.type==='alert'){tag(sh,a,label(cards[a.card]));respond(sh,a,a.responses.findIndex(([k])=>k===mode))}}
 assert.equal(sh.stats.impacts,0,'night '+night+' '+mode+' seed '+seed)
}
console.log('PASS 5I director: weak objectives '+(100*base.weakShare).toFixed(0)+'% → '+(100*lean.weakShare).toFixed(0)+'% of routine items, back to '+(100*done.weakShare).toFixed(0)+'% when mastered; weakest duty after night 3; twins scale with mastery; no damage with correct or partial play')
