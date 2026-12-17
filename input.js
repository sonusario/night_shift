// Standard Gamepad layout. Only navigation repeats. Each controller needs
// a fresh press after connecting or returning to the foreground.
const buttons=['Enter','Back','Use','/','[',']','PageUp','PageDown',null,'Pause',null,null,'ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
const repeatable=key=>key?.startsWith('Arrow')||key?.startsWith('Page')
const directions=['ArrowRight','ArrowLeft','ArrowDown','ArrowUp']
function stick(pad){
 const x=pad.axes[0]||0,y=pad.axes[1]||0
 return Math.hypot(x,y)<.24?null:[x,y]
}

function readPads(ui){
 ui.padStatus='unavailable'
 if(!navigator.getGamepads)return []
 try{
  const all=Array.from(navigator.getGamepads()||[]).filter(p=>p&&p.connected!==false)
  const pads=all.filter(p=>p.mapping==='standard')
  ui.padStatus=pads.length?'ready':all.length?'unmapped':'waiting'
  return pads
 }catch{
  ui.padStatus='blocked'
  return []
 }
}
export function gamepads(ui){
 const states=new Map()
 let active=null
 const padId=pad=>pad.index+':'+pad.id
 function disconnect(id){
  states.delete(id)
  if(active!==id)return
  active=null
  if(ui.device==='gamepad'){
   ui.device=ui.touch?'touch':'keyboard';ui.cancelWalk=true;ui.padPause='Controller disconnected.'
  }
 }
 // A controller may disappear and return to the same slot between polls.
 addEventListener('gamepaddisconnected',e=>disconnect(padId(e.gamepad)))
 ui.releasePad=()=>{states.clear();active=null;ui.stick=null}
 // A hidden tab may get no animation frames at all before it returns.
 function suspend(){
  ui.releasePad();ui.padSample=null
  if(ui.device==='gamepad'){
   ui.device=ui.touch?'touch':'keyboard';ui.cancelWalk=true;ui.padPause='Game lost focus.'
  }
 }
 addEventListener('blur',suspend)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
 return (now,walk)=>{
  ui.stick=ui.padSample=null
  if(ui.blurred||document.hidden)return
  const pads=readPads(ui)
  ui.padConnected=pads.length>0
  if(!pads.length&&!states.size)return
  const seen=new Set()
  for(const pad of pads){
   const id=padId(pad)
   seen.add(id)
   const raw=stick(pad),pressed=buttons.map((_,i)=>!!pad.buttons[i]?.pressed)
   if(!ui.padSample||active===id)ui.padSample={pressed,dir:raw}
   const old=states.get(id)
   // A held direction must not start auto-repeating when another button
   // wakes the controller. Release each initially held control separately.
   if(!old){states.set(id,{blocked:pressed,center:!!raw,down:[],repeat:0});continue}
   if(!raw)old.center=false
   const dir=old.center?null:raw
   const down=pressed.map((v,i)=>{
    if(!v)old.blocked[i]=false
    return v&&!old.blocked[i]
   })
   const edge=down.findIndex((v,i)=>v&&!old.down[i]&&buttons[i])
   const moved=dir&&(!old.dir||Math.hypot(dir[0]-old.dir[0],dir[1]-old.dir[1])>.2)
   if((edge>=0||moved)&&!ui.key&&!ui.tap&&!ui.pointer){
    active=id;ui.lastInput=ui.device='gamepad';ui.cancelWalk=true
    ui.padSample={pressed,dir:raw}
   }
   let command=edge>=0?buttons[edge]:null
   const nav=dir&&!walk&&Math.hypot(...dir)>.55?
    directions[Math.abs(dir[0])>Math.abs(dir[1])?(dir[0]>0?0:1):(dir[1]>0?2:3)]:null
   const held=buttons.find((key,i)=>down[i]&&repeatable(key))||nav
   if(held&&held!==old.held)old.repeat=now+360
   if(held&&!command&&(old.held!==held||now>=old.repeat)){
    command=held
    if(old.held===held)old.repeat=now+125
   }
   if(active===id&&ui.device==='gamepad'){
    if(walk){ui.stick=dir;if(dir)ui.focus=null}
    if(!ui.key&&command){ui.key=command;ui.shift=false}
   }
   Object.assign(old,{down,dir,held})
  }
  for(const id of states.keys())if(!seen.has(id))disconnect(id)
 }
}
