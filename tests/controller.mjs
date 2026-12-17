import assert from 'node:assert/strict'
import {game,text,tick,press,resize,pointer,clickLabel,send,win} from './canvas.mjs'

const makePad=index=>({index,mapping:'standard',id:'sim',axes:[0,0],
 buttons:Array.from({length:16},()=>({pressed:false}))})
const pad=makePad(0),spare=makePad(1)
let pads=[pad,spare]
const api=value=>Object.defineProperty(navigator,'getGamepads',{value,configurable:true})
api(()=>pads)
const hit=(i,n=1,p=pad)=>{p.buttons[i].pressed=true;tick(n);p.buttons[i].pressed=false;tick(2)}
const title=()=>game.modals.at(-1)?.title
const back=()=>hit(1)
tick()
hit(9);hit(3)
assert.equal(title(),'Controls and shortcuts')
hit(2)
assert.equal(title(),'Controls and shortcuts','X cannot execute keyboard shortcut E')
back();back()
press('3');tick(120);hit(0)
assert.equal(game.mode,'shift')
assert(!title())
pads=[pad];tick()
assert(!title(),'losing an unused controller leaves play alone')
pads=[pad,spare];tick()
const before=game.sh.t
pads=[spare];tick(40,250)
assert.equal(game.sh.t,before,'active controller loss freezes the shift immediately')
assert.equal(title(),'Menu')
assert([...text.keys()].some(t=>t.includes('Controller disconnected')))
pads=[pad,spare]
pad.buttons[9].pressed=pad.buttons[13].pressed=true
pad.axes=[1,0];tick(40)
assert.equal(title(),'Menu','reconnect with Start held')
hit(3);back();tick(40)
assert.equal(title(),'Menu')
hit(0)
assert.equal(title(),'Menu','held D-pad must not select a menu action')
pad.buttons[9].pressed=pad.buttons[13].pressed=false
pad.axes=[0,0];tick()
back()
assert(!title());assert(game.sh.t>before)

// Losing a controller after switching devices should never stop play.
press('c');pads=[];tick()
assert(!title()&&text.has('Clients'))
resize(390,844)
pads=[pad];tick();hit(5)
pointer('down',70,75,'touch');pointer('up',70,75,'touch');tick()
pads=[];tick()
assert(!title()&&text.has('❚❚'))
press('Escape');tick()
clickLabel('Controller check')
assert.equal(title(),'Controller check')
assert(text.has('Waiting for a controller'))
const paused=game.sh.t
api(undefined);tick()
assert(text.has('Gamepad API unavailable'))
api(()=>{throw Error('blocked')});tick()
assert(text.has('Controller access blocked'))
api(()=>pads)
pads=[{...pad,mapping:''}];tick()
assert(text.has('Unrecognized layout'))
pads=[null,pad];tick()
assert(text.has('Controller connected')&&text.has('Left stick centered'))
pad.axes=[-.75,.65];tick()
assert(text.has('Left stick moving'))
pad.axes=[0,0]
for(const i of [0,2,3,4,5,6,7,9,12,13,14,15]){
 hit(i,30)
 assert.equal(title(),'Controller check','test press '+i+' must stay in the panel')
}
pads=[];tick()
assert(text.has('Waiting for a controller'))
pads=[pad];tick()
back()
assert.equal(title(),'Menu')
assert.equal(game.sh.t,paused)
back();assert(!title())
hit(9);assert.equal(title(),'Menu')
// No intervening frame between blur and focus. A button held while
// returning to the page must not dismiss the pause menu.
send(win,'blur');pad.buttons[9].pressed=true;send(win,'focus');tick(25)
assert.equal(title(),'Menu')
pad.buttons[9].pressed=false;tick()
back();assert(!title())
const t=game.sh.t
send(win,'blur');tick(20,250)
assert.equal(title(),'Menu')
assert.equal(t,game.sh.t)
send(win,'focus');tick();back()
const reconnectedAt=game.sh.t
send(win,'gamepaddisconnected',{gamepad:pad})
pad.buttons[9].pressed=true;tick(30)
assert.equal(title(),'Menu')
assert.equal(reconnectedAt,game.sh.t)
console.log('PASS controller isolation, hot swap, active disconnect, reconnect, shortcuts and focus recovery')
