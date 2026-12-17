// Exercise the real event handlers and animation loop without a browser
// dependency. Record text positions, leaving pixel and font checks to Chrome.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const win=new EventTarget(),canvas=new EventTarget(),text=new Map()
const gradient=()=>({addColorStop(){}})
const ctx={
 createLinearGradient:gradient,createRadialGradient:gradient,
 measureText:t=>({width:t.length*7}),fillText:(t,x,y)=>text.set(t,[x,y])
}
for(const op of 'arc beginPath clearRect clip drawImage fill fillRect lineTo moveTo rect restore rotate roundRect save setLineDash setTransform stroke translate'.split(' '))ctx[op]=()=>{}
canvas.getContext=()=>ctx;canvas.style={}
let saved=JSON.stringify({v:2,night:12,story:2,rep:7,controls:[],trust:Array(5).fill(70),seen:{},reviews:1,
 cal:[0,0],exams:[],focusBonus:0,history:[{rep:7}],intro:true,sound:false,quiet:true})
let frame,now=0
Object.assign(globalThis,{
 window:globalThis,innerWidth:1280,innerHeight:720,devicePixelRatio:1,
 addEventListener:win.addEventListener.bind(win),requestAnimationFrame:f=>frame=f,
 matchMedia:q=>({matches:q.includes('reduced-motion')}),
 document:{getElementById:id=>id==='game'?canvas:{},createElement:()=>canvas,addEventListener(){}},
 localStorage:{getItem:()=>saved,setItem:(_,v)=>saved=v},
 fetch:async url=>({ok:url==='./content.json',json:async()=>JSON.parse(readFileSync(url,'utf8'))})
})
await import('../game.js')
const world=await import('../world.js'),game=window.__ns
function tick(count=1){while(count--){text.clear();frame(now+=1000/60)}}
const send=(target,name,props)=>target.dispatchEvent(Object.assign(new Event(name),props))
const pointer=(type,x,y,pointerType='mouse',pointerId=1)=>send(canvas,'pointer'+type,{clientX:x,clientY:y,pointerType,pointerId,button:0})
const room=(type,x,y)=>pointer(type,640+(x-216)*619/288,49+y*619/288)
const press=key=>{send(win,'keydown',{key});tick();send(win,'keyup',{key})}
const reset=()=>{world.reset();tick()}
const at=(x,y)=>assert(Math.hypot(world.position()[0]-x,world.position()[1]-y)<1e-6,'Expected '+[x,y]+', got '+world.position())
const resize=(w,h)=>{innerWidth=w;innerHeight=h;send(win,'resize');tick()}
tick()
assert.equal(game.s.quiet,false)
room('down',280,220);tick()
assert(world.position()[0]>212&&world.position()[0]<280,'walking starts before release')
room('move',145,195);tick(4);room('up',171,192);tick(60);at(171,192)
room('down',200,193);room('up',265,221);tick(60);at(265,221)
reset();room('down',270,207);tick(3);press('a')
const takeover=world.position();tick(4);room('up',270,207);tick(20);at(...takeover)
for(const cancel of [()=>room('cancel',270,207),()=>send(win,'blur')]){
 reset();room('down',270,207);tick(4)
 const p=world.position();cancel();tick(8);at(...p)
}
reset();room('down',230,205);room('move',365,170);tick(80);room('up',365,170);tick(3)
at(365,170);assert.equal(game.modals.length,0,'dragging across a label cannot activate it')
room('down',365,170);tick(70);assert.equal(game.modals.length,0)
room('up',365,170);tick(5);assert.equal(game.modals.length,1)
press('Escape');tick();assert.equal(game.modals.length,0)

// Overscroll must be bounded on the first paint as well as subsequent ones.
press('m');tick()
function wheel(dy){send(canvas,'wheel',{clientX:640,clientY:240,deltaY:dy});tick()}
const soundY=()=>text.get('Sound: off')[1]
const top=soundY();wheel(-120);assert.equal(soundY(),top)
wheel(5000);const bottom=soundY();assert(bottom<top)
tick();assert.equal(soundY(),bottom);wheel(120);assert.equal(soundY(),bottom)
resize(1280,790);const resized=soundY();tick();assert.equal(soundY(),resized)
wheel(-5000)
function clickLabel(label){
 const [x,y]=text.get(label)
 pointer('down',x+4,y+4);pointer('up',x+4,y+4);tick(2)
}
clickLabel('Reduce motion: off')
press('Escape');reset()
world.tap(280,220);tick()
assert(game.s.quiet&&world.position()[0]>212&&world.position()[0]<280)
press('m');tick();clickLabel('Instant travel: off')
press('Escape');reset();world.tap(280,220);tick();at(280,220)
press('m');tick();clickLabel('Instant travel: on')
press('Escape');reset()

resize(390,844)
pointer('down',167,691,'touch');tick(6)
const [x,y]=world.position()
assert(x>212&&Math.abs(x-212-(208-y))<1e-6,'pad diagonal')
pointer('down',324,749,'touch',2);pointer('up',324,749,'touch',2);tick(6)
pointer('up',167,691,'touch');tick(100)
assert.equal(game.modals.length,1,'holding the pad must not cancel second-finger Use')
press('Escape');reset()
pointer('down',155,375,'touch');pointer('move',250,430,'touch');pointer('up',250,430,'touch');tick(8)
assert(world.moving()&&world.position()[0]>212&&world.position()[1]>208,'touch flick still glides')
console.log('PASS motion options, held mouse, release, cancellation, stations, scroll bounds, diagonal touch and multitouch')

world.walk(2);tick(90);press('Enter');tick()
assert.equal(game.sh.campaigns.length,6)
for(const [w,h] of [[800,480],[760,480],[1280,720],[759,480],[390,844],[640,360]]){
 resize(w,h)
 if(w<760){pointer('down',w*.82,74,'touch');pointer('up',w*.82,74,'touch');tick(2)}
 const edge=w>=760?Math.min(340,Math.max(250,w*.27)):w-8
 const seen=new Set()
 for(const deltaY of [-5000,100,100,100,100,100]){
  send(canvas,'wheel',{clientX:125,clientY:185,deltaY});tick()
  for(const {actor} of game.sh.campaigns){
   const [x,y]=text.get(actor)
   assert(x>=8&&x+ctx.measureText(actor).width<edge,actor+' spills at '+w)
   if(y>=145&&y<h-65)seen.add(actor)
  }
 }
 assert.equal(seen.size,6,'campaign names reachable at '+w)
}
resize(1280,720);press('Escape');tick()
const paused=game.sh.t
tick(30);assert.equal(game.sh.t,paused)
clickLabel('End the shift now');tick()
assert.equal(game.s.story,2)
assert(game.s.followUp==null)
assert.equal(game.s.history.at(-1).caseIndex,null)
assert.equal(game.modals.at(-1).title,'Shift report · night 12')
console.log('PASS six campaigns on desktop, portrait, landscape and both sides of the layout breakpoint')

// The report, save file and Records must agree about what happened.
const {submitCase}=await import('../shift.js')
const {validSave2}=await import('../model.js')
const startNight=()=>{
 world.walk(2);tick(90);press('Enter');tick()
 assert.equal(game.mode,'shift')
}
const waitForCase=()=>{
 while(game.sh.t<61){text.clear();frame(now+=250)}
 return game.sh.queue.find(a=>a.type==='case')
}
const endNight=()=>{press('Escape');tick();clickLabel('End the shift now');tick()}
press('Enter');tick()
startNight()
const missed=waitForCase()
missed.picked=[game.sh.caseRow.row[4].split(';')[0]]
assert(!submitCase(game.sh,missed))
endNight()
const backup=JSON.parse(saved)
assert(validSave2(backup,690));assert.equal(backup.followUp.story,2)
assert.equal(backup.history.at(-1).caseIndex,2)
assert.deepEqual(backup.followUp.picked,missed.picked)
press('Enter');tick()
world.walk(1);tick(100)
wheel(5000)
clickLabel('Night 13 · The USB in the Parking Lot')
assert.equal(game.modals.at(-1).title,'Case review · S03')
assert(text.has('Needed actions'))
press('Escape');tick();press('Escape');tick()
startNight()
const follow=waitForCase()
assert.deepEqual(follow.followUp,backup.followUp)
follow.picked=game.sh.caseRow.row[3].split(';')
assert(submitCase(game.sh,follow))
const client=follow.client,before=game.s.trust[client],shift=game.sh
endNight()
assert.equal(game.s.trust[client],before+shift.trust[client]+3)
assert.equal(game.s.story,3);assert.equal(game.s.followUp,null)
console.log('PASS early exit, pause, S03 case history and next-night recovery')
