import {display,attachServices} from './display.js'
import {loadGame,KEY} from './system.js'
import * as audio from './audio.js'

export function controller(storage,touch=false){
 let saved,game,broken
 try{saved=storage.getItem(KEY);game=loadGame(saved)}
 catch{broken=saved;game=loadGame()}
 const ui={g:game,broken,page:broken?'recovery':saved?null:'intro',intro:0,buttons:[],keys:touch,touch,
  selected:new Set(),input:'',scroll:0,max:0,dir:0,time:0,held:new Set(),axes:[0,0],lastSave:0,history:[],hist:0}
 const top=()=>ui.g.stack.at(-1)
 const typing=()=>!ui.page&&(top()?.kind==='terminal'||(top()?.kind==='ask'&&!top().feedback&&!top().done&&top().questions[top().i].mode==='typed'))
 ui.notify=(message,tone='#ffd27c')=>{ui.message=message;ui.tone=tone;ui.until=ui.time+2.6}
 ui.resetView=()=>{
  ui.focus=null;ui.scroll=ui.max=0;ui.area=null;ui.buttons=[];ui.selected.clear();ui.input='';ui.symbols=false
  ui.stick=null;ui.held.clear();ui.follow=top()?.kind==='terminal'
 }
 ui.open=page=>{ui.page=page;ui.resetView()}
 ui.save=()=>{
  if(ui.broken||(top()&&top().kind!=='terminal')||ui.page==='intro')return
  try{storage.setItem(KEY,ui.g.save());ui.lastSave=ui.time;ui.error=null}
  catch{ui.error='Autosave unavailable. Export your progress.';ui.notify(ui.error);ui.lastSave=ui.time}
 }
 ui.begin=()=>{ui.open(null);ui.save()}
 ui.replace=(g,reset)=>{
  try{storage.setItem(KEY,g.save())}catch{ui.notify('Storage unavailable. No changes made.');return}
  ui.started=!reset;ui.g=g;ui.pending=null;ui.axes=[0,0];ui.broken=null;ui.walk=null;ui.history=[];ui.hist=0;ui.intro=0;ui.message=''
  ui.open(reset?'intro':null)
 }
 ui.back=()=>{
  if(ui.page){
   if(ui.page==='intro'||ui.page==='recovery')return
   if(ui.page==='restore'||ui.page==='reset')return ui.open(ui.broken?'recovery':!ui.started?'intro':'save')
   ui.open(['help','save','about'].includes(ui.page)?'menu':null)
  }else if(!top())ui.open('menu')
  else if(['terminal','shop','travel','ask'].includes(top().kind))ui.send('close')
 }
 ui.send=(t,data={})=>{
  const before=top(),r=ui.g.do({t,...data})
  // One acknowledgement returns to the live incident and prints its actions.
  if(before?.done&&before.questions[0].kind==='tag'&&top()===before)ui.g.do({t:'next'})
  if(before?.done&&before.questions[0].kind==='tag'&&top()?.kind==='terminal')
   ui.g.do({t:'term',line:'open '+before.questions[0].alert})
  if(before!==top()||t==='next'||t==='answer'){
   ui.resetView()
   if(!top()||top().kind==='terminal')ui.save()
  }
  return r
 }
 ui.near=()=>{
  const e=ui.g.ent(ui.view?.nearest),p=ui.g.ent('player').pos
  return e&&e.pos.z===p.z&&Math.hypot(e.pos.x-p.x,e.pos.y-p.y)<=ui.g.reg.rule('reach')?e:null
 }
 ui.use=()=>{ui.walk=null;if(!ui.send('use'))ui.notify('Move closer or select a destination on the map.')}
 ui.go=(id,quest)=>{
  ui.open(null);ui.walk=null;ui.target={id,quest}
  const e=ui.g.ent(id),p=ui.g.ent('player').pos
  if(!e)return
  if(ui.send('use',{id,quest}))return
  // Stop beside the actor, keeping the player visible even on a long route.
  const z=ui.g.world.zone(e.pos.z)
  for(const [dx,dy] of [[0,1],[-1,0],[1,0],[0,-1],[0,0]]){
   const {x,y}=e.pos,at={x:x+dx,y:y+dy,z:e.pos.z}
   if(z.block(at.x,at.y)||z.portals.some(b=>b.x===Math.floor(at.x)&&b.y===Math.floor(at.y)))continue
   if(ui.send('walkTo',at)){ui.walk={id,quest};return}
  }
  ui.notify('No route from '+p.z)
 }
 ui.goZone=id=>{
  const z=ui.g.world.zone(id),door=z.portals[0]
  ui.open(null);ui.walk=null
  ui.send('walkTo',{z:id,x:door.x+.5,y:door.y-1.5})
 }
 ui.track=q=>{
  if(q.blocked||q.do==='shift')return ui.go('use:console')
  const dest=ui.g.quests.where(q.quest)
  if(dest?.ent)ui.go(dest.ent,q.quest)
  else if(dest?.zone)ui.goZone(dest.zone)
 }
 ui.buy=id=>{
  const result=ui.send('buy',{id})
  if(result!=='asking')ui.notify({money:'Not enough money',owned:'Already owned',needs:'Buy the prerequisite first'}[result])
 }
 ui.answer=value=>ui.send('answer',{value})
 ui.choose=i=>{
  const a=top(),q=a.questions[a.i],o=q.options?.[i]
  if(o===undefined)return
  if(q.mode==='select'){if(ui.selected.has(o))ui.selected.delete(o);else ui.selected.add(o)}
  else ui.answer(o)
 }
 ui.suggestions=()=>{
  const list=ui.g.term.complete(ui.input)
  if(/^respond +[0-9]+ +$/.test(ui.input))return ['1','2','3']
  if(/^deploy +$/.test(ui.input))return ui.g.reg.all('control').map(c=>c.id).slice(0,5)
  return (ui.input?list:['ls','open','tag','respond','help']).slice(0,5)
 }
 ui.complete=value=>{
  if(!value)return
  ui.input=ui.input.slice(0,ui.input.lastIndexOf(' ')+1)+value+' '
 }
 ui.submit=()=>{
  const value=ui.input.trim()
  if(!value)return ui.notify('Enter text first')
  if(top().kind==='terminal'){
   ui.history.push(value);ui.hist=ui.history.length
   ui.send('term',{line:value});ui.input='';ui.follow=true
  }else ui.answer(value)
 }
 ui.type=key=>{
  if(!ui.g.s.settings.mute)audio.sfx.key?.()
  if(key==='Enter')ui.submit()
  else if(key==='Backspace'||key==='Del')ui.input=ui.input.slice(0,-1)
  else if(key==='Tab')ui.complete(ui.suggestions()[0])
  else if(key==='#+'||key==='abc')ui.symbols=!ui.symbols
  else if(key==='Space')ui.input+=' '
  else if(key.length===1&&ui.input.length<240)ui.input+=key
 }
 ui.scrollBy=d=>{ui.scroll=Math.max(0,Math.min(ui.max,ui.scroll+d));ui.follow=false}
 function focus(b){
  if(!b)return
  ui.focus=b.id
  if(b.area){
   if(b.y<b.area.top)ui.scrollBy(b.y-b.area.top-3)
   else if(b.y+b.h>b.area.end)ui.scrollBy(b.y+b.h-b.area.end+3)
  }
 }
 ui.moveFocus=(dx,dy)=>{
  const list=ui.buttons,b=list.find(b=>b.id===ui.focus)
  if(!b)return focus(list.find(b=>b.area)||list.find(b=>b.id==='keys')||list[0])
  const score=t=>{
   const u=t.x+t.w/2-b.x-b.w/2,v=t.y+t.h/2-b.y-b.h/2
   const along=u*dx+v*dy
   return along>3?along+Math.abs(u*dy-v*dx)*2:Infinity
  }
  const next=list.filter(t=>score(t)<Infinity).sort((a,b)=>score(a)-score(b))[0]
  if(next)focus(next)
  else if(dy)ui.scrollBy(dy*90)
 }
 ui.activate=()=>{
  const b=ui.buttons.find(b=>b.id===ui.focus)||ui.buttons.find(b=>b.area&&b.id!=='back')
  if(b)b.fn()
  else if(!ui.page&&!top())ui.use()
 }
 ui.key=(key,pad=false)=>{
  if(key==='Escape')return ui.back()
  if(!pad&&typing()){
   if(top().kind==='terminal'&&['ArrowUp','ArrowDown'].includes(key)){
    ui.hist=Math.max(0,Math.min(ui.history.length,ui.hist+(key==='ArrowUp'?-1:1)))
    ui.input=ui.history[ui.hist]||''
   }else if(key==='PageUp'||key==='PageDown')ui.scrollBy(key==='PageUp'?-140:140)
   else ui.type(key)
   return
  }
  const k=key.toLowerCase(),a=top()
  if(!ui.page&&!a){
   if(k==='m')ui.open('map')
   else if(k==='j')ui.open('journal')
   else if(k==='q')ui.buttons.find(b=>b.id==='objective')?.fn()
   else if(['e','enter',' '].includes(k))ui.use()
   else ui.held.add(k)
   return
  }
  if(key==='PageUp'||key==='PageDown')return ui.scrollBy(key==='PageUp'?-160:160)
  if(key==='ArrowUp')return ui.moveFocus(0,-1)
  if(key==='ArrowDown'||key==='Tab')return ui.moveFocus(0,1)
  if(key==='ArrowLeft')return ui.moveFocus(-1,0)
  if(key==='ArrowRight')return ui.moveFocus(1,0)
  if(!ui.page&&a?.kind==='ask'&&!a.done&&!a.feedback){
   if(/^[1-9]$/.test(k))return ui.choose(+k-1)
   if(key==='Enter'&&!pad&&a.questions[a.i].mode==='select')return ui.answer([...ui.selected])
  }
  if(key==='Enter'||k===' ')ui.activate()
 }
 ui.tap=(x,y)=>{
  ui.focus=null
  const b=ui.buttons.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h&&(!b.area||y>=b.area.top&&y<b.area.end))
  if(b){if(!ui.g.s.settings.mute)audio.sfx.click();return b.fn()}
  if(ui.page||top()||!ui.map)return
  const m=ui.map,hit=m.hits.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)
  if(hit)return ui.go(hit.id)
  const px=Math.floor((x-m.ox)/m.tile),py=Math.floor((y-m.oy)/m.tile)
  const portal=ui.view.zone.portals.find(p=>p.x===px&&p.y===py)
  if(portal)return ui.goZoneOrExit(portal)
  const block=ui.view.zone.blocks?.find(b=>px>=b.x&&px<b.x+(b.w||7)&&py>=b.y&&py<b.y+(b.h||6))
  if(block)return ui.goZone(block.id)
  ui.walk=null;ui.send('walkTo',{x:px+.5,y:py+.5})
 }
 ui.goZoneOrExit=p=>{ui.walk=null;ui.send('walkTo',{z:p.to,x:p.tx+.5,y:p.ty+.5})}
 ui.pad=(buttons,axes)=>{
  const down=i=>!!buttons[i]?.pressed
  const manual=!ui.page&&!top()
  const axis=n=>Math.abs(n)>.22?n:0
  ui.axes=manual?[axis(axes[0]||0)+down(15)-down(14),axis(axes[1]||0)+down(13)-down(12)]:[0,0]
  const map={0:'Enter',1:'Escape',2:'q',3:'m',4:'PageUp',5:'PageDown',8:'j',9:'Escape',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'}
  for(const [id,key] of Object.entries(map))if(down(id)&&!ui.previous?.[id]){
   if(manual&&+id>=12)continue
   if(typing()&&+id===2){ui.keys=!ui.keys;ui.focus=null}
   else ui.key(key,true)
  }
  ui.previous=buttons.map(b=>b.pressed)
 }
 function events(){
  for(const e of ui.g.drain()){
   audio.event(e,{muted:ui.g.s.settings.mute,exam:top()?.exam})
   switch(e.type){
   case 'alert':ui.notify('['+e.id+'] '+e.title);break
   case 'impact':ui.notify('Impact at '+e.client+'  ·  trust fell','#ff9184');break
   case 'beat':ui.notify('Campaign stopped  ·  '+e.camp,'#65f0c8');break
   case 'questDone':ui.notify('Complete  /  '+ui.g.reg.get('quest',e.quest).title,'#65f0c8');break
   case 'stepFailed':
    if(ui.g.reg.get('quest',e.quest)?.steps[e.step]?.do!=='exam')ui.notify('Try again with your contact')
    break
   case 'examDone':ui.notify('Score '+e.score+(e.pass?'  ·  Passed':'  ·  Retry after shift'));break
   case 'ending':ui.open('ending');ui.save();break
   case 'shiftStart':ui.follow=true;ui.notify('Shift live  ·  use the SOC console');break
   case 'shiftEnd':ui.walk=null;ui.resetView();break
   case 'blocked':ui.walk=null;ui.notify('Path blocked');break
   case 'denied':{
    ui.walk=null;ui.notify(e.lock?.label||'Locked','#ff9184')
    // a staff door at a client: walk to their visitor log, sign in, then carry on
    const dest=ui.target&&ui.g.ent(ui.target.id)
    const log=e.lock?.need?.startsWith('visit:')&&dest&&Object.keys(ui.g.s.e).find(k=>ui.g.s.e[k].use?.kind==='visitor'&&ui.g.s.e[k].pos.z===dest.pos.z)
    if(log&&ui.target.id!==log){ui.resume=ui.target;ui.go(log)}
    break}
   case 'activity':
    // the console starts tap-first on touch; typed answers bring the keyboard up
    if(e.kind==='terminal'&&ui.touch)ui.keys=false
    if(e.kind==='ask'&&ui.touch)ui.keys=true
    break
   case 'signedIn':ui.notify('Visitor badge issued','#65f0c8');break
   case 'fieldNote':ui.notify(e.ok?'Field note added  ·  +1 rep':'Field note added','#65f0c8');break
   case 'bought':ui.notify('Purchase complete');break
   }
  }
 }
 ui.frame=(ctx,W,H,time,dt)=>{
  ui.time=time
  if(!ui.page){
   ui.started=true
   const pressed=(a,b)=>Number(ui.held.has(a)||ui.held.has(b))
   const dx=pressed('d','arrowright')-pressed('a','arrowleft')+ui.axes[0]+(ui.stick?.dx||0)
   const dy=pressed('s','arrowdown')-pressed('w','arrowup')+ui.axes[1]+(ui.stick?.dy||0)
   const p=ui.g.ent('player'),before={...p.pos}
   if(!top()){
    if(dx||dy)ui.walk=null
    ui.send('walk',{dx,dy})
   }
   ui.g.step(dt)
   ui.moving=before.x!==p.pos.x||before.y!==p.pos.y
   if(ui.moving)ui.dir=Math.abs(before.x-p.pos.x)>Math.abs(before.y-p.pos.y)?Math.sign(p.pos.x-before.x):p.pos.y<before.y?2:0
   if(ui.resume&&!ui.walk&&!top()){const r=ui.resume;ui.resume=null;ui.go(r.id,r.quest)}
   if(ui.walk&&!p.goal&&!top()){
    const dest=ui.walk;ui.walk=null;ui.send('use',dest)
   }
   if(time-ui.lastSave>5)ui.save()
  }
  events()
  ui.view=ui.g.view()
  audio.frame(ui.view,{dt,moving:ui.moving&&!ui.page,muted:!!ui.g.s.settings.mute,activity:top()})
  display(ui,ctx,W,H,time)
 }
 attachServices(ui)
 return ui
}
