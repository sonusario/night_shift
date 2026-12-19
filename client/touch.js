// Keep the pad pointer independent so a second thumb can use the HUD.
export function padVector(a,x,y){
 const dx=x-a.x,dy=y-a.y,r=Math.max(Math.abs(dx),Math.abs(dy))
 if(r<a.s/2)return {dx:0,dy:0}
 // Inside the pad the visible square decides. Outside, extend the edge
 // by angle so the thumb can keep moving without looking down.
 const scale=r<=a.s*1.5?a.s:r*2*Math.tan(Math.PI/8)
 const u=Math.abs(dx)>=scale/2?Math.sign(dx):0,v=Math.abs(dy)>=scale/2?Math.sign(dy):0
 const length=Math.hypot(u,v)
 return {dx:u/length,dy:v/length}
}

export function bindPointers(canvas,ui,unlock){
 let pointer,pad
 const screen=()=>ui.page||ui.g.stack.at(-1)
 const clear=()=>{pointer=pad=null;ui.stick=null}
 function steer(e){
  if(screen()||ui.stick&&!ui.stick.pad)return
  const {x,y}=pad.area
  ui.stick={x,y,area:pad.area,...padVector(pad.area,e.clientX,e.clientY),pad:true}
 }
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return
  unlock()
  if(e.pointerType==='touch'&&!ui.touch){ui.touch=true;ui.keys=true}
  const x=e.clientX,y=e.clientY,a=ui.padArea
  if(!screen()&&a&&Math.max(Math.abs(x-a.x),Math.abs(y-a.y))<=a.s*1.5){
   if(pad||pointer)return
   canvas.setPointerCapture(e.pointerId)
   pad={id:e.pointerId,area:a}
   steer(e);return
  }
  if(pointer)return
  const button=ui.buttons.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h&&(!b.area||y>=b.area.top&&y<b.area.end))
  if(pad&&!button)return
  canvas.setPointerCapture(e.pointerId)
  pointer={x,y,last:y,id:e.pointerId,button:button?.id,pane:ui.pane,selected:ui.sel,screen:screen()}
 })
 canvas.addEventListener('pointermove',e=>{
  if(pad?.id===e.pointerId){if(!ui.stick?.pad||screen())clear();else steer(e);return}
  if(pointer?.id!==e.pointerId||pointer.screen!==screen())return
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y,n=Math.hypot(dx,dy)
  if(n>8)pointer.drag=true
  if(!pointer.drag)return
  if(pointer.screen)ui.scrollBy(pointer.last-e.clientY)
  else if(!pad&&!pointer.button&&!ui.padArea)ui.stick={x:pointer.x,y:pointer.y,dx:dx/Math.max(28,n),dy:dy/Math.max(28,n)}
  pointer.last=e.clientY
 })
 function release(e){
  if(pad?.id===e.pointerId){pad=null;ui.stick=null;return}
  if(pointer?.id!==e.pointerId)return
  const p=pointer
  pointer=null
  if(!pad)ui.stick=null
  if(p.drag||p.pane!==ui.pane||p.selected!==ui.sel||e.type!=='pointerup'||p.screen!==screen())return
  const x=e.clientX,y=e.clientY
  if(p.button&&!ui.buttons.some(b=>b.id===p.button&&x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h))return
  ui.tap(x,y)
  if(screen()||!ui.stick)clear()
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,release)
 return clear
}
