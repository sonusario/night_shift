// Summarise an exported playtest log: node tools/playtest.mjs night-shift-playtest.json
// Prints how long each item stayed open before an answer (menu time left
// out) and the steps of each featured case, one shift at a time.
import {readFileSync} from 'node:fs'
import {summarise} from '../playtest.js'

const file=process.argv[2]
if(!file){console.error('Usage: node tools/playtest.mjs <night-shift-playtest.json>');process.exit(1)}
const {events}=JSON.parse(readFileSync(file,'utf8'))
const caseId=i=>(i<40?'S':'T')+String(i<40?i+1:i-39).padStart(2,'0')
const median=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[Math.floor(b.length/2)]:null}
for(const sh of summarise(events)){
 const timed=sh.items.filter(i=>i.seconds!=null)
 console.log(`\n## Night ${sh.night}${sh.story!=null?' · '+caseId(sh.story):''}`)
 console.log(`${timed.length} answered · ${sh.items.length-timed.length} expired · median ${median(timed.map(i=>i.seconds))??'–'} s from opening to answer`)
 for(const i of sh.items)console.log(`- ${i.seconds==null?'expired':String(i.seconds).padStart(5)+' s'} · ${i.outcome} · ${i.title||'item '+i.id}`)
 if(sh.steps.length){
  console.log('\nSteps (seconds since clock-in, menus excluded)')
  for(const s of sh.steps)console.log(`- ${String(s.at).padStart(6)} · ${s.step}`)
 }
}
