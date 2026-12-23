import {bindPointers} from './touch.js'
import {visibility} from './audio.js'
import {controller} from './controller.js'
import {unlock} from './system.js'
import {createRenderer} from './gl/renderer.js'
import {liveWeather} from './liveweather.js'

const canvas=document.getElementById('game'),ctx=canvas.getContext('2d',{alpha:false})
const glCanvas=document.createElement('canvas')
let renderer=null
try{renderer=createRenderer(glCanvas)}catch(e){console.error(e)}
const ui=controller({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)},matchMedia('(pointer:coarse)').matches)
ui.gl={renderer,glCanvas}
ui.liveWx=liveWeather(ui)
// ?dev exposes the client for tools/shots.mjs (screenshots and pixel probes)
if(new URLSearchParams(location.search).has('dev')){window.ui=ui;window.drawNow=t=>{ui.frame(ctx,width,height,t,0);return {width,height,ratio:canvas.width/width}}}
if(!renderer)ui.notify('3D view unavailable: this browser has no WebGL2')
let width,height,last
function size(){
 // the full device ratio (up to 3): a scaled-down canvas would be resampled by the
 // browser and fine pixels would shimmer as the camera moves
 const ratio=Math.min(3,devicePixelRatio||1)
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
// F11 (or Menu → Full screen) puts the game canvas's page in full screen
ui.isFullscreen=()=>!!document.fullscreenElement
ui.fullscreen=()=>{
 if(document.fullscreenElement)document.exitFullscreen?.()
 // Keyboard Lock keeps Esc as the game's back key in full screen (hold Esc to leave)
 else document.documentElement.requestFullscreen?.({navigationUI:'hide'}).then(()=>navigator.keyboard?.lock?.(['Escape']).catch(()=>{})).catch(()=>{})
}
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(e.key==='F11'){e.preventDefault();ui.fullscreen();return}
 if(/^F\d+$/.test(e.key))return
 e.preventDefault()
 if(e.repeat&&!['Backspace','PageUp','PageDown'].includes(e.key)&&!e.key.startsWith('Arrow'))return
 unlock();ui.key(e.key)
})
addEventListener('keyup',e=>{ui.held.delete(e.key.toLowerCase());if(e.key==='Shift')ui.shiftRide?.(false)})
const clearPointers=bindPointers(canvas,ui,unlock)
canvas.addEventListener('wheel',e=>{e.preventDefault();ui.wheel(e.deltaY)},{passive:false})
canvas.addEventListener('contextmenu',e=>e.preventDefault())
function frame(ms){
 ui.watchFrame(last?(ms-last)/1000:0)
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
