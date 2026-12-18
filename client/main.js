// Reference client: the smallest canvas front end that plays the whole game.
// Codex owns client/ and replaces this with the real renderer, art, input
// (touch keyboard, pad) and story presentation. Contract: read g.view(),
// send g.do({t,...}), call g.step(dt), drain g.drain() for effects.
import {createGame} from '../sim/game.js'
import {packs} from '../content/index.js'

const KEY='secnet.v1',cv=document.getElementById('game'),cx=cv.getContext('2d')
let g;try{g=createGame({packs,save:localStorage.getItem(KEY)||null})}catch{g=createGame({packs})}
const save=()=>{if(!g.stack.length)try{localStorage.setItem(KEY,g.save())}catch{}}
setInterval(save,10000);addEventListener('visibilitychange',save)

const held=new Set();let typed='',sel=new Set(),hits=[]
const dirs={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]}
addEventListener('keydown',e=>{
 const a=g.view().activity
 if(a?.kind==='terminal'||(a?.kind==='ask'&&!a.feedback&&!a.done&&a.questions[a.i].mode==='typed')){
  if(e.key==='Enter'){a.kind==='terminal'?g.do({t:'term',line:typed}):g.do({t:'answer',value:typed});typed=''}
  else if(e.key==='Backspace')typed=typed.slice(0,-1)
  else if(e.key==='Escape'&&a.kind==='terminal')g.do({t:'close'})
  else if(e.key.length===1)typed+=e.key
  e.preventDefault();return
 }
 if(a){
  if(a.kind==='ask'&&!a.feedback&&!a.done){const q=a.questions[a.i],i=+e.key-1
   if(q.options?.[i]!=null){if(q.mode==='select'){sel.has(q.options[i])?sel.delete(q.options[i]):sel.add(q.options[i])}else g.do({t:'answer',value:q.options[i]})}
   if(e.key==='Enter'&&q.mode==='select'){g.do({t:'answer',value:[...sel]});sel=new Set()}}
  else if(['Enter',' ','e'].includes(e.key))g.do({t:'next'})
  if(e.key==='Escape')g.do({t:'close'})
  if(a.kind==='travel'&&a.zones[+e.key-1])g.do({t:'travel',zone:a.zones[+e.key-1].id})
  if(a.kind==='shop'&&a.items[+e.key-1])g.do({t:'buy',id:a.items[+e.key-1].id})
  return
 }
 if(dirs[e.key])held.add(e.key)
 if(e.key==='e'||e.key===' ')g.do({t:'use'})
 if(e.key==='z')g.do({t:'sleep'})
})
addEventListener('keyup',e=>held.delete(e.key))
cv.addEventListener('pointerdown',e=>{
 const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*devicePixelRatio,y=(e.clientY-r.top)*devicePixelRatio
 const h=hits.find(b=>x>=b.x&&y>=b.y&&x<b.x+b.w&&y<b.y+b.h);if(h)return h.fn()
 const v=g.view();if(v.activity){g.do({t:'next'});return}
 const {tile,ox,oy}=cam,tx=(x-ox)/tile,ty=(y-oy)/tile
 const near=v.ents.find(en=>en.use&&Math.hypot(en.pos.x-tx,en.pos.y-ty)<.8)
 if(near&&Math.hypot(near.pos.x-v.player.pos.x,near.pos.y-v.player.pos.y)<1.6)g.do({t:'use',id:near.id})
 else g.do({t:'walkTo',x:tx,y:ty})
})

let cam={tile:32,ox:0,oy:0},last=performance.now()
function frame(now){
 const dt=Math.min(.1,(now-last)/1000);last=now
 let dx=0,dy=0;for(const k of held){dx+=dirs[k][0];dy+=dirs[k][1]}
 g.do({t:'walk',dx,dy})
 g.step(dt);g.drain()
 draw();requestAnimationFrame(frame)
}
const hhmm=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(Math.floor(m%60)).padStart(2,'0')
function text(s,x,y,c='#dfe6f5',size=14){cx.fillStyle=c;cx.font=`${size*devicePixelRatio}px ui-monospace,monospace`;cx.fillText(s,x,y)}
function wrap(s,w){const out=[];let line='';for(const word of String(s).split(' ')){if((line+' '+word).length>w){out.push(line);line=word}else line=line?line+' '+word:word}out.push(line);return out}
function button(label,x,y,w,h,fn){cx.fillStyle='#1d2638';cx.fillRect(x,y,w,h);text(label,x+8*devicePixelRatio,y+h/2+5*devicePixelRatio);hits.push({x,y,w,h,fn})}
function draw(){
 const W=cv.width=innerWidth*devicePixelRatio,H=cv.height=innerHeight*devicePixelRatio,v=g.view(),map=v.zone.map,P=devicePixelRatio
 hits=[]
 const tile=Math.floor(Math.min(W/Math.min(map[0].length,24),H/Math.min(map.length,16)))
 cam={tile,ox:Math.round(W/2-v.player.pos.x*tile),oy:Math.round(H/2-v.player.pos.y*tile)}
 cx.fillStyle='#0c101a';cx.fillRect(0,0,W,H)
 map.forEach((row,y)=>[...row].forEach((ch,x)=>{cx.fillStyle=ch==='#'?'#2a3346':ch==='D'?'#7a5a2a':'#151b28';cx.fillRect(cam.ox+x*tile,cam.oy+y*tile,tile-1,tile-1)}))
 for(const e of v.ents){const px=cam.ox+e.pos.x*tile,py=cam.oy+e.pos.y*tile;cx.fillStyle=e.id==='player'?'#ffd166':e.npc?'#6ec6ff':'#9be7a1';cx.beginPath();cx.arc(px,py,tile*.32,0,7);cx.fill();if(e.name&&e.id!=='player')text(e.name,px-tile/2,py-tile*.5,'#9aa7c2',11)}
 const tr=v.tracker[0]
 text(`${v.zone.name} · Night ${v.night} · ${hhmm(v.clock)} · $${v.money} · rep ${v.rep}${v.shift?` · SHIFT ${v.shift.open} open · focus ${v.focus}`:''}`,10*P,22*P)
 if(tr)text(`${tr.title}: ${tr.do} ${tr.where||''}${tr.blocked?' (tomorrow)':''}`,10*P,42*P,'#ffd166')
 if(v.nearest)text('E: use '+(g.ent(v.nearest)?.name||''),10*P,H-14*P,'#9aa7c2')
 const a=v.activity;if(!a)return
 const bx=20*P,by=60*P,bw=W-40*P,bh=H-80*P,cols=Math.floor(bw/(8.5*P))
 cx.fillStyle='rgba(8,11,18,.94)';cx.fillRect(bx,by,bw,bh)
 let y=by+24*P;const line=(s,c)=>{for(const l of wrap(s,cols)){text(l,bx+12*P,y,c);y+=20*P}}
 if(a.kind==='dialog'){line(a.name,'#6ec6ff');line(a.lines[a.i]);line('[Enter]','#9aa7c2')}
 else if(a.kind==='notice'){line(a.text);line('[Enter]','#9aa7c2')}
 else if(a.kind==='report'){line(a.title,'#ffd166');for(const [k,val] of a.rows)line(`${k}: ${val}`);line('[Enter]','#9aa7c2')}
 else if(a.kind==='terminal'){const rows=Math.floor((bh-40*P)/(20*P))-1;for(const l of a.lines.slice(-rows))line(l,'#9be7a1');line('> '+typed+'_','#ffd166')}
 else if(a.kind==='ask'){
  if(a.done){line(`${a.title}: ${a.result.right}/${a.result.total}`,'#ffd166');line('[Enter]','#9aa7c2');return}
  const q=a.questions[a.i];line(`${a.title} · ${a.i+1}/${a.questions.length}`,'#9aa7c2');if(q.evidence)line(q.evidence,'#9aa7c2');line(q.prompt)
  if(a.feedback){line(a.feedback.ok?'Right.':'Answer: '+[].concat(a.feedback.answer).join(', '),a.feedback.ok?'#9be7a1':'#ff8a80');if(a.feedback.why)line(a.feedback.why,'#9aa7c2');line('[Enter]','#9aa7c2');return}
  if(q.mode==='typed')line('> '+typed+'_','#ffd166')
  else q.options.forEach((o,i)=>{button(`${i+1}. ${sel.has(o)?'[x] ':''}${o}`,bx+12*P,y,bw-24*P,30*P,()=>{if(q.mode==='select'){sel.has(o)?sel.delete(o):sel.add(o)}else g.do({t:'answer',value:o})});y+=36*P})
  if(q.mode==='select')button('Submit (Enter)',bx+12*P,y,200*P,30*P,()=>{g.do({t:'answer',value:[...sel]});sel=new Set()})
 }
 else if(a.kind==='shop')a.items.forEach((it,i)=>line(`${i+1}. ${it.owned?'✓':' '} $${it.price} ${it.name}`))
 else if(a.kind==='travel')a.zones.forEach((z,i)=>line(`${i+1}. ${z.name}`))
}
requestAnimationFrame(frame)
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js')
