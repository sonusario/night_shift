// The canvas loop reads the standard Gamepad API. Physical hardware is
// still needed for pairing, ergonomics and platform-specific validation.
import assert from 'node:assert/strict'
import {game,world,text,tick,press,resize,pointer} from './canvas.mjs'
const pad={connected:true,index:0,id:'test',mapping:'standard',buttons:Array.from({length:16},()=>({pressed:false})),axes:[.10,-.12]}
let pads=[pad]
Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
const hit=(i,n=1)=>{pad.buttons[i].pressed=true;tick(n);pad.buttons[i].pressed=false;tick(2)}
const idle=world.position()
tick(20)
assert.deepEqual(world.position(),idle)
assert(!text.has('Start'),'stick noise cannot take over hints')
pad.axes=[.86,0];tick(8)
assert(world.position()[0]>idle[0]);assert(text.has('Start'))
pad.axes=[0,0];tick()
const down=()=>hit(13),accept=()=>hit(0),back=()=>hit(1)
down();down();down();down();hit(0,140)
assert.equal(game.modals.at(-1).title,'LanternOS · SOC console','held A does not start shift twice')
accept();assert.equal(game.mode,'shift')
hit(9,30);const t=game.sh.t
assert.equal(game.modals.at(-1).title,'Menu')
tick(10);assert.equal(game.sh.t,t)
pads=[];tick()
assert([...text.keys()].some(k=>k.includes('Tab select')))
pads=[pad];pad.buttons[0].pressed=true;tick(6)
assert.equal(game.modals.at(-1).title,'Menu','held on reconnection')
pad.buttons[0].pressed=false;tick()
back();resize(390,844)
hit(4);assert(text.has('Clients'))
// The shoulder shortcut focuses the first client even on a newly opened tab.
accept();assert.equal(game.modals.at(-1).title,'Client profile')
assert(text.has('Harbor Street Clinic'))
back();assert(text.has('Clients'))
down();accept();assert(text.has('Copperline Credit Union'),'Back restores client focus')
back()
pointer('down',70,75,'touch');pointer('up',70,75,'touch');tick(2)
assert(text.has('Queue')&&text.has('❚❚'),'touch remains live')
hit(9);assert([...text.keys()].some(k=>k.startsWith('D-pad select')))
down();down();down();accept()
assert(game.modals.at(-1).title.startsWith('Shift report'))
accept();assert.equal(game.mode,'hub')
assert.equal(game.modals.length,0)

// Keyboard only. Check the dynamic letter assigned to an action, ensuring
// it can be invoked even if the target was outside the visible viewport.
resize(1280,720)
press('/');tick()
const action=label=>{
 const entry=[...text.keys()].find(k=>k.endsWith('·  '+label))
 assert(entry,'No shortcut for '+label)
 for(const key of entry.split(' ')[0])press(key.toLowerCase())
 tick(3)
}
action('Walk to Start shift');tick(120)
assert.equal(game.modals.at(-1).title,'LanternOS · SOC console')
press('Enter');tick()
press('c');press('Enter');tick()
assert.equal(game.modals.at(-1).title,'Client profile')
press('Escape');tick()
press('Escape');tick();assert.equal(game.modals.at(-1).title,'Menu')
press('/');tick()
action('End the shift now')
assert(game.modals.at(-1).title.startsWith('Shift report'))
press('Enter');tick()
assert.equal(game.mode,'hub')
console.log('PASS keyboard and simulated gamepad shifts, client profile, drift, touch switching, reconnection and shortcut actions')
