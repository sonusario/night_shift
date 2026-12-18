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
for(const file of fs.readdirSync('.'))if(!file.startsWith(".")&&!file.endsWith('.md')&&!['sw.js','test.mjs','tests','tools','LICENSE'].includes(file))assert(files.includes("'./"+file+"'"))
console.log('PASS',scenes.length,'cases,',cards.length,'prompts,',Object.keys(layouts).length,'assignment boards,',Object.keys(decisions).length,'story decisions, all five exam domains, scheduling and PWA assets')
const world=read('world.js')
for(const name of ['walk','setWorld','reset','step','closest'])assert(world.includes('export function '+name+'('))

import {route,walkable,canWalk,steer,follow,stationsFor,stationAt,stationDistance,exteriorFor,parkedCars} from './navigation.js'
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
 for(const x of parkedCars){
  assert(walkable(x,232,outside),'May walk behind the roof')
  assert(!walkable(x,250,outside),'Cannot walk through a car')
 }
 // Parked vehicles can block the former desk positions, but they cannot open an app.
 for(const [x,y] of [[96,244],[332,212],[212,152]])assert(walkable(x,y,outside),'Unoccupied pavement should be open')
 for(const [x,y] of [[64,240],[364,220],[212,152],[212,92]]){
  assert.equal(stationAt(stationsFor(outside),x,y),-1)
 }
}
let routes=0
for(let site=0;site<6;site++)for(const outside of [null,lot,dock]){
 const behind=outside?parkedCars.map(x=>[x,235]):[[212,130],[68,136],[313,142],[364,210],[64,235],[305,274]]
 const points=[[212,208],...stationsFor(outside).map(s=>s.stand),...behind]
 for(const start of points)for(const end of points){
   assert(walkable(...start,outside,site))
   let prev=start
   for(const [x,y] of route(start,end,outside,site)){
     assert(canWalk(prev,[x,y],outside,site))
     const steps=Math.ceil(Math.hypot(x-prev[0],y-prev[1])*2)
     assert(steps>0)
     for(let k=1;k<steps;k++){
       assert(walkable(prev[0]+(x-prev[0])*k/steps,prev[1]+(y-prev[1])*k/steps,outside,site))
     }
     prev=[x,y]
   }
   assert.deepEqual(prev,end)
   routes++
 }
}
assert(!walkable(212,152))
assert(!walkable(364,220))
assert(!walkable(220,252,true))
assert(!walkable(60,244))
assert(!walkable(68,152))
assert(!walkable(82,169))
assert(!walkable(314,156))
assert(!walkable(92,206,false,2))
assert.equal(stationAt(stationsFor(null),212,127),-1,'Can tap behind the console bank')
assert.equal(stationAt(stationsFor(null),350,187),-1,'Floor behind the shift desk')
assert.equal(stationAt(stationsFor(null),350,196),2,'Monitor opens shift console')
for(const [x,y,expected] of [[351,186,2],[54,213,4],[210,127,3]]){
 const distances=stationsFor(null).map(s=>stationDistance(s,x,y))
 assert.equal(distances.indexOf(Math.min(...distances)),expected,'Use the station in front of the player')
}
assert.deepEqual(route([163.125,192.5],[262.6,241.75]),[[262.6,241.75]],'Straight, unquantized walk')
assert.deepEqual(route([96,221],[54,246]).at(-1),[54,236],'Tap on furniture ends on its edge')
assert.deepEqual(route([212,208],[212,208]),[])
assert.deepEqual(route([212,208],[212,400]),[[212,278]])
assert.deepEqual(route([70,200],[70,272]),[[115,236],[115,259],[70,272]],'Take the shorter side around the desk')
assert(!canWalk([114,235],[116,239]),'Diagonal clips a corner despite two clear endpoints')
assert.deepEqual(route([114,235],[116,239]),[[115,236],[116,239]])
assert.deepEqual(steer([114,235],[1,2],Math.sqrt(5)),[115,236],'Slide along the rear edge')
assert.deepEqual(steer([412,166],[1,-1],100),[412,140],'Cannot squeeze through the rack at the boundary')
assert.deepEqual(steer([212,208],[0,-1],180),[212,164],'No tunneling at large distances')
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' differs from '+b)
for(const hz of [30,60,90,120,144]){
 let edge=[212,208]
 for(let i=0;i<2*hz;i++)edge=steer(edge,[1,0],160/hz)
 assert.deepEqual(edge,[412,208],'Holding at the boundary must not creep through it')
 assert(steer(edge,[-1,0],160/hz)[0]<412)
 for(const dir of [[1,0],[0,1],[1,1],[-1,-1],[.3,-.7]]){
  let pos=[212,228]
  for(let i=0;i<hz;i++)pos=steer(pos,dir,40/hz)
  close(Math.hypot(pos[0]-212,pos[1]-228),40)
 }
 const walker={x:70,y:200,path:route([70,200],[70,272])}
 for(let i=0;i<hz;i++)close(follow(walker,90/hz),90/hz)
 const remainder=90-Math.hypot(45,36)-23
 close(walker.x,115-45*remainder/Math.hypot(45,13))
 close(walker.y,259+13*remainder/Math.hypot(45,13))
 follow(walker,Infinity)
 assert.deepEqual(walker,{x:70,y:272,path:[]})
}
console.log('PASS',routes,'routes across office, parking lot and dock, swept collisions and constant-speed motion')

// Night queue: every alert, noise and control names a real card, and a shift plays to the end.
import * as S from './shift.js'
import {alerts,noise,controls as ctrlList,campaigns} from './threats.js'
import {validSave2,migrate,upgradeMotion} from './model.js'
for(const [k,a] of Object.entries({...alerts,...noise})){
 assert(cards.some(c=>c[1]===a.tag),'alert '+k+' tag '+a.tag)
 for(const r of ['fix','weak','bad'])if(a[r])assert.equal(a[r].length,2,'alert '+k+' '+r)
}
for(const c of ctrlList)assert(cards.some(x=>x[1]===c.tag),'control '+c.id)
for(const c of campaigns)for(const k of c.stages)assert(alerts[k],'campaign alert '+k)
function play(skill,night){
 const sh=S.createShift({night,cards,seed:night*13+skill*100,caseRow:{row:cases[night],client:1},story:night})
 const r=S.rng(7);let steps=0
 while(!sh.done&&steps++<5000){S.update(sh,.5)
  if(sh.queue.length&&r()<.1){const a=sh.queue[0]
   if(a.type==='alert'){S.tag(sh,a,skill?S.label(cards[a.card]):a.choices.find(x=>x!==S.label(cards[a.card])));const i=a.responses.findIndex(x=>x[0]==='fix');S.respond(sh,a,skill?i:(i+1)%3)}
   else if(a.type==='ask')S.answer(sh,a,skill?cards[a.card][4]:a.choices.find(x=>x!==cards[a.card][4]))
   else{a.picked=skill?cases[night][3].split(';'):[];S.submitCase(sh,a)}}}
 assert(sh.done,'shift ends');return S.summary(sh)
}
for(const night of [1,3,6]){
 const good=play(1,night),bad=play(0,night)
 assert(good.rep>bad.rep,'skill earns more reputation on night '+night)
 assert.equal(good.caseDone,'right');assert.equal(bad.caseDone,'wrong')
 assert(good.campaigns.every(c=>!c.hit),'a perfect night stops every attack')
}
// Pass 2A: the shift's pressure. Same experiment as PLAN.md, fewer seeds.
{
 const run=(night,seed,mode)=>{
  const sh=S.createShift({night,cards,seed})
  while(!sh.done){S.update(sh,.25)
   if(mode!=='ignore')for(const a of [...sh.queue])if(a.type==='alert'){S.tag(sh,a,S.label(cards[a.card]));S.respond(sh,a,a.responses.findIndex(x=>x[0]===(mode==='correct'?'fix':mode==='partial'?'weak':'bad')))}}
  return sh.stats.impacts>0
 }
 const total={}
 for(const night of [1,6,12]){
  const hit={};for(const mode of ['correct','ignore','partial','worst'])hit[mode]=Array.from({length:30},(_,i)=>run(night,i+1,mode)).filter(Boolean).length
  assert.equal(hit.correct,0,'correct play is never hit, night '+night)
  assert(hit.partial<=hit.ignore,'partial no worse than ignoring, night '+night)
  assert(hit.worst>=hit.ignore,'worst play hurts most, night '+night)
  for(const k in hit)total[k]=(total[k]||0)+hit[k]
  if(night===12)assert(hit.ignore>15,'ignoring late campaigns reaches impact before dawn')
 }
 assert(total.partial<total.ignore)
 // One missed alert moves its campaign exactly one stage.
 const sh=S.createShift({night:1,cards,seed:3}),c=sh.campaigns[0]
 while(!sh.queue.some(a=>a.camp===c))S.update(sh,.25)
 const a=sh.queue.find(q=>q.camp===c),move=S.nextMove(sh,c)
 assert.equal(move.t,a.born+a.ttl)
 while(sh.queue.includes(a))S.update(sh,.25)
 assert.equal(c.stage,1);assert(!sh.queue.some(q=>q.camp===c),'next stage waits for its gap')
 assert.equal(S.campaignCount(12),6)
 for(let n=1;n<15;n++)assert.equal(S.createShift({night:n,cards,seed:n}).campaigns.length,S.campaignCount(n))
}
// No queue item may promise time after dawn. Leaving early must never
// create a missed case or question that the player didn't see.
{
 const make=()=>S.createShift({night:6,cards,seed:1,story:2,caseRow:{row:cases[2],client:1}})
 const early=make()
 S.endShift(early);S.update(early,.25)
 assert.equal(early.stats.expired,0);assert.equal(early.storyAt,60)
 assert.deepEqual(early.trust,[0,0,0,0,0])
 const active=make()
 while(active.t<65)S.update(active,.25)
 const count=active.queue.length
 S.endShift(active);S.endShift(active)
 assert.equal(active.stats.expired,count);assert.equal(active.caseDone,'missed')
 const late=make()
 while(late.t<359.75)S.update(late,.25)
 assert(late.queue.length)
 for(const a of late.queue)assert(a.born+a.ttl<=S.SHIFT)
 for(const c of late.campaigns)assert((S.nextMove(late,c)?.t||0)<=S.SHIFT)
 const last=late.next
 S.update(late,.25);assert.equal(late.next,last)
 assert.equal(late.queue.length,0)
}
// Pass 2B: a due card answered right is not asked again while others remain.
{
 const now=Date.now(),seen={10:{due:now-1,last:now-9e8,interval:1,count:1,grade:2}}
 const sh=S.createShift({night:1,cards,seed:200,seen,now});let tens=0
 while(!sh.done){S.update(sh,.25);for(const a of [...sh.queue])if(a.type==='ask'){if(a.card===10)tens++;S.answer(sh,a,cards[a.card][4])}}
 assert.equal(tens,1,'card 10 asked once after a right answer')
 const retry=S.createShift({night:1,cards,seed:200,seen,now})
 while(retry.t<45)S.update(retry,.25)
 const question=retry.queue.find(a=>a.type==='ask')
 assert.equal(question.card,10);S.answer(retry,question,'wrong')
 while(!retry.done){
  S.update(retry,.25)
  for(const a of [...retry.queue])if(a.type==='ask'){
   if(a.card===10)assert(retry.t>=45+S.RETRY)
   S.answer(retry,a,cards[a.card][4])
  }
 }
 assert.equal(retry.asked[10].right,true)
 assert.equal(new Map(S.grades(retry)).get(10),0)
 sh.reviews=[[5,2],[5,0],[6,2],[6,2]]
 assert.deepEqual(S.grades(sh),[[5,0],[6,2]],'one grade per card, a miss wins')
}
// Pass 2C: the case is due at 05:00, not dawn, and a miss is recorded.
{
 const sh=S.createShift({night:2,cards,seed:5,caseRow:{row:cases[2],client:1},story:2})
 while(!sh.done)S.update(sh,.25)
 assert.equal(sh.caseDone,'missed')
 assert(sh.log.some(l=>l.text.includes('05:00 deadline')));assert(!sh.log.some(l=>/case.*dawn/i.test(l.text)))
}
const base={v:2,night:1,story:0,rep:0,controls:[],trust:[70,70,70,70,70],seen:{},reviews:0,cal:[0,0],exams:[],focusBonus:0,history:[],volume:55}
assert(validSave2(base,cards.length))
assert(!validSave2({...base,trust:[70]},cards.length))
const moved=migrate({seen:{3:{due:1,ivl:2}},reviews:4,story:12,trust:[1,2,3,4,5,6]},base)
assert(validSave2(moved,cards.length));assert.deepEqual(moved.trust,[2,3,4,5,6]);assert.equal(moved.story,12)
assert.equal(migrate({quiet:true},base).quiet,false)
assert(validSave2({...base,followUp:{story:3,night:4,missed:false,picked:['Assign owner']}},cards.length))
assert(!validSave2({...base,followUp:{story:3,night:4,missed:'no',picked:[]}},cards.length))
assert.deepEqual(upgradeMotion({...moved,quiet:true,instantTravel:undefined}),{...moved,quiet:false,instantTravel:false})
for(const quiet of [true,false])for(const instantTravel of [true,false]){
 const saved={...moved,quiet,instantTravel}
 assert.deepEqual(upgradeMotion(JSON.parse(JSON.stringify(saved))),saved)
}
console.log('PASS night queue: alert tags resolve, nights 1, 3 and 6 play to the end, pressure, repetition and case deadline (2A-2C), saves migrate')

// Corner slip: pushing straight into the last few pixels of a corner slides
// round it instead of stopping dead on the edge.
{
 const {steer:slip,canWalk:can,desks:d,CORNER}=await import('./navigation.js')
 const [x]=d.consoles,start=[x-7+3,139]
 assert(!can(start,[start[0],start[1]+6]),'straight down is blocked')
 let p=start;for(let i=0;i<12;i++)p=slip(p,[0,1],2.5)
 assert(p[1]>start[1]+10&&start[0]-p[0]<=CORNER,'slipped round the desk corner')
 // A wall with no gap nearby still stops the player.
 let q=[200,166];for(let i=0;i<12;i++)q=slip(q,[0,-1],2.5)
 assert(Math.abs(q[0]-200)<0.01,'no sideways drift along a solid edge')
 console.log('PASS corner slip')
}

// Run the game loop with its own window and clock, isolated from simulation tests.
import {execFileSync} from 'node:child_process'
// Plan 2E: every card reads as the contact's question about real work.
{
 const {frame,framedObjectives}=await import('./framing.js')
 const {clients}=await import('./threats.js')
 const {createShift,update}=await import('./shift.js')
 const data=JSON.parse(fs.readFileSync('content.json','utf8'))
 for(const o of new Set(data.cards.map(c=>c[0])))assert(framedObjectives.includes(o),'no framing line for objective '+o)
 for(const c of data.cards){
  const {lead,ask}=frame(c,clients[0])
  assert(lead.includes(clients[0].short)&&/[.?]$/.test(lead),'lead for '+c[1])
  assert(ask.endsWith('?')||ask.includes('___'),'ask for '+c[1]+': '+ask)
  assert(!/\?\?$|\.\?$/.test(ask),'doubled punctuation for '+c[1])
 }
 let asks=0
 for(let seed=1;asks<200;seed++){
  const sh=createShift({night:1+seed%12,cards:data.cards,seed})
  while(!sh.done){update(sh,.25);for(const a of [...sh.queue])if(a.type==='ask'){asks++;const f=frame(data.cards[a.card],clients[a.client]);assert(f.lead.includes(clients[a.client].short));sh.queue.splice(sh.queue.indexOf(a),1)}}
 }
 console.log('PASS 2E framing: all 690 cards and',asks,'sampled client questions read as the contact’s work')
}
// Plan 1G: no all-caps eyebrow labels above headings in shipped screens.
for(const file of fs.readdirSync('.').filter(f=>f.endsWith('.js'))){
 const hit=fs.readFileSync(file,'utf8').match(/'[A-Z][A-Z ]{3,}\s+\/\s+[^']*'|P\.small\('[A-Z][A-Z ]{4,}'/)
 assert(!hit,file+' has an all-caps label: '+hit?.[0])
}
for(const suite of ['controls','debug','clients','investigation','s03','input','controller','case-messages','playtest','trials','review-load','duties','variation','arcs','family','director','home','console','travel'])execFileSync(process.execPath,['tests/'+suite+'.mjs'],{stdio:'inherit'})

// Plan 2D: every objective turns up in the queue and in a case, and
// COVERAGE.md matches the data.
{
 const {out,choiceProblems,tagProblems,met,skipped,noDrills}=await import('./tools/coverage.mjs')
 // Plan 2G: half the client questions reach cards not yet met. v23 met 11%.
 assert.equal(met.maxReviews,0,'daily drills should keep cases available')
 assert(noDrills.every(r=>r.meanReviews>0&&r.maxReviews<=20),'check review pacing without drills')
 assert(skipped.share>=.17,'queue-only reach regressed')
 assert(met.min>=met.total*.40,'cards met in play fell to '+Math.round(100*met.share)+'%')
 assert.deepEqual(choiceProblems,[]);assert.deepEqual(tagProblems,[])
 for(const r of out){
  assert(r.alertKeys.length+r.noiseKeys.length,'objective '+r.o+' has a queue item')
  assert(r.story.length+r.tickets.length,'objective '+r.o+' has a case')
  assert.deepEqual(r.unlinked,[],'objective '+r.o+' cards link to a scene')
 }
 execFileSync(process.execPath,['tools/coverage.mjs','--check'],{stdio:'inherit'})
 console.log('PASS coverage: all',out.length,'objectives appear in the queue and in a case, '+Math.round(100*met.share)+'% of cards with optional replies, and COVERAGE.md is current')
}
