import assert from 'node:assert/strict'
import fs from 'node:fs'
import {cases} from './cases.js'
import {layouts,decisions} from './labs.js'
import {pick,check,domainPool,fullExam,schedule,day,mastery,typedMatch,distractors} from './model.js'
const read=f=>fs.readFileSync(new URL('./'+f,import.meta.url),'utf8')
const data=JSON.parse(read('content.json'))
const {cards,scenes,objectives}=data
assert.equal(scenes.length,60)
assert.equal(cases.length,60)
assert.equal(Object.keys(objectives).length,28)
for(const [o,c,links,q,a] of cards)assert.ok(objectives[o]&&c&&q&&a)
for(const o in objectives)assert(cards.some(c=>c[0]===o))
for(let j=0;j<5;j++)assert(domainPool(cards,j).length>=25)
for(let i=0;i<60;i++){
 let p=pick(data,i,{})
 assert.equal(new Set(p).size,i<40?5:2)
 let t=cases[i];assert.equal(t.length,6)
 assert(check(t,t[3].split(';')))
 assert(!check(t,t[4].split(';')))
 assert(!check(t,[]))
 if(layouts[i])for(let pair of layouts[i].slice(2))assert.equal(pair.split('|').length,2)
 if(decisions[i])assert.equal(decisions[i].length,4)
}
for(let k=0;k<30;k++){
 const exam=fullExam(cards)
 assert.equal(exam.length,90)
 assert.equal(new Set(exam).size,90)
 assert.equal(exam.filter(x=>x<0).length,5)
 assert.deepEqual([1,2,3,4,5].map(n=>exam.filter(i=>i>=0&&+cards[i][0][0]===n).length),[10,19,15,24,17])
}
assert.equal(schedule(null,0,10).due,600010)
assert.equal(schedule(null,2,10).due,day+10)
assert(mastery(schedule(null,3))>mastery(schedule(null,0)))
// Typed answers: full, short form, bracketed acronym, small typos. Not a different term.
assert(typedMatch('Key exchange (e.g., Diffie-Hellman)','key exchange'))
assert(typedMatch('Key exchange (e.g., Diffie-Hellman)','Diffie Hellman'))
assert(typedMatch('Full-disk encryption (FDE)','FDE'))
assert(typedMatch('Access control vestibule (mantrap)','mantrap'))
assert(typedMatch('Hacktivist','hactivist'))
assert(!typedMatch('Hacktivist','Insider threat'))
assert(!typedMatch('80',''))
assert(!typedMatch('80','8'))
// Choice options: four distinct answers, one correct, siblings from the card's own group.
const squash=x=>x.toLowerCase().replace(/[^a-z0-9]/g,'')
cards.forEach((c,i)=>{const o=distractors(cards,i);assert.equal(new Set(o.map(squash)).size,o.length);assert(o.includes(c[4]))})
const bollards=cards.findIndex(c=>c[3].startsWith('Bollards are which control category'))
for(let k=0;k<50;k++)assert(distractors(cards,bollards).every(x=>['Technical','Managerial','Operational','Physical'].includes(x)))
const swName=/cacheName='([^']+)'/.exec(read('sw.js'))[1]
assert.equal(/BUILD='([^']+)'/.exec(read('about.js'))[1],swName,'about.js BUILD must match sw.js cacheName')
const manifest=JSON.parse(read('app.webmanifest'))
assert.equal(manifest.id,'/night_shift/')
for(const icon of manifest.icons)assert(read(icon.src))
const files=read('sw.js').split('\n')[1].match(/'\.\/[^']+'/g)
for(let f of files)assert(read(f.slice(3,-1)))
for(const file of fs.readdirSync('.'))if(!file.startsWith(".")&&!file.endsWith('.md')&&!['sw.js','test.mjs','LICENSE'].includes(file))assert(files.includes("'./"+file+"'"))
console.log('PASS',scenes.length,'cases,',cards.length,'prompts,',Object.keys(layouts).length,'assignment boards,',Object.keys(decisions).length,'story decisions, all five exam domains, scheduling and PWA assets')
const world=read('world.js')
for(const name of ['walk','setWorld','reset','step','closest'])assert(world.includes('export function '+name+'('))

import {route,walkable,stationsFor,stationAt,exteriorFor,parkedCars} from './navigation.js'
const lot=exteriorFor('S03',0),dock=exteriorFor('S10',0)
assert.equal(lot,'Parking lot')
assert.equal(dock,'Loading dock')
assert.equal(stationsFor(null).length,5)
assert.equal(stationsFor(lot).length,2)
assert.equal(stationsFor(dock).length,2)
for(const {id} of scenes)for(let stage=0;stage<5;stage++){
 const outside=exteriorFor(id,stage)
 const expected=id==='S03'?lot:['S10','S37','T09'].includes(id)?dock:null
 assert.equal(outside,stage<2?expected:null)
 assert(stationsFor(outside)[stage],id+' must have a target for stage '+stage)
}
for(const outside of [lot,dock]){
 assert.equal(stationAt(stationsFor(outside),67,140),0)
 assert.equal(stationAt(stationsFor(outside),316,144),1)
 for(const x of parkedCars)assert(!walkable(x,232,outside))
 // Parked vehicles can block the former desk positions, but they cannot open an app.
 for(const [x,y] of [[96,244],[332,212],[212,152]])assert(walkable(x,y,outside),'Unoccupied pavement should be open')
 for(const [x,y] of [[64,240],[364,220],[212,152],[212,92]]){
  assert.equal(stationAt(stationsFor(outside),x,y),-1)
 }
}
let routes=0
for(let site=0;site<6;site++)for(const outside of [null,lot,dock]){
 const points=[[212,208],...stationsFor(outside).map(s=>s.stand)]
 for(const start of points)for(const end of points){
   assert(walkable(...start,outside,site))
   let prev=start
   for(const [x,y] of route(start,end,outside,site)){
     assert(Math.max(Math.abs(x-prev[0]),Math.abs(y-prev[1]))===4)
     for(const a of [x,prev[0]])for(const b of [y,prev[1]])assert(walkable(a,b,outside,site))
     prev=[x,y]
   }
   assert.deepEqual(prev,end)
   routes++
 }
}
assert(!walkable(212,152))
assert(!walkable(364,220))
assert(!walkable(220,232,true))
assert(!walkable(60,244))
assert(!walkable(68,152))
assert(!walkable(314,156))
assert(!walkable(92,206,false,2))
console.log('PASS',routes,'routes across office, parking lot and dock, including all task positions')
