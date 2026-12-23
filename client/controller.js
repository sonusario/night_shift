import {display,attachServices} from './display.js'
import {loadGame,KEY} from './system.js'
import * as audio from './audio.js'
import {seasonOf} from './art.js'
import {walkVector} from './gl/camera.js'
import {drawChords,layerOf,pages,pick,SLOTS} from './chords.js'

export function controller(storage,touch=false){
 let saved,game,broken
 try{saved=storage.getItem(KEY);game=loadGame(saved)}
 catch{broken=saved;game=loadGame()}
 const ui={g:game,broken,page:broken?'recovery':saved?null:'intro',intro:0,buttons:[],keys:touch,touch,
  selected:new Set(),input:'',scroll:0,max:0,dir:2,time:0,held:new Set(),axes:[0,0],lastSave:0,history:[],hist:0}
 // Only slow, uninterrupted gameplay on touch screens can trigger a fallback.
 // Keep the player's saved picture choice for the next launch.
 let elapsed=0,slow=0
 ui.watchFrame=dt=>{
  if(!ui.touch||ui.page||ui.g.stack.length||ui.autoLow||(ui.g.s.settings.gfx||'pixel')!=='pixel'||dt<=0||dt>.5){
   elapsed=slow=0;return
  }
  elapsed+=dt
  if(dt>1/26)slow+=dt
  if(elapsed<4)return
  if(slow>elapsed*.8){ui.autoLow=true;ui.notify('Slow frames · big pixels enabled for this session')}
  elapsed=slow=0
 }
 // the 3D camera: heading 0..7 (0 north, clockwise), kept with the save's settings
 const cameraFor=s=>({heading:((s.heading|0)%8+8)%8,yaw:null,zoom:Math.max(.6,Math.min(1.8,Number(s.zoom)||1))})
 ui.cam=cameraFor(game.s.settings)
 ui.turn=d=>{ui.cam.heading=(ui.cam.heading+d+8)%8;ui.g.s.settings.heading=ui.cam.heading;if(!ui.g.s.settings.mute)audio.sfx.click?.()}
 ui.zoomBy=f=>{ui.cam.zoom=Math.max(.6,Math.min(1.8,Math.round((ui.cam.zoom||1)*f*100)/100));ui.g.s.settings.zoom=ui.cam.zoom}
 ui.wheel=d=>{if(!ui.page&&!top())ui.zoomBy(d>0?1/1.1:1.1);else ui.scrollBy(d)}
 const top=()=>ui.g.stack.at(-1)
 const typing=()=>!ui.page&&(top()?.kind==='terminal'||(top()?.kind==='ask'&&!top().feedback&&!top().done&&top().questions[top().i].mode==='typed'))
 ui.notify=(message,tone='#ffd27c')=>{ui.message=message;ui.tone=tone;ui.until=ui.time+2.6}
 // A clear win or loss: green tick or red cross, a frame flash and a matching sound.
 ui.outcome=(ok,message)=>{ui.flash={ok,at:ui.time};if(message)ui.notify((ok?'✓  ':'✕  ')+message,ok?'#65f0c8':'#ff9184')}
 // the real calendar picks decorations; ?season=winter|halloween|spring|none overrides
 const seasonQuery=typeof location!=='undefined'&&new URLSearchParams(location.search).get('season')
 ui.season=seasonQuery?seasonQuery==='none'?null:seasonQuery:seasonOf()
 // ?season= also sets the weather's month (winter → January, spring → April, none → July)
 ui.month=seasonQuery?{winter:0,spring:3,halloween:9,none:6}[seasonQuery]??null:null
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
  ui.autoRide=ui.mount=ui.pickupJob=ui.flash=ui.callId=ui.busCall=null;ui.started=!reset;ui.target=ui.resume=ui.receipt=ui.reply=null;ui.g=g;ui.pending=null;ui.cam=cameraFor(g.s.settings);ui.autoLow=false;ui.axes=[0,0];ui.broken=null;ui.walk=null;ui.history=[];ui.hist=0;ui.intro=0;ui.message=''
  ui.open(reset?'intro':null)
 }
 ui.back=()=>{
  if(ui.page){
   if(ui.page==='notes')return ui.open('journal')
   if(ui.page==='intro'||ui.page==='recovery')return
   if(ui.page==='restore'||ui.page==='reset')return ui.open(ui.broken?'recovery':!ui.started?'intro':'save')
   ui.open(['help','save','about','sound'].includes(ui.page)?'menu':null)
  }else if(top()?.kind==='terminal'&&ui.pane!=='queue'&&ui.g.s.shift)ui.consolePane('queue')
  else if(!top())ui.open('menu')
  // every activity with a back button closes the same way (mesh, shop, travel …);
  // dialogs, notices, reports and a finished ask have no back button: they advance
  else if(!['dialog','report','notice'].includes(top().kind)&&!(top().kind==='ask'&&top().done))ui.send('close')
 }
 ui.consolePane=(pane,id=ui.sel)=>{
  ui.pane=pane;ui.sel=id;ui.scroll=0;ui.follow=pane==='log'
  ui.focus=null;ui.buttons=[]
 }
 ui.command=(line,tapped=false)=>{
  const [cmd,id]=line.trim().toLowerCase().split(/\s+/)
  ui.history.push(line);ui.hist=ui.history.length
  const result=ui.send('term',{line})
  if(!tapped)ui.input=''
  if(top()?.kind!=='terminal')return
  if((cmd==='pick'||cmd==='tag')&&Array.isArray(result)){
   const ok=result.some(l=>/^Tagged:/.test(l))
   if(ok||result.some(l=>/^Not quite/.test(l))){
    ui.flash={ok,at:ui.time}
    if(!ui.g.s.settings.mute)audio.sfx[ok?'win':'lose']()
   }
  }
  if(!tapped){ui.consolePane('log',cmd==='open'?id:ui.sel);return}
  if(cmd==='open'){ui.reply=null;ui.consolePane('case',id)}
  else if(cmd==='submit'||cmd==='respond'){
   ui.receipt={id,lines:result}
   ui.consolePane('queue',null)
  }else if(cmd!=='flag'){
   ui.reply={id,lines:result}
   ui.consolePane('case',id)
  }
 }
 ui.send=(t,data={})=>{
  // A fresh destination or manual movement replaces any pending pickup.
  if(t==='walkTo'||t==='use'||t==='travel'||t==='debug'||(t==='walk'&&(data.dx||data.dy))){
   ui.mount=ui.pickupJob=null
   ui.autoRide=null
  }
  const before=top(),r=ui.g.do({t,...data})
  // One acknowledgement returns to the live incident and prints its actions.
  if(before?.done&&before.questions[0].kind==='tag'&&top()===before)ui.g.do({t:'next'})
  if(before?.done&&before.questions[0].kind==='tag'&&top()?.kind==='terminal')
   ui.g.do({t:'term',line:'open '+before.questions[0].alert})
  if(top()?.kind==='terminal'&&before!==top()){
   if(before?.kind==='ask')ui.consolePane('log')
   else{ui.receipt=ui.reply=null;ui.consolePane('queue',null)}
  }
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
 ui.use=()=>{ui.walk=ui.target=ui.resume=null;if(!ui.send('use'))ui.notify('Move closer or select a destination on the map.')}
 ui.go=(id,quest)=>{
  ui.autoRide=null;ui.open(null);ui.walk=ui.resume=null;ui.target={id,quest}
  const e=ui.g.ent(id),p=ui.g.ent('player').pos
  if(!e)return
  if(ui.send('use',{id,quest})){ui.target=null;return}
  // Walk to the nearest spot within reach that can see them, by the cheapest
  // route (not a fixed side of them), then use them on arrival.
  if(ui.send('walkTo',{z:e.pos.z,x:e.pos.x,y:e.pos.y,near:ui.g.reg.rule('reach')-.15})){ui.walk={id,quest};return}
  ui.notify('No route from '+p.z)
 }
 ui.goZone=id=>{
  const door=Object.values(ui.g.world.zones).flatMap(z=>z.portals).find(p=>p.to===id)
  if(!door)return
  ui.autoRide=null;ui.open(null);ui.walk=ui.target=ui.resume=null
  ui.send('walkTo',{z:id,x:door.tx+.5,y:door.ty+.5})
 }
 // home follows the housing you have: the flat, or your house once bought
 ui.goHome=()=>ui.goZone(ui.g.home().zone)
 // community events: walk to the organiser if it is on, else to the venue
 ui.goEvent=e=>{
  const host='ev:'+e.key+':host'
  if(e.live&&ui.g.ent(host))return ui.go(host)
  if(e.zone!=='city')return ui.goZone(e.zone)
  ui.autoRide=null;ui.open(null);ui.walk=ui.target=ui.resume=null
  ui.send('walkTo',{z:'city',x:e.at.x+.5,y:e.at.y+.5,near:2})
 }
 ui.mesh=(place,id)=>{
  const r=ui.send('mesh',{place,id})
  if(r!=='asking')ui.notify({money:'Not enough money',locked:'Not yet: see the note under it',none:'Nothing to do here'}[r]||'')
 }
 ui.phone=id=>{
  ui.callId=id
  ui.open('phone')
 }
 ui.busStop=call=>{
  const stop=ui.g.travel.nearestStop(ui.g.ent('player').pos)?.stop
  if(!stop)return ui.notify('No stop available')
  ui.busCall=call
  ui.go('use:'+stop.id)
 }
 ui.board=zone=>{
  const job=ui.g.s.field.calls.find(c=>c.id===ui.busCall&&c.place===zone&&c.state==='open')
  if(!ui.send('travel',{zone}))return ui.notify('Not enough money for the bus','#ff9184')
  ui.busCall=null
  if(job&&!ui.g.s.shift&&ui.g.s.clock.min<=job.due)ui.go('fx:'+job.id,job.id)
 }
 ui.ride=()=>{
  const v=ui.g.view()
  if(ui.mount){
   const {x,y,z}=v.player.pos
   ui.send('walkTo',{x,y,z});return ui.notify('Pickup cancelled')
  }
  if(!v.zone.outdoor)return
  if(v.ride)return ui.pickup(null)
  if(v.rides.length>1)return ui.open('rides')
  if(v.rides.length)ui.pickup(v.rides[0])
 }
 // Hold Shift to ride your bike and let go to walk again (a bike you got on with B
 // stays under you). The bike has to be with you: folded, or parked within reach.
 ui.shiftRide=on=>{
  const g=ui.g
  if(on){
   const v=g.view();if(!v.zone.outdoor||v.ride||!v.rides.includes('bike')||top()||ui.page)return
   const r=ui.send('ride',{mode:'bike'})
   if(r===true){ui.shiftHeld=true;ui.quietRide=true}
   else if(r?.far&&ui.time-(ui.shiftHint??-99)>8){ui.shiftHint=ui.time;ui.notify('Your bike is parked elsewhere  ·  B walks you to it')}
  }else if(ui.shiftHeld){ui.shiftHeld=false;if(g.s.ride==='bike'){ui.quietRide=true;ui.send('ride',{mode:null})}}
 }
 ui.continueJob=id=>{
  if(!id)return
  if(id.go)return ui.go(...id.go)
  const job=ui.g.s.field.calls.find(c=>c.id===id)
  if(!job||job.state!=='open'||ui.g.s.shift||ui.g.s.clock.min>job.due)
   return ui.notify('Call expired before pickup')
  ui.go('fx:'+id,id)
 }
 ui.pickup=(mode,job=null)=>{
  ui.open(null)
  ui.autoRide=ui.mount=ui.pickupJob=null
  // A folded bike has no pickup location. Follow the contact route through
  // the building and unfold on the first outdoor leg.
  if(mode&&job&&ui.g.world.carried(mode)&&!ui.g.view().zone.outdoor){
   ui.continueJob(job)
   if(ui.walk)ui.autoRide={job}
   return
  }
  if(ui.g.s.ride!==mode&&ui.g.s.ride)ui.send('ride',{mode:null})
  if(!mode||ui.send('ride',{mode})===true)return ui.continueJob(job)
  // From indoors or another block the trip starts with a walk to the vehicle.
  const at=ui.g.world.vehicleAt(mode)
  ui.walk=ui.target=ui.resume=null
  if(!at||!ui.send('walkTo',{z:at.z,x:at.x+.5,y:at.y+.5}))return ui.notify('Cannot reach your '+mode)
  ui.mount=mode;ui.pickupJob=job
  ui.notify('Walking to your '+mode)
 }
 ui.track=q=>{
  const consoleTrip=q.blocked||q.do==='shift'
  const dest=consoleTrip?{ent:'use:console'}:q.field?ui.g.field.where(q.quest):ui.g.quests.where(q.quest)
  if(dest?.ent){
   const go=[dest.ent,consoleTrip?undefined:q.quest]
   ui.go(...go)
   if(ui.walk)ui.autoRide={go}
  }else if(dest?.zone)ui.goZone(dest.zone)
 }
 ui.checkAutoRide=()=>{
  const a=ui.autoRide,g=ui.g,p=g.ent('player');if(!a||top())return
  if(!p.goal){ui.autoRide=null;return}
  if(!g.world.zone(p.pos.z).def.outdoor)return
  ui.autoRide=null
  if(g.s.ride||!g.s.owned.includes(g.reg.rule('vehicles').bike.item))return
  // Measure the remaining outdoor waypoints. A different interior alone
  // doesn't make a trip across the street worth a detour.
  let distance=0,x=p.pos.x,y=p.pos.y
  for(const [u,v] of p.path||[]){distance+=Math.hypot(u-x,v-y);x=u;y=v}
  if(!a.job&&distance<=12)return
  if(g.world.carried('bike')){
   if(ui.send('ride',{mode:'bike'})===true)ui.continueJob(a.job||a)
   return
  }
  const bike=g.world.vehicleAt('bike')
  if(bike?.z!==p.pos.z)return
  const dx=bike.x+.5-p.pos.x,dy=bike.y+.5-p.pos.y
  if(Math.hypot(dx,dy)>8)return
  const route=g.world.path(p.pos.z,p.pos.x,p.pos.y,bike.x+.5,bike.y+.5)
  if(!route)return
  let walk=0;x=p.pos.x;y=p.pos.y
  for(const [u,v] of route){walk+=Math.hypot(u-x,v-y);x=u;y=v}
  if(walk<=8&&walk<distance/2)ui.pickup('bike',a)
 }
 ui.sound=(id,change)=>{
  const s=ui.g.s.settings
  if(id==='mute')s.mute=!s.mute
  else{
   s.mix??={}
   s.mix[id]=Math.max(0,Math.min(100,(s.mix[id]??audio.defaults[id])+change))
  }
  audio.mix(s);ui.save()
  if(!s.mute&&id==='sfx')audio.sfx.granted()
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
   ui.command(value)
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
   // Backspace with nothing typed is a back key here too
   else if(key==='Backspace'&&!ui.input)ui.back()
   else ui.type(key)
   return
  }
  // Backspace is a second back key: Esc also leaves full screen in browsers
  if(key==='Backspace')return ui.back()
  const k=key.toLowerCase(),a=top()
  if(!ui.page&&!a){
   if(k==='m')ui.open('map')
   else if(k==='j')ui.open('journal')
   else if(k==='q')ui.buttons.find(b=>b.id==='objective')?.fn()
   else if(k==='b')ui.ride()
   else if(k==='shift')ui.shiftRide(true)
   else if(k==='p')ui.phone()
   else if(k==='z'||k==='['||k==='pageup')ui.turn(-1)
   else if(k==='c'||k===']'||k==='pagedown')ui.turn(1)
   else if(k==='='||k==='+')ui.zoomBy(1.1)
   else if(k==='-')ui.zoomBy(1/1.1)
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
  if(b){if(!ui.g.s.settings.mute&&!b.id.startsWith('key'))audio.sfx.click();return b.fn()}
  if(ui.page||top()||!ui.map)return
  const m=ui.map,hit=m.hits.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)
  if(hit?.home)return ui.goHome()
  if(hit?.mode)return ui.pickup(hit.mode)
  if(hit)return hit.portal?ui.goZoneOrExit(hit.portal):ui.go(hit.id)
  const tile=m.tileAt(x,y);if(!tile)return
  if(tile.block)return ui.goZone(tile.block)
  const px=tile.x,py=tile.y
  const portal=ui.view.zone.portals.find(p=>p.x===px&&p.y===py)
  if(portal)return ui.goZoneOrExit(portal)
  const block=ui.view.zone.blocks?.find(b=>px>=b.x&&px<b.x+(b.w||7)&&py>=b.y&&py<b.y+(b.h||6))
  if(block)return ui.goZone(block.id)
  // a tap on something you can use (a desk, a rack, a person) walks up to it and uses it
  const thing=ui.view.ents.find(e=>e.use&&!e.driving&&!e.temp&&Math.floor(e.pos.x)===px&&Math.floor(e.pos.y)===py&&ui.g.world.visibleFrom(ui.view.zone.id,ui.view.player.pos.x,ui.view.player.pos.y,e.pos))
  if(thing)return ui.go(thing.id)
  // otherwise walk there, or as near as the floor allows when the spot is blocked
  ui.walk=ui.target=ui.resume=null;ui.send('walkTo',{x:px+.5,y:py+.5})
 }
 ui.goZoneOrExit=p=>{ui.walk=ui.target=ui.resume=null;ui.send('walkTo',{z:p.to,x:p.tx+.5,y:p.ty+.5})}
 ui.pad=(buttons,axes)=>{
  const down=i=>!!buttons[i]?.pressed
  const fresh=i=>down(i)&&!ui.previous?.[i]
  // chords: a held trigger turns the face buttons and d-pad into clicks on screen
  const lt=down(6)||(buttons[6]?.value||0)>.4,rt=down(7)||(buttons[7]?.value||0)>.4
  const layer=layerOf(lt,rt)
  if(layer>=0){
   ui.chord={layer,page:ui.chord?.page||0}
   ui.axes=[0,0]
   const n=ui.chordList?pages(ui.chordList):1
   if(fresh(4))ui.chord.page=(ui.chord.page+n-1)%n
   if(fresh(5))ui.chord.page=(ui.chord.page+1)%n
   for(const b of SLOTS)if(fresh(b)){
    const t=ui.chordList&&pick(ui.chordList,layer,ui.chord.page,b)
    if(t)ui.tap(t.cx,t.cy)
   }
   ui.previous=buttons.map(b=>b.pressed)
   return
  }
  // let go of the triggers: forget the page, and don't let a held face button fire
  if(ui.chord){ui.chord=null;ui.previous=buttons.map(b=>b.pressed);return}
  const manual=!ui.page&&!top()
  const axis=n=>Math.abs(n)>.22?n:0
  ui.axes=manual?[axis(axes[0]||0)+down(15)-down(14),axis(axes[1]||0)+down(13)-down(12)]:[0,0]
  const map={10:'b',11:'p',0:'Enter',1:'Escape',2:'q',3:'m',4:'PageUp',5:'PageDown',8:'j',9:'Escape',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'}
  for(const [id,key] of Object.entries(map))if(down(id)&&!ui.previous?.[id]){
   if(manual&&+id>=12)continue
   if(typing()&&+id===2){ui.keys=!ui.keys;ui.focus=null}
   else ui.key(key,true)
  }
  // right stick: flick left or right to turn the camera
  const rx=manual?axes[2]||0:0
  if(Math.abs(rx)>.7&&!ui.flick){ui.flick=true;ui.turn(Math.sign(rx))}
  else if(Math.abs(rx)<.3)ui.flick=false
  ui.previous=buttons.map(b=>b.pressed)
 }
 function events(){
  for(const e of ui.g.drain()){
   audio.event(e,{muted:ui.g.s.settings.mute,exam:top()?.exam})
   switch(e.type){
   case 'alert':if(top()?.kind!=='terminal')ui.notify('['+e.id+'] '+e.title);break
   case 'impact':ui.outcome(false,'Impact at '+e.client+'  ·  trust fell');break
   case 'beat':ui.outcome(true,'Campaign stopped  ·  '+e.camp);break
   case 'questDone':ui.outcome(true,'Complete  /  '+ui.g.reg.get('quest',e.quest).title);break
   case 'stepFailed':
    if(ui.g.reg.get('quest',e.quest)?.steps[e.step]?.do!=='exam')ui.outcome(false,'Try again with your contact')
    break
   case 'examDone':ui.outcome(e.pass,'Score '+e.score+(e.pass?'  ·  Passed':'  ·  Retry after shift'));break
   case 'ending':ui.open('ending');ui.save();break
   case 'shiftStart':
    ui.receipt=ui.reply=null;ui.consolePane('queue',null)
    if(!top())ui.notify('Shift live  ·  use the SOC console')
    break
   case 'settled':
    ui.flash={ok:e.outcome==='fix'?true:e.outcome==='weak'?null:false,at:ui.time}
    if(ui.receipt&&String(ui.receipt.id)===String(e.id))ui.receipt.outcome=e.outcome
    if(e.id===ui.sel&&ui.pane==='case'&&e.outcome==='missed'){
     ui.receipt={id:e.id,lines:['Time expired. Review the next alert.']}
     ui.consolePane('queue',null)
    }
    break
   case 'askLeft':
    ui.notify(e.exam?'Exam left unscored · retry anytime':e.study?'Study closed · no answers yet':e.quest?'Step unfinished · speak to your contact to retry':e.kind==='tag'?'Tag cancelled · clock still running':'Left without completing this task')
    break
   case 'studied':ui.notify('Study saved · '+e.right+' of '+e.total+' correct','#65f0c8');break
   case 'returnedToLobby':ui.notify('Visitor badge expired · returned to reception');break
   case 'shiftEnd':ui.target=ui.resume=ui.walk=null;ui.resetView();break
   case 'blocked':ui.walk=null;ui.notify('Path blocked');break
   case 'denied':{
    ui.walk=null;ui.notify(e.lock?.label||'Locked','#ff9184')
    // a staff door at a client: walk to their visitor log, sign in, then carry on
    const dest=ui.target&&ui.g.ent(ui.target.id)
    const visitor=e.lock?.need?.startsWith('visit:')&&dest
    const log=visitor&&ui.g.reg.all('zone').flatMap(z=>z.ents)
     .find(item=>item.kind==='visitor'&&'visit:'+item.client===e.lock.need)
    if(log&&ui.target.id!=='use:'+log.id){const intended=ui.target;ui.go('use:'+log.id);ui.resume=intended}
    else ui.target=null
    break}
   case 'activity':
    // the console starts tap-first on touch; typed answers bring the keyboard up
    if(e.kind==='terminal'&&ui.touch)ui.keys=false
    if(e.kind==='ask'&&ui.touch)ui.keys=true
    break
   case 'signedIn':ui.notify('Visitor badge issued','#65f0c8');break
   case 'fieldNote':ui.notify(e.ok?'Field note added  ·  +1 rep':'Field note added','#65f0c8');break
   case 'bought':ui.outcome(true,'Purchase complete');break
   case 'call':ui.callId=e.id;break
   case 'callDone':ui.outcome(e.ok,e.ok?'Job done  ·  $'+(e.reward?.money||0):'Job finished  ·  no fee this time');break
   case 'callMissed':ui.outcome(false,e.late?'Too late for that job':'A timed job expired');break
   case 'traced':ui.outcome(true,'Source located  ·  '+e.place);break
   case 'seized':ui.outcome(true,e.caught?'Machine seized  ·  attacker caught':'Machine seized');break
   case 'seizeFailed':ui.outcome(false,'Evidence would not hold up  ·  try again');break
   case 'warrant':ui.outcome(true,'Warrant granted until tomorrow night');break
   case 'answered':ui.flash={ok:e.ok,at:ui.time};break
   case 'buyFailed':ui.outcome(false,'Not quite  ·  nothing charged');break
   case 'offroad':ui.notify('Cars stay on roads, car parks and driveways. Tap the ride button to park.');break
   case 'ride':if(ui.quietRide){ui.quietRide=false;break}if(e.noDock)ui.notify('Row to a jetty or slipway to get out');else if(e.mode==='boat')ui.notify('Rowing boat  ·  tap the ride button at a jetty to get out');else if(e.parked==='boat')ui.notify('Boat tied up');else if(e.parked)ui.notify((e.parked==='bike'?'Bike':'Car')+' parked here');else if(e.folded)ui.notify('Bike folded and carried');break
   case 'rode':ui.notify('Bus  ·  '+e.min+' min');break
   case 'newDay':ui.notify(e.name+(e.off?'  ·  night off tonight':'  ·  shift at 22:00'),'#65f0c8');break
   case 'nightOff':ui.notify(e.asked?'Night off. The weekend crew has the console.':'22:00  ·  Night off. The city is yours.','#ffd170');break
   case 'meshDay':ui.notify('Lantern Mesh  ·  $'+e.pay+' from '+e.homes+' homes'+(e.issues.length?'  ·  '+e.issues.length+' node'+(e.issues.length>1?'s need':' needs')+' a visit':''),'#65f0c8');break
   case 'meshBuilt':ui.outcome(true,'Node live  ·  reaches '+e.homes+' homes');break
   case 'meshFixed':ui.outcome(true,'Node fixed');break
   case 'meshFailed':ui.outcome(false,'Not quite  ·  the node still needs work');break
   case 'eventDone':ui.outcome(e.ok,e.ok?'Helped out  ·  $'+e.reward.money+' + '+e.reward.rep+' rep':'Not quite  ·  try again');break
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
    if(dx||dy)ui.walk=ui.target=ui.resume=null
    // screen directions turn with the camera: up is always away from you
    const [wx,wy]=dx||dy?walkVector(dx,dy,ui.cam.yaw??ui.cam.heading*Math.PI/4):[0,0]
    ui.send('walk',{dx:Math.abs(wx)<1e-9?0:wx,dy:Math.abs(wy)<1e-9?0:wy})
   }
   ui.g.step(dt)
   ui.moving=before.x!==p.pos.x||before.y!==p.pos.y
   // facing: one of eight directions (0 east, clockwise). A new direction must
   // beat the current one by a margin, so sliding along a wall doesn't flicker.
   if(ui.moving){const mx=p.pos.x-before.x,my=p.pos.y-before.y,a=Math.atan2(my,mx)
    const gap=Math.abs(((a-ui.dir*Math.PI/4)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI)
    if(gap>Math.PI/8+.18)ui.dir=((Math.round(a/(Math.PI/4))%8)+8)%8}
   // the 3D body turns smoothly toward where it is going
   if(ui.moving){const a=Math.atan2(p.pos.y-before.y,p.pos.x-before.x),f=ui.faceYaw??a
    let d=(a-f)%(2*Math.PI);if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI
    ui.faceYaw=f+d*Math.min(1,dt*14)}
   ui.checkAutoRide()
   if(ui.mount&&!p.goal&&!p.path?.length&&!top()){
    const mode=ui.mount,job=ui.pickupJob
    ui.mount=ui.pickupJob=null
    if(ui.send('ride',{mode})===true)ui.continueJob(job)
    else ui.notify('Could not reach your '+mode)
   }
   if(ui.resume&&!ui.walk&&!top()){const r=ui.resume;ui.resume=null;ui.go(r.id,r.quest)}
   if(ui.walk&&!p.goal&&!top()){
    const dest=ui.walk;ui.walk=null;if(ui.send('use',dest))ui.target=null
   }
   if(time-ui.lastSave>5)ui.save()
  }
  events()
  ui.liveWx?.sync();ui.g.month=ui.month??undefined;ui.view=ui.g.view()
  const v=ui.view
  // Repeatable showers across the city, independent of the simulation RNG.
  // rain or snowfall comes from the weather (sim/weather.js); heard indoors too, more softly
  const wx=v.weather||{}
  v.rain=wx.kind==='rain'?wx.precip:0;v.snowfall=wx.kind==='snow'?wx.precip:0
  v.flock=ui.flock?.centre?{...ui.flock.centre,landed:ui.flock.landed}:null
  for(const e of v.ents)if(e.cit)e.role=ui.g.reg.get('cit',e.cit)?.role
  v.season=ui.season;v.zoneName=id=>ui.g.reg.get('zone',id)?.name
  // sounds pan by which ear faces them: your avatar's heading, not the camera's
  const me=v.player.pos,yaw=ui.faceYaw??Math.PI/2,panOf=(x,y)=>audio.earPan(me.x,me.y,yaw,x,y)
  audio.frame(ui.view,{dt,moving:ui.moving&&!ui.page,settings:ui.g.s.settings,activity:top(),panOf})
  display(ui,ctx,W,H,time)
  drawChords(ui,ctx,W,H)
 }
 attachServices(ui)
 return ui
}
