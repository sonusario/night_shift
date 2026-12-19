import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {controller} from '../client/controller.js'
import {loadGame,BUILD,KEY} from '../client/system.js'
import {endings} from '../content/story-text.js'

const cache=readFileSync('sw.js','utf8')
assert(cache.includes(BUILD))
for(const dir of ['client','content','sim'])for(const file of readdirSync(dir)){
 if(file.endsWith('.js'))assert(cache.includes('./'+dir+'/'+file),file)
}
const g=loadGame()
assert.equal(g.reg.line('quest','main').length,46)
for(const q of g.reg.all('quest').filter(q=>q.line!=='side')){
 for(const s of q.steps.filter(s=>s.do==='talk'))assert(s.say?.[0],q.id)
}
for(const n of g.reg.all('npc'))assert(n.idle[0])
for(const z of g.reg.all('zone')){
 const start=z.id==='city'?{x:19,y:11}:z.portals[0]
 // locked doors count as open here: reachability, not access
 const route=(x,y)=>g.world.path(z.id,start.x+.5,start.y+.5,x+.5,y+.5,true)
 for(const p of z.portals)assert(route(p.x,p.y),p.to)
 for(const prop of z.props)assert(g.world.zone(z.id).block(prop.x,prop.y))
 for(const e of Object.values(g.s.e))if(e.pos.z===z.id)assert(route(Math.floor(e.pos.x),Math.floor(e.pos.y)),e.name)
}
console.log('ok world connectivity, solid props, story coverage and offline manifest')

const noop=()=>{}
const ctx={fillRect:noop,fillText:noop,strokeRect:noop,beginPath:noop,rect:noop,clip:noop,save:noop,restore:noop,translate:noop,scale:noop,
 measureText:s=>({width:s.length*8}),createRadialGradient:()=>({addColorStop:noop})}
const files=new Map(),store={getItem:key=>files.get(key),setItem:(k,v)=>files.set(k,v)}
const ui=controller(store,true)
let time=0
const frame=(w=390,h=844,dt=.05)=>ui.frame(ctx,w,h,time+=dt,dt)
const sizes=()=>{for(const [w,h] of [[320,568],[640,360],[1280,720],[390,844]])frame(w,h)}
const tap=id=>{
 let b=ui.buttons.find(b=>b.id===id)
 assert(b,'missing '+id+' in '+ui.buttons.map(b=>b.id))
 if(b.area&&b.y+b.h>b.area.end){ui.scrollBy(b.y+b.h-b.area.end);frame();b=ui.buttons.find(b=>b.id===id)}
 ui.tap(b.x+b.w/2,b.y+b.h/2);frame()
}
const pad=i=>{ui.pad(Array.from({length:16},(_,n)=>({pressed:n===i})),[]);frame();ui.pad([],[]);frame()}
const activity=()=>ui.g.stack.at(-1)
function arrive(){
 for(let i=0;i<900&&ui.walk;i++)frame()
 assert(!ui.walk,'route stalled')
}
sizes();tap('begin');pad(0);assert.equal(ui.page,null)
assert(files.has(KEY))
ui.key('m');sizes();tap('back')
tap('objective');arrive()
assert.equal(activity()?.who,'priya');sizes()
tap('next');sizes()
const q=activity().questions[0]
for(const value of q.answer)tap('option'+q.options.indexOf(value))
tap('submit');assert(activity().feedback.ok)
while(activity()){
 const a=activity()
 if(a.feedback||a.done)tap('next')
 else{const q=a.questions[a.i];ui.key(String(q.options.indexOf(q.answer)+1));frame()}
}
assert.equal(ui.view.tracker[0].do,'shift')
tap('objective');arrive();assert.equal(activity().kind,'terminal')
sizes();tap('start');assert(ui.g.s.shift)
ui.g.step(50);frame()
tap('suggest0');tap('send')
assert(activity().lines.some(l=>l.startsWith('[1]')))
ui.key('o');ui.key('Tab');assert.equal(ui.input,'open ')
ui.key('1');ui.key('Enter');frame()
for(const k of 'tag 1')ui.key(k)
ui.key('Enter');frame()
const tag=activity().questions[0]
tap('option'+tag.options.indexOf(tag.answer));tap('next')
assert(activity().lines.at(-1).startsWith('respond'))
sizes()
ui.save()
const resume=loadGame(files.get(KEY))
resume.step(.01);assert(!resume.net.list().some(a=>a.type==='duty'))
assert.equal(resume.s.shift.alerts[1].tag,true)
ui.g.step(500);frame();assert.equal(activity().kind,'report');sizes()
tap('next');assert.equal(ui.view.tracker[0].hint,'debrief')
pad(2);arrive();pad(0);assert(ui.g.s.quests.S01.done)
console.log('ok touch, keyboard and gamepad from introduction through S01, tagging and dawn')

for(const zone of ui.g.reg.all('zone')){
 const door=zone.portals[0]
 ui.g.ent('player').pos=zone.outdoor?{z:'city',x:18.5,y:10.5}:{z:zone.id,x:door.x+.5,y:door.y-1.5}
 sizes()
}
for(const id of ['use:laptop','use:controls','use:bus','use:home-desk']){
 ui.go(id);arrive();sizes();assert(activity(),id)
 if(id==='use:home-desk'){
  const question=activity().questions[0];question.mode='typed';sizes()
  tap('keya');assert.equal(ui.input,'a');tap('keyDel')
  for(const ch of question.answer)ui.key(ch)
  tap('send');assert(activity().feedback.ok)
 }else tap('back')
}
ui.replace(loadGame(),false);frame()
ui.g.s.money=30;ui.g.s.clock.min=1310
ui.send('travel',{zone:'lantern'});assert(ui.g.s.shift)
ui.g.s.shift.dutyAt=0;ui.g.step(.1)
const duty=ui.g.net.list().find(a=>a.type==='duty')
assert.match(ui.g.term.run('tag '+duty.id)[0],/flag/)
assert.match(ui.g.term.run('open constructor')[0],/No alert/)
assert.match(ui.g.term.run('constructor')[0],/unknown/)
for(const ending of Object.keys(endings)){ui.g.s.flags.ending=ending;ui.open('ending');sizes()}
ui.open('menu');frame();tap('save');tap('reset');tap('cancel');assert.equal(ui.page,'save')
tap('reset');tap('confirm');assert.equal(ui.page,'intro');assert.equal(loadGame(files.get(KEY)).s.money,0)
assert.throws(()=>loadGame('{"v":3}'))
assert.equal(controller({getItem:()=>'{bad'}).page,'recovery')
assert.equal(Object.keys(loadGame(JSON.stringify({v:2,seen:{0:{last:100}}})).s.seen).length,1)
console.log('ok layouts, typing, bus at shift start, duty handling, endings and save recovery')

// Follow only visible objectives. Accelerate time between actions, leaving
// the existing bot to check performance with mistakes and nightly reloads.
const run=controller({getItem:()=>null,setItem:noop})
run.begin()
const draw=(dt=0)=>run.frame(ctx,390,844,time+=dt,dt)
draw()
for(let i=0;i<6000&&!run.view.ending;i++){
 const a=run.view.activity
 if(!a){
  if(run.g.ent('player').goal){
   for(let j=0;j<1000&&run.g.ent('player').goal;j++)run.g.step(.1)
   assert(!run.g.ent('player').goal,'quest path stalled')
  }else run.key('q')
 }else if(a.kind==='terminal'){
  if(!run.view.shift)run.buttons.find(b=>b.id==='start').fn()
  else{
   for(const alert of run.g.net.list()){
    if(alert.type==='duty'){run.input='submit '+alert.id;run.submit();continue}
    run.input='tag '+alert.id+' '+run.g.reg.get('card',alert.card).concept
    run.submit()
    run.input='respond '+alert.id+' '+(alert.responses.findIndex(r=>r[0]==='fix')+1)
    run.submit()
   }
   run.g.step(28)
  }
 }else if(a.kind==='ask'&&!a.done&&!a.feedback){
  const q=a.questions[a.i]
  if(q.mode==='typed'){run.input=q.answer;run.submit()}
  else if(q.mode==='select'){
   for(const option of q.answer)run.choose(q.options.indexOf(option))
   run.key('Enter')
  }else run.choose(q.options.indexOf(q.answer))
 }else run.key('Enter')
 draw()
}
assert.equal(run.page,'ending',JSON.stringify(run.view.tracker[0]))
assert(run.g.s.flags.certified)
console.log('ok client objectives through all 46 quests, certification and ending')
