// Optional, local playtest log. A trial records just one temporary game.
// The opt-in for regular play is separate and is the only one persisted.
export const LOG_KEY='lantern.playtest'
const LIMIT=5000
const seconds=ms=>Math.round(ms/100)/10

export function recorder(store,clock=()=>Date.now()){
 let on=false,trial=false,events=[],last=null,saved=true
 try{
  const d=JSON.parse(store.getItem(LOG_KEY)||'null')
  if(d&&Array.isArray(d.events)){on=d.on===true;events=d.events.slice(-LIMIT)}
 }catch{}
 const persist=()=>{
  try{store.setItem(LOG_KEY,JSON.stringify({v:1,on,events}));saved=true}
  catch{saved=false}
 }
 // One storage write per transition, even when several alerts expire at dawn.
 function append(batch,t=null){
  if(!batch.length)return
  const ms=clock()
  for(const e of batch)events.push({ms,t:t==null?null:Math.round(t*10)/10,...e})
  if(events.length>LIMIT)events.splice(0,events.length-LIMIT)
  persist()
 }
 function observe(v){
  // Keep the previous menu open across a debug detour. Returning from
  // debug must not look like clocking in again or add to reading time.
  if(!(on||trial)||!v)return
  const p=last||{}
  last=v
  const batch=[]
  const starting=v.mode==='shift'&&p.mode!=='shift'
  const ending=p.mode==='shift'&&v.mode!=='shift'
  if(starting)batch.push({e:'shift',night:v.night,story:v.story,trial,build:v.build,layout:v.layout})
  if(v.modal!==p.modal||starting){
   if(p.modal)batch.push({e:'close',what:p.modal})
   if(v.modal)batch.push({e:'panel',what:v.modal})
  }
  if(v.mode==='shift'){
   if(v.device&&(starting||v.device!==p.device))batch.push({e:'input',device:v.device})
   if(v.pad!==p.pad&&v.pad!=null&&(v.pad||!starting))batch.push({e:'pad',connected:v.pad})
   if(v.sel!==p.sel){
    if(p.sel!=null&&!p.outcome)batch.push({e:'leave',id:p.sel})
    if(v.sel!=null&&!v.outcome)batch.push({e:'open',id:v.sel,kind:v.kind,title:v.title})
   }
   if(v.outcome&&p.queue?.includes(v.sel))batch.push({e:'result',id:v.sel,outcome:v.outcome})
   if(v.place!==p.place)batch.push({e:'place',where:v.place})
   if(v.have!==p.have&&v.have)batch.push({e:'take',items:v.have})
   if(v.front!==p.front&&v.front)batch.push({e:'window',id:v.front})
   if(v.cited!==p.cited&&v.cited!=null)batch.push({e:'cite',lines:v.cited})
   if(v.decision!==p.decision&&v.decision)batch.push({e:'decide',id:v.decision})
  }
  if(p.mode==='shift')for(const id of p.queue??[]){
   if(!ending&&(v.queue.includes(id)||(v.sel===id&&v.outcome)))continue
   batch.push({e:'expired',id,...p.labels?.[id],early:v.early})
  }
  if(ending)batch.push({e:'dawn',night:p.night,early:v.early})
  append(batch,v.t)
 }
 return {
  get on(){return on||trial},
  get saved(){return saved},
  get count(){return events.length},
  set(value){on=value;last=null;append([{e:value?'start':'stop'}])},
  beginTrial(){trial=true;last=null;append([{e:'trial'}])},
  endTrial(){trial=false;last=null;append([{e:'stop'}])},
  feedback(answers){append([{e:'feedback',answers}])},
  clear(){events=[];last=null;persist()},
  json(){return JSON.stringify({v:1,events},null,1)},
  runs(){return summarise(events)},
  observe
 }
}

// Works with v21 exports too. Sum visible intervals across repeat visits
// to the same item. Menu time, hidden tabs and other items don't count.
export function summarise(events){
 const shifts=[]
 let cur=null,pending,opened,paused,panelAt,since
 for(const e of events){
  if(e.e==='shift'){
   cur={night:e.night,story:e.story,trial:e.trial,build:e.build,layout:e.layout,
    items:[],steps:[],inputs:[],start:e.ms}
   shifts.push(cur);pending=new Map();opened=null;paused=0;panelAt=null
   continue
  }
  if(!cur)continue
  if(e.e==='feedback'){cur.feedback=e.answers;continue}
  if(e.e==='stop'||e.e==='trial'||e.e==='start'){cur=null;continue}
  if(cur.end!=null)continue
  if(e.e==='panel'){panelAt??=e.ms;continue}
  if(e.e==='close'){if(panelAt!=null){paused+=e.ms-panelAt;panelAt=null}continue}
  const elapsed=(panelAt??e.ms)-paused-cur.start,at=seconds(elapsed)
  const step=step=>cur.steps.push({at,step})
  if(e.e==='dawn'){cur.end=e.ms;cur.early=e.early;cur.seconds=at;continue}
  if(opened&&(e.e==='open'||e.id===opened.id&&['result','leave','expired'].includes(e.e))){
   opened.ms+=Math.max(0,elapsed-since);opened=null
  }
  if(e.e==='open'){
   opened=pending.get(e.id)??{id:e.id,kind:e.kind,title:e.title,at,clock:e.t,ms:0}
   pending.set(e.id,opened);since=elapsed
   if(e.kind==='case')step('case opened')
  }else if(e.e==='result'||e.e==='expired'){
   const {ms,...item}=pending.get(e.id)??{id:e.id,kind:e.kind,title:e.title}
   pending.delete(e.id)
   const outcome=e.outcome??(e.early?'unfinished':'expired')
   cur.items.push({...item,outcome,seconds:e.e==='result'&&ms!=null?seconds(ms):null,
    viewed:ms==null?null:seconds(ms)})
   if(item.kind==='case')step('case '+outcome)
  }else if(e.e==='place'&&(e.where!=='console'||cur.steps.length))step('at '+e.where)
  else if(e.e==='take'&&e.items!=='policy')step('holding '+e.items)
  else if(e.e==='window')step('window '+e.id)
  else if(e.e==='cite'&&(e.lines||cur.steps.length))step('cited '+(e.lines||'nothing'))
  else if(e.e==='decide')step('call '+e.id)
  else if(e.e==='input'||e.e==='pad')cur.inputs.push({at,device:e.device??(e.connected?'pad connected':'pad disconnected')})
 }
 return shifts
}

export function caseId(i){
 return i==null?'Free shift':(i<40?'S':'T')+String(i<40?i+1:i-39).padStart(2,'0')
}
export function stats(sh){
 const expired=sh.items.filter(i=>i.outcome==='expired').length
 const unfinished=sh.items.filter(i=>i.outcome==='unfinished').length
 const times=sh.items.filter(i=>i.seconds!=null).map(i=>i.seconds).sort((a,b)=>a-b)
 const n=times.length
 const mid=Math.floor(n/2),median=n?(n%2?times[mid]:(times[mid-1]+times[mid])/2):null
 return {answered:sh.items.length-expired-unfinished,expired,unfinished,
  median:median==null?null:Math.round(median*100)/100}
}
