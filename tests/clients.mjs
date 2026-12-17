import assert from 'node:assert/strict'
import {game,world,canvas,text,tick,press,resize,pointer,send,clickLabel} from './canvas.mjs'
import {clients} from '../threats.js'
import {advanceDebug} from '../debug.js'

const has=prefix=>[...text.keys()].some(label=>label.startsWith(prefix))
const tap=(label,type='mouse')=>{
 const [x,y]=text.get(label)
 assert(y>=0&&y<innerHeight,'Offscreen '+label)
 pointer('down',x,y+2,type);pointer('up',x,y+2,type);tick(2)
}
const menu=()=>{press('Escape');tick()}
tick()
press('m');tick();clickLabel('Start debug mode')
clickLabel('Seed 1');press('2');press('0');press('0');press('Enter');tick()
clickLabel('Start paused shift')
const sh=game.sh
assert.equal(sh.t,0)

// No items yet. Keyboard can select the first client and clear the filter.
press('Tab');press('Tab');press('Enter');tick()
assert(sh.clientFilter==null&&game.modals.at(-1)?.title==='Client profile')
assert(has('Harbor Street Clinic')&&has('Contact · Rosa')&&has('Trust 70%')&&has('Integrity 100%'))
press('Tab');press('Tab');press('Tab');press('Enter');tick()
assert.equal(sh.clientFilter,0)
assert(has('No open items for Harbor.'))
assert(has('Trust 70%')&&has('All clients'))
tap('All clients')
assert(sh.clientFilter==null)
const c=sh.campaigns[0]
tap(c.actor);tap('View filtered queue')
assert.equal(sh.clientFilter,c.client)
tap('All clients')
tap('Copperline');tap('View filtered queue')
assert.equal(sh.clientFilter,1)
sh.trust[1]=7;sh.integrity[1]=65;tick()
assert(text.has('Trust 77%   ·   Integrity 65%'))

// Night 12, seed 200. An urgent Ridgeway alert is visible and actionable
// alongside Copperline work. The nonurgent Paperkite question stays hidden.
advanceDebug(sh,60);tick()
const ridge=sh.queue.find(a=>a.client===4),other=sh.queue.find(a=>a.type==='ask')
assert(has('Urgent · Ridgeway')&&has('Port sweep across'))
assert(!has(clients[other.client].host.split(' ')[0]+' has a question'))
const ids=sh.queue.map(a=>a.id)
tap([...text.keys()].find(k=>k.startsWith('Court records')))
assert(has('Ridgeway County Records · act by'))
assert.deepEqual(sh.queue.map(a=>a.id),ids,'filter preserves simulation order')
tap('All clients')
assert(has(clients[other.client].host.split(' ')[0]+' has a question'))
assert(!has('Ridgeway County Records · act by'))

// No automatic tab changes for a profile or an expiring alert.
resize(390,844)
tap('Map','touch');tap('Copperline','touch')
assert(text.has('Trust 77%')&&text.has('Integrity 65%')&&sh.clientFilter==null)
tap('Back to map','touch')
assert(text.has('Clients')&&sh.clientFilter==null)
pointer('down',300,300,'touch');pointer('move',100,302,'touch');pointer('up',100,302,'touch');tick(2)
assert(text.has('Clients'),'a swipe on content leaves the tab alone')
tap('Copperline','touch');tap('View filtered queue','touch')
assert(text.has('Queue (3)')&&has('All clients'))
tap([...text.keys()].find(k=>k.startsWith('Court records')),'touch')
assert(has('Ridgeway County Records'))
advanceDebug(sh,10);tick(2)
assert(!sh.queue.includes(ridge)&&has('Item expired')&&!has('All clients'))
tap('Back to queue','touch')
assert.equal(sh.clientFilter,1)
tap('All clients','touch')
resize(640,360)
tap('Map','touch')
send(canvas,'wheel',{clientX:150,clientY:180,deltaY:5000});tick()
const last=sh.campaigns.at(-1)
tap(last.actor,'touch')
send(canvas,'wheel',{clientX:300,clientY:180,deltaY:5000});tick()
tap('View filtered queue','touch');assert.equal(sh.clientFilter,last.client)
assert(has('Trust ')&&has('All clients'))

// Restart and the developer shortcut must not strand a case behind a filter.
resize(1280,720);menu();tap('Restart scenario')
assert(game.sh.clientFilter==null)
tap('Harbor');tap('View filtered queue')
menu();tap('Go to case')
assert(game.sh.clientFilter==null&&has('Featured case · S03'))
// Next in queue must not leak earlier, nonurgent work for other clients.
menu();tap('Restart scenario')
advanceDebug(game.sh,45);tick()
tap(game.sh.campaigns.find(c=>c.client===3).actor);tap('View filtered queue')
assert.equal(game.sh.clientFilter,3)
tap([...text.keys()].find(k=>k.startsWith('Mei has a question')))
press('1');tick()
assert(has('Return to queue'))
tap('Return to queue')
assert(has('No open items for Paperkite.')&&!has('Ridgeway County Records · act by'))
assert.equal(game.sh.clientFilter,3)
console.log('PASS client filters, urgent work, expiry, campaign rows, keyboard, touch and debug transitions')
