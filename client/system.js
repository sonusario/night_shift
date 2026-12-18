import {createGame,importLegacy} from '../sim/game.js'
import {packs} from '../content/index.js'

export const KEY='secnet.v1',BUILD='night-shift-secnet-2'
export const repo='https://github.com/sonusario/night_shift'
export const hub='https://sonusario.github.io/'
export function loadGame(text){
 const data=text?JSON.parse(text):null
 if(text&&!data)throw Error('Empty save')
 if(data?.v===2&&data.seen&&typeof data.seen==='object'){
  const g=createGame({packs})
  importLegacy(g,data)
  return g
 }
 if(data){
  for(const k of ['quests','e','clock','trust','flags','camp','seen','examTries','settings'])
   if(!data[k]||typeof data[k]!=='object'||Array.isArray(data[k]))throw Error('Invalid '+k)
  for(const k of ['history','exams','controls','owned'])if(!Array.isArray(data[k]))throw Error('Invalid '+k)
  if(![data.money,data.clock.min,data.rep,data.night,data.act,data.e.player?.pos?.x,data.e.player?.pos?.y].every(Number.isFinite))throw Error('Invalid position or progress')
  // Static actors and paths changed with the replacement of the prototype maps.
  for(const id of Object.keys(data.e))if(/^(use|npc):/.test(id))delete data.e[id]
  const p=data.e.player
  delete p.walk;delete p.path;delete p.goal
 }
 const g=createGame({packs,save:data}),p=g.ent('player').pos,z=g.world.zone(p.z)
 if([-.3,.3].some(dx=>[-.3,.3].some(dy=>z.block(p.x+dx,p.y+dy)))){
  if(p.z==='city')Object.assign(p,{x:18.5,y:11.5})
  else Object.assign(p,{x:z.portals[0].x+.5,y:z.portals[0].y-1.5})
 }
 for(const q of g.quests.open())if(!g.quests.cur(q))throw Error('Invalid quest')
 if(g.s.shift){
  const sh=g.s.shift
  if(!Number.isFinite(sh.t)||!sh.alerts||!sh.stats||!Array.isArray(sh.log)||!sh.camps.every(c=>g.reg.get('campaign',c.id)))throw Error('Invalid shift')
 }
 g.view()
 return g
}
export function download(text){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([text],{type:'application/json'}))
 link.download='night-shift-'+new Date().toISOString().slice(0,10)+'.json'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
// Only the native OS file picker is shown. No field is attached to the page.
export function pickSave(accept,fail){
 const file=document.createElement('input')
 file.type='file';file.accept='.json,application/json'
 file.onchange=async()=>{
  try{if(file.files[0])accept(loadGame(await file.files[0].text()))}
  catch{fail()}
 }
 file.click()
}
export async function changes(){
 const res=await fetch('https://api.github.com/repos/sonusario/night_shift/pulls?state=closed&base=secnet&sort=updated&direction=desc&per_page=100')
 if(!res.ok)throw Error('Offline')
 return (await res.json()).filter(p=>p.merged_at).sort((a,b)=>b.merged_at.localeCompare(a.merged_at))
  .map(p=>({label:p.merged_at.slice(0,10)+'   '+(p.title.match(/secnet-\d+/i)?.[0]||'')+'   #'+p.number,url:repo+'/pull/'+p.number}))
}
export async function update(){
 const res=await fetch('./sw.js',{cache:'reload'})
 if(!res.ok)throw Error()
 const version=(await res.text()).match(/const BUILD='([^']+)'/)?.[1]
 if(!version)throw Error()
 const reg=await navigator.serviceWorker?.getRegistration()
 if(reg)await reg.update()
 return version===BUILD?'Current build installed':'Update found. Reload when ready.'
}
const scores={alert:[554,740],impact:[220,147,98],beat:[330,494,659],questDone:[392,494,587,784],answered:[523,659],miss:[294,220],entered:[330,392],bought:[494,587],ending:[392,494,587,740,784]}
let audio
export function unlock(){
 if(!window.AudioContext)return
 audio??=new AudioContext()
 if(audio.state==='suspended')audio.resume().catch(()=>{})
}
export function play(name){
 if(!audio||!scores[name])return
 scores[name].forEach((hz,i)=>{
  const at=audio.currentTime+.09*i,o=audio.createOscillator(),a=audio.createGain()
  o.type='sine';o.frequency.value=hz;a.gain.setValueAtTime(0,at)
  a.gain.linearRampToValueAtTime(.075,at+.025)
  a.gain.exponentialRampToValueAtTime(.0001,at+.38)
  o.connect(a);a.connect(audio.destination);o.start(at);o.stop(at+.4)
 })
}
