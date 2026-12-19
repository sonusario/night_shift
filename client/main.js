import {visibility} from './audio.js'
import {controller} from './controller.js'
import {unlock} from './system.js'

const canvas=document.getElementById('game'),ctx=canvas.getContext('2d',{alpha:false})
const ui=controller({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)},matchMedia('(pointer:coarse)').matches)
let width,height,last,pointer
function size(){
 const ratio=Math.min(2,devicePixelRatio||1)
 width=canvas.clientWidth;height=canvas.clientHeight
 canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
 ctx.setTransform(ratio,0,0,ratio,0,0)
 ctx.imageSmoothingEnabled=false
 ui.follow=ui.g.stack.at(-1)?.kind==='terminal'
}
size()
addEventListener('resize',size)
function clear(){
 ui.held.clear();ui.axes=[0,0];ui.stick=null;pointer=null;last=null;ui.save()
}
document.addEventListener('visibilitychange',()=>{clear();visibility(document.hidden)})
addEventListener('pagehide',clear)
addEventListener('blur',clear)
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 e.preventDefault()
 if(e.repeat&&!['Backspace','PageUp','PageDown'].includes(e.key)&&!e.key.startsWith('Arrow'))return
 unlock();ui.key(e.key)
})
addEventListener('keyup',e=>ui.held.delete(e.key.toLowerCase()))
canvas.addEventListener('pointerdown',e=>{
 if(pointer||e.button!==0)return
 unlock()
 if(e.pointerType==='touch'&&!ui.touch){ui.touch=true;ui.keys=true}
 canvas.setPointerCapture(e.pointerId)
 pointer={pane:ui.pane,selected:ui.sel,x:e.clientX,y:e.clientY,last:e.clientY,id:e.pointerId,screen:ui.page||ui.g.stack.at(-1)}
 if(!pointer.screen&&pad(e.clientX,e.clientY,true))pointer.pad=pointer.drag=true
})
// the 8-way pad: the direction from its centre, snapped to eight ways
function pad(x,y,start){
 const a=ui.padArea;if(!a)return false
 const dx=x-a.x,dy=y-a.y
 if(start&&(Math.abs(dx)>a.s*1.5||Math.abs(dy)>a.s*1.5))return false
 if(Math.hypot(dx,dy)<a.s*.3){ui.stick={x:a.x,y:a.y,dx:0,dy:0,pad:true};return true}
 const k=Math.round(Math.atan2(dy,dx)/(Math.PI/4)),u=Math.round(Math.cos(k*Math.PI/4)),v=Math.round(Math.sin(k*Math.PI/4)),n=Math.hypot(u,v)
 ui.stick={x:a.x,y:a.y,dx:u/n,dy:v/n,pad:true};return true
}
canvas.addEventListener('pointermove',e=>{
 if(!pointer||pointer.id!==e.pointerId)return
 const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y,n=Math.hypot(dx,dy)
 if(pointer.pad){pad(e.clientX,e.clientY);return}
 if(n>8)pointer.drag=true
 if(!pointer.drag)return
 if(pointer.screen)ui.scrollBy(pointer.last-e.clientY)
 else ui.stick={x:pointer.x,y:pointer.y,dx:dx/Math.max(28,n),dy:dy/Math.max(28,n)}
 pointer.last=e.clientY
})
function release(e){
 if(pointer?.id!==e.pointerId)return
 const p=pointer
 pointer=null;ui.stick=null
 if(!p.drag&&p.pane===ui.pane&&p.selected===ui.sel&&e.type==='pointerup'&&p.screen===(ui.page||ui.g.stack.at(-1)))ui.tap(e.clientX,e.clientY)
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,release)
canvas.addEventListener('wheel',e=>{e.preventDefault();ui.scrollBy(e.deltaY)},{passive:false})
canvas.addEventListener('contextmenu',e=>e.preventDefault())
function frame(ms){
 const dt=last?Math.min(.08,(ms-last)/1000):0
 last=ms
 if(!document.hidden){
  const pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected)
  ui.pad(pad?.buttons||[],pad?.axes||[])
  ui.frame(ctx,width,height,ms/1000,dt)
 }
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
if('serviceWorker' in navigator&&isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>ui.notify('Offline install unavailable'))
