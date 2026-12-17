// Optional playtest log for plan items 2A and 4D. When it is on, the game
// records when the player opens, answers or loses each queue item and each
// step of a site visit, in real seconds. The log stays in this browser
// until the tester exports it. Summarise an export with tools/playtest.mjs.
export const LOG_KEY='lantern.playtest'
const LIMIT=5000

export function recorder(store,clock=()=>Date.now()){
 let on=false,events=[],last=null,answered=new Set()
 try{
  const d=JSON.parse(store.getItem(LOG_KEY)||'null')
  if(d&&Array.isArray(d.events)){on=!!d.on;events=d.events}
 }catch{}
 const persist=()=>{try{store.setItem(LOG_KEY,JSON.stringify({v:1,on,events}))}catch{}}
 const push=(e,t)=>{
  events.push({ms:clock(),t:t==null?null:Math.round(t*10)/10,...e})
  if(events.length>LIMIT)events.splice(0,events.length-LIMIT)
  persist()
 }
 // Compare this frame's view of the game with the last one and record what
 // changed. Pass null while the log should ignore the game (debug mode).
 function observe(v){
  if(!on||!v){last=null;return}
  const p=last||{}
  last=v
  if(v.modal!==p.modal){
   if(p.modal)push({e:'close',what:p.modal},v.t)
   if(v.modal)push({e:'panel',what:v.modal},v.t)
  }
  if(v.mode!==p.mode){
   if(v.mode==='shift'){answered=new Set();push({e:'shift',night:v.night,story:v.story},v.t)}
   else if(p.mode==='shift')push({e:'dawn',night:v.night-1},null)
  }
  if(v.mode!=='shift')return
  if(v.sel!==p.sel&&v.sel!=null)push({e:'open',id:v.sel,kind:v.kind,title:v.title},v.t)
  if(v.outcome&&v.outcome!==p.outcome)push({e:'result',id:v.sel,outcome:v.outcome},v.t)
  if(v.outcome&&v.outcome!==p.outcome)answered.add(v.sel)
  // Items that leave the queue without an answer ran out of time.
  if(p.queue&&p.mode==='shift')for(const id of p.queue)if(!v.queue.includes(id)&&!answered.has(id))push({e:'expired',id},v.t)
  if(v.place!==p.place)push({e:'place',where:v.place},v.t)
  if(v.have!==p.have&&v.have)push({e:'take',items:v.have},v.t)
  if(v.front!==p.front&&v.front)push({e:'window',id:v.front},v.t)
  if(v.cited!==p.cited&&v.cited!=null)push({e:'cite',lines:v.cited},v.t)
  if(v.decision!==p.decision&&v.decision)push({e:'decide',id:v.decision},v.t)
 }
 return {
  get on(){return on},
  get count(){return events.length},
  set(value){on=value;last=null;push({e:value?'start':'stop'},null)},
  clear(){events=[];last=null;persist()},
  json(){return JSON.stringify({v:1,events},null,1)},
  observe
 }
}

// Turn an exported log into rows a person can read: how long each item
// stayed open before an answer, and the steps of each featured case. Time
// spent in menus and other panels is left out of every duration.
export function summarise(events){
 const shifts=[]
 let cur=null,open=null,paused=0,panelAt=null
 const active=ms=>ms-paused
 for(const e of events){
  if(e.e==='shift'){cur={night:e.night,story:e.story,items:[],steps:[],start:e.ms};shifts.push(cur);open=null;paused=0;panelAt=null;continue}
  if(!cur)continue
  if(e.e==='panel'){panelAt??=e.ms;continue}
  if(e.e==='close'){if(panelAt!=null){paused+=e.ms-panelAt;panelAt=null}continue}
  if(e.e==='dawn'){cur.end=e.ms;cur=null;continue}
  const at=Math.round((active(e.ms)-cur.start)/100)/10
  if(e.e==='open'){
   open={id:e.id,kind:e.kind,title:e.title,at,clock:e.t}
   if(e.kind==='case')cur.steps.push({at,step:'case opened'})
  }else if(e.e==='result'&&open&&open.id===e.id){
   cur.items.push({...open,outcome:e.outcome,seconds:Math.round((at-open.at)*10)/10})
   if(open.kind==='case')cur.steps.push({at,step:'finding: '+e.outcome})
   open=null
  }else if(e.e==='expired')cur.items.push({id:e.id,outcome:'expired',seconds:null,title:open?.id===e.id?open.title:null})
  else if(e.e==='place')cur.steps.push({at,step:'at '+e.where})
  else if(e.e==='take')cur.steps.push({at,step:'holding '+e.items})
  else if(e.e==='window')cur.steps.push({at,step:'window '+e.id})
  else if(e.e==='cite')cur.steps.push({at,step:'cited '+(e.lines||'nothing')})
  else if(e.e==='decide')cur.steps.push({at,step:'call '+e.id})
 }
 return shifts
}
