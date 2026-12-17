// The optional playtest log (plan 2A and 4D): it stays silent until the
// tester turns it on, records a real shift through the game loop, skips
// debug sessions, and the summary leaves menu time out of every duration.
import assert from 'node:assert/strict'
import {recorder,summarise,LOG_KEY} from '../playtest.js'
import {game,world,text,tick,press,pointer,send,canvas,storage} from './canvas.mjs'
import {update} from '../shift.js'

// Pure recorder and summary with a fake clock.
{
 const store=new Map(),api={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}
 let ms=0
 const r=recorder(api,()=>ms)
 const base={mode:'shift',night:1,story:0,t:0,sel:null,queue:[1,2],place:'console'}
 r.observe(base);assert.equal(r.count,0,'off by default');assert(!store.has(LOG_KEY))
 r.set(true);r.observe({...base,mode:'hub'})
 ms=1000;r.observe(base)
 ms=3000;r.observe({...base,sel:1,kind:'alert',title:'Port sweep'})
 ms=4000;r.observe({...base,sel:1,kind:'alert',title:'Port sweep',modal:'Menu'})
 ms=64000;r.observe({...base,sel:1,kind:'alert',title:'Port sweep'})
 ms=70000;r.observe({...base,sel:1,kind:'alert',outcome:'right',queue:[2]})
 ms=80000;r.observe({...base,sel:null,queue:[]})
 ms=90000;r.observe({...base,mode:'hub',night:2,queue:null})
 const [shift]=summarise(JSON.parse(r.json()).events)
 assert.equal(shift.night,1)
 assert.deepEqual(shift.items.map(i=>[i.id,i.outcome,i.seconds]),[[1,'right',7],[2,'expired',null]],'menu time is excluded')
 assert(recorder(api,()=>ms).on,'the setting survives a reload')
 r.clear();assert.equal(r.count,0)
}

// Through the game: the canvas harness profile is night 12 on S03.
function tap(prefix){
 let name=[...text.keys()].find(k=>k.startsWith(prefix))
 assert(name,'Nothing drawn starting with '+prefix)
 let [x,y]=text.get(name)
 for(let i=0;i<4&&(y<110||y>innerHeight-60);i++){
  send(canvas,'wheel',{clientX:x,clientY:Math.max(120,Math.min(innerHeight-80,y)),deltaY:y-innerHeight/2});tick()
  name=[...text.keys()].find(k=>k.startsWith(prefix));[x,y]=text.get(name)
 }
 pointer('down',x+2,y+3);pointer('up',x+2,y+3);tick(2)
}
const events=()=>JSON.parse(storage.get(LOG_KEY)||'{"events":[]}').events
tick()
press('m');tick()
assert(text.has('Playtest log: off'))
tap('Playtest log: off')
assert(text.has('Playtest log: on'))
press('Escape');tick()
world.walk(2);tick(90);press('Enter');tick()
const sh=game.sh
while(!sh.queue.some(a=>a.type==='case'))update(sh,.25)
tick();tap('Case · The USB');tick()
tap('Drive to Copperline');tick(3)
assert.equal(sh.place,'site')
const kinds=events().map(e=>e.e)
for(const k of ['start','shift','open','place'])assert(kinds.includes(k),'records '+k)
assert(events().some(e=>e.e==='open'&&e.kind==='case'))
const [run]=summarise(events())
const steps=run.steps.map(s=>s.step)
assert(steps.indexOf('case opened')>=0&&steps.indexOf('case opened')<steps.indexOf('at site'),steps.join(', '))

// Debug sessions leave the log alone.
press('Escape');tick();tap('Start debug mode');tap('Start paused shift');tick()
const before=events().length
press('Escape');tick();tap('Go to case');tick(10)
assert.equal(events().length,before,'nothing recorded in debug')
console.log('PASS playtest log: off by default, menu time excluded, shift and S03 steps recorded, debug ignored')
