// Quest skeleton generated from the 60 legacy scenes so the whole game is
// playable before any story is written. Codex replaces text by re-adding a
// quest id with `text`/`say`/`title` (fields merge), and adds new quests
// with `line:'main', after:'S12'` to splice them in. Mechanics never change
// for a text-only patch.
import {scenes,acts} from './syllabus.js'

const HOST={Lantern:'priya',All:'priya',Harbor:'rosa',Copperline:'femi',Brightwater:'hank',Paperkite:'mei',Ridgeway:'gloria'}
// The campaign each act ends by beating (night shift step on the act's last scene).
const CLIMAX={S06:'zer0cool',S15:'drift',S24:'glasshouse',S33:'pruitt',S40:'tidewater'}

export const sceneQuest=sc=>{
 const host=HOST[sc.site]
 return {id:sc.id,line:'main',act:sc.act,title:sc.title,summary:sc.summary,giver:host,objs:sc.objs,site:sc.site,
  steps:[
   {do:'talk',npc:host,hint:'brief'},
   {do:'case',case:sc.id},
   {do:'ask',links:[sc.id],objs:sc.objs,n:3,fresh:1,pass:.67},
   {do:'shift',beat:CLIMAX[sc.id]},
   {do:'talk',npc:'priya',hint:'debrief'}
  ],
  reward:{money:50,rep:3,trust:host!=='priya'?{[clientOf[host]]:5}:{}}}
}
const clientOf={rosa:'harbor',femi:'copperline',hank:'brightwater',mei:'paperkite',gloria:'ridgeway'}

export function quests(){
 const main=scenes.filter(s=>s.id[0]==='S').map(sceneQuest)
 // S01 hands over the staff and SOC badges after the briefing; S02's lobby audit adds server room access
 // (the cameras, lights and vestibule it recommends appear in content/world.js via requires).
 main[0].steps.splice(1,0,{do:'grant',flags:['badge:lantern','badge:soc']})
 main[1].reward.flags=['badge:server']
 // Act checkpoints sit after each act's last scene.
 const lastOf=a=>main.filter(q=>q.act===a).at(-1).id
 const checks=acts.slice(0,4).map((name,a)=>({id:'A'+(a+1),line:'main',after:lastOf(a),act:a,title:`${name} review`,giver:'priya',
  steps:[{do:'talk',npc:'priya'},{do:'exam',exam:'act'+(a+1)}],reward:{money:100,rep:5}}))
 const final=[
  {id:'CERT',line:'main',after:'S40',act:4,title:'Security+ exam',giver:'proctor',steps:[{do:'go',zone:'testing'},{do:'talk',npc:'proctor'},{do:'exam',exam:'final'}],reward:{flags:['certified']}},
  {id:'END',line:'main',after:'CERT',act:4,title:'Morning',giver:'priya',steps:[{do:'talk',npc:'priya'}],reward:{flags:['ended']}}
 ]
 const tickets=scenes.filter(s=>s.id[0]==='T').map((sc,i)=>({id:sc.id,line:'side',act:sc.act,title:sc.title,summary:sc.summary,giver:'priya',objs:sc.objs,
  requires:{quests:['S05'],night:3+i},steps:[{do:'talk',npc:'priya'},{do:'case',case:sc.id},{do:'ask',links:[sc.id],objs:sc.objs,n:3,fresh:1,pass:.67}],reward:{money:40,rep:1}}))
 // Daily requests: each contact asks for help with their own topics. This is
 // where most of the deck is met; pickCards favours due, then unmet cards.
 const sites=Object.entries(HOST).filter(([site])=>site!=='All')
 const daily=sites.map(([site,npc])=>({id:'R-'+npc,line:'daily',repeat:true,title:'Request from '+site,giver:npc,
  objs:[...new Set(scenes.filter(s=>s.site===site||(npc==='priya'&&s.site==='All')).flatMap(s=>s.objs))],
  requires:{quests:['S02']},steps:[{do:'talk',npc},{do:'ask',links:[],n:3,fresh:2,pass:0}],reward:{money:20}}))
 return [...main,...checks,...final,...tickets,...daily]
}

export function exams(){
 const objsOf=a=>[...new Set(scenes.filter(s=>s.id[0]==='S'&&s.act===a).flatMap(s=>s.objs))]
 return [
  ...[0,1,2,3].map(a=>({id:'act'+(a+1),name:acts[a]+' review',objs:objsOf(a),n:20,cases:2,pass:700})),
  // SY0-701 domain weights 12/22/18/28/20, 90 questions, 750 to pass.
  {id:'final',name:'Security+ (practice)',domains:[12,22,18,28,20],n:90,cases:5,pass:750}
 ]
}
