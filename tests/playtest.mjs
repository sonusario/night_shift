// The optional playtest log (plan 2A and 4D): it stays silent until the
// tester turns it on, records a real shift through the game loop, skips
// debug sessions, and the summary leaves menu time out of every duration.
import {finishDrive} from './route-helper.mjs'
import assert from 'node:assert/strict'
import {recorder,summarise,stats,caseId,LOG_KEY} from '../playtest.js'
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

// Visible time accumulates across visits. Exclude the initial help panel,
// time in Maps, another item and a whole debug detour. A result reopening
// on mobile must not count twice. Pending work still expires at dawn.
{
 let ms=0
 const r=recorder({getItem:()=>null,setItem(){}},()=>ms)
 r.set(true)
 const base={mode:'shift',night:1,story:0,t:0,sel:null,queue:[1,2,3],place:'console',device:'keyboard',pad:false,
  labels:{3:{title:'Unread',kind:'ask'}}}
 const frame=(t,details)=>{ms=t*1000;r.observe({...base,...details})}
 frame(0,{modal:'How the console works'})
 frame(30,{sel:1,title:'First',kind:'alert'})
 frame(32,{sel:2,title:'Second',kind:'ask'})
 frame(38,{sel:2,outcome:'right',queue:[1,3]})
 frame(39,{queue:[1,3]})
 frame(40,{sel:2,outcome:'right',queue:[1,3]})
 frame(41,{queue:[1,3],modal:'Menu'})
 r.observe(null)
 frame(75,{queue:[1,3],modal:'Menu'})
 frame(80,{queue:[1,3],sel:1,title:'First',kind:'alert',device:'gamepad',pad:true})
 frame(82,{queue:[1,3]})
 frame(90,{queue:[1,3],sel:1,title:'First',kind:'alert'})
 frame(91,{queue:[3],sel:1,outcome:'wrong'})
 frame(92,{mode:'hub',queue:null,night:2})
 const [run]=r.runs()
 assert.equal(r.runs().length,1)
 assert.deepEqual(run.items.map(i=>[i.title,i.seconds,i.outcome]),[['Second',6,'right'],['First',5,'wrong'],['Unread',null,'expired']])
 assert.deepEqual(stats(run),{answered:2,expired:1,unfinished:0,median:5.5})
 assert.equal(run.seconds,23)
 assert.equal(run.inputs.find(i=>i.device==='gamepad').at,11)
 assert.equal(caseId(40),'T01')
 assert.equal(caseId(59),'T20')
 const blocked=recorder({getItem(){throw Error()},setItem(){throw Error()}})
 blocked.set(true);assert(!blocked.saved&&blocked.count===1)
 console.log('PASS timed revisits, hidden panes, modal and debug time, dawn, even medians and unavailable storage')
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
press('m');tick();tap('Playtests')
assert(text.has('Playtest log: off'))
tap('Playtest log: off')
assert(text.has('Playtest log: on'))
press('Escape');tick();press('Escape');tick()
world.walk(2);tick(90);press('Enter');tick()
const sh=game.sh
while(!sh.queue.some(a=>a.type==='case'))update(sh,.25)
tick();tap('Case · The USB');tick()
tap('Drive to Copperline');tick(3);finishDrive()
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
press('Escape');tick();tap('Exit debug mode');tick()
assert.equal(game.sh,sh)
assert.equal(summarise(events()).length,1,'returning from debug keeps the shift intact')
console.log('PASS playtest log: off by default, menu time excluded, shift and S03 steps recorded, debug ignored')
