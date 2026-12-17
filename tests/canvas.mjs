// Exercise the real event handlers and animation loop without a browser
// dependency. Record text positions, leaving pixel and font checks to Chrome.
import {readFileSync} from 'node:fs'

const win=new EventTarget(),canvas=new EventTarget(),text=new Map()
const gradient=()=>({addColorStop(){}})
const ctx={
 createLinearGradient:gradient,createRadialGradient:gradient,
 measureText:t=>({width:t.length*7}),fillText:(t,x,y)=>text.set(t,[x,y])
}
for(const op of 'arc beginPath clearRect clip drawImage fill fillRect lineTo moveTo rect restore rotate roundRect save setLineDash setTransform stroke translate'.split(' '))ctx[op]=()=>{}
canvas.getContext=()=>ctx;canvas.style={}
const saved=JSON.stringify({v:2,night:12,story:2,rep:7,controls:[],trust:Array(5).fill(70),seen:{},reviews:1,
 cal:[0,0],exams:[],focusBonus:0,history:[{rep:7}],intro:true,sound:false,quiet:true})
const storage=new Map([['lantern.v2',saved],['lantern.v1','{"story":9}'],['other','keep']])
let frame,now=0,writes=0,reloads=0
Object.assign(globalThis,{
 window:globalThis,innerWidth:1280,innerHeight:720,devicePixelRatio:1,
 addEventListener:win.addEventListener.bind(win),requestAnimationFrame:f=>frame=f,
 matchMedia:q=>({matches:q.includes('reduced-motion')}),
 document:{getElementById:id=>id==='game'?canvas:{},createElement:()=>canvas,addEventListener(){}},
 localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>{writes++;storage.set(k,v)},removeItem:k=>{writes++;storage.delete(k)}},
 location:{reload:()=>reloads++},
 fetch:async url=>({ok:url==='./content.json',json:async()=>JSON.parse(readFileSync(url,'utf8'))})
})
await import('../game.js')
const world=await import('../world.js'),game=window.__ns
function tick(count=1,ms=1000/60){while(count--){text.clear();frame(now+=ms)}}
const send=(target,name,props)=>target.dispatchEvent(Object.assign(new Event(name),props))
const pointer=(type,x,y,pointerType='mouse',pointerId=1)=>send(canvas,'pointer'+type,{clientX:x,clientY:y,pointerType,pointerId,button:0})
const press=key=>{send(win,'keydown',{key});tick();send(win,'keyup',{key})}
const resize=(w,h)=>{innerWidth=w;innerHeight=h;send(win,'resize');tick()}
function wheel(dy){send(canvas,'wheel',{clientX:innerWidth/2,clientY:innerHeight/2,deltaY:dy});tick()}
function clickLabel(label){
 const [x,y]=text.get(label)
 pointer('down',x+4,y+4);pointer('up',x+4,y+4);tick(2)
}
export {win,canvas,ctx,text,world,game,storage,writes,reloads,tick,send,pointer,press,resize,wheel,clickLabel}
