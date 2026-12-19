import {bindPointers} from './touch.js'
import {visibility} from './audio.js'
import {controller} from './controller.js'
import {unlock} from './system.js'

const canvas=document.getElementById('game'),ctx=canvas.getContext('2d',{alpha:false})
const ui=controller({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)},matchMedia('(pointer:coarse)').matches)
let width,height,last
function size(){
 const ratio=Math.min(2,devicePixelRatio||1)
 width=canvas.clientWidth;height=canvas.clientHeight
 canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
 ctx.setTransform(ratio,0,0,ratio,0,0)
 ctx.imageSmoothingEnabled=false
 ui.follow=ui.g.stack.at(-1)?.kind==='terminal'
}
size()
addEventListener('resize',()=>{clearPointers();size()})
function clear(){
 ui.held.clear();ui.axes=[0,0];ui.stick=null;clearPointers();last=null;ui.save()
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
const clearPointers=bindPointers(canvas,ui,unlock)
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
