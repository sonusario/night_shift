// A compact first-parent log, including review titles mentioning older builds.
import assert from 'node:assert/strict'
import {game,press,tick,text,resize,clickLabel,wheel} from './canvas.mjs'
import {alerts,noise} from '../threats.js'
import {alertText} from '../names.js'
import {changeLog} from '../about.js'

const titles=['Paired alerts (5B, v38)','v37 · Savings','Review v35 and add a director (v36)','Review v34','Family messages (5E, v35)','Older release','Initial commit']
const commits=titles.map((title,i)=>({sha:String(i),html_url:'https://github.com/sonusario/night_shift/commit/'+i,
 parents:[{sha:String(i+1)}],commit:{committer:{date:'2026-12-17T22:00:00Z'},message:'Merge pull request #'+(44-i)+' from branch\n\n'+title}}))
commits.splice(1,0,{sha:'side'})
let opened
globalThis.fetch=async()=>({ok:true,json:async()=>commits})
window.open=url=>opened=url
const entries=await changeLog()
assert.equal(entries.length,7)
assert.deepEqual(entries.slice(0,4).map(r=>r.slice(2)),[['Paired alerts (5B)','v38'],['Savings','v37'],['Review v35 and add a director','v36'],['Review v34','']])
const key=k=>{press(k);tick(2)}
resize(390,844);key('m');await new Promise(resolve=>setImmediate(resolve));tick(3);wheel(5000);tick()
assert(text.has('2026-12-17 · v38'))
assert(![...text.keys()].some(t=>/^v\d+ ·/.test(t)))
assert(!text.has('Older release ↗'))
clickLabel('Paired alerts (5B) ↗')
assert.equal(opened,commits[0].html_url)
clickLabel('Show older changes');tick()
assert(text.has('Older release ↗'))
key('Escape');key('3');tick(120);key('Enter')
const sh=game.sh
function select(template){
 sh.queue.length=0
 const a={type:'alert',id:sh.next++,client:template.client??0,key:template===noise.travel?'travel':'trojan',ttl:60,born:sh.t,step:'tag',choices:['Example'],revealed:[],tpl:template,text:alertText(template,sh.names)}
 sh.queue.push(a);tick();key('e')
 return a
}
const a=select(alerts.trojan),focus=sh.focus
key('h')
assert(text.has('Hash checker')&&text.has('Integrity report'))
assert(sh.focus<focus-.9)
clickLabel('Show sample details');assert(text.has('Sample details'))
key('Escape');assert(!a.app&&!game.modals.length)
const spent=sh.focus
key('h');assert(sh.focus>=spent)
key('Enter');key('l');assert(text.has('Log viewer'))
clickLabel('Show event stream');assert(text.has('Event 1'))
const t=sh.t;tick(3,250);assert(sh.t>t)
key('Backspace');assert(!a.app)
resize(640,360)
const b=select(noise.travel)
sh.focus=0;key('t')
assert(text.has('Source trace')&&text.has('Source lookup'))
assert(text.has(sh.names.staff[3][0].name))
const pad={connected:true,index:0,id:'test',mapping:'standard',buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0]}
Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
const hit=i=>{pad.buttons[i].pressed=true;tick();pad.buttons[i].pressed=false;tick(2)}
tick();hit(1);assert(!b.app)
hit(0);assert.equal(b.app,'trace')
hit(13);hit(0);assert(b.showSource)
resize(1280,720);assert(text.has('Queue')&&text.has('Clients')&&text.has('Source trace'))
b.ttl=.01;tick(2,250)
assert(text.has('Item expired')&&!text.has('Source trace'))
console.log('PASS compact dated GitHub links, pagination, console tools, repeat costs, live deadlines and resizing')
