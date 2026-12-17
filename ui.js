// A small immediate-mode UI drawn on the game canvas. Every frame the game
// redraws its widgets; a widget reports whether it was activated by the tap,
// click or key that arrived since the last frame. Text is drawn at device
// resolution so it stays sharp while the pixel art scales up.

import {gamepads} from './input.js'

export const theme={bg:'#0c101a',panel:'#141b29',raised:'#1b2435',edge:'#2a3549',line:'#344157',text:'#eef3ff',soft:'#c1cadd',muted:'#a3afc3',gold:'#ffca68',mint:'#6ae6cc',red:'#ff8f7d',amber:'#ffb454',ink:'#211a10'}
const sans='system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',mono='ui-monospace,"SF Mono",Menlo,Consolas,monospace'

export function createUI(canvas,live){
 const ctx=canvas.getContext('2d')
 const ui={ctx,W:0,H:0,dpr:1,touch:matchMedia('(pointer:coarse)').matches,inert:false,
  regions:[],focus:null,tap:null,key:null,keysDown:new Set(),keysTapped:new Set(),pointer:null,drag:null,
  scrolls:new Map(),stack:[],hover:null,wheel:null}
 function resize(){
  ui.dpr=Math.min(3,devicePixelRatio||1);ui.W=innerWidth;ui.H=innerHeight
  const w=Math.round(ui.W*ui.dpr),h=Math.round(ui.H*ui.dpr)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 }
 resize();addEventListener('resize',resize)
 ui.device=ui.touch?'touch':'mouse'
 ui.poll=gamepads(ui)
 ui.hint=(keys,pad,touch,mouse=touch)=>({keyboard:keys,gamepad:pad,touch,mouse})[ui.device]

 // Pointer: a short press is a tap; a longer move is a drag (scroll or walk).
 // Several fingers can be down at once (hold the pad, tap Use). ui.pointer
 // is the oldest one still down; ui.pointers holds them all.
 ui.pointers=new Map()
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return
  if(e.pointerType==='touch')ui.touch=true
  ui.lastInput=ui.device=e.pointerType==='mouse'?'mouse':'touch'
  ui.focus=null
  canvas.setPointerCapture?.(e.pointerId)
  const p={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,t:performance.now(),moved:false,id:e.pointerId,type:e.pointerType}
  ui.pointers.set(e.pointerId,p);if(!ui.pointer)ui.pointer=p
 })
 function track(p,e){
  const dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY
  if(Math.hypot(p.x-p.sx,p.y-p.sy)>9)p.moved=true
  if(p.moved&&!p.joy){
   const s=scrollAt(p.sx,p.sy)
   if(s&&(p.scrolled||Math.abs(p.x-p.sx)<=1.5*Math.abs(p.y-p.sy))){
    setOffset(s,s.offset-dy);p.scrolled=true
   }
  }
 }
 canvas.addEventListener('pointermove',e=>{
  ui.hover={x:e.clientX,y:e.clientY}
  const p=ui.pointers.get(e.pointerId)
  if(p)track(p,e)
 })
 const release=p=>{
  ui.pointers.delete(p.id)
  if(ui.pointer===p)ui.pointer=ui.pointers.values().next().value||null
 }
 const end=e=>{
  const p=ui.pointers.get(e.pointerId);if(!p)return
  track(p,e)
  release(p)
  if(p.ignored||p.scrolled)return
  if(!p.moved&&!p.joy)ui.tap=p
  else if(p.type==='mouse')ui.mouseDrag=p // keep the final sample, even between frames
  else if(p.type==='touch'||p.type==='pen'){
   const dx=p.x-p.sx,dy=p.y-p.sy
   // Any direction, diagonals included. The game decides what a fling means.
   ui.fling={dx,dy,sx:p.sx,sy:p.sy,ms:performance.now()-p.t,joy:!!p.joy,pad:!!p.pad}
   if(!p.joy&&Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5){ui.swipeY=p.sy;ui.swipe=dx<0?'left':'right'}
  }
 }
 const cancel=e=>{
  const p=ui.pointers.get(e.pointerId)
  if(p){release(p);if(!p.ignored)ui.cancelWalk=true}
 }
 canvas.addEventListener('pointerup',end)
 canvas.addEventListener('pointercancel',cancel)
 canvas.addEventListener('lostpointercapture',cancel)
 canvas.addEventListener('pointerleave',()=>ui.hover=null)
 canvas.addEventListener('wheel',e=>{
  const s=scrollAt(e.clientX,e.clientY)
  if(!s)return
  setOffset(s,s.offset+e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?s.h:1))
  e.preventDefault()
 },{passive:false})
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  if(e.repeat&&!['Tab','PageDown','PageUp','Backspace'].includes(e.key)&&!e.key.startsWith('Arrow'))return
  ui.lastInput=ui.device='keyboard'
  ui.keysDown.add(e.key.toLowerCase());ui.keysTapped.add(e.key.toLowerCase())
  if(['Tab','Enter',' ','Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Backspace','PageUp','PageDown','/'].includes(e.key)||/^[1-9]$/.test(e.key))e.preventDefault()
  ui.key=e.key.length===1?e.key.toLowerCase():e.key;ui.shift=e.shiftKey
 })
 addEventListener('keyup',e=>ui.keysDown.delete(e.key.toLowerCase()))
 addEventListener('focus',()=>{ui.blurred=false})
 addEventListener('blur',()=>{
  ui.blurred=true
  ui.keysDown.clear();ui.keysTapped.clear();ui.pointers.clear()
  ui.pointer=ui.mouseDrag=ui.tap=ui.key=ui.fling=ui.swipe=null
  ui.cancelWalk=true
 })
 function scrollAt(x,y){for(const s of ui.scrolls.values())if(s.live&&x>=s.x&&x<=s.x+s.w&&y>=s.inputTop&&y<=s.y+s.h)return s;return null}

 ui.begin=()=>{
  ui.activate=ui.nextAction;ui.nextAction=null;ui.layer=undefined
  ui.previous=ui.regions.filter(r=>r.focusable)
  ctx.setTransform(ui.dpr,0,0,ui.dpr,0,0);ui.regions=[];ui.clip=null;ui.oy=0
  for(const s of ui.scrolls.values())s.live=false
  ctx.fillStyle=theme.bg;ctx.fillRect(0,0,ui.W,ui.H)
 }
 // Keyboard focus moves through this frame's focusable widgets in order.
 ui.end=()=>{
  const list=ui.regions.filter(r=>r.focusable)
  if(ui.key==='PageUp'||ui.key==='PageDown'){
   const scroll=list.find(r=>r.id===ui.focus)?.scroll||[...ui.scrolls.values()].reverse().find(s=>s.live&&s.content>s.h)
   if(scroll){setOffset(scroll,scroll.offset+(ui.key==='PageUp'?-1:1)*scroll.h*.8);ui.focus=null}
  }
  // A pane shortcut can reveal controls that didn't exist last frame.
  let item
  if(ui.focusFirst){
   item=list.find(r=>ui.focusFirst.test(r.id))
   ui.focusFirst=null;ui.focus=null
  }else if(ui.key==='Tab'&&list.length){
   const i=list.findIndex(r=>r.id===ui.focus)
   item=list[ui.shift?(i<=0?list.length-1:i-1):(i+1)%list.length]
   ui.key=null
  }
  if(item){
   const scroll=item.scroll
   ui.focus=item.id
   if(scroll){
    const above=item.y-scroll.y-3,below=item.y+item.h-scroll.y-scroll.h+3
    if(above<0||item.h>=scroll.h)setOffset(scroll,scroll.offset+above)
    else if(below>0)setOffset(scroll,scroll.offset+below)
   }
  }
  if(ui.focus&&!list.some(r=>r.id===ui.focus))ui.focus=null
  ui.tap=null;ui.key=null;ui.swipe=null;ui.fling=null;ui.mouseDrag=null;ui.cancelWalk=false;ui.keysTapped.clear()
  ui.cursor(list)
 }
 ui.cursor=()=>{
  const h=ui.hover,over=h&&ui.regions.some(r=>r.act&&(!r.scroll||h.y>=r.scroll.y&&h.y<r.scroll.y+r.scroll.h)&&h.x>=r.x&&h.x<=r.x+r.w&&h.y>=r.y&&h.y<=r.y+r.h)
  canvas.style.cursor=over?'pointer':'default'
 }
 ui.consumeKey=k=>{if(ui.key===k){ui.key=null;return true}return false}
 ui.say=t=>{if(live&&live.textContent!==t)live.textContent=t}

 function inClip(x,y){const c=ui.clip;return !c||(x>=c.x&&x<=c.x+c.w&&y>=c.y&&y<=c.y+c.h)}
 // A clickable area. Returns true when activated this frame.
 ui.hit=(id,x,y,w,h,{key,focusable=true,label=id}={})=>{
  y+=ui.oy
  const r={id,x,y,w,h,label,key,layer:ui.layer,scroll:ui.clip,focusable:focusable&&!ui.inert,act:!ui.inert};ui.regions.push(r)
  if(ui.inert)return false
  const t=ui.tap
  if(t&&t.x>=x&&t.x<=x+w&&t.y>=y&&t.y<=y+h&&inClip(t.x,t.y)){ui.tap=null;ui.focus=null;return true}
  if(ui.activate===id){ui.activate=null;return true}
  if(key&&ui.key===key&&(!ui.focus||!['Enter',' '].includes(key))){ui.key=null;return true}
  if(ui.focus===id&&(ui.key==='Enter'||ui.key===' ')){ui.key=null;return true}
  return false
 }
 ui.focused=id=>!ui.inert&&ui.focus===id
 ui.hovered=(x,y,w,h)=>{const p=ui.hover;y+=ui.oy;return !ui.inert&&p&&p.x>=x&&p.x<=x+w&&p.y>=y&&p.y<=y+h&&inClip(p.x,p.y)}

 ui.font=(size,weight=400,family=sans)=>{ctx.font=weight+' '+size+'px '+family}
 ui.mono=mono
 ui.rect=(x,y,w,h,fill,r=8)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y+ui.oy,w,h,r);ctx.fill()}
 ui.stroke=(x,y,w,h,color,r=8,lw=1)=>{ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.beginPath();ctx.roundRect(x+.5,y+.5+ui.oy,w-1,h-1,r);ctx.stroke()}
 const cache=new Map()
 ui.wrap=(text,w,size,weight=400,family=sans)=>{
  const k=text+'|'+w+'|'+size+'|'+weight+'|'+family;if(cache.has(k))return cache.get(k)
  ui.font(size,weight,family);const out=[]
  for(const para of String(text).split('\n')){let line=''
   for(const word of para.split(' ')){const t=line?line+' '+word:word
    if(ctx.measureText(t).width>w&&line){out.push(line);line=word}else line=t}
   out.push(line)}
  if(cache.size>800)cache.clear();cache.set(k,out);return out
 }
 // Draws wrapped text and returns the y below it.
 ui.text=(text,x,y,w,{size=15,weight=400,color=theme.soft,family=sans,lh=1.4,align='left'}={})=>{
  const lines=ui.wrap(text,w,size,weight,family);ui.font(size,weight,family);ctx.fillStyle=color;ctx.textBaseline='top';ctx.textAlign=align
  const step=Math.round(size*lh)
  lines.forEach((l,i)=>ctx.fillText(l,align==='center'?x+w/2:align==='right'?x+w:x,y+ui.oy+i*step))
  ctx.textAlign='left'
  return y+lines.length*step
 }
 ui.textHeight=(text,w,size=15,weight=400,family=sans,lh=1.4)=>ui.wrap(text,w,size,weight,family).length*Math.round(size*lh)

 // Buttons. kind: 'primary' (gold), 'quiet' (no fill), default (raised).
 ui.button=(id,x,y,w,h,label,{kind='',key,disabled=false,selected=false,size=15,align='left',sub,description}={})=>{
  const on=!disabled&&ui.hit(id,x,y,w,h,{key,focusable:!disabled,label:description||label})
  const hov=!disabled&&ui.hovered(x,y,w,h),foc=ui.focused(id)
  const fill=kind==='danger'?(hov?'#672f37':'#462731'):kind==='primary'?(hov?'#ffe0a0':theme.gold):selected?'#173636':kind==='quiet'?(hov?'#ffffff10':'transparent'):hov?'#26354a':theme.raised
  ui.rect(x,y,w,h,fill)
  if(kind!=='primary'&&kind!=='quiet')ui.stroke(x,y,w,h,selected?theme.mint:hov?'#738098':theme.line)
  if(foc)ui.stroke(x-2,y-2,w+4,h+4,theme.mint,10,2)
  const color=disabled?'#6b7588':kind==='danger'?'#ffb6a6':kind==='primary'?theme.ink:selected?'#9df9eb':theme.text
  const pad=12,tw=w-pad*2,lines=ui.wrap(label,tw,size,600),lh=Math.round(size*1.3)
  const total=lines.length*lh+(sub?Math.round(size*.85*1.3):0)
  let ty=y+(h-total)/2
  ui.font(size,600);ctx.fillStyle=color;ctx.textBaseline='top';ctx.textAlign=align
  for(const l of lines){ctx.fillText(l,align==='center'?x+w/2:x+pad,ty+ui.oy);ty+=lh}
  if(sub){ui.font(Math.round(size*.85),400);ctx.fillStyle=kind==='primary'?'#5a4520':theme.muted;ctx.fillText(sub,align==='center'?x+w/2:x+pad,ty+ui.oy,tw)}
  ctx.textAlign='left'
  return on
 }
 ui.buttonHeight=(label,w,size=15,sub)=>Math.max(44,ui.textHeight(label,w-24,size,600,sans,1.3)+(sub?Math.round(size*.85*1.3):0)+20)

 // A scrolling region. The body draws at local y from 0 and returns its height.
 function setOffset(s,value){s.offset=Math.max(0,Math.min(Math.max(0,s.content-s.h),value))}
 ui.scroll=(id,x,y,w,h,body,{key,contentHeight,inputTop=y}={})=>{
  let s=ui.scrolls.get(id);if(!s){s={offset:0,content:0};ui.scrolls.set(id,s)}
  // Reflow or a new page invalidates line positions. Clamp before placing
  // both pixels and hit targets, including on a taller viewport.
  if(s.w!==w||s.key!==key)s.offset=0
  Object.assign(s,{x,y,w,h,key,inputTop,live:!ui.inert})
  if(contentHeight!=null)s.content=contentHeight
  setOffset(s,s.offset)
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip()
  const prevClip=ui.clip,prevOy=ui.oy;ui.clip=s;ui.oy=y-s.offset
  const content=body(0)
  ui.oy=prevOy;ui.clip=prevClip;ctx.restore()
  s.content=content;setOffset(s,s.offset)
  if(content>h){const bh=Math.min(h,Math.max(24,h*h/content));ui.rect(x+w-4,y+(h-bh)*(s.offset/(content-h)),3,bh,'#ffffff30',2)}
  return s
 }
 ui.resetScroll=id=>{const s=ui.scrolls.get(id);if(s)s.offset=0}
 ui.scrollTo=(id,y)=>{const s=ui.scrolls.get(id);if(s)setOffset(s,y)}
 ui.bar=(x,y,w,h,frac,color,back='#2d384b')=>{ui.rect(x,y,w,h,back,h/2);if(frac>0)ui.rect(x,y,Math.max(h,w*Math.min(1,frac)),h,color,h/2)}
 return ui
}
