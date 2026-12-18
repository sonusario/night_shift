import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {journey,stops,arrived,modeFor,hazards} from '../travel.js'
import {validSave2} from '../model.js'
import {game,text,tick,press,resize,storage,pointer} from './canvas.mjs'
import {update} from '../shift.js'
const {cards}=JSON.parse(readFileSync('content.json'))
assert.deepEqual(new Set(stops.map(s=>modeFor(s.km))),new Set(['Walk','Car','Train','Bus','Plane']))
for(const h of hazards)assert(cards.some(c=>c[1]===h.card&&c[0]))
for(const p of stops)for(let n=1;n<=100;n++){
 const t=journey(p,n)
 let reachable=[1]
 for(const row of t.lanes){
  reachable=row.filter(l=>reachable.some(a=>Math.abs(a-l)<=1))
  assert(reachable.length,'unreachable '+p.name)
 }
 assert(!t.fast)
 const visits=arrived([],p,n)
 assert(journey(p,n,visits).fast)
 assert.equal(journey(p,n,visits).hazard,null)
 assert(journey(p,n+1,visits).hazard)
}
for(const trips of [null,{},[null],[{id:'unknown',night:1}],[{id:'home',night:-1}],Array(2).fill({id:'home',night:1})]){
 assert(!validSave2({...game.s,trips},cards.length))
}
const key=k=>{press(k);tick(2)},title=()=>game.modals.at(-1)?.title
resize(390,844);tick()
key('g');assert.equal(title(),'Travel map')
key('1');key('Enter');key('2')
assert([...text.keys()].join(' ').includes('Dead end'))
key('Escape');assert(!game.s.trips);key('Escape')
const before=game.s.reviews
for(const [i,p] of stops.entries()){
 key('g');key(String(i+1))
 const t=journey(p,game.s.night)
 assert(!text.has('Fast travel'))
 key('Enter')
 for(const lane of [t.lanes[1][0],t.lanes[1][0],t.lanes[2][0]])key(String(lane+1))
 assert(text.has('On the way'))
 key(String(1+t.hazard.right));key('Enter')
 assert(title().includes(['Market','Home'][i]||p.name))
 key('Escape')
 assert.equal(game.s.trips.length,i+1)
}
assert.equal(game.s.reviews,before+stops.length)
const saved=JSON.parse(storage.get('lantern.v2'))
assert(validSave2(saved,cards.length));assert.deepEqual(saved.trips,game.s.trips)
key('g');key('1')
const [x,y]=text.get('Fast travel')
for(const event of ['down','up'])pointer(event,x+2,y+2,'touch')
tick(2);assert(title().includes('Market'))
assert.equal(game.s.reviews,saved.reviews);key('Escape')
// Navigate from Close to Fast travel with a standard controller.
const pad={index:0,id:'test',mapping:'standard',axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
const hit=i=>{pad.buttons[i].pressed=true;tick(3);pad.buttons[i].pressed=false;tick(2)}
key('g');key('1');hit(13);hit(13);hit(0)
assert(title()?.includes('Market'));key('Escape')
// An off-duty visit unlocks fast travel but cannot remove S03's warning.
resize(1280,720);key('3');tick(120);key('Enter')
const sh=game.sh
while(!sh.queue.some(a=>a.type==='case'))update(sh,.25)
tick()
const tap=prefix=>{
 const k=[...text.keys()].find(t=>t.startsWith(prefix))
 assert(k,prefix)
 const [x,y]=text.get(k)
 for(const event of ['down','up'])pointer(event,x+3,y+3,'touch')
 tick(2)
}
tap('Case · The USB')
const time=sh.t
tap('Drive to Copperline');key('f');tick(15,250)
assert(text.has('On the way'));assert.equal(sh.t,time)
key('3');key('Enter')
assert.equal(sh.place,'site');assert.equal(sh.t,time)
assert.equal(game.s.seen[cards.findIndex(c=>c[1]===hazards[1].card)].grade,0)
console.log('PASS 5F routes, all stops, saved arrivals, cancellation, fast travel and S03 hazard with frozen clock')
