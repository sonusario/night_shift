// Plan 4B and 4C through the real game loop: drive to the lot, collect the
// handoff record and the bag, work the case at the workstation, submit, and
// see Copperline's answer at dawn.
import assert from 'node:assert/strict'
import {game,world,text,tick,press,pointer,send,canvas,storage} from './canvas.mjs'
import {update} from '../shift.js'
import {answerOf,keyLines,lineText,decisions} from '../investigation.js'

// Scroll the panel under the text until it sits well inside the screen.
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
tick()
function startNight(){
 world.walk(2);tick(90);press('Enter');tick()
 const sh=game.sh
 assert(sh.inv,'S03 runs as an investigation');assert.equal(sh.place,'console')
 while(!sh.queue.some(a=>a.type==='case'))update(sh,.25)
 tick();tap(game.s.followUp?'Follow-up · The USB':'Case · The USB');tick()
 assert(text.has('The USB in the Parking Lot'))
 return sh
}
function visitSite(sh){
 const before=sh.t
 tap('Drive to Copperline');tick(3)
 assert.equal(sh.place,'site');assert(sh.t>=before+8,'driving takes shift time')
 assert([...text.keys()].some(k=>k.includes('Walk to Walt')))
 world.walk(0);tick(240)
 tap('Take the handoff record');assert(sh.inv.have.has('handoff'))
 world.walk(1);tick(240)
 tap('Take it to the lab');assert(sh.inv.have.has('bag'))
 tap('Drive back');assert.equal(sh.place,'console')
}
const files={'Handoff record':'handoff','Evidence bag':'bag','Sandbox report':'sandbox','Threat feed':'feed','Removable media policy':'policy'}
function work(sh,decision,citeKeys){
 tap('Open workstation');assert.equal(sh.place,'desk')
 const v=sh.inv.v
 for(const [d,id] of Object.entries(files)){
  tap(d);tick()
  for(const l of v.lines[id])if(citeKeys&&l.key){const first=[...text.keys()].find(k=>l.text.startsWith(k)&&k.length>12);assert(first,'line drawn: '+l.text);tap(first)}
 }
 if(citeKeys)assert.deepEqual([...sh.inv.cited].sort(),keyLines(v).map(l=>l.id).sort())
 else{tap('Removable media policy');tap('Never connect found media')}
 tap('Write finding');tick()
 tap('○ '+decisions.find(d=>d.id===decision).text.slice(0,20));assert.equal(sh.inv.decision,decision)
 tap('Submit finding');tick()
 assert.equal(sh.place,'console')
}
function dawnReport(sh){
 while(!sh.done)update(sh,1)
 tick(3)
 assert([...text.keys()].some(k=>k.startsWith('Femi Adeyemi at dawn')),'dawn response in the report')
 press('Enter');tick(3)
}
// Night 12: plug it in. Wrong call, follow-up saved.
let sh=startNight()
visitSite(sh)
const first=sh.inv.v,want=answerOf(first)
work(sh,'owner',false)
assert.equal(sh.caseDone,'wrong');assert(text.has('Wrong call.'))
dawnReport(sh)
assert.equal(game.s.followUp.story,2);assert.equal(game.s.followUp.picked[0],'owner')
assert.equal(JSON.parse(storage.get('lantern.v2')).followUp.night,12,'follow-up saved')
// Night 13: the same evidence comes back. Work it properly.
sh=startNight()
assert.deepEqual(sh.inv.v,first,'the follow-up shows the same evidence')
assert([...text.keys()].some(k=>k.startsWith('Last time: Plug it')))
visitSite(sh)
work(sh,want,true)
assert.equal(sh.caseDone,'right');assert(text.has('Finding accepted.'))
dawnReport(sh)
assert(!game.s.followUp,'no follow-up after a right finding');assert.equal(game.s.story,3,'the story moves on')
console.log('PASS S03 site visit, workstation citations, wrong call and follow-up with the same evidence, right finding and dawn responses ('+want+')')
