// Summarise an exported playtest log: node tools/playtest.mjs night-shift-playtest.json
import {readFileSync} from 'node:fs'
import {caseId,stats,summarise} from '../playtest.js'

const file=process.argv[2]
if(!file){console.error('Usage: node tools/playtest.mjs <night-shift-playtest.json>');process.exit(1)}
const {events}=JSON.parse(readFileSync(file,'utf8'))
for(const sh of summarise(events)){
 const {answered,expired,unfinished,median}=stats(sh)
 const status=sh.end==null?'incomplete':sh.early?'ended early':'complete'
 console.log('\n## '+['Night '+sh.night,caseId(sh.story),sh.trial?'trial':'',status,sh.build,sh.layout].filter(Boolean).join(' · '))
 console.log(answered+' answered · '+expired+' expired · '+unfinished+' unfinished · median '+(median??'–')+' s viewing answered items')
 for(const i of sh.items)console.log('- '+(i.viewed==null?'unseen':i.viewed+' s')+' · '+i.outcome+' · '+(i.title||'item '+i.id))
 for(const [title,rows] of [['Case steps',sh.steps],['Input changes',sh.inputs]]){
  if(!rows.length)continue
  console.log('\n'+title+' (seconds since clock-in, menus excluded)')
  for(const row of rows)console.log('- '+String(row.at).padStart(6)+' · '+(row.step||row.device))
 }
 if(sh.feedback)for(const [question,answer] of Object.entries(sh.feedback))console.log('- '+question+' · '+answer)
}
