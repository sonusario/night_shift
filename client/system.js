import {createGame,importLegacy} from '../sim/game.js'
import {packs} from '../content/index.js'

export const KEY='secnet.v1',BUILD='night-shift-ck-8'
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
  // Secnet 3 inserted an automatic grant after the first briefing. A save
  // already past that briefing will never run it, so move its cursor once.
  const first=data.quests.S01
  if(first?.step>0&&!data.flags['badge:lantern']){
   first.step++
   data.flags['badge:lantern']=data.flags['badge:soc']=true
  }
  if(data.quests.S02?.done)data.flags['badge:server']=true
  // Static actors and paths changed with the replacement of the prototype maps.
  for(const id of Object.keys(data.e))if(/^(use|npc):/.test(id))delete data.e[id]
  const p=data.e.player
  delete p.walk;delete p.path;delete p.goal
 }
 const g=createGame({packs,save:data}),p=g.ent('player').pos,z=g.world.zone(p.z)
 if([-.3,.3].some(dx=>[-.3,.3].some(dy=>z.block(p.x+dx,p.y+dy)))){
  const entrance=Object.values(g.world.zones).flatMap(zone=>zone.portals).find(portal=>portal.to===p.z)
  if(!entrance)throw Error('No safe arrival')
  Object.assign(p,{x:entrance.tx+.5,y:entrance.ty+.5})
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
 const res=await fetch('https://api.github.com/repos/sonusario/night_shift/pulls?state=closed&base=cyberknight&sort=updated&direction=desc&per_page=100')
 if(!res.ok)throw Error('Offline')
 return (await res.json()).filter(p=>p.merged_at).sort((a,b)=>b.merged_at.localeCompare(a.merged_at))
  .map(p=>({label:p.merged_at.slice(0,10)+'   '+(p.title.match(/(ck|secnet)-\d+/i)?.[0]||'')+'   #'+p.number,url:repo+'/pull/'+p.number}))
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
export {unlock} from './audio.js'
