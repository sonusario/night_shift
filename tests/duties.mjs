// Plan 5A: duties beside the alert queue.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DUTIES,dutyFor,makeDuty,gradeDuty,dutyCards,DUTY_AT} from '../duties.js'
import {createShift,update,toggleFlag,submitDuty} from '../shift.js'
import {game,text,tick,press,pointer,send,canvas} from './canvas.mjs'

const {cards}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))
const names=new Set(cards.map(c=>c[1]))
const badOf=d=>d.items.map((it,i)=>it.bad?i:-1).filter(i=>i>=0)

// Every duty appears by night 3, so by night 4 as the plan asks.
assert.deepEqual(new Set([1,2,3].map(dutyFor)),new Set(DUTIES))

for(const kind of DUTIES){
 for(const c of dutyCards(kind))assert(names.has(c),kind+' grades a missing card: '+c)
 const where=new Set()
 for(let seed=1;seed<=400;seed++){
  const d=makeDuty(kind,seed),bad=badOf(d)
  assert(bad.length>=1&&d.items.length>=5,kind+' '+seed)
  assert.equal(new Set(d.items.map(it=>it.text)).size,d.items.length,'entries are distinct')
  for(const it of d.items)assert(it.why,kind+' explains every entry')
  bad.forEach(i=>where.add(i))
  // Renamed twin: new hosts, people, addresses and times, same answer.
  const twin=makeDuty(kind,seed,{cosmetic:seed+7919})
  assert.deepEqual(badOf(twin),bad,kind+' '+seed+' answer depends on a cosmetic detail')
  assert.deepEqual(twin.items.map(it=>it.kind||null),d.items.map(it=>it.kind||null))
  // Grading.
  assert.equal(gradeDuty(d,bad).grade,'right')
  assert.equal(gradeDuty(d,[]).grade,'wrong')
  const good=d.items.map((_,i)=>i).filter(i=>!bad.includes(i))
  assert.equal(gradeDuty(d,[...bad,good[0]]).grade,'partial')
  assert.equal(gradeDuty(d,[...bad,good[0],good[1]]).grade,'wrong')
  if(bad.length>1)assert.equal(gradeDuty(d,[bad[0]]).grade,'partial')
  assert.equal(gradeDuty(d,good).grade,'wrong')
  // Flipping the deciding facts (another fact seed, same names) changes the answer somewhere.
 }
 const flips=[...Array(400)].filter((_,s)=>JSON.stringify(badOf(makeDuty(kind,s+1)))!==JSON.stringify(badOf(makeDuty(kind,s+2)))).length
 assert(flips>200,kind+' answers vary between seeds')
 // The position of an entry gives nothing away.
 assert(where.size>=5,kind+' bad entries sit in few positions: '+[...where])
}

// In a shift: the duty arrives on its own stream and grades cards.
function shiftAt(night,seed=200){
 const sh=createShift({night,cards,seed})
 while(sh.t<DUTY_AT)update(sh,.25)
 return sh
}
{
 const byClient=new Set(Array.from({length:100},(_,i)=>shiftAt(1,i+1).queue.find(q=>q.type==='duty').client))
 assert.equal(byClient.size,5,'nearby seeds should reach all clients')
 const sh=shiftAt(1),a=sh.queue.find(q=>q.type==='duty')
 assert(a&&a.duty.kind===dutyFor(1))
 const plain=createShift({night:1,cards,seed:200});while(plain.t<DUTY_AT)update(plain,.25)
 assert.equal(sh.r(),plain.r(),'the duty never draws from the campaign stream')
 const trust=sh.trust[a.client],rep=sh.rep
 for(const i of badOf(a.duty))toggleFlag(a,i)
 assert.equal(submitDuty(sh,a).grade,'right')
 assert.equal(sh.trust[a.client],trust+2)
 assert(sh.rep>rep)
 assert.equal(sh.stats.duty.grade,'right')
 assert(sh.reviews.length>=1&&sh.reviews.every(([,g])=>g===2))
 assert.equal(submitDuty(sh,a),null,'no double submit')
}
{
 const sh=shiftAt(3),a=sh.queue.find(q=>q.type==='duty')
 const trust=sh.trust[a.client],rep=sh.rep
 sh.streak=3
 toggleFlag(a,badOf(a.duty)[0])
 assert.equal(submitDuty(sh,a).grade,'partial')
 assert.equal(sh.trust[a.client],trust);assert.equal(sh.rep,rep);assert.equal(sh.streak,0)
}
{
 const sh=shiftAt(2),a=sh.queue.find(q=>q.type==='duty'),trust=sh.trust[a.client]
 while(sh.queue.includes(a))update(sh,.25)
 assert.equal(sh.trust[a.client],trust-1)
 assert.equal(sh.stats.duty.grade,'missed')
}
{
 const sh=shiftAt(3),a=sh.queue.find(q=>q.type==='duty'),trust=sh.trust[a.client]
 const good=a.duty.items.map((_,i)=>i).filter(i=>!a.duty.items[i].bad)
 toggleFlag(a,good[0]);toggleFlag(a,good[1])
 assert.equal(submitDuty(sh,a).grade,'wrong')
 assert.equal(sh.trust[a.client],trust-2)
}

// Through the canvas: touch to open, number keys to flag, Enter to send,
// then a controller on the next night's duty.
const key=k=>{press(k);tick(2)}
const tap=prefix=>{
 const label=[...text.keys()].find(t=>t.startsWith(prefix))
 assert(label,'Missing '+prefix)
 let [x,y]=text.get(label)
 if(y<115||y>innerHeight-65){send(canvas,'wheel',{clientX:x,clientY:innerHeight/2,deltaY:y-innerHeight/2});tick(2);[x,y]=text.get(label)}
 pointer('down',x+3,y+3,'touch');pointer('up',x+3,y+3,'touch');tick(2)
}
key('3');tick(120);key('Enter')
const sh=game.sh
while(sh.t<DUTY_AT)update(sh,.25)
const a=sh.queue.find(q=>q.type==='duty')
tick();tap(a.duty.title)
assert(text.has('Rule audit')||text.has('Door log')||text.has('Port scan'))
assert(text.has(a.duty.items.length+' records  /  0 flagged'))
assert([...text.keys()].some(t=>t.startsWith(a.duty.rule.slice(0,30))),'rule is shown')
for(const i of badOf(a.duty))key(String(i+1))
assert.deepEqual([...a.flags].sort(),badOf(a.duty))
key('Enter')
assert.equal(sh.stats.duty?.grade,'right')
assert([...text.keys()].some(t=>t.startsWith('All '+badOf(a.duty).length+' found')))
// A controller reaches the entries and the send button.
key('Enter')
const b={type:'duty',duty:makeDuty('doors',9),client:0,ttl:120,flags:[],id:9999,born:sh.t,revealed:[],step:'tag'}
sh.queue.push(b);tick();tap(b.duty.title)
const pad={index:0,id:'test',mapping:'standard',axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
const hit=i=>{pad.buttons[i].pressed=true;tick(3);pad.buttons[i].pressed=false;tick(2)}
tick()
// Up from no focus wraps to the end of the screen. Walk back to an entry,
// flag it, then down past the remaining entries to Send.
hit(14);hit(12);hit(12);hit(0)
assert.equal(b.flags.length,1,'controller toggles an entry')
for(let i=b.flags[0];i<b.duty.items.length;i++)hit(13)
hit(0)
assert(!sh.queue.includes(b)&&sh.stats.duty,'controller sends the review')
console.log('PASS 5A duties: rotation, 400 renamed twins per duty, grading, own random stream, shift effects, touch, keyboard and controller')
