// A single temporary shift on a phone-sized canvas. Use the real controls,
// clock and menu rather than mutating the player's save or the queue.
import {finishDrive} from './route-helper.mjs'
import assert from 'node:assert/strict'
import {game,world,text,storage,tick,press,resize} from './canvas.mjs'
import {LOG_KEY,summarise,stats} from '../playtest.js'

const profile=game.s,position=world.position(),original=storage.get('lantern.v2')
const log=()=>JSON.parse(storage.get(LOG_KEY))
const title=()=>game.modals.at(-1)?.title
const has=t=>[...text.keys()].some(k=>k.includes(t))
const key=k=>{press(k);tick(2)}
function action(prefix){
 key('/')
 const entry=[...text.keys()].find(k=>k.includes('·  '+prefix))
 assert(entry,'Missing '+prefix+' in '+[...text.keys()].slice(-14).join(', '))
 for(const ch of entry.split(' ')[0])key(ch.toLowerCase())
}
function menu(){key('m');assert.equal(title(),'Menu')}
function settings(){menu();action('Playtests');assert.equal(title(),'Playtests')}
const back=()=>key('Escape')
const restored=()=>{
 assert.equal(storage.get('lantern.v2'),original)
 assert.equal(game.s,profile)
 assert.deepEqual(world.position(),position)
}
resize(390,844)
settings()
action('Try S03')
assert.equal(game.s.night,3)
assert.equal(game.s.story,2)
assert.equal(log().on,false,'trial consent never persists as regular consent')
key('Enter')
menu()
assert(!has('Reset all progress')&&!has('Import save file')&&!has('Start debug mode'))
action('Reduce motion')
assert.notEqual(game.s.quiet,profile.quiet)
action('Exit playtest')
restored()
assert.equal(summarise(log().events).length,0)

// Stay on the keyboard to work an alert, view a client and run S03.
settings();action('Try S03');key('Enter')
key('3');tick(120);key('Enter');key('Enter')
assert.equal(game.mode,'shift')
assert.equal(title(),undefined)
key('/');assert(has('E opens the first queue'));back()
key('c');key('Enter')
assert.equal(title(),'Client profile')
back();key('q')
tick(165,250)
key('e');key('1');key('1')
assert.equal(game.sh.stats.handled,1)
key('q');tick(80,250)
action('Copperline · Case')
assert(has('Drive to Copperline'))
const time=game.sh.t
action('Drive to Copperline');finishDrive()
assert.equal(game.sh.place,'site')
key('1');tick(120);action('Take the handoff')
key('2');tick(120);action('Take it to the lab')
key('Backspace');action('Open workstation')
assert.equal(game.sh.place,'desk')
key('1')
key('/');assert(has('workstation apps'));back()
action('Cite')
assert.equal(game.sh.inv.cited.length,1)
key('6');action('○');action('Submit finding')
assert.equal(game.sh.place,'console')
assert(game.sh.t>=time&&game.sh.t-time<1,'only time after submission counts')
tick(1200,250)
assert(title().startsWith('Shift report'))
key('Enter');assert.equal(title(),'How was the shift?')
action('Barely');action('Evidence');action('Cases')
action('Save feedback')
assert.equal(title(),'Playtest results')
restored()
const [run]=summarise(log().events)
assert(run.trial&&run.end&&!run.early)
assert.equal(stats(run).answered,2)
assert.equal(run.feedback['Reading time'],'Barely')
assert(run.steps.some(s=>s.step==='at desk'))
assert.deepEqual(run.inputs.map(i=>i.device),['keyboard'])
action('Case');assert(has('at desk'))
action('Inputs');assert(has('keyboard'))
back()

// Leave a second run early with ordinary recording enabled. Separate
// forfeited work from missed deadlines and allow skipping all feedback.
settings();action('Playtest log');assert.equal(log().on,true)
action('Try S03');key('Enter');key('3');tick(120);key('Enter');key('Enter')
tick(120,250)
menu();action('End the shift now');key('Enter');back()
assert.equal(title(),'Playtest results')
assert.equal(log().on,true)
const early=summarise(log().events).at(-1)
assert(early.early&&stats(early).unfinished>0&&!stats(early).expired)
assert(!early.feedback)
back();restored()
settings();action('Playtest log');assert(!log().on)
action('Review shifts');action('Night 3')
assert.equal(title(),'Playtest results')
back();back();action('Clear playtest log');action('Keep results')
assert(log().events.length)
action('Clear playtest log');action('Erase results')
assert.equal(log().events.length,0)
restored()
console.log('PASS keyboard trial through dawn, S03, local review, feedback, opt-in, early exit, clear and save isolation')
