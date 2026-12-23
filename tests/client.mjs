import {spriteCache} from '../client/art.js'
import {bindPointers,padVector} from '../client/touch.js'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {controller} from '../client/controller.js'
import {SLOTS} from '../client/chords.js'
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
 const bus=z.ents.find(e=>e.kind==='travel'),start=z.id==='city'?{x:bus.x,y:bus.y}:z.portals[0]
 // locked doors count as open here: reachability, not access
 const route=(x,y)=>g.world.path(z.id,start.x+.5,start.y+.5,x+.5,y+.5,true)
 for(const p of z.portals)assert(route(p.x,p.y),p.to)
 for(const prop of z.props)assert(g.world.zone(z.id).block(prop.x,prop.y))
 for(const e of Object.values(g.s.e))if(e.pos.z===z.id)assert(route(Math.floor(e.pos.x),Math.floor(e.pos.y)),e.name)
}
console.log('ok world connectivity, solid props, story coverage and offline manifest')

const noop=()=>{}
const ctx={fillRect:noop,fillText:noop,strokeRect:noop,beginPath:noop,rect:noop,clip:noop,save:noop,restore:noop,translate:noop,scale:noop,
 measureText:s=>({width:s.length*8}),createRadialGradient:()=>({addColorStop:noop}),moveTo:noop,lineTo:noop,stroke:noop,arc:noop,fill:noop}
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
 for(let i=0;i<6000&&ui.walk;i++)frame()
 assert(!ui.walk,'route stalled '+JSON.stringify(ui.walk)+' '+JSON.stringify(ui.g.ent('player')).slice(0,400))
}
sizes();tap('begin');pad(0);assert.equal(ui.page,null)
assert(files.has(KEY))
ui.key('m');sizes();tap('back')
// Backspace backs out too (Esc also leaves full screen)
ui.key('m');frame();assert.equal(ui.page,'map');ui.key('Backspace');frame();assert.equal(ui.page,null)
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
 // stand where a door into this zone puts you
 const way=ui.g.reg.all('zone').flatMap(z=>z.portals).find(p=>p.to===zone.id)
 if(way)ui.g.ent('player').pos={z:zone.id,x:way.tx+.5,y:way.ty+.5}
 sizes()
}
{const home=ui.g.reg.all('zone').flatMap(z=>z.portals).find(p=>p.to==='home');ui.g.ent('player').pos={z:'home',x:home.tx+.5,y:home.ty+.5}}
const evlog=[];ui.g.on('*',e=>{if(!['log','alert','settled'].includes(e.type))evlog.push(e.type+(e.id?':'+e.id:'')+(e.zone?'>'+e.zone:''));if(evlog.length>30)evlog.shift()})
for(const id of ['use:laptop','use:controls','use:bus','use:home-desk']){
 ui.go(id);arrive();sizes();assert(activity(),id+' '+evlog.join(',')+' '+ui.message+' '+JSON.stringify(ui.g.ent('player').pos)+' '+JSON.stringify(ui.g.ent(id)?.pos))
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
   for(let j=0;j<5000&&run.g.ent('player').goal;j++)run.g.step(.1)
   assert(!run.g.ent('player').goal,'quest path stalled '+JSON.stringify(run.g.ent('player'))+' '+JSON.stringify(run.view.tracker[0]))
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

// Exercise the tap client separately from the typed objective walkthrough.
ui.replace(loadGame(),false);frame()
ui.go('use:home-desk');arrive();tap('back')
assert.match(ui.message,/no answers/)
ui.go('use:home-desk');arrive()
ui.answer(activity().questions[0].answer);frame();tap('back')
assert.match(ui.message,/Study saved/)
ui.go('use:lobby-reader');arrive()
assert(activity()?.questions[0].framing)
ui.answer(activity().questions[0].answer);frame();tap('next');tap('next')
ui.key('j');frame();tap('notes');sizes()
assert(ui.buttons.some(b=>b.id==='visit-lobby-reader'))
tap('back');assert.equal(ui.page,'journal')
ui.open('menu');frame();tap('sound');tap('mus-');tap('amb+');tap('sfx-')
tap('mute')
const restored=loadGame(files.get(KEY))
assert.deepEqual(restored.s.settings.mix,{mus:25,amb:75,sfx:50})
assert(restored.s.settings.mute&&restored.s.notes['lobby-reader'])
const old=JSON.parse(restored.save())
old.quests.S01={step:3,done:false,tries:0}
const migrated=loadGame(JSON.stringify(old))
assert(migrated.s.flags['badge:soc'])
assert.equal(loadGame(migrated.save()).s.quests.S01.step,4)
console.log('ok study exit, journal, sound mixer and pre-badge saves')

for(const client of g.reg.all('client')){
 ui.replace(loadGame(),false);frame()
 const contact=ui.g.reg.all('npc').find(n=>n.client===client.id)
 ui.go('npc:'+contact.id);arrive();frame();arrive()
 assert.equal(activity()?.kind,'notice',client.id)
 assert.equal(ui.g.s.visits[client.id],ui.g.s.day)
 tap('next');frame();arrive()
 assert.equal(activity()?.who,contact.id)
 tap('next')
 ui.g.do({t:'clockIn'});ui.g.step(500);frame()
 const pos=ui.g.ent('player').pos
 const entry=ui.g.reg.get('zone','city').portals.find(p=>p.to===client.id)
 assert.equal(pos.y,entry.ty+.5)
 assert.equal(pos.x,entry.tx+.5)
}
console.log('ok all five visitor logs, resumed contact routes and dawn egress')

ui.replace(loadGame(),false);frame()
ui.g.s.money=50
for(const zone of ['brightwater-yard','lantern-2'])assert.equal(ui.send('travel',{zone}),false)
assert.equal(ui.g.s.money,50)
ui.g.quests.setFlag('badge:lantern');ui.g.quests.setFlag('badge:soc');ui.g.flush()
ui.g.s.night=5
ui.go('use:console');arrive();tap('start')
const settled=[]
ui.g.on('settled',ev=>settled.push(ev))
ui.g.step(40);frame()
const active=ui.g.net.list()[0]
active.lines.push('Long alert text '.repeat(70))
tap('alert'+active.id)
assert.equal(ui.pane,'case')
for(const [w,h] of [[320,640],[640,360],[390,844]]){
 frame(w,h)
 assert(ui.max>0)
 ui.scrollBy(ui.max);frame(w,h)
 const last=ui.buttons.find(b=>b.id==='tag3')
 assert(last.y>=ui.area.top&&last.y+last.h<=ui.area.end)
 const tab=ui.buttons.find(b=>b.id==='tab-case')
 assert(tab.y+tab.h<=ui.area.top)
}
tap('evidence');assert.equal(ui.scroll,0)
tap('actions');assert(ui.scroll>0)
tap('tag0');assert(ui.g.term.model(active.id).detail.responses)
assert.match(ui.reply.lines[0],/^(Tagged:|Not quite)/)
assert.equal(ui.reply.id,active.id)
assert.equal(ui.scroll,0)
tap('actions')
tap('resp0');assert.equal(ui.pane,'queue');assert.equal(ui.receipt.id,active.id)
assert.equal(settled[0].alertType,active.type)
ui.g.s.shift.dutyAt=0;frame()
const review=ui.g.net.list().find(a=>a.type==='duty')
tap('alert'+review.id);tap('flag0');assert.deepEqual(review.flags,[0])
tap('submit');assert.equal(ui.receipt.id,review.id)
tap('tab-log');assert.equal(ui.pane,'log')
tap('tab-queue')
for(let i=0;i<120&&!ui.g.net.list().length;i++)ui.g.step(.5)
frame()
const other=ui.g.net.list()[0]
other.ttl=ui.g.s.shift.t-other.born+2
tap('alert'+other.id);ui.g.step(3);frame()
assert.equal(ui.pane,'queue')
assert(!ui.buttons.some(b=>b.id==='tag0'))
console.log('ok bus destinations, long phone alerts, tap responses, duty flags and expiry')

// Timed jobs use their own control, leaving the story objective accessible.
ui.replace(loadGame(),false)
ui.send('debug',{op:'teleport',zone:'city'})
ui.g.s.money=100
ui.send('debug',{op:'call'})
const job=ui.g.s.field.calls[0]
ui.g.s.field.day=ui.g.s.day
ui.g.s.field.offered=3 // no second call while checking expiry
job.due=650;job.until=660 // isolate the route from random travel distances
for(const [w,h] of [[320,568],[640,360],[390,844]]){
 frame(w,h)
 const button=id=>ui.buttons.find(b=>b.id===id)
 const ride=button('ride'),phone=button('phone')
 assert(phone.x+phone.w<=ride.x&&ride.y+ride.h<=button('use').y)
 assert(button('objective')&&ride.h>=44&&phone.h>=44)
}
// the bike is parked at home: the ride button walks you to it, then you get on
tap('ride');assert.equal(ui.mount,'bike');for(let i=0;i<6000&&ui.mount;i++)frame();assert.equal(ui.g.s.ride,'bike')
pad(10);assert.equal(ui.g.s.ride,null)
tap('map');sizes()
const pins=ui.buttons.filter(b=>b.id.startsWith('pin-'))
assert(pins.every(a=>pins.every(b=>a===b||Math.abs(a.x-b.x)>=26||Math.abs(a.y-b.y)>=26)))
tap('map-'+job.id);assert.equal(ui.page,'phone')
const pausedAt=ui.g.s.clock.min
sizes();assert.equal(ui.g.s.clock.min,pausedAt)
tap('back');tap('phone')
tap('route-bus');arrive()
assert.equal(activity()?.kind,'travel')
assert.equal(ui.g.s.money,100)
assert.equal(ui.buttons.find(b=>b.area).id,job.place)
tap(job.place)
assert.equal(ui.g.s.money,100-ui.g.reg.rule('travelCost'))
arrive();assert.equal(activity()?.title,job.title)
tap('back')
ui.g.s.clock.min=job.due+1;frame()
assert(!ui.buttons.some(b=>b.id==='phone'))
pad(11);assert.equal(ui.page,'phone')
assert(!ui.buttons.some(b=>b.id.startsWith('route-')))
console.log('ok phone controls, map pins, paused deadlines, bus fare and onsite arrival')


// Changing the route must not mount a vehicle later. A field route must
// finish picking up the bike before it starts the trip to the caller.
ui.replace(loadGame(),false)
ui.send('debug',{op:'teleport',zone:'city'})
ui.send('debug',{op:'own',item:'car'})
frame()
tap('ride');tap('get-bike')
assert.equal(ui.mount,'bike')
ui.key('d');frame();ui.held.clear()
assert.equal(ui.mount,null)
tap('map');sizes()
assert(ui.buttons.some(b=>b.id==='pin-B')&&ui.buttons.some(b=>b.id==='pin-C'))
tap('home')
assert.equal(ui.g.ent('player').goal.z,'home')
ui.send('debug',{op:'teleport',zone:'city'})
ui.send('debug',{op:'call'});frame()
const bikeJob=ui.g.s.field.calls[0]
bikeJob.due=1100;bikeJob.until=1110
tap('phone');tap('route-bike')
assert.equal(ui.mount,'bike')
for(let i=0;i<6000&&ui.mount;i++)frame()
assert.equal(ui.g.s.ride,'bike')
assert.equal(ui.walk?.id,'fx:'+bikeJob.id)
tap('ride');assert.equal(ui.g.s.ride,null)
assert(ui.g.s.parked.bike)
console.log('ok pickup cancellation, map vehicles, home route, field pickup and parking')

// The golden path takes a folding bike on a long trip; the 8-way pad shows when chosen.
ui.replace(loadGame(),false)
ui.send('debug',{op:'teleport',zone:'city'})
ui.send('debug',{op:'own',item:'foldbike'})
frame()
const goal=ui.view.tracker[0]
ui.track(goal);frame()
assert.equal(ui.g.s.ride,null,'do not unfold for a single step into Lantern')
const start=ui.g.reg.all('place').find(p=>ui.g.travel.tiles({z:'city',x:p.city.x+.5,y:p.city.y+.5},'lantern')>40)
ui.g.ent('player').pos={z:'city',x:start.city.x+.5,y:start.city.y+.5}
ui.track(goal);for(let i=0;i<40&&!ui.g.s.ride;i++)frame()
const far=ui.g.ent('player').goal
assert.equal(ui.g.s.ride,'bike','golden path did not take the folding bike')
assert(far,'route dropped after mounting')
delete ui.g.s.settings.pad;ui.touch=true;frame()
assert(ui.padArea,'8-way pad is not the touch default')
ui.touch=false;{const said=[];ui.frame({...ctx,fillText:t=>said.push(t)},1280,720,time,0);assert(said.some(t=>/^B · (BIKE|FOLD|PARK|RIDES)/.test(t)),'ride button lacks its key')}
ui.touch=true;frame()
assert(ui.padArea,'8-way pad not drawn')
console.log('ok golden path bike and 8-way pad')

const program=ui.g.reg.all('program').find(p=>p.card)
ui.g.s.notes['tv:'+program.id]=true
ui.open('notes')
const drawn=[]
ui.frame({...ctx,fillText:s=>drawn.push(s)},640,360,time,0)
assert(drawn.includes(program.title))
console.log('ok TV field notes')


// Simulate actual pointer events, including another finger on a HUD action.
const listeners={},fakeCanvas={addEventListener:(name,f)=>listeners[name]=f,setPointerCapture:noop}
const area={x:80,y:160,s:46},pressed=[]
const touchUI={touch:true,g:{stack:[]},padArea:area,buttons:[{x:240,y:180,w:60,h:48,id:'use'}],tap:(x,y)=>pressed.push([x,y])}
const stop=bindPointers(fakeCanvas,touchUI,noop)
const finger=(name,id,x,y)=>listeners['pointer'+name]({type:'pointer'+name,button:0,pointerId:id,pointerType:'touch',clientX:x,clientY:y})
for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
 const dir=padVector(area,80+dx*46,160+dy*46)
 assert.equal(Math.sign(dir.dx),dx);assert.equal(Math.sign(dir.dy),dy)
 assert(Math.abs(Math.hypot(dir.dx,dir.dy)-(dx||dy?1:0))<1e-8)
}
finger('down',1,106,98)
assert(touchUI.stick.dx>0&&touchUI.stick.dy<0,'whole diagonal button works')
finger('down',2,250,200);finger('up',2,250,200)
assert.deepEqual(pressed,[[250,200]]);assert(touchUI.stick.pad)
finger('move',1,80,160);assert.equal(touchUI.stick.dx,0)
finger('cancel',1,80,160);assert.equal(touchUI.stick,null)
finger('down',3,35,160);stop();assert.equal(touchUI.stick,null)
finger('up',3,35,160);assert.equal(pressed.length,1)
console.log('ok eight directions, neutral, simultaneous use, cancellation and resize')

const sprites=spriteCache(800)
const bitmap=()=>({img:{width:10,height:10}})
const oldest=bitmap(),cold=bitmap()
sprites.set('a',oldest);sprites.set('b',cold);sprites.get('a');sprites.set('c',bitmap())
assert.equal(sprites.get('a'),oldest);assert.equal(sprites.get('b'),undefined)
assert.equal(cold.img.width,0);assert.equal(sprites.bytes,800)
console.log('ok sprite pixel budget and least recently used eviction')

ui.replace(loadGame(),false)
ui.send('debug',{op:'own',item:'foldbike'})
ui.send('debug',{op:'call'});frame()
const indoorJob=ui.g.s.field.calls[0]
indoorJob.due=1100;indoorJob.until=1110
assert(!ui.view.zone.outdoor)
tap('map');assert(!ui.buttons.some(b=>b.id==='pin-B'||b.id==='get-bike'))
tap('map-'+indoorJob.id);tap('route-bike')
for(let i=0;i<2000&&!ui.g.s.ride&&ui.walk;i++)frame()
assert.equal(ui.g.s.ride,'bike')
assert.equal(ui.walk?.id,'fx:'+indoorJob.id)
console.log('ok indoor folding bike route resumes outside')

// The 3D camera: eight headings, walking relative to the screen, the turn
// controls and tap-to-walk through the 3D picker.
{
 ui.replace(loadGame(),false);frame()
 ui.send('debug',{op:'teleport',zone:'city'});frame()
 const z=ui.g.world.zone('city'),open=(x,y,r)=>{for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(z.block(x+i,y+j))return false;return true}
 let spot=null
 for(let y=10;y<z.h-10&&!spot;y++)for(let x=10;x<z.w-10&&!spot;x++)if(open(x,y,4)&&!ui.g.view().ents.some(e=>Math.hypot(e.pos.x-x,e.pos.y-y)<6))spot={x,y}
 assert(spot,'an open square in the city')
 const settle=()=>{for(let i=0;i<40;i++)frame()}
 for(let h=0;h<8;h++){
  ui.cam.heading=h;ui.g.ent('player').pos={z:'city',x:spot.x+.5,y:spot.y+.5};settle()
  const cam=()=>ui.map.cam,p=()=>ui.g.ent('player').pos
  const a=cam().project(p().x,0,p().y)
  ui.held.add('w');frame();frame();frame();ui.held.clear();frame()
  const b=cam().project(p().x,0,p().y)
  assert(b[1]<a[1]-.5&&Math.abs(b[0]-a[0])<.5+Math.abs(b[1]-a[1])*.05,'W walks up the screen at heading '+h)
  // tap a tile three steps away on screen: the route ends on that tile
  ui.g.ent('player').pos={z:'city',x:spot.x+.5,y:spot.y+.5};settle()
  const [tx,ty]=[[0,-3],[2,-2],[3,0],[2,2],[0,3],[-2,2],[-3,0],[-2,-2]][h].map((d,i)=>(i?spot.y:spot.x)+d)
  const s=cam().project(tx+.5,0,ty+.5)
  assert(!ui.map.hits.some(t=>s[0]>=t.x&&s[0]<=t.x+t.w&&s[1]>=t.y&&s[1]<=t.y+t.h),'tap lands on open ground')
  ui.tap(s[0],s[1])
  const goal=ui.g.ent('player').goal
  assert(goal&&Math.floor(goal.x)===tx&&Math.floor(goal.y)===ty,'tap-to-walk at heading '+h+' '+JSON.stringify(goal))
  ui.send('walkTo',{x:ui.g.ent('player').pos.x,y:ui.g.ent('player').pos.y})
 }
 ui.cam.heading=0;settle()
 tap('turn-right');assert.equal(ui.cam.heading,1)
 ui.key('z');assert.equal(ui.cam.heading,0)
 ui.key('c');ui.key(']');assert.equal(ui.cam.heading,2)
 pad(4);assert.equal(ui.cam.heading,1)
 ui.pad([],[0,0,1,0]);ui.pad([],[0,0,1,0]);assert.equal(ui.cam.heading,2,'right stick flick turns once');ui.pad([],[0,0,0,0])
 tap('turn-left');assert.equal(ui.cam.heading,1)
 assert.equal(ui.g.s.settings.heading,1,'heading kept with settings')
 const zoom=ui.cam.zoom;ui.wheel(-100);assert(ui.cam.zoom>zoom);ui.wheel(100);ui.wheel(100);assert(ui.cam.zoom<zoom)
 // the turn controls never overlap another control
 for(const [w,h] of [[320,568],[640,360],[390,844],[1280,720]]){
  frame(w,h)
  for(const id of ['turn-left','turn-right']){
   const t=ui.buttons.find(b=>b.id===id);assert(t,id)
   for(const o of ui.buttons)if(o!==t)assert(t.x>=o.x+o.w||t.x+t.w<=o.x||t.y>=o.y+o.h||t.y+t.h<=o.y,id+' overlaps '+o.id+' at '+w+'x'+h)
  }
 }
 console.log('ok 3D camera: 8 headings, screen-relative walking, tap-to-walk, turning and zoom controls')
}

// Controller chords: with a trigger held, every clickable thing on screen gets a
// face button or d-pad direction; the stick is never needed.
{
 const hold=(on,b=-1)=>ui.pad(Array.from({length:16},(_,n)=>({pressed:on.includes(n)||n===b,value:on.includes(n)?1:0})),[])
 const chord=(id,match=t=>t.id===id)=>{
  hold([6]);frame()
  const list=ui.chordList,i=list.findIndex(match)
  assert(i>=0,'chord target '+id)
  const page=Math.floor(i/24),layer=Math.floor(i%24/8),slot=SLOTS[i%8],trig=layer===0?[6]:layer===1?[7]:[6,7]
  for(let k=0;k<page;k++){hold([6],5);hold([6])}
  hold(trig);frame();assert.equal(ui.chord.layer,layer);assert.equal(ui.chord.page,page)
  hold(trig,slot);hold(trig);hold([]);frame()
 }
 ui.page=null;ui.g.stack.length=0;frame()
 // everything the HUD shows is reachable, and a held A doesn't also press Use
 hold([6]);frame()
 const shown=ui.buttons.filter(b=>b.w>=6&&b.h>=6)
 for(const b of shown)assert(ui.chordList.some(t=>t.id===b.id),'no chord for '+b.id)
 assert(ui.chordList.some(t=>t.world),'world labels get chords too')
 const before=ui.g.stack.length;hold([6],0);hold([6]);hold([]);frame()
 assert(ui.g.stack.length===before||ui.page,'A under LT is a chord, not Use')
 ui.page=null;ui.g.stack.length=0;frame()
 chord('menu');assert.equal(ui.page,'menu','LT chord opens the menu')
 // on a long page every row has a chord, paging with the bumpers past 24
 hold([6]);frame()
 const rows=ui.buttons.filter(b=>{const y0=Math.max(b.y,b.area?.top??0),y1=Math.min(b.y+b.h,b.area?.end??1e9);return y1-y0>=6})
 assert.equal(ui.chordList.length,rows.length,'every visible menu row has a chord');hold([]);frame()
 const help=ui.buttons.find(b=>/help/.test(b.id))
 if(help){chord(help.id);assert.equal(ui.page,'help')}
 ui.page=null;frame()
 // the drawn glyphs and legend
 const said=[];hold([7]);ui.frame({...ctx,fillText:t=>said.push(t)},390,844,time+=.05,.05);hold([]);frame()
 assert(said.some(t=>/LT \d/.test(t))&&said.some(t=>t==='A'),'chord glyphs drawn')
 console.log('ok controller chords: triggers + face buttons or d-pad reach every on-screen control, with paging')
}

// Two touches on the world own the whole gesture, including both releases.
{
 const turns=[],scales=[]
 touchUI.turn=d=>turns.push(d);touchUI.zoomBy=f=>scales.push(f)
 finger('down',4,180,80);finger('down',5,240,80)
 finger('move',5,300,80);assert.equal(scales[0],2)
 finger('move',5,180,200);assert.deepEqual(turns,[-1,-1])
 finger('up',4,180,80);finger('up',5,180,200)
 assert.equal(pressed.length,1);assert.equal(touchUI.stick,null)
 touchUI.padArea=null
 finger('down',6,170,60);finger('move',6,190,60);assert(touchUI.stick)
 finger('down',7,240,60);assert.equal(touchUI.stick,null)
 finger('cancel',7,240,60);finger('up',6,190,60)
 assert.equal(pressed.length,1)
}
{
 const phone=controller({getItem:()=>null,setItem:noop},true)
 phone.begin();phone.g.stack.length=0
 const frames=(n,t)=>{for(let i=0;i<n;i++)phone.watchFrame(t)}
 frames(50,.05);frames(120,1/60);assert(!phone.autoLow)
 phone.open('menu');frames(100,.06);assert(!phone.autoLow)
 phone.open(null);frames(85,.05);assert(phone.autoLow)
 assert.notEqual(phone.g.s.settings.gfx,'chunky')
 phone.g.s.settings.gfx='sharp';phone.autoLow=false;frames(90,.05);assert(!phone.autoLow)
}
console.log('ok pinch, twist, cancellation and session picture fallback')

// Every closable menu backs out with Esc, Backspace and its back button: roof hatches too
{
 const t=controller({getItem:()=>null,setItem:noop});t.begin();t.frame(ctx,390,844,time,0)
 const hatch=t.g.reg.all('zone').flatMap(z=>(z.ents||[]).filter(e=>e.kind==='mesh'))[0]
 for(const how of ['Escape','Backspace','button']){
  t.g.mesh.open(hatch.place);t.frame(ctx,390,844,time,0)
  assert.equal(t.g.stack.at(-1)?.kind,'mesh')
  if(how==='button')t.buttons.find(b=>b.id==='back').fn();else t.key(how)
  assert.notEqual(t.g.stack.at(-1)?.kind,'mesh','mesh menu stuck after '+how)
 }
}
console.log('ok every menu backs out with Esc, Backspace or its back button')
