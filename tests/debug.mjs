import assert from 'node:assert/strict'
import {game,world,text,storage,writes,reloads,tick,press,resize,pointer,wheel} from './canvas.mjs'
import {controls} from '../threats.js'
import {cases} from '../cases.js'
import {validSave2} from '../model.js'

const key='lantern.v2',original=storage.get(key),initial=writes
const menu=()=>{press(game.mode==='hub'?'m':'Escape');tick()}
function tap(label,type='mouse'){
 const match=()=>[...text.keys()].find(k=>k===label||k.startsWith(label+' · '))
 const name=match()
 assert(name,'No button for '+label+' in '+game.modals.at(-1)?.title)
 let [x,y]=text.get(name)
 if(y<95||y>innerHeight-95){wheel(y-innerHeight/2);[x,y]=text.get(name)}
 assert(y>=60&&y<innerHeight-18,'Offscreen '+name+' at '+y)
 pointer('down',x+2,y+3,type);pointer('up',x+2,y+3,type);tick(2)
}
tick()
world.walk(2);tick(90);press('Enter');tick()
const normal=game.sh,profile=game.s
menu()
const paused=normal.t
tap('Start debug mode')
tap('Night 12');press('6');press('Enter');tick()
tap('Seed 1');press('2');press('0');press('0');press('Enter');tick()
tap('Edit progress');tap('100 rep');press('Escape');tick();tap('Start paused shift')
assert.equal(game.s.night,6);assert.equal(game.s.rep,100)
tick(25);assert.equal(game.sh.t,0)
const events=()=>game.sh.queue.map(a=>[a.type,a.born,a.client,a.card,a.choices])
menu();tap('+60 s')
const queue=events()
assert.equal(game.sh.t,60);assert(queue.length>1)
menu();tap('Restart scenario')
menu();tap('Go to case')
assert.deepEqual(events(),queue);assert(text.has('The USB in the Parking Lot'))
menu();tap('Resume queue and clock');tick(60);assert(game.sh.t>60)
menu();tap('Freeze clock')
const freeze=game.sh.t
tick(40);assert.equal(game.sh.t,freeze)
menu();tap('Advance to dawn')
assert.equal(game.s.followUp.story,2);assert.equal(game.s.night,7)
press('Enter');tick()
menu();tap('Reduce motion: off');assert(game.s.quiet)
assert(!text.has('Import save file')&&!text.has('Reset all progress'))
tap('Exit debug mode')
assert.equal(game.sh,normal);assert.equal(game.sh.t,paused)
assert.equal(game.s,profile);assert.equal(writes,initial)
assert.equal(storage.get(key),original)
assert.equal(game.modals.at(-1).title,'Menu')

// Copy and live edits must not alias the regular profile. The desk
// shortcut supplies both documents. Restart discards live edits.
const back=()=>{press('Escape');tick()}
tap('Start debug mode')
tap('Edit progress')
assert(text.has('Your saved game (read only)'))
tap('Reputation');press('4');press('2');press('Enter');tick()
tap('Extra focus at shift start');press('4');press('Enter');tick()
tap('Client trust');tap('Harbor trust');press('8');press('8');press('Enter');tick()
back();back()
tap('Evidence');tap('Broken seal');tap('Follow-up');tap('Open S03 workstation')
assert.equal(game.sh.place,'desk');assert(game.sh.inv.have.has('bag')&&game.sh.inv.have.has('handoff'))
assert.equal(game.s.rep,42);assert.equal(game.sh.inv.v.custody,'broken')
assert(game.sh.followUp.missed)
assert.equal(game.s.trust[0],88);assert.notEqual(profile.trust[0],88)
assert(game.sh.focus>=10)
menu();tap('Edit progress');tap('Focus now');press('0');press('Enter');tick()
tap('Client trust and integrity');tap('Harbor integrity');press('3');press('0');press('Enter');tick()
back();tap('Deploy all controls')
assert.equal(game.sh.owned.size,controls.length)
assert.equal(game.sh.focus,0);assert.equal(game.sh.integrity[0],30)
back();tap('Restart scenario')
assert.equal(game.sh.place,'desk');assert.equal(game.sh.integrity[0],100)
menu();tap('Change scenario');tap('Visit parking lot')
assert.equal(game.sh.place,'site')
menu();tap('Exit debug mode')
assert.equal(game.sh,normal);assert.equal(writes,initial)
assert.equal(JSON.stringify(profile),original)
console.log('PASS progress editor, comparisons, direct S03 access, resource isolation and restart')

// Drive the actual picker, across both chapter groups and the ticket deck.
resize(390,844)
tap('Start debug mode','touch')
const name=i=>(i<40?'S':'T')+String(i%40+1).padStart(2,'0')
tap('Edit progress');tap('All controls');press('Escape');tick()
for(let i=0;i<cases.length;i++){
 if(i){menu();tap('Change scenario')}
 tap(i===0?'S03':name(i-1),'touch')
 if(i===20||i===40)tap(i===20?'S21–40':'Tickets','touch')
 tap(name(i),'touch')
 tap('Start paused shift','touch')
 assert.equal(game.sh.owned.size,controls.length)
 assert.equal(game.sh.caseRow.id,name(i))
 menu();tap('Go to case','touch')
 assert.equal(game.sh.t,60)
 assert.equal(game.sh.caseRow.row,cases[i])
 assert(game.sh.queue.some(a=>a.type==='case'))
}
menu();tap('Change scenario');tap('T20');tap('Free shift');tap('Open debug office')
assert.equal(game.mode,'hub')
world.walk(2);tick(90);press('Enter');tick()
assert.equal(game.sh.caseRow,null);menu();tap('Advance to dawn')
assert(game.s.followUp==null);press('Enter');tick()
menu();tap('Exit debug mode')
assert.equal(game.sh,normal);assert.equal(writes,initial)
assert.equal(storage.get(key),original)
console.log('PASS 60 scenarios, free shift, seeded replay, clock controls, settings and suspended shift isolation')

// Reset is cancellable, optional backup is valid, and the only keys
// removed on confirmation are Night Shift's current and fallback saves.
resize(640,360)
tap('Reset all progress','touch');tap('Keep my progress','touch')
assert.equal(writes,initial)
tap('Reset all progress');press('Escape');tick()
assert.equal(writes,initial)
let imported,exported
document.createElement=tag=>{
 if(tag==='input')return {files:[{text:async()=>JSON.stringify(backup)}],click(){imported=this.onchange()}}
 assert.equal(tag,'a')
 return {click(){exported=this.href}}
}
tap('Reset all progress')
tap('Export backup')
const backup=JSON.parse(await (await import('node:buffer')).resolveObjectURL(exported).text())
assert(validSave2(backup,690));assert.deepEqual(backup,profile)
press('Escape');tick()
tap('Import save file');await imported;tick()
assert.equal(game.modals.at(-1).title,'Replace progress?')
tap('Replace')
assert.equal(reloads,1);assert.equal(storage.get(key),original)
press('Escape');tick()
tap('Reset all progress')
const remove=localStorage.removeItem
localStorage.removeItem=()=>{throw Error('Storage unavailable')}
tap('Erase save and restart')
assert.equal(reloads,1);assert.equal(storage.get(key),original)
localStorage.removeItem=remove
tap('Erase save and restart')
assert.equal(reloads,2);assert.deepEqual([...storage],[['other','keep']])
console.log('PASS reset cancellation, save round trip, storage denial, v1/v2 removal and unrelated data retention')
