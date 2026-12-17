// Standard Gamepad layout. Translate button edges to the same commands
// used by the keyboard. Held navigation repeats, confirmation never does.
const buttons=['Enter','Back','e','/','[',']','PageUp','PageDown',null,'Pause',null,null,'ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
const repeatable=key=>key?.startsWith('Arrow')||key?.startsWith('Page')
const directions=['ArrowRight','ArrowLeft','ArrowDown','ArrowUp']
const dead=.24
function stick(pad){
 const x=pad.axes[0]||0,y=pad.axes[1]||0
 if(Math.hypot(x,y)<dead)return null
 return [x,y]
}
export function gamepads(ui){
 const states=new Map()
 let active=null
 return (now,walk)=>{
  ui.stick=null
  const pads=ui.blurred||document.hidden?[]:readPads()
  if(!ui.blurred&&!document.hidden)ui.padConnected=pads.length>0
  if(!pads.length&&!states.size)return
  const seen=new Set()
  for(const pad of pads){
   const id=pad.index+':'+pad.id
   seen.add(id)
   const dir=stick(pad),down=buttons.map((_,i)=>!!pad.buttons[i]?.pressed)
   const old=states.get(id)
   // A connected pad can already have buttons held. Require a new edge.
   if(!old){states.set(id,{down,dir,repeat:0});continue}
   const edge=down.findIndex((v,i)=>v&&!old.down[i]&&buttons[i])
   const moved=dir&&(!old.dir||Math.hypot(dir[0]-old.dir[0],dir[1]-old.dir[1])>.2)
   if((edge>=0||moved)&&!ui.key){
    active=id;ui.lastInput=ui.device='gamepad';ui.cancelWalk=true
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
  for(const id of states.keys())if(!seen.has(id)){
   states.delete(id)
   if(active===id){
    active=null
    if(ui.device==='gamepad'){ui.device=ui.touch?'touch':'keyboard';ui.cancelWalk=true}
   }
  }
 }
}
function readPads(){
 try{return Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&p.connected!==false&&p.mapping==='standard')}
 catch{return []} // Unsupported or disallowed in this embedding context.
}
