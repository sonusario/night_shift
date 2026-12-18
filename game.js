// Night Shift: the whole game is drawn on one canvas. The office is the hub
// between shifts; a shift is the live alert queue (shift.js).
import {routePlanner} from './routes.js'
import {createUI,theme} from './ui.js'
import * as world from './world.js'
import {play,volume} from './sound.js'
import {cases} from './cases.js'
import {reviewLoad,REVIEW_LIMITS,oldestDue,schedule,mastery,domainPool,fullExam,shuffle,validSave2,migrate,upgradeMotion} from './model.js'
import {createShift,update,endShift,freeTool,useTool,toolsFor,tag,respond,answer,casePrompt,pendingPrompts,replyToCase,submitCase,closeCase,toggleFlag,submitDuty,resolveClue,caseActions,summary,clockAt,label,answerChoices,mult,SHIFT,campaignCount,nextMove,grades} from './shift.js'
import {alerts,clients,tools,controls,campaigns,stageNames} from './threats.js'
import {debugSetup,editProgress,advanceDebug} from './debug.js'
import {playIntro} from './intro.js'
import {variant,docs,decisions,grade as gradeFinding,dawn,lineText} from './investigation.js'
import {recorder,LOG_KEY} from './playtest.js'
import {frame as frameAsk,frameCase} from './framing.js'
import {weakness} from './director.js'
import {items as homeItems,payFor,emptyHome,canBuy,focusBonus as homeFocus,LAB_FOCUS} from './home.js'
import {emptyFamily,questDue,quests,questText,optionsFor,finishQuest,REWARD} from './family.js'
import {emptyArcs,clueFor,clueLines,settleClue,epicFound,fileLines,EPIC_LINK} from './arcs.js'
import {playtests,feedback,review} from './playtest-ui.js'
import {BUILD,version,checkUpdate,reloadApp,changeLog,REPO_URL,HUB_URL} from './about.js'

const data=await fetch('./content.json').then(r=>r.json()),{cards,scenes,objectives}=data
const canvas=document.getElementById('game'),live=document.getElementById('live')
const ui=createUI(canvas,live),ctx=ui.ctx

// ---------- Save ----------
const KEY='lantern.v2',LEGACY='lantern.v1'
function fresh(){return {v:2,night:1,story:0,rep:0,controls:[],trust:clients.map(()=>70),seen:{},reviews:0,cal:[0,0],exams:[],focusBonus:0,intro:false,sound:true,volume:55,quiet:false,instantTravel:false,history:[],arcs:emptyArcs(),family:emptyFamily(Math.random()*2**32),home:emptyHome()}}
function load(){
 try{const v2=JSON.parse(localStorage.getItem(KEY)||'null');if(v2&&validSave2(v2,cards.length)){v2.history??=[];v2.arcs??=emptyArcs();v2.family??=emptyFamily(Math.random()*2**32);v2.home??=emptyHome();return upgradeMotion(v2)}}catch{}
 try{const v1=JSON.parse(localStorage.getItem(LEGACY)||'null');if(v1)return migrate(v1,fresh())}catch{}
 return fresh()
}
let s=load(),debug=null,trial=null,saveFailed=false
// The localStorage getter itself may throw in a storage-blocked browser.
const playtest=recorder({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)})
function save(){
 if(debug||trial)return
 try{localStorage.setItem(KEY,JSON.stringify(s));saveFailed=false}
 catch{saveFailed=true}
}
save()
const cue=name=>play(name,s.sound,s.volume??55)
const pct=n=>Math.round(n)+'%',mean=a=>a.reduce((x,y)=>x+y,0)/(a.length||1)
const due=()=>cards.map((_,i)=>i).filter(i=>s.seen[i]?.due<=Date.now())
function grade(id,g){s.seen[id]=schedule(s.seen[id],g);s.reviews++}

// ---------- Modal panels ----------
// A panel is {title, draw(x,y,w) → bottom y, closable}. The top one gets input.
const modals=[]
let panelSeq=0
function open(title,draw,opts={}){ui.focus=null;const m={title,draw,id:'p'+(panelSeq++),closable:true,...opts};modals.push(m);cue('open');return m}
function close(){ui.focus=null;const m=modals.pop();if(m)ui.scrolls.delete(m.id);m?.onClose?.()}
function replace(title,draw,opts){modals.pop();return open(title,draw,opts)}
function drawModal(){
 const m=modals.at(-1);if(!m)return
 ui.layer=m.id
 ctx.fillStyle='#040812cc';ctx.fillRect(0,0,ui.W,ui.H)
 const w=Math.min(ui.W-16,620),h=Math.min(ui.H-16,760),x=(ui.W-w)/2,y=(ui.H-h)/2
 ui.rect(x,y,w,h,theme.panel,14);ui.stroke(x,y,w,h,theme.edge,14)
 ui.font(17,700);ctx.fillStyle=theme.text;ctx.textBaseline='top'
 ctx.fillText((debug?'DEBUG · ':trial?'TEST · ':'')+m.title,x+18,y+7,w-80)
 ui.font(11,500);ctx.fillStyle=theme.muted
 ctx.fillText(m.padTest?'B or Esc to return    ·    Gameplay paused':ui.hint('Tab select    Enter confirm    Esc back    / actions','D-pad select    A confirm    B back    Y actions','Tap to select    ·    Swipe to scroll','Click to select    ·    / shortcuts'),x+18,y+32,w-76)
 if(m.closable&&ui.button('close',x+w-54,y+8,44,36,'✕',{kind:'quiet',align:'center',key:'Escape'}))return close()
 ctx.fillStyle=theme.edge;ctx.fillRect(x,y+52,w,1)
 ui.scroll(m.id,x+18,y+60,w-36,h-70,top=>m.draw(x+18,top,w-36)+16)
 ui.say(m.title)
}
// Helpers for panel bodies.
const P={
 h:(t,x,y,w)=>ui.text(t,x,y,w,{size:20,weight:700,color:theme.text,lh:1.25})+8,
 p:(t,x,y,w,o={})=>ui.text(t,x,y,w,{size:15,...o})+10,
 small:(t,x,y,w,color=theme.muted)=>ui.text(t,x,y,w,{size:13,color})+8,
 btn:(id,t,x,y,w,o={})=>{const h=ui.buttonHeight(t,w,15,o.sub);const on=ui.button(id,x,y,w,h,t,o);return [on,y+h+8]}
}

// ---------- Hub (the office) ----------
const stationNames=['Priya','Records','Start shift','Controls','Drills']
function officeWorld(){
 world.setWorld(0,2,s.quiet,'Priya Raman',null,'Start shift')
 world.setLabels(stationNames)
 world.setStationHandler(i=>[briefing,records,shiftIntro,controlsPanel,drills][i]())
}
officeWorld()
function heldDir(){
 // Keys pressed and released between frames still count for one frame.
 const k={has:x=>ui.keysDown.has(x)||ui.keysTapped.has(x)}
 const dx=Number(k.has('d')||k.has('arrowright'))-Number(k.has('a')||k.has('arrowleft'))
 const dy=Number(k.has('s')||k.has('arrowdown'))-Number(k.has('w')||k.has('arrowup'))
 return dx||dy?[dx,dy]:ui.stick
}

const directions=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
function padLayout(portrait,padH){
 const r=portrait?Math.min(58,(ui.W-140)/3):46
 const cx=(portrait?22:14)+r*1.5,cy=portrait?ui.H-padH/2:ui.H-r*1.5-14
 const size=portrait?84:72
 return {r,cx,cy,size,left:ui.W-size-24,top:cy-size/2}
}
function steering(pad,ax,ay,aw,ah){
 const all=[...ui.pointers.values()].filter(p=>!p.ignored)
 const inRoom=(x,y)=>x>=ax&&x<=ax+aw&&y>=ay&&y<=ay+ah
 if(pad){
  const {cx,cy,r}=pad
  const onPad=(x,y)=>Math.abs(x-cx)<=1.5*r&&Math.abs(y-cy)<=1.5*r
  // Capture the pad on press but follow the *current* thumb position, so
  // sliding round the pad changes direction (diagonals included) without
  // lifting. Another finger can tap Use or a station at the same time.
  // Also catch presses that began and ended between animation frames.
  const tap=ui.tap&&onPad(ui.tap.x,ui.tap.y)?ui.tap:null
  const held=all.find(p=>p.pad||onPad(p.sx,p.sy))
  if(tap||held){
   if(tap)ui.tap=null
   else held.joy=held.pad=true
   const {x,y}=held||tap,dx=x-cx,dy=y-cy
   if(Math.hypot(dx,dy)<.38*r)return [0,0]
   return directions[(Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8]
  }
 }
 // Drag on the room: an analog stick centred where the finger went down.
 const drag=all.find(p=>(p.type==='touch'||p.type==='pen')&&p.moved&&!p.pad&&inRoom(p.sx,p.sy))
 if(drag){
  drag.joy=true
  const dx=drag.x-drag.sx,dy=drag.y-drag.sy
  return Math.hypot(dx,dy)>12?[dx,dy]:[0,0]
 }
 // A quick swipe across the room, in any direction, sends the player
 // walking that way until something is in the way.
 const f=ui.fling
 if(f&&!f.pad&&f.ms<280&&Math.hypot(f.dx,f.dy)>30&&inRoom(f.sx,f.sy)){ui.fling=null;world.flick(f.dx,f.dy);return null}
 return heldDir()
}

// Mouse presses preview a station walk without activating it. Only a tap
// on release can interact. A drag always targets floor, including over props.
function mouseWalk(labels,ax,ay,scale,dir){
 const p=[...ui.pointers.values()].find(p=>p.type==='mouse')||ui.mouseDrag
 if(!p||p.pad||p.ignored)return
 if(dir){p.ignored=true;return}
 if(p.station==null){
  const u=(p.sx-ax)/scale,v=(p.sy-ay)/scale
  const label=labels.findIndex(({bx,by,tw,h})=>p.sx>=bx-3&&p.sx<=bx+tw+3&&p.sy>=by-3&&p.sy<=by+h+5)
  if(label<0&&(u<0||u>432||v<0||v>288))return
  p.station=label<0?world.stationAtPoint(u,v):label
  if(!p.moved&&p.station>=0)world.walk(p.station,null)
 }
 if(!p.moved&&p.station>=0)return
 // Re-evaluate in world coordinates each frame as the camera can move.
 // Keep following the current path when the destination has not changed.
 const u=(p.x-ax)/scale,v=(p.y-ay)/scale
 if(u!==p.u||v!==p.v){world.move(u,v);p.u=u;p.v=v}
}

// A second finger can request an interaction while the thumb still holds
// the pad. Retire that gesture so the next frame cannot cancel the walk.
function useStation(i=world.closest()){
 if(i==null)return
 for(const p of ui.pointers.values())if(p.joy||p.type==='mouse')p.ignored=true
 world.walk(i)
}

function drawPad({r,cx,cy,left,top,size},dir,portrait){
 ctx.globalAlpha=portrait?1:.82
 const radius=r*1.5
 ui.rect(cx-radius,cy-radius,r*3,r*3,'#131b2b',18)
 ui.stroke(cx-radius,cy-radius,r*3,r*3,theme.line,18)
 for(const [i,[dx,dy]] of directions.entries()){
  const active=dir&&dir[0]===dx&&dir[1]===dy
  const diagonal=dx&&dy
  const x=cx+dx*r,y=cy+dy*r
  ui.rect(x-r/2+3,y-r/2+3,r-6,r-6,active?'#23524f':diagonal?'#192436':'#243248',11)
  if(active)ui.stroke(x-r/2+3,y-r/2+3,r-6,r-6,theme.mint,11,2)
  ctx.save();ctx.translate(x,y);ctx.rotate(i*Math.PI/4)
  ctx.strokeStyle=active?theme.mint:diagonal?'#889ab4':theme.text
  ctx.lineWidth=diagonal?2:3;ctx.lineCap='round';ctx.lineJoin='round'
  const a=diagonal?6:7
  ctx.beginPath();ctx.moveTo(0,-a);ctx.lineTo(a,0);ctx.lineTo(0,a)
  ctx.moveTo(a,0);ctx.lineTo(-a,0);ctx.stroke()
  ctx.restore()
 }
 ui.rect(cx-5,cy-5,10,10,theme.line,5)
 if(ui.button('act',left,top,size,size,'Use',{kind:'primary',align:'center',size:17}))useStation()
 ctx.globalAlpha=1
}
function topBar(left,right){
 ui.rect(0,0,ui.W,48,'#101521',0);ctx.fillStyle=theme.edge;ctx.fillRect(0,48,ui.W,1)
 ui.text(left,14,14,ui.W*.55,{size:16,weight:700,color:theme.text})
 return right
}
let camX=null,camAt=null
// view swaps the top bar and hint for a site visit during a shift.
function drawHub(now,view=null){
 const touch=ui.touch,portrait=ui.H>ui.W*1.1||ui.H>=500&&ui.H>=ui.W*.8
 if(view)view.bar()
 else{
  topBar((trial?'Test · ':'')+'Night '+s.night+(debug||trial?'':' · '+rank()))
  ui.font(14,600);ctx.fillStyle=theme.gold;ctx.textAlign='right';ctx.fillText(s.rep+(debug?' rep':' reputation'),ui.W-(debug?106:64),17);ctx.textAlign='left'
  if(debug?debugButton('m'):ui.button('menu',ui.W-60,6,54,36,ui.hint('M','Start','☰'),{kind:'quiet',align:'center',size:14,key:'m',description:'Open menu'}))menu()
 }
 const padH=touch&&portrait?190:0,hintH=52
 const pad=touch?padLayout(portrait,padH):null
 // In landscape the controls sit beside the floor. Leave the whole room
 // tappable even on a short screen where the pad would cover the left aisle.
 const left=pad&&!portrait?pad.cx+1.5*pad.r+6:0
 const right=pad&&!portrait?pad.left-6:ui.W
 const available=ui.H-49-hintH-padH,fit=Math.min((right-left)/432,available/288)
 // On a tall phone the whole room only fits at a small size. Zoom in and
 // let the view follow the player sideways instead.
 const scale=portrait&&touch?Math.min(available/288,fit*1.45):fit
 const aw=432*scale,ah=288*scale,ay=49+(available-ah)/2
 let ax=Math.max(left,Math.min((ui.W-aw)/2,right-aw))
 if(aw>right-left+1){
  const target=Math.max(right-aw,Math.min(left,(left+right)/2-world.position()[0]*scale))
  camX=camX==null||s.quiet?target:camX+(target-camX)*Math.min(1,(now-(camAt??now))/120)
  ax=camX
 }else camX=null
 camAt=now
 ui.font(13,700)
 const labels=world.hud().map(l=>{
  const x=ax+l.x*scale,y=ay+l.y*scale,tw=ctx.measureText(l.text).width+18,h=26
  return {...l,x,y,tw,h,bx:Math.max(4,Math.min(ui.W-tw-4,x-tw/2)),by:y-h-6}
 })
 const dir=modals.length?null:steering(pad,ax,ay,aw,ah)
 if(modals.length||ui.cancelWalk)world.stop()
 if(!modals.length){
  mouseWalk(labels,ax,ay,scale,dir)
  if(dir){
   if(ui.tap?.type==='mouse')ui.tap=null
   world.step(...dir)
  }
 }
 const stage=world.render(now,s.instantTravel)
 ctx.imageSmoothingEnabled=false;ctx.drawImage(stage,ax,ay,aw,ah);ctx.imageSmoothingEnabled=true
 if(modals.length)ui.inert=true
 const [px,py]=world.position(),playerX=ax+px*scale,feet=ay+py*scale
 // Station labels drawn in the canvas.
 labels.forEach((l,i)=>{
  const {x,y,bx,by,tw,h}=l
  // Compare in screen pixels. Labels stay the same size on small phones.
  const gap=Math.max(Math.abs(playerX-x)-tw/2-9*scale,by-feet,feet-32*scale-y)
  ctx.globalAlpha=Math.max(.22,Math.min(1,.58+gap/22))
  ui.rect(bx,by,tw,h,l.objective?theme.gold:'#101627ee',6);ui.stroke(bx,by,tw,h,l.near?theme.mint:l.objective?'#ffe1a2':'#92a8c1',6)
  ctx.fillStyle=l.objective?theme.ink:l.near?theme.mint:'#f1f6ff';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(l.text,bx+tw/2,by+h/2+1);ctx.textAlign='left';ctx.textBaseline='top'
  ctx.beginPath();ctx.moveTo(x-5,by+h);ctx.lineTo(x+5,by+h);ctx.lineTo(x,by+h+6);ctx.fillStyle=l.objective?theme.gold:'#b9c8dd';ctx.fill()
  ctx.globalAlpha=1
  if(ui.focused('st'+i))ui.stroke(bx-2,by-2,tw+4,h+4,theme.mint,8,2)
  if(ui.hit('st'+i,bx-3,by-3,tw+6,h+8,{label:'Walk to '+l.text}))useStation(i)
 })
 // Hint line.
 const hy=ay+ah+8,d=due().length
 if(view)ui.text(view.hint(),left+10,hy,right-left-20,{size:14,color:theme.muted,align:'center'})
 else if(ui.device==='gamepad'||ui.device==='keyboard'){
  ui.text(ui.hint('WASD move · E use · 1–5 stations · M menu · / shortcuts','Left stick moves · X uses · D-pad selects · A confirms · Start opens menu',''),left+10,hy,right-left-20,{size:13,color:theme.mint,align:'center'})
 }
 else ui.text(s.night===1&&!s.history.length?'Walk to Priya for your briefing, then to the console to start your first shift.':'Console: start the shift. Whiteboard: deploy controls. Desk: drills'+(d?' ('+d+' due)':'')+'.',left+10,hy,right-left-20,{size:14,color:theme.muted,align:'center'})
 if(pad)drawPad(pad,dir,portrait)
 const t=ui.tap
 if(t&&ui.hit('room',ax,ay,aw,ah,{focusable:false}))world.tap((t.x-ax)/scale,(t.y-ay)/scale,useStation)
 if(!modals.length&&(ui.key==='e'||ui.key==='E'||(ui.key==='Enter'&&!ui.focus))){ui.key=null;useStation()}
}

const rank=()=>{const t=s.history.reduce((a,h)=>a+h.rep,0);return ['Analyst I','Analyst II','Senior analyst','Lead analyst','Shift lead'][[40,120,260,480].filter(x=>t>=x).length]}
// ---------- Hub panels ----------
const clientOf=i=>{const k=['Harbor','Copperline','Brightwater','Paperkite','Ridgeway'].indexOf(scenes[i].site);return k<0?(s.night%5):k}
// The featured case: the next story case, then the 20 tickets in rotation
// once the story is done. A pending follow-up keeps its own case. Debug
// mode can pick any scene, tickets included.
// Plan 2F: a large review backlog turns the night into a review shift and
// holds the story case until it drops. A follow-up is never held.
const reviewHeld=load=>!debug&&!trial&&!s.followUp&&s.story!=null&&load.excess>0
const cardCount=n=>n+' card'+(n===1?'':'s')
const lateCount=load=>cardCount(load.late)+' at least 3 days late'
function reviewNotice(load,x,y,w){
 y=P.small('Review shift · '+lateCount(load),x,y,w,theme.amber)
 y=P.p('The case is on hold. Clients will ask more questions while campaigns run. Review '+cardCount(load.excess)+' to reach the limit of '+load.limit+' and bring back '+(s.story<40?scenes[s.story].id:'the next ticket')+'.',x,y,w)
 return y
}
function storyCase(){
 if(s.story==null)return null
 const i=debug||s.story<40?s.story:s.followUp?.story>=40?s.followUp.story:40+s.night%20
 if(s.followUp&&s.followUp.story!==i)s.followUp=null
 const sc=scenes[i];return {index:i,ticket:i>=40,row:cases[i],client:clientOf(i),id:sc.id,title:sc.title,summary:sc.summary}
}
const outlook=()=>campaignCount(s.night)
function briefing(){
 open('Priya · shift briefing',(x,y,w)=>{
  const load=reviewLoad(s),c=reviewHeld(load)?null:storyCase()
  y=P.h(s.night===1&&!s.history.length?'Welcome to nights.':'Night '+s.night+'.',x,y,w)
  if(s.night===1&&!s.history.length){
   y=P.p('“We watch five clients overnight. Alerts land in the queue at the console. Some are attackers moving toward a client. The rest are false alarms and routine work that still need the right call.',x,y,w)
   y=P.p('Read the evidence. Pull logs or trace the source if you need more, which costs focus. Tag what it is, then make the call. Get it right and the attacker loses ground. Get it wrong, or let it sit, and they move closer to hitting the client.',x,y,w)
   y=P.p('Clients will message you questions too. Answer them fast. Each night there is also one bigger case to work through.”',x,y,w)
  }else y=P.p('“Expect '+outlook()+' attacker group'+(outlook()>1?'s':'')+' tonight. Whatever you get wrong comes back in drills.”',x,y,w)
  if(c){y+=4;y=P.small((s.followUp?'Follow-up':'Tonight’s case')+' · '+c.id+' · '+clients[c.client].name,x,y,w,theme.gold)
   if(s.followUp)y=P.p('“'+(s.followUp.missed?'We never got to this one last night.':'Last night’s change at '+clients[c.client].short+' went in wrong.')+' It’s back in the queue. Get it right this time.”',x,y,w)
   y=P.p(c.title+(c.summary&&c.summary!==c.title?'. '+c.summary:'')+'.',x,y,w)}
  if(s.arcs.revealed&&!s.arcs.announced){y+=4;y=P.small('Your findings file',x,y,w,theme.amber)
   y=P.p('“I read your file. The TXT lookups, the Ridgeway scanner and the PumpCo certificate all lead to the same infrastructure. That’s Tidewater, a nation-state group, and they want Brightwater’s pumps. Their alerts will come with your file attached from now on.”',x,y,w)
   if(!debug&&!trial){s.arcs.announced=true;save()}}
  else if(!s.arcs.revealed&&epicFound(s.arcs)>=EPIC_LINK)y=P.small('Your findings file has '+epicFound(s.arcs)+' linked findings.',x,y,w,theme.amber)
  if(c?.ticket&&!debug)y=P.small('The story cases are done. Each night brings one of the open tickets instead.',x,y,w)
  if(reviewHeld(load))y=reviewNotice(load,x,y+4,w)
  if(s.family.pending&&!trial){const q=quests.find(q=>q.id===s.family.pending),{who}=questText(q,s.family)
   const [home,hy]=P.btn('home','Reply to '+who.name.split(' ')[0],x,y+4,w,{sub:'Your '+who.role+' is waiting on a message from you'});y=hy;if(home){close();homeMessage()}}
  const [on,ny]=P.btn('go','Got it',x,y+6,w,{kind:'primary',key:'Enter'});if(on)close();return ny
 })
}
function shiftIntro(){
 open('LanternOS · SOC console',(x,y,w)=>{
  const load=reviewLoad(s),held=reviewHeld(load)
  y=P.h('Start night '+s.night+'?',x,y,w)
  if(held)y=reviewNotice(load,x,y,w)
  else if(load.late&&s.story!=null&&!debug&&!trial)y=P.small((s.followUp?'Follow-up':'Tonight’s case')+' · '+storyCase().id+' · '+lateCount(load),x,y,w,theme.mint)
  y=P.p('The shift runs from 22:00 to 06:00, about six minutes. You start with '+(6+s.focusBonus)+' focus'+(s.focusBonus?' ('+s.focusBonus+' from drills)':'')+'. Each drill card you work before a shift adds one, up to six.',x,y,w)
  if(s.controls.length)y=P.small('Deployed: '+s.controls.map(id=>controls.find(c=>c.id===id).name).join(', '),x,y,w,theme.mint)
  const [on,ny]=P.btn('start',held?'Start review shift':'Start shift',x,y+6,w,{kind:'primary',key:'Enter'})
  if(on){close();startShift();return ny}
  if(!held)return ny
  const n=Math.min(10,load.excess)
  const [work,bottom]=P.btn('catchup','Drill '+cardCount(n)+' before clocking in',x,ny,w)
  if(work)round('Drill',oldestDue(cards,s.seen).slice(0,n))
  return P.small('Change the review limit at the Drills desk.',x,bottom,w)
 })
}
function controlsPanel(){
 open('Whiteboard · controls',(x,y,w)=>{
  y=P.p('Deploy controls with reputation. They change what attackers can do on every shift. To deploy one you have to explain it to Priya.',x,y,w)
  y=P.small('Reputation: '+s.rep,x,y,w,theme.gold)
  for(const c of controls){
   const owned=s.controls.includes(c.id)
   y=ui.text(c.name,x,y,w,{size:16,weight:700,color:owned?theme.mint:theme.text})+2
   y=P.small(c.effect,x,y,w,theme.soft)
   if(owned)y=P.small('Deployed',x,y-4,w,theme.mint)
   else{const [on,ny]=P.btn('dep'+c.id,'Deploy · '+c.cost+' reputation',x,y-2,Math.min(w,260),{disabled:s.rep<c.cost});if(on)deploy(c);y=ny}
   y+=6
  }
  return y
 })
}
function deploy(c){
 const id=data.cards.findIndex(k=>k[1]===c.tag),choices=answerChoices(cards,id)
 let picked=null
 open('Priya · '+c.name,(x,y,w)=>{
  y=P.p('“Before we roll this out, tell me what it is.”',x,y,w)
  y=ui.text(cards[id][3],x,y,w,{size:18,weight:700,color:theme.text})+12
  choices.forEach((ch,i)=>{
   const right=ch===cards[id][4],sel=picked!=null
   const [on,ny]=P.btn('c'+i,(i+1)+'. '+ch,x,y,w,{key:String(i+1),selected:sel&&right,disabled:sel&&!right&&picked!==ch});y=ny
   if(on&&!sel){picked=ch;grade(id,right?2:0);if(right){s.rep-=c.cost;s.controls.push(c.id);cue('done')}else cue('held');save()}
  })
  if(picked!=null){
   y=P.p(picked===cards[id][4]?'Deployed. '+c.effect:'“Not quite. It’s '+cards[id][4]+'. Read up and try again later, no charge.”',x,y+4,w,{color:picked===cards[id][4]?theme.mint:theme.red})
   const [on,ny]=P.btn('ok','Back to the whiteboard',x,y,w,{kind:'primary'});if(on)close();y=ny
  }
  return y
 })
}

// Card rounds: self-graded drills, or multiple choice for practice exams.
function round(title,ids,{mode='self',timed=false,onDone}={}){
 let k=0,shown=false,picked=null,results=[],end=timed?Date.now()+90*60000:null,sel=new Set()
 const next=()=>{k++;shown=false;picked=null;sel=new Set();ui.resetScroll(m.id);if(k>=ids.length||end&&Date.now()>end){close();onDone?.(results)}}
 let choices=null
 const m=open(title,(x,y,w)=>{
  if(k>=ids.length)return y
  const id=ids[k]
  let head=(k+1)+' of '+ids.length;if(end){const t=Math.max(0,Math.ceil((end-Date.now())/1000));head+=' · '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0');if(!t){next();return y}}
  y=P.small(head,x,y,w)
  ui.bar(x,y,w,4,k/ids.length,theme.mint);y+=14
  if(id<0){ // performance task from a case
   const [app,ev,goal,yes,no,why]=cases[-1-id]
   const acts=choices||(choices=shuffle([...yes.split(';'),...no.split(';')]))
   y=P.small(app,x,y,w,theme.mint);y=ui.text(goal,x,y,w,{size:18,weight:700,color:theme.text})+8;y=P.p(ev,x,y,w)
   acts.forEach((a,i)=>{const [on,ny]=P.btn('t'+i,(sel.has(a)?'☑ ':'☐ ')+a,x,y,w,{selected:sel.has(a)});y=ny;if(on)sel.has(a)?sel.delete(a):sel.add(a)})
   const [on,ny]=P.btn('sub','Submit',x,y+4,w,{kind:'primary',disabled:!sel.size});y=ny
   if(on){const ok=yes.split(';').every(a=>sel.has(a))&&!no.split(';').some(a=>sel.has(a));results.push({id,ok,x:[...sel].join(', ')});choices=null;next()}
   return y
  }
  const [o,concept,,q,a]=cards[id]
  y=P.small('Objective '+o+' · '+objectives[o],x,y,w)
  y=ui.text(q,x,y,w,{size:19,weight:700,color:theme.text,lh:1.3})+14
  if(mode==='self'){
   if(!shown){const [on,ny]=P.btn('rev','Show answer',x,y,w,{kind:'primary',key:' '});if(on){shown=true;cue('turn')}return ny}
   y=ui.text(a,x,y,w,{size:20,weight:700,color:theme.mint})+4;y=P.small(concept,x,y,w)
   y=P.p('How well did you remember it?',x,y,w)
   const bw=(w-24)/4;['Again','Hard','Good','Easy'].forEach((g,i)=>{
    const d=schedule(s.seen[id],i).interval,sub=i===0?'10 min':d<1?Math.round(d*24)+' h':Math.round(d*10)/10+' d'
    if(ui.button('g'+i,x+i*(bw+8),y,bw,56,g,{sub,align:'center',key:String(i+1),selected:i===2})){grade(id,i);s.focusBonus=Math.min(6,s.focusBonus+1);save();results.push({id,ok:i>=2});next()}
   });return y+64
  }
  const opts=choices||(choices=answerChoices(cards,id))
  opts.forEach((c,i)=>{const [on,ny]=P.btn('o'+i,(i+1)+'. '+c,x,y,w,{key:String(i+1)});y=ny
   if(on){results.push({id,ok:c===a,x:c});choices=null;next()}})
  const [sk,ny]=P.btn('skip','Skip',x,y+4,Math.min(w,160),{kind:'quiet'});if(sk){results.push({id,ok:false,x:'Skipped'});choices=null;next()}
  return ny
 })
}
function reviewSettings(){
 open('Review shift limit',(x,y,w)=>{
  y=P.p('A card counts once it’s 3 days late. Above your limit, a review shift takes the place of a new case. Follow-ups always go ahead.',x,y,w)
  y=P.small('Off keeps cases on the schedule. You can still work due cards.',x,y,w)
  const current=reviewLoad(s).limit
  for(const limit of REVIEW_LIMITS){
   const [on,ny]=P.btn('limit'+limit,limit?'Over '+limit+' late cards':'Off',x,y,w,{selected:limit===current})
   y=ny
   if(on){s.reviewLimit=limit;save();close();break}
  }
  return y
 })
}
function drills(){
 open('Review desk · drills',(x,y,w)=>{
  const load=reviewLoad(s),d=due(),unseen=cards.map((_,i)=>i).filter(i=>!s.seen[i]?.last)
  y=P.h(d.length+' due',x,y,w)
  y=P.small(lateCount(load)+(reviewHeld(load)?' · Work '+cardCount(load.excess)+' to resume cases.':s.followUp?' · Follow-up goes ahead.':''),x,y,w,reviewHeld(load)?theme.amber:theme.muted)
  y=P.p('Rate yourself honestly. Every card you work adds one focus to your next shift, whatever you rate it, up to six. Focus bonus now: '+s.focusBonus+'.',x,y,w)
  y=P.small((cards.length-unseen.length)+' of '+cards.length+' concepts seen · '+s.reviews+' reviews',x,y,w)
  const go=(id,t,list)=>{const [on,ny]=P.btn(id,t,x,y,w,{kind:id==='due'?'primary':''});y=ny;if(on)round('Drill',list().slice(0,10),{onDone:r=>done(r)})}
  const done=r=>open('Drill done',(x,y,w)=>{y=P.h(r.length+' cards',x,y,w);y=P.p(r.filter(z=>z.ok).length+' remembered. Focus bonus for the next shift: '+s.focusBonus+'.',x,y,w);const [on,ny]=P.btn('ok','Done',x,y,w,{kind:'primary'});if(on)close();return ny})
  if(d.length)go('due','Work due cards · oldest first',()=>oldestDue(cards,s.seen))
  if(debug||trial)y=P.small('Review shifts are disabled in this session.',x,y,w)
  else{
   const [change,ny]=P.btn('limit','Review shifts · '+(load.limit?'over '+load.limit+' late cards':'off'),x,y,w)
   y=ny
   if(change)reviewSettings()
  }
  if(unseen.length)go('new','Learn new concepts',()=>shuffle(unseen))
  go('weak','Weakest concepts',()=>shuffle(cards.map((_,i)=>i)).sort((a,b)=>mastery(s.seen[a])-mastery(s.seen[b])))
  go('ports','Ports',()=>shuffle(cards.map((_,i)=>i).filter(i=>cards[i][1].endsWith(' port'))))
  return y
 })
}
const domains=['General security concepts','Threats and mitigations','Security architecture','Security operations','Program management'],weights=[12,22,18,28,20]
// Plan 5E: a family member needs help after a scam. Three steps: two to clean
// up, one habit for next time. Each step grades its card; the result pays
// into savings. No shift clock runs here.
function homeMessage(){
 const id=s.family.pending,qi=quests.findIndex(q=>q.id===id),q=quests[qi]
 if(!q)return
 const {who,story}=questText(q,s.family),first=who.name.split(' ')[0]
 let step=-1,rights=[],picked=null,done=null
 const panel=open('Message from '+first,(x,y,w)=>{
  y=P.small('Your '+who.role+' · '+q.title,x,y,w,theme.mint)
  if(step<0){
   y=P.p('“'+story+' What do I do?”',x,y,w)
   const [go,gy]=P.btn('homeStart','Walk '+first+' through it',x,y+4,w,{kind:'primary',key:'Enter'})
   if(go){step=0;ui.focus=null;ui.resetScroll(panel.id)}
   const [later,ly]=P.btn('homeLater','Later',x,gy,w,{sub:'It will wait in the briefing'})
   if(later)close()
   return ly
  }
  if(done){
   y=P.h(done.grade==='right'?first+' is sorted.':done.grade==='partial'?'Mostly sorted.':'Still a mess.',x,y,w)
   y=P.p(done.grade==='right'?'“Thank you. I wrote the rule on the fridge.”':done.grade==='partial'?'“I think I’m OK now. I’ll ask you again if something looks odd.”':'“I’m not sure that fixed it. Can we try again some other time?”',x,y,w)
   y=P.small('+$'+done.reward+' savings · $'+s.family.savings+' total',x,y,w,theme.gold)
   const [ok,oy]=P.btn('homeDone','Done',x,y+4,w,{kind:'primary',key:'Enter'});if(ok)close();return oy
  }
  const st=q.steps[step],opts=optionsFor(s.family,qi,step),card=cards.findIndex(c=>c[1]===st.card)
  y=ui.text(st.ask,x,y,w,{size:18,weight:700,color:theme.text})+10
  opts.forEach(([t,right],i)=>{
   const [hit,ny]=P.btn('homeOpt'+i,(i+1)+'. '+t,x,y,w,{key:String(i+1),selected:picked!=null&&right,disabled:picked!=null&&!right&&picked!==i});y=ny
   if(hit&&picked==null){picked=i;rights[step]=right;if(card>=0)grade(card,right?2:0);cue(right?'done':'held')}
  })
  if(picked!=null){
   y=P.p((rights[step]?'Right. ':'Not quite. ')+st.why,x,y+2,w,{color:rights[step]?theme.mint:theme.amber})
   if(card>=0)y=P.small('Objective '+cards[card][0]+' · '+objectives[cards[card][0]],x,y,w)
   const last=step===q.steps.length-1
   const [next,ny]=P.btn('homeNext',last?'Finish':'Next',x,y+4,w,{kind:'primary',key:'Enter'});y=ny
   if(next){
    if(last){const r=finishQuest(s.family,id,rights);s.family=r.family;done=r;save()}
    else{step++;picked=null}
    ui.focus=null;ui.resetScroll(panel.id)
   }
  }
  return y
 })
}
// Plan 5G: spend savings on the home. A purchase is made by explaining its
// concept. A wrong answer costs nothing, so the player can read up and retry.
function homeShop(market=false){
 open(market?'Market · Equipment':'Home upgrades',(x,y,w)=>{
  y=P.h('$'+s.family.savings+' saved',x,y,w)
  y=P.p('Each upgrade asks you to explain what you are buying. A wrong answer costs nothing.',x,y,w)
  let tier=null
  for(const it of homeItems){
   if(market&&!['badge','key','ups','vlan','lab'].includes(it.id))continue
   if(it.tier!==tier){tier=it.tier;y=P.small(tier,x,y+6,w,theme.muted)}
   const owned=s.home.owned.includes(it.id),missing=(it.needs||[]).filter(n=>!s.home.owned.includes(n))
   const sub=owned?'Bought':missing.length?'Needs '+missing.map(n=>{const m=homeItems.find(i=>i.id===n).name;return m[0].toLowerCase()+m.slice(1)}).join(' and '):it.note
   const [on,ny]=P.btn('home-'+it.id,it.name+' · $'+it.price,x,y,w,{sub,disabled:!canBuy(s.home,s.family.savings,it),selected:owned});y=ny
   if(on)buyHome(it)
  }
  return y
 })
}
function buyHome(it){
 const id=cards.findIndex(c=>c[1]===it.card),choices=answerChoices(cards,id)
 let picked=null
 open(it.name,(x,y,w)=>{
  y=P.p('$'+it.price+' · '+it.note,x,y,w)
  y=ui.text(cards[id][3],x,y,w,{size:18,weight:700,color:theme.text})+12
  choices.forEach((ch,i)=>{
   const right=ch===cards[id][4],sel=picked!=null
   const [on,ny]=P.btn('c'+i,(i+1)+'. '+ch,x,y,w,{key:String(i+1),selected:sel&&right,disabled:sel&&!right&&picked!==ch});y=ny
   if(on&&!sel){picked=ch;grade(id,right?2:0);if(right){s.family.savings-=it.price;s.home.owned.push(it.id);cue('done')}else cue('held');save()}
  })
  if(picked!=null){
   const ok=picked===cards[id][4]
   y=P.p(ok?'Bought.'+(it.id==='lab'?' Each shift now starts with '+LAB_FOCUS+' more focus.':''):'Not quite. It’s '+cards[id][4]+'. Nothing was charged.',x,y+4,w,{color:ok?theme.mint:theme.red})
   const [on,ny]=P.btn('ok','Back to upgrades',x,y,w,{kind:'primary',key:'Enter'});if(on)close();y=ny
  }
  return y
 })
}
function records(){
 open('Records · mastery and practice',(x,y,w)=>{
  const objIDs=Object.keys(objectives),score=o=>mean(cards.map((_,i)=>i).filter(i=>cards[i][0]===o).map(i=>mastery(s.seen[i])))
  const sc=domains.map((_,j)=>mean(objIDs.filter(o=>+o[0]===j+1).map(score))),ready=sc.reduce((a,v,j)=>a+v*weights[j]/100,0)
  y=P.h(pct(ready)+' readiness',x,y,w)
  y=P.small('Weighted by exam domain, from recall, shifts and repetition. Not a prediction of your exam score.',x,y,w)
  domains.forEach((d,j)=>{y=ui.text(d+' · '+pct(sc[j]),x,y,w,{size:14,color:theme.soft})+4;ui.bar(x,y,w,6,sc[j]/100,theme.mint);y+=16})
  y+=8;y=ui.text('Practice exams',x,y,w,{size:17,weight:700,color:theme.text})+8
  const exam=(id,t,list,timed)=>{const [on,ny]=P.btn(id,t,x,y,w);y=ny;if(on)round(t,list,{mode:'choice',timed,onDone:r=>report(t,list,r)})}
  exam('quick','Quick quiz · 10',shuffle(cards.map((_,i)=>i)).sort((a,b)=>mastery(s.seen[a])-mastery(s.seen[b])).slice(0,10))
  exam('full','Full exam · 90 questions, 90 minutes',fullExam(cards),true)
  domains.forEach((d,j)=>exam('d'+j,d+' · 25',domainPool(cards,j).slice(0,25)))
  const past=s.history.filter(h=>Number.isInteger(h.caseIndex)&&cases[h.caseIndex])
  if(past.length){
   y=ui.text('Case history',x,y+8,w,{size:17,weight:700,color:theme.text})+8
   for(const h of past.reverse()){
    const i=h.caseIndex
    const [on,ny]=P.btn('history'+h.night,'Night '+h.night+' · '+scenes[i].title,x,y,w,{sub:h.case==='right'?'Closed correctly':h.case==='wrong'?'Closed with mistakes':'Missed'})
    y=ny
    if(on)open('Case review · '+scenes[i].id,(x,y,w)=>{
     y=P.h(scenes[i].title,x,y,w)
     y=P.p(cases[i][2],x,y,w)
     y=P.p('Needed actions',x,y,w,{color:theme.mint})
     for(const step of cases[i][3].split(';'))y=P.small('• '+step,x,y,w,theme.soft)
     return P.p(cases[i][5],x,y+8,w)
    })
   }
  }
  const homeDone=quests.filter(q=>s.family.done[q.id])
  {
   y=ui.text('Home',x,y+8,w,{size:17,weight:700,color:theme.text})+8
   const [shop,sy]=P.btn('homeShop','Spend savings · $'+s.family.savings,x,y,w,{sub:s.home.owned.length?s.home.owned.length+' of '+homeItems.length+' upgrades bought':'Upgrades for your home and gear'});y=sy
   if(shop)homeShop()
   for(const q of homeDone)y=P.small(q.title+' · '+{right:'sorted out',partial:'mostly sorted',wrong:'still a mess'}[s.family.done[q.id]],x,y,w,s.family.done[q.id]==='wrong'?theme.amber:theme.soft)
  }
  const file=fileLines(s.arcs)
  if(file.length){
   y=ui.text(s.arcs.revealed?'Tidewater file':'Findings file',x,y+8,w,{size:17,weight:700,color:theme.text})+8
   for(const f of file)y=P.small(f.title+' · '+(f.state==='logged'?'logged':f.state==='recovered'?'recovered by correlation':'passed over'),x,y,w,f.state==='missed'?theme.amber:theme.soft)
  }
  if(s.exams.length){y=P.small('Recent: '+s.exams.slice(-4).reverse().map(e=>e.name+' '+e.score+'/'+e.total).join(' · '),x,y+4,w)}
  return y
 })
}
function report(name,list,results){
 const score=results.filter(r=>r.ok).length
 s.exams.push({name,score,total:list.length});s.exams=s.exams.slice(-20)
 for(const r of results)if(r.id>=0)grade(r.id,r.ok?2:0)
 save()
 open('Practice report',(x,y,w)=>{
  y=P.h(score+' / '+list.length+' · '+pct(100*score/list.length),x,y,w)
  y=P.small('Missed items are scheduled for drills.',x,y,w)
  for(const r of results.filter(r=>!r.ok)){
   const q=r.id<0?cases[-1-r.id][2]:cards[r.id][3],a=r.id<0?cases[-1-r.id][3].split(';').join(' · '):cards[r.id][4]
   y=ui.text(q,x,y,w,{size:14,weight:600,color:theme.text})+2;y=P.small('You: '+r.x,x,y,w);y=ui.text(a,x,y-4,w,{size:14,color:theme.mint})+10
  }
  const [on,ny]=P.btn('ok','Done',x,y,w,{kind:'primary'});if(on)close();return ny
 })
}
let updMsg='Version '+version(BUILD),log=null
// Exercise standard mapping without sending the test presses to the game.
function controllerCheck(){
 const status={
  waiting:['Waiting for a controller','Connect a controller, focus the game and press a button. Release it before playing.'],
  unavailable:['Gamepad API unavailable','Open the game directly in a browser with gamepad support over HTTPS or localhost.'],
  blocked:['Controller access blocked','Try opening the game directly in a browser window and check site permissions.'],
  unmapped:['Unrecognized layout','The browser sees a controller without a standard mapping. Try its standard or XInput mode, then reconnect.']
 }
 const labels=[[0,'A'],[2,'X'],[3,'Y'],[9,'Start'],[4,'LB'],[5,'RB'],[6,'LT'],[7,'RT'],[14,'Left'],[12,'Up'],[13,'Down'],[15,'Right']]
 open('Controller check',(x,y,w)=>{
  const pad=ui.padSample
  if(!pad){
   const [title,hint]=status[ui.padStatus]||status.waiting
   y=P.h(title,x,y,w)
   y=P.p(hint,x,y,w)
  }else{
   const [dx,dy]=pad.dir||[0,0]
   const cx=x+32,cy=y+32
   ui.rect(x,y,64,64,theme.bg,32)
   ui.stroke(x,y,64,64,theme.line,32)
   ui.rect(cx-26,cy-1,52,2,theme.line)
   ui.rect(cx-1,cy-26,2,52,theme.line)
   const scale=24/Math.max(1,Math.hypot(dx,dy))
   ui.rect(cx-6+dx*scale,cy-6+dy*scale,12,12,theme.mint,6)
   ui.text('Controller connected',x+78,y+7,w-78,{color:theme.mint,size:15,weight:700})
   P.small(pad.dir?'Left stick moving':'Left stick centered',x+78,y+33,w-78)
   y+=78
   const bw=(w-18)/4
   labels.forEach(([index,label],i)=>{
    const xx=x+i%4*(bw+6),yy=y+Math.floor(i/4)*40,on=pad.pressed[index]
    ui.rect(xx,yy,bw,34,on?theme.mint:theme.raised)
    ui.stroke(xx,yy,bw,34,on?theme.mint:theme.line)
    ui.text(label,xx,yy+7,bw,{color:on?theme.ink:theme.soft,size:14,weight:700,align:'center'})
   })
   y+=124
   y=P.small('Hold a button to light it up. Move the left stick to check direction. B returns to the menu.',x,y,w)
  }
  const [done,end]=P.btn('donePad','Done',x,y,w,{key:'Enter',kind:'primary'})
  if(done)close()
  return end
 },{padTest:true,onClose:ui.releasePad})
}
function menu(reason=''){
 let shown=5
 // Retry an offline change log next time the menu opens, not every frame.
 if(!log){log=[];changeLog().then(l=>log=l).catch(()=>log=null)}
 open(debug?'Session controls':'Menu',(x,y,w)=>{
  if(reason)y=P.p(reason+' Shift paused. Release the controls before resuming. You can also use touch or keyboard.',x,y,w,{color:theme.amber})
  if(debug){
   y=debugPanel(x,y,w)
   if(!debug||!modals.length)return y
  }
  if(trial){
   y=P.small('Temporary playtest · progress stays separate from your save.',x,y,w,theme.mint)
   if(mode==='hub'){
    const [exit,end]=P.btn('exitTrial','Exit playtest',x,y,w)
    if(exit){finishTrial(false);return end}
    y=end
   }
  }
  if(saveFailed&&!debug&&!trial)y=P.small('Storage is unavailable. Export your save before leaving.',x,y,w,theme.red)
  if(mode==='shift'){
   if(!debug){const [r,ny]=P.btn('resume','Resume shift',x,y,w,{kind:'primary'});y=ny;if(r)close()}
   const [l,ny2]=P.btn('leave','End the shift now',x,y,w);y=ny2;if(l){close();endShift(sh)}}
  if(!debug&&!trial){
   const [start,next]=P.btn('debug','Start debug mode',x,y,w,{sub:'Developer tools · temporary session'})
   y=next
   if(start)configureDebug()
  }
  const [help,afterHelp]=P.btn('help','Controls and shortcuts',x,y,w)
  y=afterHelp
  if(help)shortcuts()
  if(!debug&&!trial){
   const [tests,afterTests]=P.btn('playtests','Playtests',x,y,w,{sub:playtest.on?'Recording regular play':'Try a shift or review results'})
   y=afterTests
   if(tests)playtests(testEnv(),mode==='hub'?startTrial:null)
  }
  const [check,afterCheck]=P.btn('padTest','Controller check',x,y,w)
  y=afterCheck
  if(check)controllerCheck()
  if(mode==='hub'){
   const [travel,end]=P.btn('travelMap','Travel map',x,y,w,{sub:'Personal trips and client visits'})
   y=end;if(travel){close();travelTo()}
  }
  const toggle=(id,t,k)=>{
   const [on,ny]=P.btn(id,t+(s[k]?': on':': off'),x,y,w);y=ny
   if(!on)return
   s[k]=!s[k]
   if(k==='sound')volume(s.sound,s.volume)
   if(k==='quiet')world.setReducedMotion(s.quiet)
   save()
  }
  toggle('snd','Sound','sound')
  const bw=(w-8)/2
  y=P.small('Effects volume: '+(s.volume??55)+'%',x,y,w)
  if(ui.button('vd',x,y,bw,44,'Quieter',{align:'center'})){s.volume=Math.max(0,(s.volume??55)-10);volume(s.sound,s.volume);cue('tap');save()}
  if(ui.button('vu',x+bw+8,y,bw,44,'Louder',{align:'center'})){s.volume=Math.min(100,(s.volume??55)+10);volume(s.sound,s.volume);cue('tap');save()}
  y+=52
  toggle('rm','Reduce motion','quiet')
  y=P.small('Calms camera effects, rain and flashes. The office stays animated.',x,y,w)
  toggle('instant','Instant travel','instantTravel')
  y=P.small('Skip the walk when you select a destination or station.',x,y,w)
  let [on,ny]=P.btn('intro','Replay intro',x,y,w);y=ny;if(on){clearPanels();intro()}
  if(debug||trial)return y
  y=P.small('Progress on this device',x,y+8,w)
  ;[on,ny]=P.btn('exp','Export save file',x,y,w);y=ny;if(on)exportSave()
  ;[on,ny]=P.btn('imp','Import save file',x,y,w);y=ny;if(on)importSave()
  ;[on,ny]=P.btn('reset','Reset all progress',x,y,w,{kind:'danger'});y=ny;if(on)confirmReset()
  y+=8;y=ui.text('About Night Shift',x,y,w,{size:17,weight:700,color:theme.text})+6
  y=P.p('An independent Security+ SY0-701 study game. Progress is saved in this browser only.',x,y,w)
  ;[on,ny]=P.btn('repo','Source on GitHub ↗',x,y,w);y=ny;if(on)window.open(REPO_URL,'_blank','noopener')
  ;[on,ny]=P.btn('hub','More projects ↗',x,y,w);y=ny;if(on)window.open(HUB_URL,'_blank','noopener')
  if(ui.button('chk',x,y,bw,48,'Check for update',{align:'center'})){updMsg='Checking…';checkUpdate().then(r=>updMsg=r.state==='new'?'Version '+r.version+' is ready. Reload to start using it.':r.state==='current'?'Up to date · version '+r.version+'.':r.state==='file'?'Opened from a file: Reload picks up any changes.':'Couldn’t reach the site. Try again when online.')}
  if(ui.button('rel',x+bw+8,y,bw,48,updMsg.includes('ready')?'Reload to update':'Reload',{align:'center',kind:updMsg.includes('ready')?'primary':''})){updMsg='Fetching the latest copy…';reloadApp().then(ok=>{if(!ok)updMsg='You seem to be offline. Nothing changed.'})}
  y+=56;y=P.small(updMsg,x,y,w,theme.soft)
  y=ui.text('Changes',x,y+4,w,{size:15,weight:700,color:theme.text})+6
  if(!log||!log.length)y=P.small(log?'Loading…':'Couldn’t load the change log.',x,y,w)
  else{
   for(const [date,url,title,build] of log.slice(0,shown)){
    const stamp=build?date+' · '+build:date,id='log'+url
    const start=y
    y=ui.text(stamp,x,y,w,{size:12,color:theme.muted})+1
    y=ui.text(title+' ↗',x,y,w,{size:13,color:theme.mint})+8
    if(ui.focused(id))ui.stroke(x-3,start-2,w+6,y-start,theme.mint,4)
    if(ui.hit(id,x,start,w,y-start,{label:stamp+' · '+title}))window.open(url,'_blank','noopener')
   }
   if(shown<log.length){
    ;[on,ny]=P.btn('older','Show older changes',x,y,w);y=ny
    if(on)shown+=5
   }
  }
  return y
 })
}
function download(text,name){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function exportSave(){if(debug||trial)return;download(JSON.stringify(s),'night-shift-save.json')}
function importSave(){if(debug||trial)return;const f=document.createElement('input');f.type='file';f.accept='.json';f.onchange=async()=>{
 try{let t=JSON.parse(await f.files[0].text());if(t.v===1)t=migrate(t,fresh());if(debug||trial)return;if(!validSave2(t,cards.length))throw Error()
  open('Replace progress?',(x,y,w)=>{y=P.p('This replaces the progress saved in this browser.',x,y,w);const [on,ny]=P.btn('yes','Replace',x,y,w,{kind:'primary'});if(on&&!debug&&!trial){localStorage.setItem(KEY,JSON.stringify(t));location.reload()};const [no,n2]=P.btn('no','Cancel',x,ny,w);if(no)close();return n2})
 }catch{open('Import failed',(x,y,w)=>P.p('That file is not a valid Night Shift save.',x,y,w))}};f.click()}

function confirmReset(){
 let failed=false
 open('Reset all progress?',(x,y,w)=>{
  y=P.h('Start over on night 1?',x,y,w)
  y=P.p('This permanently erases your Night Shift save on this device, including cases, follow-ups, trust, reputation, controls, study history, exams, settings and local playtest results.',x,y,w)
  if(mode==='shift')y=P.p('Your current shift will also end.',x,y,w,{color:theme.amber})
  y=P.small('The backup contains your game. Export playtest results separately from Playtests.',x,y,w)
  if(failed)y=P.p('Reset failed. Check browser storage access and try again.',x,y,w,{color:theme.red})
  const [cancel,a]=P.btn('cancelReset','Keep my progress',x,y,w,{kind:'primary'})
  if(cancel)close()
  const [backup,b]=P.btn('backup','Export backup',x,a,w)
  if(backup)exportSave()
  const [yes,end]=P.btn('erase','Erase save and restart',x,b+8,w,{kind:'danger'})
  if(yes&&!debug&&!trial){
   try{
    // Remove the migration source first so it can't revive the old save.
    localStorage.removeItem(LEGACY)
    localStorage.removeItem(KEY)
    localStorage.removeItem(LOG_KEY)
    location.reload()
   }catch{failed=true}
  }
  return end
 })
}
// Don't let a suspended tab write an erased profile back over a fresh one.
addEventListener('storage',e=>{
 if(e.key===KEY&&e.newValue===null&&e.storageArea===localStorage)location.reload()
})

// A trial starts between shifts and uses the normal clock, evidence and
// controls. The only persistent output is the local playtest log.
function testEnv(){return {ui,P,open,close,log:playtest,download}}
function startTrial(story){
 if(debug||trial||mode!=='hub')return
 trial={s,position:world.position(),camX}
 clearPanels()
 playtest.beginTrial()
 s={...fresh(),story,night:story+1,intro:story!==0,
  sound:s.sound,volume:s.volume,quiet:s.quiet,instantTravel:s.instantTravel}
 sh=sel=result=null;camX=null;toasts=[]
 officeWorld();world.reset()
 if(s.intro)briefing();else intro()
}
function finishTrial(completed){
 clearPanels()
 const {position}=trial
 ;({s,camX}=trial)
 trial=null;sh=sel=result=null;toasts=[]
 playtest.endTrial()
 volume(s.sound,s.volume);officeWorld();world.restorePosition(...position)
 if(completed){
  const run=playtest.runs().at(-1)
  if(run)review(testEnv(),run)
  else open('Log limit reached',(x,y,w)=>P.p('The last 5,000 events no longer include the start of this shift. You can still export them from Playtests.',x,y,w))
 }
}
function debugEnv(){
 return {ui,P,open,close,scenes,fresh,normal:debug?.normal.s??s}
}
function configureDebug(){
 const story=storyCase()?.index??null
 debugSetup(debugEnv(),{
  story,profile:s,
  seed:debug?.config.seed??(s.followUp?.night||1),variant:debug?.config.variant??0
 },launchDebug)
}
function clearPanels(){
 for(const m of modals)ui.scrolls.delete(m.id)
 modals.length=0;ui.focus=null
}
function revealCase(place='case'){
 if(sh.storyAt!==Infinity)advanceDebug(sh,sh.storyAt-sh.t)
 const item=sh.queue.find(a=>a.type==='case')
 if(!item)return
 if(sh.clientFilter!=null&&sh.clientFilter!==item.client)filterClient(null)
 seenLog=sh.log.length;toasts=[];sel=item.id;tab='alert';result=null;ui.resetScroll('detail')
 if(place==='site'&&sh.inv)goSite()
 else if(place==='desk'&&sh.inv){
  sh.inv.have.add('handoff');sh.inv.have.add('bag')
  goDesk();openWin('handoff')
 }else if(sh.place!=='console')goConsole()
}
function launchDebug(config,place){
 const normal=debug?.normal??{s,sh,mode,sel,tab,result,seenLog,position:world.position(),camX}
 debug={normal,config,place,paused:true,elapsed:0}
 clearPanels()
 s={...structuredClone(config.profile),story:config.story,intro:true,
  sound:s.sound,quiet:s.quiet,instantTravel:s.instantTravel,volume:s.volume}
 sh=sel=result=null;mode='hub';toasts=[];shake=-1e9;camX=null
 officeWorld();world.reset()
 if(place!=='office'){
  startShift()
  if(place!=='shift')revealCase(place)
 }
}
function exitDebug(){
 clearPanels()
 const normal=debug.normal
 ;({s,sh,mode,sel,tab,result,seenLog,camX}=normal)
 debug=null;toasts=[];shake=-1e9
 world.setReducedMotion(s.quiet);volume(s.sound,s.volume);syncWorld()
 world.restorePosition(...normal.position)
 if(mode==='shift')menu()
}
function debugButton(key){
 const label=mode==='hub'?'DEBUG':(debug.paused||workingCase())?'DEBUG Ⅱ':'DEBUG ▶'
 return ui.button('menu',ui.W-98,5,90,38,label,{key,selected:true,align:'center',size:13})
}
function debugPanel(x,y,w){
 const button=(id,label,action,opts={})=>{
  const [on,bottom]=P.btn(id,label,x,y,w,opts)
  y=bottom
  if(on)action()
  return on
 }
 const scene=s.story==null?'Free shift':scenes[s.story].id
 y=P.small('Night '+s.night+' · '+scene+' · seed '+debug.config.seed+' · temporary',x,y,w,theme.mint)
 y=P.small('Exit restores your game on night '+debug.normal.s.night+'. Restart discards changes since launch.',x,y,w)
 if(mode==='shift'){
  const jump=seconds=>{
   debug.paused=true;debug.elapsed=0
   advanceDebug(sh,seconds)
   // A time jump can produce dozens of stale sounds and notifications.
   seenLog=sh.log.length;toasts=[]
   close()
  }
  y=P.h(clockAt(sh.t)+(debug.paused||workingCase()?' · Paused':' · Running'),x,y,w)
  if(workingCase()){
   y=P.small('Case open. Only manual time jumps advance deadlines.',x,y,w,theme.gold)
   if(button('clock','Resume queue and clock',()=>{goConsole();backToQueue();debug.paused=false;close()},{kind:'primary'}))return y
  }else if(button('clock',debug.paused?'Run clock':'Freeze clock',()=>{debug.paused=!debug.paused;close()},{kind:'primary'}))return y
  const bw=(w-12)/3
  for(const [i,step] of [1,15,60].entries()){
   if(ui.button('step'+i,x+i*(bw+6),y,bw,44,'+'+step+' s',{align:'center'})){jump(step);return y+52}
  }
  y+=52
  if(sh.caseRow&&!sh.caseDone&&button('jumpCase','Go to case',()=>{
   debug.paused=true;debug.elapsed=0;close();revealCase()
  }))return y
  if(button('dawn','Advance to dawn',()=>jump(SHIFT-sh.t)))return y
 }
 if(button('edit','Edit progress',()=>editProgress(debugEnv(),s,sh)))return y
 if(button('again','Restart scenario',()=>launchDebug(debug.config,debug.place)))return y
 if(button('setup','Change scenario',configureDebug))return y
 button('exitDebug','Exit debug mode',exitDebug,{selected:true})
 return y+6
}

// ---------- Shift ----------
let shake=-1e9,mode='hub',sh=null,sel=null,tab='queue',result=null,seenLog=0,toasts=[],lastNow=performance.now()
function startShift(){
 const now=Date.now(),review=reviewHeld(reviewLoad(s,now)),c=review?null:storyCase()
 for(const id of ['clients','queue','detail'])ui.resetScroll(id)
 sh=createShift({seed:debug?.config.seed,night:s.night,controls:s.controls,cards,seen:s.seen,caseRow:c,story:c?c.index:null,followUp:c?s.followUp:null,focusBonus:s.focusBonus+homeFocus(s.home),review,now,...arcShift(),director:trial?null:weakness(cards,s.seen)})
 sh.place='console';sh.inv=newInvestigation(c)
 mode='shift';sel=null;tab='queue';result=null;seenLog=0;toasts=[];cue('finish')
 if(!s.history.length&&!debug)open('How the console works',(x,y,w)=>{
  y=P.p('1. Pick an alert from the queue.',x,y,w);y=P.p('2. Read the evidence. Check the tool cost. Some checks are free, others use one focus.',x,y,w)
  y=P.p('3. Tag what it is. A wrong tag costs a focus and the card comes back in drills.',x,y,w)
  y=P.p('4. Make the call. Right calls push the attacker back. Wrong calls or waiting too long let them advance.',x,y,w)
  y=P.p('Select a client to see its profile. Filtering is optional. Time stops in menus and while you work a featured case.',x,y,w,{color:theme.muted})
  const [on,ny]=P.btn('go','Clock in',x,y,w,{kind:'primary',key:'Enter'});if(on)close();return ny
 })
}
// Plan 5D: tonight's clue (if any) and how much of the file is built.
function arcShift(){
 const c=trial?null:clueFor(s.arcs,s.night)
 return {clue:c&&{...c,lines:clueLines(c,s.arcs)},epic:epicFound(s.arcs)}
}
const kindColor=a=>a.type==='case'?theme.gold:a.type==='ask'?theme.mint:a.type==='duty'?theme.soft:a.type==='clue'?theme.amber:'#7fa8ff'
// Queue titles shared by the list, client profiles, the playtest log and speech.
const itemTitle=a=>a.type==='alert'?a.tpl.title:a.type==='ask'?clients[a.client].host.split(' ')[0]+' has a question':a.type==='duty'?a.duty.title:a.type==='clue'?a.clue.title:(a.followUp?'Follow-up · ':'Case · ')+sh.caseRow.title
const itemKind=a=>a.type==='alert'?'Alert':a.type==='ask'?'Question':a.type==='duty'?'Duty':a.type==='clue'?'Odd finding':'Featured case'
// A wrong or missed featured case comes back once the next night as a
// follow-up. Getting the follow-up right wins back some trust.
function settleCase(sum){
 const c=sh.caseRow,fu=s.followUp
 const nextStory=debug&&s.story>=39?null:Math.min(40,s.story+1)
 // No case tonight, or the shift ended before it arrived: nothing changes.
 if(!c||sh.storyAt!==Infinity)return null
 if(sum.caseDone==='right'){if(!c.ticket)s.story=nextStory;s.followUp=null;if(fu)s.trust[c.client]=Math.min(100,s.trust[c.client]+3);return fu?'recovered':'right'}
 const done=sum.caseDone||'missed'
 if(fu){if(!c.ticket)s.story=nextStory;s.followUp=null;return done+'-final'}
 s.followUp={story:c.index,night:s.night,missed:done==='missed',picked:sum.picked||[]};return done
}
function finishShift(){
 if(sh.place!=='console'){sh.place='console';officeWorld()}
 const sum=summary(sh),inv=sh.inv,talk=inv?.graded?dawn(inv.v,inv.graded):null
 for(const [id,g] of grades(sh))grade(id,g)
 clients.forEach((_,i)=>s.trust[i]=Math.max(0,Math.min(100,s.trust[i]+sum.trust[i])))
 s.rep+=sum.rep
 const caseResult=settleCase(sum),cr=sh.caseRow
 // Plan 5G: every shift pays into savings. Trials and debug runs pay nothing.
 const pay=trial?0:payFor(sum);s.family.savings+=pay
 // Plan 5E: a message from home may be waiting after this night.
 if(!trial&&!s.family.pending){const q=questDue(s.family,s.night);if(q)s.family.pending=q}
 const clueFile=sum.clue&&!trial?(s.arcs=settleClue(s.arcs,sum.clue.id,sum.clue.outcome)).epic[sum.clue.id]:null
 s.history.push({night:s.night,rep:sum.rep,handled:sum.handled,right:sum.right,stopped:sum.stopped,impacts:sum.impacts,case:sum.caseDone,caseIndex:caseResult?sh.story:null,review:sh.review||undefined});s.history=s.history.slice(-60)
 s.night++;s.focusBonus=0;s.cal[0]+=sum.tagsRight;s.cal[1]+=sum.tags;save()
 mode='hub';cue('finish')
 open('Shift report · night '+(s.night-1),(x,y,w)=>{
  y=P.h(sum.impacts?sum.impacts+' client'+(sum.impacts>1?'s':'')+' hit':'No client was hit',x,y,w)
  y=P.p(sum.handled+' alerts handled, '+sum.accuracy+'% right. Tags '+sum.tagAccuracy+'% right. '+sum.answered+' of '+sum.asked+' client questions answered. '+sum.expired+' items expired.',x,y,w)
  if(sh.review){
   const load=reviewLoad(s)
   y=P.small('Review shift · '+lateCount(load)+'. '+(load.excess?'Work '+cardCount(load.excess)+' more to resume cases.':(s.story<40?scenes[s.story].id:'The next ticket')+' is available again.'),x,y,w,load.excess?theme.amber:theme.mint)
  }
  if(pay)y=P.small('+$'+pay+' pay · $'+s.family.savings+' savings',x,y,w,theme.gold)
  if(s.family.pending&&!trial){const q=quests.find(q=>q.id===s.family.pending);y=P.small('Message from home · '+questText(q,s.family).who.name.split(' ')[0]+' needs help. Reply from Priya’s briefing.',x,y,w,theme.mint)}
  if(clueFile)y=P.small('Odd finding · '+(clueFile==='logged'?'logged in your file.':'not kept. It may turn up again.'),x,y,w,clueFile==='logged'?theme.mint:theme.amber)
  if(sum.duty)y=P.small('Duty · '+{ports:'Port baseline check',doors:'Door and camera log',rules:'Firewall rule review'}[sum.duty.kind]+': '+{right:'done right',partial:'partly done',wrong:'wrong',missed:'not done'}[sum.duty.grade]+'.',x,y,w,sum.duty.grade==='right'?theme.mint:theme.amber)
  if(sum.caseReplies)y=P.small('Case messages · '+sum.caseCorrect+' of '+sum.caseReplies+' replies correct',x,y,w,theme.mint)
  y=P.small('+'+sum.rep+' reputation · '+s.rep+' total',x,y,w,theme.gold)
  for(const c of sum.campaigns)y=P.small(c.actor+' at '+clients[c.client].short+': '+(c.beaten?'gave up':c.hit?'hit the client':'reached '+stageNames[c.stage].toLowerCase()),x,y,w,c.beaten?theme.mint:c.hit?theme.red:theme.soft)
  if(caseResult){
   const ok=caseResult==='right'||caseResult==='recovered',[,,,yes,,why]=cr.row
   y=P.small('Featured case · '+cr.title+': '+(caseResult==='recovered'?'follow-up closed correctly. Trust recovered.':ok?'closed correctly.':(sum.caseDone==='wrong'?'closed with mistakes.':'missed its deadline.')+(trial?'':caseResult.endsWith('-final')?' We move on tomorrow.':' It comes back tomorrow as a follow-up.')),x,y,w,ok?theme.mint:theme.amber)
   if(talk){
    y=P.p(talk.from+' at dawn: “'+talk.text+'”',x,y,w)
    if(ok&&!trial)y=P.small(talk.next,x,y,w,theme.mint)
    if(!ok&&caseResult.endsWith('-final'))y=P.small('The call was: '+decisions.find(d=>d.id===inv.graded.want).text+'.',x,y,w,theme.soft)
   }else{
    if(!ok&&caseResult.endsWith('-final'))y=P.small('Needed: '+yes.split(';').join(' · '),x,y,w,theme.soft)
    if(!ok)y=P.small('Why: '+why,x,y,w,theme.soft)
   }
  }
  y=P.small(grades(sh).length+' concepts graded tonight. Wrong tags and answers come back in drills.',x,y,w)
  const [on,ny]=P.btn('ok',trial?'Finish playtest':'Back to the office',x,y+4,w,{kind:'primary',key:'Enter'});if(on)close();return ny
 },{onClose:()=>{
  sh=null
  if(trial)feedback(testEnv(),()=>finishTrial(true))
 }})
}
// Runs the shift clock. Returns false once the shift has been closed.
// A visible featured case gets the whole player's attention. Hold the
// simulation itself so deadlines, campaigns and focus all resume together.
function workingCase(){
 if(sh.place!=='console')return true
 return (ui.W>=760||tab==='alert')&&sh.queue.some(a=>a.type==='case'&&a.id===sel)
}
function backToQueue(){
 sel=result=null;tab='queue';ui.resetScroll('detail')
}
function tickShift(now){
 const dt=Math.min(.25,(now-lastNow)/1000)
 if(!modals.length&&!document.hidden&&!sh.done&&!workingCase()){
  if(!debug)update(sh,dt)
  else if(!debug.paused){
   debug.elapsed+=dt
   if(debug.elapsed>=.25){advanceDebug(sh,.25);debug.elapsed-=.25}
  }
 }
 if(sh.done&&!modals.length){finishShift();return false}
 if(sel!=null&&!result&&!sh.queue.some(a=>a.id===sel)){
  sel=null
  result={title:'Item expired',head:'The deadline passed.',text:'Return to the queue to choose another item.',expired:true}
  if(sh.place!=='console')goConsole()
 }
 for(;seenLog<sh.log.length;seenLog++){const l=sh.log[seenLog];toasts.push({...l,until:now+4000});cue(l.tone==='bad'?'held':l.tone==='good'?'done':'tap')
  if(l.tone==='bad'&&l.client!=null){(sh.flash||(sh.flash={}))[l.client]=now;shake=now}}
 return true
}
function drawToasts(now){
 toasts=toasts.filter(t=>t.until>now)
 toasts.slice(-2).forEach((t,i,a)=>{const w=Math.min(ui.W-24,520),h=ui.textHeight(t.text,w-24,14)+16,x=(ui.W-w)/2,y=ui.H-16-(a.length-i)*(h+8)
  ui.rect(x,y,w,h,'#0b1021f0');ui.stroke(x,y,w,h,t.tone==='bad'?theme.red:t.tone==='good'?theme.mint:t.tone==='warn'?theme.amber:theme.line);ui.text(t.text,x+12,y+8,w-24,{size:14,color:theme.text})})
}
function drawShift(now){
 if(!tickShift(now))return
 if(sh.place==='site')return drawSite(now)
 if(sh.place==='desk')return drawDesk(now)
 if(!s.quiet&&now-shake<350){const k=(1-(now-shake)/350)*5;ctx.translate((Math.random()-.5)*k,(Math.random()-.5)*k)}
 desktop()
 // Top bar: clock, focus, reputation, menu.
 topBar('')
 ui.font(20,700,ui.mono);ctx.fillStyle=theme.text;ctx.textBaseline='top';ctx.fillText(clockAt(sh.t),14,12)
 ui.font(14,600);ctx.fillStyle=theme.mint
 if(workingCase())ctx.fillText('Queue paused',96,16)
 else{
  ctx.fillText('Focus '+Math.floor(sh.focus),100,16)
  ctx.fillStyle=theme.gold;if(!debug||ui.W>=360)ctx.fillText('Rep +'+sh.rep,186,16)
 }
 const right=ui.W-(debug?110:70),streak=sh.streak>=3&&right>=400
 if(streak){ctx.fillStyle=theme.text;ctx.fillText('Streak '+sh.streak+' · ×'+mult(sh),262,16)}
 const bx=streak?390:270
 if(right-bx>280&&['gamepad','keyboard'].includes(ui.device)){
  ui.font(13,500);ctx.fillStyle=theme.muted
  ctx.fillText(ui.hint('Q Queue    R Alert    C Clients    / Actions','LB / RB panes    A select    B back    Y actions',''),bx,16,right-bx)
 }else if(right>bx+30)ui.bar(bx,21,right-bx,5,sh.t/SHIFT,'#4b5d80')
 if(debug?debugButton('Escape'):pauseButton())menu()
 const wide=ui.W>=760,top=56
 if(wide){
  const mw=Math.min(340,Math.max(250,ui.W*.27)),qw=Math.min(340,Math.max(250,ui.W*.27))
  drawMap(8,top,mw-8,ui.H-top-8,now);drawQueue(mw+8,top,qw-8,ui.H-top-8,now);drawDetail(mw+qw+8,top,ui.W-mw-qw-16,ui.H-top-8,now)
 }else{
  const tabs=[['queue','Queue ('+queueItems().length+')'],['alert','Alert'],['map','Map']],tw=(ui.W-16)/3
  tabs.forEach(([k,t],i)=>{if(ui.button('tab'+k,8+i*tw,top,tw-6,40,t,{align:'center',selected:tab===k,size:14}))tab=k})
  if(ui.swipe&&!ui.inert&&ui.swipeY>=top&&ui.swipeY<top+40){const i=tabs.findIndex(t=>t[0]===tab);tab=tabs[Math.max(0,Math.min(2,i+(ui.swipe==='left'?1:-1)))][0]}
  const y=top+48,h=ui.H-y-8
  if(tab==='queue')drawQueue(8,y,ui.W-16,h,now);else if(tab==='alert')drawDetail(8,y,ui.W-16,h,now);else drawMap(8,y,ui.W-16,h,now)
 }
 drawToasts(now)
}
function desktop(){
 ui.rect(0,49,ui.W,ui.H-49,'#0c1220',0)
 ctx.fillStyle='#ffffff0c';for(let gx=12;gx<ui.W;gx+=24)for(let gy=60;gy<ui.H;gy+=24)ctx.fillRect(gx,gy,1,1)
}
// bar is the title bar height. A window with a button in its bar (Back to
// queue) passes a taller bar so the button sits inside it.
function panel(x,y,w,h,title,accent='#93b8ff',bar=32){
 const m=(bar-32)/2
 ui.rect(x,y,w,h,theme.panel,8)
 ui.stroke(x,y,w,h,theme.line,8)
 ui.rect(x,y,w,bar,'#22304a',8)
 ui.rect(x+11,y+10+m,12,12,accent,3)
 ui.rect(x+13,y+14+m,8,6,'#22304a',1)
 ui.text(title,x+30,y+7+m,w-42,{size:13,weight:700,color:theme.text})
 return y+bar+6
}
// The filter belongs to this shift. It never changes queue order in the
// simulation or pauses a hidden item. The red part of a timer is urgent.
const remaining=a=>1-(sh.t-a.born)/a.ttl
const urgent=a=>remaining(a)<.3
function queueItems(){
 if(sh.clientFilter==null)return sh.queue
 const others=sh.queue.filter(a=>a.client!==sh.clientFilter&&urgent(a))
 others.sort((a,b)=>(a.born+a.ttl)-(b.born+b.ttl))
 return others.concat(sh.queue.filter(a=>a.client===sh.clientFilter))
}
const liveTrust=i=>Math.max(0,Math.min(100,s.trust[i]+sh.trust[i]))
function clientProfile(i){
 const c=clients[i],items=sh.queue.filter(a=>a.client===i),groups=sh.campaigns.filter(k=>k.client===i)
 const urgentCount=items.filter(urgent).length,priorFocus=ui.focus
 open('Client profile',(x,y,w)=>{
  y=P.h(c.name,x,y,w)
  y=P.p('Contact · '+c.host,x,y,w)
  const bw=(w-12)/2
  for(const [j,[name,n]] of [['Trust',liveTrust(i)],['Integrity',sh.integrity[i]]].entries()){
   const X=x+j*(bw+12),color=n>=70?theme.mint:n>=40?theme.amber:theme.red
   ui.rect(X,y,bw,62,theme.raised)
   ui.text(name+' '+pct(n),X+10,y+10,bw-20,{size:bw<140?12:14,weight:700,color})
   ui.bar(X+10,y+39,bw-20,5,n/100,color)
  }
  y+=74
  const delta=liveTrust(i)-s.trust[i]
  y=P.small('Trust '+(delta?(delta>0?'+':'')+delta+' this shift':'unchanged this shift')+' · '+items.length+' open · '+urgentCount+' urgent',x,y,w)
  y=P.p('Campaigns',x,y+4,w,{weight:700,color:theme.text})
  if(!groups.length)y=P.small('No campaigns targeting this client tonight.',x,y,w)
  for(const k of groups){
   const move=nextMove(sh,k)
   const detail=k.beaten?'Stopped':k.hit?'Client hit':stageNames[k.stage]+(move.alert?' · act by ':' · quiet until ')+clockAt(move.t)
   y=ui.text(k.actor+' · '+k.type,x,y,w,{size:14,weight:600,color:theme.soft})+2
   y=P.small(detail,x,y,w,k.hit?theme.red:k.beaten?theme.mint:theme.muted)
  }
  if(items.length){
   y=P.p('Open work',x,y+6,w,{weight:700,color:theme.text})
   for(const a of items)y=P.small(clockAt(a.born+a.ttl)+' · '+(a.type==='case'?sh.caseRow.title:a.type==='ask'?'Client question':itemTitle(a)),x,y,w,urgent(a)?theme.red:theme.soft)
  }
  const [back,end]=P.btn('profileBack','Back to map',x,y+8,w,{kind:'primary'})
  if(back)close()
  const [filter,bottom]=P.btn('viewQueue','View filtered queue',x,end,w)
  if(filter){close();filterClient(i)}
  return P.small('Filtering also shows urgent items from other clients.',x,bottom,w)
 },{onClose:()=>{ui.focus=priorFocus}})
}
function filterClient(i){
 sh.clientFilter=i;tab='queue';sel=result=null
 ui.resetScroll('queue');ui.resetScroll('detail')
 if(ui.focus)ui.focus=i==null?'client0':'allClients'
}
function drawQueue(x,y,w,h){
 const items=queueItems(),i=sh.clientFilter,client=clients[i]
 // Reveal newly urgent work, even when the filtered list is scrolled.
 const first=client&&items.find(a=>a.client!==i)?.id
 if(first&&sh.firstUrgent!==first)ui.resetScroll('queue')
 sh.firstUrgent=first
 let top=panel(x,y,w,h,client?client.short:'Queue')
 if(client){
  const trust=liveTrust(i)
  if(ui.button('allClients',x+w-114,y+6,104,40,'All clients',{align:'center',size:13}))filterClient(null)
  top=ui.text('Trust '+pct(trust)+'   ·   Integrity '+pct(sh.integrity[i]),x+14,y+49,w-28,{size:13,color:theme.mint,weight:600})+9
 }
 // Measure both lines. Client names and deadlines may wrap on narrow desks.
 const rows=items.map(a=>{
  const title=itemTitle(a),kind=itemKind(a)
  const sub=(urgent(a)?'Urgent · ':'')+clients[a.client].short+' · '+kind+' · act by '+clockAt(a.born+a.ttl)
  const ih=ui.textHeight(title,w-44,15,600)+ui.textHeight(sub,w-44,12)+26
  return {a,title,sub,ih}
 })
 ui.scroll('queue',x+8,top,w-16,h-(top-y)-8,yy=>{
  if(!rows.length)return ui.text(client?'No open items for '+client.short+'. Urgent items from other clients will appear here.':'Quiet for now. New alerts appear here.',x+12,yy,w-24,{size:14,color:theme.muted})
  for(const {a,title,sub,ih} of rows){
   if(ui.button('q'+a.id,x+8,yy,w-16,ih,'',{selected:sel===a.id,description:clients[a.client].short+' · '+title})){sel=a.id;result=null;tab='alert';ui.resetScroll('detail')}
   ui.rect(x+8,yy,4,ih,urgent(a)?theme.red:kindColor(a),2)
   const end=ui.text(title,x+22,yy+8,w-44,{size:15,weight:600,color:theme.text})
   ui.text(sub,x+22,end+3,w-44,{size:12,color:urgent(a)?theme.red:theme.muted})
   ui.bar(x+22,yy+ih-8,w-44,3,remaining(a),urgent(a)?theme.red:theme.amber,'#ffffff12')
   yy+=ih+8
  }
  return yy
 },{contentHeight:rows.reduce((height,row)=>height+row.ih+8,0)})
}
// One optional conversation per featured case. Closing it keeps the
// checklist, scroll position and the current unanswered message intact.
function caseInbox(a,x,y,w){
 const left=pendingPrompts(sh,a).length
 if(!left)return sh.stats.caseReplies?P.small('All case messages answered.',x,y,w,theme.mint):y
 const [on,end]=P.btn('caseInbox','Case messages · '+left+' left',x,y,w,{
  key:'f',sub:ui.hint('F to open · Optional practice','Optional practice','Optional practice')})
 if(on)caseChat(a)
 return end
}
function caseChat(a){
 const contact=clients[a.client],name=contact.host.split(' ')[0]
 let prompt=casePrompt(sh,a),reply=null
 const panel=open('Case messages',(x,y,w)=>{
  const card=cards[prompt.card],{lead,ask}=frameCase(card,contact,sh.caseRow.id)
  y=P.small(contact.host+' · '+contact.name,x,y,w,theme.mint)
  y=P.small(sh.caseRow.id+' · '+sh.caseRow.title,x,y,w,theme.gold)
  const message='“'+lead,question=ask+'”'
  const height=ui.textHeight(message,w-28,15)+ui.textHeight(question,w-28,17,600)+32
  ui.rect(x,y,w,height,theme.raised,12)
  const bottom=ui.text(message,x+14,y+12,w-28,{size:15})
  ui.text(question,x+14,bottom+8,w-28,{size:17,weight:600,color:theme.text})
  y+=height+14
  if(reply){
   y=P.small(reply.right?'Correct reply':'Your reply needs a correction',x,y,w,reply.right?theme.mint:theme.amber)
   y=P.p(reply.choice,x,y,w)
   y=P.p(name+(reply.right?' · “Thanks, I’ll use that.”':' · “I checked our notes. We need this answer.”'),x,y,w)
   if(!reply.right)y=P.h(card[4],x,y,w)
   y=P.small('Objective '+card[0]+' · '+objectives[card[0]],x,y,w)
   const left=pendingPrompts(sh,a).length
   if(left){
    const [next,end]=P.btn('another','Next message · '+left+' left',x,y,w,{kind:'primary',key:'Enter'})
    if(next){prompt=casePrompt(sh,a);reply=null;ui.focus=null;ui.resetScroll(panel.id);return end}
    y=end
   }
  }else{
   y=P.small('Optional · Replies count toward review. They won’t change the case outcome.',x,y,w)
   for(const [i,choice] of prompt.choices.entries()){
    const [hit,end]=P.btn('reply'+i,(i+1)+'. '+choice,x,y,w,{key:String(i+1)})
    y=end
    if(hit){
     const right=replyToCase(sh,a,prompt,choice)
     if(right!=null){reply={right,choice};cue(right?'done':'held');ui.focus=null;ui.resetScroll(panel.id)}
     return y
    }
   }
  }
  const [done,end]=P.btn('backCase','Back to case',x,y,w,{key:'Enter'})
  if(done)close()
  return end
 },{onClose:()=>{if(ui.device==='keyboard'||ui.device==='gamepad')ui.focus='caseInbox'}})
}
// Plan 5D: an odd finding. Nothing is attacking yet; the call is whether
// it is worth keeping. The clock keeps running.
function clueDetail(a,X,yy,W,left){
 const c=a.clue
 yy=P.small(clients[a.client].name+' · odd finding · act by '+clockAt(a.born+a.ttl),X,yy,W,theme.soft);ui.bar(X,yy,W,4,left,left<.3?theme.red:theme.amber);yy+=12
 yy=ui.text(c.title,X,yy,W,{size:20,weight:700,color:theme.text})+8
 const eh=c.lines.reduce((n,l)=>n+ui.textHeight(l,W-24,13,400,ui.mono,1.45)+4,0)+16
 ui.rect(X,yy,W,eh,'#0b1021');let ly=yy+8
 c.lines.forEach(l=>{ly=ui.text(l,X+12,ly,W-24,{size:13,family:ui.mono,color:'#9df9eb',lh:1.45})+4});yy+=eh+10
 yy=ui.text(clients[a.client].host.split(' ')[0]+' · “Probably nothing. What do you want to do with it?”',X,yy,W,{size:16,weight:700,color:theme.text})+8
 c.choices.forEach(([k,t],i)=>{const [on,ny]=P.btn('clue'+i,(i+1)+'. '+t,X,yy,W,{key:String(i+1)});yy=ny
  if(on){const r=resolveClue(sh,a,k);if(r){cue(r.kind==='log'?'done':'held')
   result={title:c.title,good:r.kind==='log',head:r.kind==='log'?'Logged.':'Not kept.',text:r.outcome+' '+c.why,more:'Objective '+cards[a.card][0]+' · '+objectives[cards[a.card][0]]}}}})
 return yy
}
// Duty logs and dispatch tickets use the same numbered, keyboard-accessible rows.
function consoleRow(id,i,line,x,y,w,flag){
 const log=flag!==undefined,family=log?ui.mono:undefined,size=log?13:15
 const h=Math.max(44,ui.textHeight(line,w-62,size,400,family)+18)
 const active=ui.focused(id)||ui.hovered(x,y,w,h)
 const hit=ui.hit(id,x,y,w,h,{key:String(i+1),label:(log?(flag?'Unflag ':'Flag '):'Dispatch ')+line})
 const ink=flag?theme.gold:log?'#96dbed':theme.mint
 ui.rect(x,y,w,h,active?'#253750':flag?'#392f21':i%2?'#101a2c':'#0b1322',2)
 if(active)ui.stroke(x,y,w,h,theme.mint,2)
 ui.text(String(i+1).padStart(2,'0'),x+8,y+10,22,{size:13,family:ui.mono,color:ink})
 ui.text(line,x+34,y+9,w-62,{size,family,color:flag?theme.gold:theme.text})
 ui.text(log?(flag?'⚑':'⚐'):'→',x+w-24,y+7,22,{size:17,color:ink})
 return [hit,y+h+2]
}
function windowStrip(text,x,y,w,color){
 const h=ui.textHeight(text,w-20,12,700,ui.mono)+14
 ui.rect(x,y,w,h,'#22304a',3)
 ui.text(text,x+10,y+7,w-20,{size:12,weight:700,family:ui.mono,color})
 return y+h+2
}
function dutyDetail(a,X,yy,W,left){
 const d=a.duty,host=clients[a.client].host
 yy=P.small(clients[a.client].name+' · duty · act by '+clockAt(a.born+a.ttl),X,yy,W,theme.soft);ui.bar(X,yy,W,4,left,left<.3?theme.red:theme.amber);yy+=12
 yy=ui.text(d.title,X,yy,W,{size:20,weight:700,color:theme.text})+6
 yy=P.p(host.split(' ')[0]+' · “'+d.lead+'”',X,yy,W,{color:theme.soft})
 yy=P.p(d.rule,X,yy,W)
 yy=windowStrip(d.items.length+' records  /  '+a.flags.length+' flagged',X,yy,W,theme.mint)
 d.items.forEach((it,i)=>{
  const [hit,ny]=consoleRow('f'+i,i,it.text.replace(/^\d+\. /,''),X,yy,W,a.flags.includes(i));yy=ny
  if(hit)toggleFlag(a,i)
 })
 const [go,ny]=P.btn('dutySubmit','Send the review',X,yy+4,W,{kind:'primary',key:'Enter',disabled:!a.flags.length});yy=ny
 if(go){const flags=[...a.flags],g=submitDuty(sh,a)
  if(g){cue(g.grade==='right'?'done':'held')
   const lines=d.items.map((it,i)=>{const on=flags.includes(i);if(!it.bad&&!on)return null
    return [(it.bad?(on?'Found · ':'Missed · '):'Not a problem · ')+it.text.replace(/\s+/g,' ')+'. '+it.why,it.bad&&on?theme.mint:theme.amber]}).filter(Boolean)
   result={title:d.title,good:g.grade==='right',partial:g.grade==='partial',
    head:g.grade==='right'?'All '+g.total+' found, nothing extra. '+host.split(' ')[0]+' sends it on.':g.grade==='partial'?g.hits+' of '+g.total+' found'+(g.falses?', '+g.falses+' flagged by mistake':'')+'. Partly done.':'This review would mislead '+host.split(' ')[0]+'.',
    lines,more:objectiveLine(d)}}}
 return yy
}
const objectiveLine=d=>{const ids=[...new Set([d.card,...d.items.map(it=>it.card)].filter(Boolean))].map(c=>cards[cardIndexOf(c)]?.[0]).filter(Boolean);return 'Objectives '+[...new Set(ids)].sort().join(', ')}
const cardIndexOf=concept=>cards.findIndex(c=>c[1]===concept)
// Tools share the alert tile, so a lookup never pauses campaigns or
// covers the desktop queue. The window belongs only to this queue item.
const apps={
 logs:{title:'Log viewer',key:'l',color:theme.mint,source:'Event stream',finding:'Log record'},
 trace:{title:'Source trace',key:'t',color:'#9dc2ff',source:'Observed activity',finding:'Source lookup'},
 hash:{title:'Hash checker',key:'h',color:theme.gold,source:'Sample details',finding:'Integrity report'}
}
function closeTool(a){
 a.toolFocus='tool'+a.app;a.app=null;ui.resetScroll('detail')
}
function toolWindow(a,x,y,w){
 const app=apps[a.app],accent=app.color
 y=P.small(clients[a.client].name+' · act by '+clockAt(a.born+a.ttl),x,y,w,theme.soft)
 ui.bar(x,y,w,4,remaining(a),accent);y+=12
 y=ui.text(a.tpl.title,x,y,w,{size:17,weight:700,color:theme.text})+10
 const [back,ny]=P.btn('toolBack','Return to alert',x,y,w,{kind:'primary',key:'Enter'})
 if(back){closeTool(a);return ny}
 y=ny
 const [toggle,end]=P.btn('toolSource',a.showSource?'Hide '+app.source.toLowerCase():'Show '+app.source.toLowerCase(),x,y,w)
 if(toggle)a.showSource=!a.showSource
 y=end
 const row=(label,line,color)=>{
  const style={family:ui.mono,size:13,lh:1.45,color}
  const height=ui.textHeight(line,w-32,13,400,ui.mono,1.45)+41
  ui.rect(x,y,w,height,'#0b1021',6)
  ui.rect(x+4,y+8,3,height-16,color,2)
  ui.text(label,x+16,y+9,w-32,{size:12,weight:700,color:theme.muted})
  ui.text(line,x+16,y+30,w-32,style)
  y+=height+6
 }
 // A login trace shows the shift's actual roster and endpoints. Neither
 // the badge nor the route depends on which session is suspicious.
 if(a.app==='trace'&&a.key==='travel'){
  const person=sh.names.staff[a.client][0]
  ui.rect(x,y,w,64,'#20304a',7)
  ui.rect(x+10,y+10,44,44,'#132137',6)
  ui.text(person.name.split(' ').map(t=>t[0]).join(''),x+10,y+19,44,{size:18,align:'center',color:accent,weight:700})
  ui.text(person.name,x+64,y+11,w-70,{size:14,color:theme.text,weight:700})
  ui.text(person.role,x+64,y+34,w-70,{size:13,color:theme.muted})
  y+=72
  y=P.small(sh.names.cityA+' → '+sh.names.cityB+' · '+sh.names.travelMin+' min',x,y,w,accent)
 }
 if(a.showSource){
  if(a.app==='logs')a.text.lines.forEach((l,i)=>row('Event '+(i+1),l,theme.soft))
  else row(app.source,a.text.lines.join(' · '),theme.soft)
 }
 row(app.finding,a.text.hidden[a.app],accent)
 return y+6
}
function drawDetail(x,y,w,h,now){
 const a=sh.queue.find(q=>q.id===sel),paused=a?.type==='case'
 if(a?.toolFocus&&!ui.inert){
  if(ui.device!=='touch')ui.focusFirst=new RegExp('^'+a.toolFocus+'$')
  a.toolFocus=null
 }
 const ticket=a?.type==='alert'&&a.step==='respond'
 const title=result?(result.expired?'Deadline':'Receipt'):a?.app?apps[a.app].title:paused?(w<260?'Case':'Featured case'):
  a?.type==='duty'?{ports:'Port scan',doors:'Door log',rules:'Rule audit'}[a.duty.kind]:ticket?'Response':a?.type==='clue'?'Finding':'Alert'
 let top=panel(x,y,w,h,title,a?.app?apps[a.app].color:ticket||a?.type==='duty'?theme.mint:theme.gold,paused||ui.W<760?46:32)
 if(paused||ui.W<760){
  if(ui.button('returnQueue',x+w-132,y+4,124,38,'Back to queue',{size:13,align:'center'}))backToQueue()
  top=y+52
 }
 ui.scroll('detail',x+14,top,w-28,h-(top-y)-10,yy=>{
  const X=x+14,W=w-28
  if(result){
   yy=ui.text(result.title,X,yy,W,{size:19,weight:700,color:theme.text})+8
   yy=ui.text(result.head,X,yy,W,{size:16,weight:700,color:result.good?theme.mint:result.partial?theme.amber:theme.red})+6
   if(result.action)yy=windowStrip('Sent · '+result.action,X,yy,W,theme.soft)
   if(result.lines)for(const [t,color] of result.lines)yy=P.p(t,X,yy,W,{color})
   else yy=P.p(result.text,X,yy,W)
   if(result.more)yy=P.small(result.more,X,yy,W)
   const n=queueItems()[0]
   const [on,ny]=P.btn('nextq',n?'Next in queue':'Return to queue',X,yy+4,W,{kind:'primary',key:'Enter'})
   if(on){if(n){result=null;sel=n.id}else backToQueue()}
   return ny
  }
  if(a?.app)return toolWindow(a,X,yy,W)
  if(!a)return ui.text(queueItems().length?'Pick an item from the queue.':'Nothing selected.',X,yy,W,{size:14,color:theme.muted})
  const left=1-(sh.t-a.born)/a.ttl
  if(a.type==='ask'){
   const [o,,,,ans]=cards[a.card],host=clients[a.client].host,{lead,ask}=frameAsk(cards[a.card],clients[a.client])
   yy=P.small(host+' · '+clients[a.client].name,X,yy,W,theme.mint);ui.bar(X,yy,W,4,left,left<.3?theme.red:theme.amber);yy+=12
   yy=P.p('“'+lead,X,yy,W,{color:theme.soft})
   yy=ui.text(ask+'”',X,yy,W,{size:18,weight:700,color:theme.text,lh:1.3})+12
   a.choices.forEach((c,i)=>{const [on,ny]=P.btn('a'+i,(i+1)+'. '+c,X,yy,W,{key:String(i+1)});yy=ny
    if(on){const ok=answer(sh,a,c);cue(ok?'done':'held');result={title:host.split(' ')[0]+'’s question',good:ok,head:ok?'Right. '+host.split(' ')[0]+' thanks you.':'Not quite.',text:'Answer: '+ans+'.',more:'Objective '+o+' · '+objectives[o]}}})
   return yy
  }
  if(a.type==='duty')return dutyDetail(a,X,yy,W,left)
  if(a.type==='clue')return clueDetail(a,X,yy,W,left)
  if(a.type==='case'&&sh.inv)return investigationDetail(a,X,yy,W)
  if(a.type==='case'){
   const c=sh.caseRow,[app,ev,goal,yes,no,why]=c.row,acts=a.acts||(a.acts=caseActions(sh))
   yy=P.small((a.followUp?'Follow-up':'Featured case')+' · '+c.id+' · '+clients[c.client].name+' · due '+clockAt(a.born+a.ttl),X,yy,W,theme.gold);ui.bar(X,yy,W,4,left,theme.gold);yy+=12
   if(a.followUp)yy=P.small(a.followUp.missed?'It ran past its deadline last time.':'Last time you picked: '+a.followUp.picked.join(' · ')+'. Something there was wrong or missing.',X,yy,W,theme.amber)
   yy=ui.text(c.title,X,yy,W,{size:20,weight:700,color:theme.text})+6
   yy=ui.text(ev,X,yy,W,{size:14,family:ui.mono,color:'#9df9eb',lh:1.5})+10
   yy=P.p(app+' · '+goal+' Pick every action that belongs and none that don’t.',X,yy,W)
   acts.forEach((t,i)=>{const on=a.picked.includes(t);const [hit,ny]=P.btn('k'+i,(on?'☑ ':'☐ ')+t,X,yy,W,{selected:on});yy=ny;if(hit)a.picked=on?a.picked.filter(z=>z!==t):[...a.picked,t]})
   yy=caseInbox(a,X,yy,W)
   const [go,ny]=P.btn('sub','Submit the change',X,yy+4,W,{kind:'primary',disabled:!a.picked.length});yy=ny
   if(go){const ok=submitCase(sh,a);cue(ok?'done':'held');result={title:c.title,good:ok,head:ok?'Case closed correctly.':'Closed with mistakes.',text:why,more:'Needed: '+yes.split(';').join(' · ')}}
   return yy
  }
  const t=a.tpl
  yy=P.small(clients[a.client].name+' · act by '+clockAt(a.born+a.ttl)+(a.camp?', or '+a.camp.actor+' moves to '+stageNames[Math.min(4,a.camp.stage+1)].toLowerCase():''),X,yy,W,theme.soft);ui.bar(X,yy,W,4,left,left<.3?theme.red:theme.amber);yy+=12
  yy=ui.text(t.title,X,yy,W,{size:20,weight:700,color:theme.text})+8
  if(ticket){
   yy=windowStrip('INC-'+String(a.id).padStart(4,'0')+'  /  Awaiting action',X,yy,W,theme.gold)
   const right=label(cards[a.card])
   yy=P.small(a.tagRight?'Tagged: '+right+'.':'You tagged '+a.tagged+'. It’s '+right+'.',X,yy+6,W,a.tagRight?theme.mint:theme.amber)
   const [toggle,ny]=P.btn('runbook',a.runbook?'Hide runbook':'View runbook',X,yy,W,{key:'v'})
   if(toggle)a.runbook=!a.runbook
   yy=a.runbook?P.p(cards[a.card][3],X,ny,W):ny
  }
  const ev=[...a.text.lines,...a.revealed.map(k=>'› '+tools[k].toLowerCase()+': '+a.text.hidden[k])]
  const eh=ev.reduce((n,l)=>n+ui.textHeight(l,W-24,13,400,ui.mono,1.45)+4,0)+16
  ui.rect(X,yy,W,eh,'#0b1021');let ly=yy+8
  ev.forEach((l,i)=>{ly=ui.text(l,X+12,ly,W-24,{size:13,family:ui.mono,color:i<a.text.lines.length?'#9df9eb':theme.gold,lh:1.45})+4});yy+=eh+10
  const ts=toolsFor(a),cols=Math.min(ts.length,Math.max(1,Math.floor(W/130)))
  ts.forEach((k,i)=>{
   const known=a.revealed.includes(k),free=freeTool(sh,a,k),bw=(W-8*(cols-1))/cols
   const sub=known?'Open again':free?'free':'1 focus'
   if(ui.button('tool'+k,X+(i%cols)*(bw+8),yy,bw,48,tools[k],{sub,key:apps[k].key,disabled:!known&&!free&&sh.focus<1,size:14})){
    if(known||useTool(sh,a,k)){a.app=k;a.showSource=false;a.toolFocus='toolBack';cue('turn')}
   }
   if(i%cols===cols-1||i===ts.length-1)yy+=56
  })
  if(a.step==='tag'){
   yy=ui.text(clients[a.client].host.split(' ')[0]+(a.camp?' · “I’m filing the incident. Which tag fits the evidence?”':' · “I’m updating the work log. Which tag should I use?”'),X,yy,W,{size:16,weight:700,color:theme.text})+8
   a.choices.forEach((c,i)=>{const [on,ny]=P.btn('t'+i,(i+1)+'. '+c,X,yy,W,{key:String(i+1)});yy=ny;if(on){const ok=tag(sh,a,c);cue(ok?'turn':'held')}})
   return yy
  }
  yy=windowStrip('Dispatch one action',X,yy,W,theme.mint)
  a.responses.forEach(([,txt],i)=>{const [on,ny]=consoleRow('r'+i,i,txt,X,yy,W);yy=ny
   if(on){const camp=a.camp,r=respond(sh,a,i);cue(r.kind==='fix'?'done':'held')
    result={title:t.title,action:txt,good:r.kind==='fix',partial:r.kind==='weak',head:r.kind==='fix'?(camp?(camp.beaten?camp.actor+' gave up.':camp.actor+' pushed back.'):'Handled.'):r.kind==='weak'?'Partly handled.':'That made it worse.',text:r.outcome,more:r.kind!=='fix'?'Best call: '+a.text.fix[0]+'.':null}}})
  return yy
 },{key:result||[a?.id,a?.step,a?.app].join('-')})
}
// The map keeps short client names and stable campaign numbers. Put the
// longer text in normal flowing rows so names never spill into the queue.
function drawMap(x,y,w,h,now){
 const top=panel(x,y,w,h,'Clients',theme.mint)
 ui.text('Client info',x+96,y+8,w-110,{size:12,align:'right',color:theme.muted})
 // Reserve whole three-line rows when possible. Longer names can wrap.
 const viewport=h-(top-y)-8,minMap=180
 const rows=Math.min(sh.campaigns.length,Math.floor((viewport-minMap-8)/66))
 const compact=rows<1
 const mh=compact?minMap:Math.min(300,viewport-8-rows*66)
 const mw=Math.min(420,w-16),cx=x+w/2
 const nodes=[[0,.29],[.33,.36],[.24,.70],[-.24,.70],[-.33,.36]]
 const chip=Math.min(94,Math.floor(mw/3)-4)
 function network(origin){
  const cy=origin+mh/2
  ui.rect(x+8,origin,w-16,mh,'#101725',8)
  ctx.fillStyle='#ffffff17'
  for(let gx=x+16;gx<x+w-10;gx+=16)for(let gy=origin+8;gy<origin+mh;gy+=16)ctx.fillRect(gx,gy+ui.oy,1,1)
  const line=(a,b,c,d,color)=>{
   ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(a,b+ui.oy);ctx.lineTo(c,d+ui.oy);ctx.stroke()
  }
  for(const [dx,dy] of nodes)line(cx,cy,cx+dx*mw,origin+dy*mh,theme.line)
  ui.rect(cx-30,cy-12,60,24,'#312b26',12)
  ui.text('Lantern',cx-30,cy-8,60,{size:12,weight:700,color:theme.gold,align:'center'})
  clients.forEach((c,i)=>{
   const [dx,dy]=nodes[i],px=cx+dx*mw,py=origin+dy*mh
   const integ=sh.integrity[i],col=integ>70?theme.mint:integ>40?theme.amber:theme.red
   const flash=sh.flash?.[i]&&now-sh.flash[i]<900&&!s.quiet
   const id='client'+i,left=px-chip/2,active=sh.clientFilter===i
   if(ui.hit(id,left,py-20,chip,40,{label:'Profile · '+c.name}))clientProfile(i)
   const over=ui.hovered(left,py-20,chip,40)
   ui.rect(left,py-15,chip,30,flash?'#5a1f1f':active?'#173636':over?'#26354a':theme.raised,6)
   ui.stroke(left,py-15,chip,30,active?theme.mint:over?theme.soft:theme.line,6)
   if(ui.focused(id))ui.stroke(left-2,py-17,chip+4,34,theme.gold,8,2)
   ui.font(chip<80?11:12,600);ctx.fillStyle=theme.text;ctx.textBaseline='middle';ctx.textAlign='center'
   ctx.fillText(c.short,px,py-3+ui.oy,chip-6);ctx.textAlign='left';ctx.textBaseline='top'
   ui.bar(px-chip/2+6,py+7,chip-12,3,integ/100,col)
   const incoming=sh.campaigns.filter(k=>k.client===i)
   incoming.forEach((k,j)=>{
    const ax=px+(j-(incoming.length-1)/2)*28
    const start=origin+(dy<.5?13:mh-13),end=py+(dy<.5?-14:14)
    const edge=end+(dy<.5?-11:11),ay=start+(edge-start)*(k.hit?1:k.stage/5)
    const color=k.beaten?theme.mint:theme.red
    ctx.setLineDash([3,3]);line(ax,start,ax,end,k.beaten?'#377668':'#985253');ctx.setLineDash([])
    if(!k.beaten&&!k.hit&&!s.quiet)ui.rect(ax-1.5,ay+(end-ay)*((now/1400+j*.3)%1)-1.5,3,3,color,1)
    const idx=sh.campaigns.indexOf(k)
    if(ui.hit('marker'+idx,ax-11,ay-11,22,22,{focusable:false}))clientProfile(i)
    badge(idx,ax,ay,color)
   })
  })
 }
 function badge(i,px,py,color){
  ui.rect(px-9,py-9,18,18,color,9)
  ui.text(String(i+1),px-9,py-8,18,{size:11,weight:700,color:theme.ink,align:'center'})
 }
 // Keep the map fixed unless the remaining space cannot fit even one row.
 if(!compact)network(top)
 const listTop=compact?top:top+mh+8
 ui.scroll('clients',x+8,listTop,w-16,y+h-listTop-8,yy=>{
  if(compact){network(0);yy=mh+8}
  sh.campaigns.forEach((k,i)=>{
   const nm=nextMove(sh,k),status=k.beaten?'Stopped':k.hit?'Hit':stageNames[k.stage]+(nm?(nm.alert?' · act by ':' · quiet until ')+clockAt(nm.t):'')
   const color=k.beaten?theme.mint:theme.red
   const left=x+38,space=w-58,client=clients[k.client].name,caption=k.type+' · '+status
   const height=11+ui.textHeight(k.actor,space,14,700)+ui.textHeight(client,space,13)+ui.textHeight(caption,space,12)
   const id='campaign'+i
   if(ui.button(id,x+9,yy+1,w-20,height-2,'',{kind:sh.clientFilter===k.client?'':'quiet',selected:sh.clientFilter===k.client,description:k.actor+' · '+client}))clientProfile(k.client)
   if(i)ui.rect(x+14,yy,w-34,1,theme.edge,0)
   badge(i,x+22,yy+15,color)
   yy=ui.text(k.actor,left,yy+5,space,{size:14,weight:700,color:theme.text})
   yy=ui.text(client,left,yy,space,{size:13})
   yy=ui.text(caption,left,yy+1,space,{size:12,color:k.beaten||k.hit?color:theme.muted})+5
  })
  return yy
 },{key:compact,inputTop:top})
}

// ---------- S03 investigation: site visit and workstation (plan 4B, 4C) ----------
// Travel between the console, site and desk is part of the paused case.
function newInvestigation(c){
 if(c?.id!=='S03')return null
 const seed=debug?.config.seed??(s.followUp?.story===c.index?s.followUp.night:s.night)
 const options=[{},{custody:'broken'},{custody:'intact',malicious:true},{custody:'intact',malicious:false}]
 return {v:variant(seed,options[debug?.config.variant??0]),have:new Set(['policy']),cited:[],decision:null,wins:[],drag:null,graded:null}
}
function syncWorld(){
 if(sh?.place!=='site')return officeWorld()
 world.setWorld(2,0,s.quiet,'Walt Brennan','Parking lot','Walt')
 world.setStationHandler(siteStation)
}
function travelTo(mission=null){
 routePlanner({ui,P,open,close,profile:s,save,cue,
  assess:(concept,ok)=>grade(cardIndexOf(concept),ok?2:0),
  visit:p=>{
   if(mission)return goSite()
   if(p.id==='home'||p.id==='market')return homeShop(p.id==='market')
   if(p.id==='family'&&s.family.pending)return homeMessage()
   const practice=p.id==='family'?quests.flatMap(q=>q.steps.map(step=>step.card)):
    [...new Set(campaigns.filter(c=>c.client===p.client).flatMap(c=>c.stages.map(key=>alerts[key].tag)))]
   const ids=shuffle([...new Set(practice.map(cardIndexOf))]).slice(0,3)
   round(p.name+' · Field practice',ids)
  }
 },mission)
}
function goSite(){sh.place='site';syncWorld();world.reset();cue('turn')}
function goDesk(){sh.place='desk';officeWorld();cue('turn')}
function goConsole(){sh.place='console';officeWorld();cue('turn')}
function siteStation(i){
 const inv=sh.inv,v=inv.v
 if(i===0)open('Walt Brennan · Copperline facilities',(x,y,w)=>{
  y=P.p('“Found it by bay '+v.bay+' on my '+v.time+' round. I didn’t plug it in. Bagged it and wrote it up, like the poster says.”',x,y,w)
  for(const l of v.lines.handoff)y=ui.text(l.text,x,y,w,{size:14,family:ui.mono,color:'#9df9eb',lh:1.45})+4
  const got=inv.have.has('handoff')
  const [on,ny]=P.btn('takeHandoff',got?'You have the handoff record':'Take the handoff record',x,y+8,w,{kind:got?'':'primary',disabled:got})
  if(on){inv.have.add('handoff');cue('done');close()}
  return ny
 })
 else open('Evidence bag · by the cone',(x,y,w)=>{
  y=P.p('A sealed bag sits on top of the cone where Walt left it.',x,y,w)
  for(const l of v.lines.bag)y=ui.text(l.text,x,y,w,{size:14,family:ui.mono,color:'#9df9eb',lh:1.45})+4
  const got=inv.have.has('bag')
  y=P.small('Compare the label and seal with Walt’s handoff record before you take it.',x,y+4,w)
  const [on,ny]=P.btn('takeBag',got?'Delivered to the lab':'Take it to the lab',x,y+4,w,{kind:got?'':'primary',disabled:got})
  if(on){inv.have.add('bag');cue('done');close()}
  return ny
 })
}
function investigationBar(title){
 topBar('')
 ui.font(20,700,ui.mono);ctx.fillStyle=theme.text;ctx.textBaseline='top';ctx.fillText(clockAt(sh.t),14,12)
 const bw=ui.W>=560?150:104,right=ui.W-(debug?104:60)-bw-8
 const info=right>=420?title+' · Queue paused':right>=200?'Queue paused':'Paused'
 ui.font(13,600);ctx.fillStyle=theme.mint
 ctx.fillText(info,right<150?14:96,right<150?31:16,right<150?74:right-98)
 if(ui.button('back',right+4,6,bw,36,sh.place==='site'?'Drive back':'Console',{align:'center',size:14,kind:'primary'}))goConsole()
 if(debug?debugButton('Escape'):pauseButton())menu()
}
function drawSite(now){
 const inv=sh.inv,point=inv.have.has('handoff')?1:0
 world.setWorld(2,point,s.quiet,'Walt Brennan','Parking lot',point?'USB drive':'Walt')
 world.setLabels(['Walt','USB drive'])
 drawHub(now,{bar:()=>investigationBar('Copperline parking lot'),
  hint:()=>!inv.have.has('handoff')?'Walk to Walt for his handoff record.':!inv.have.has('bag')?'Check the bag by the cone against Walt’s record, then take it to the lab.':'Done here. Drive back and open the workstation.'})
}
// The workstation: an in-canvas desktop. Windows open from the dock, can be
// dragged by the title bar on wide screens, and only the front one takes input.
const deskApps=[...docs.map(d=>({id:d.id,title:d.title,from:d.from,needs:d.needs})),{id:'finding',title:'Write finding',from:'Submit to Copperline'}]
function openWin(id){
 const inv=sh.inv,w=inv.wins.find(x=>x.id===id)
 if(w){inv.wins=[...inv.wins.filter(x=>x!==w),w];return}
 const n=inv.wins.length%5
 inv.wins.push({id,x:24+n*28,y:24+n*24,w:id==='finding'?480:420,h:id==='finding'?600:300})
}
function citeRow(id,text,X,yy,W,live){
 const inv=sh.inv,on=inv.cited.includes(id),h=ui.textHeight(text,W-34,13,400,ui.mono,1.45)+10
 ui.rect(X,yy,W,h,on?'#3a3320':'#0b1021',6)
 ui.stroke(X+8,yy+h/2-6,12,12,on?theme.gold:'#5d6d86',3);if(on)ui.rect(X+11,yy+h/2-3,6,6,theme.gold,2)
 ui.text(text,X+28,yy+5,W-34,{size:13,family:ui.mono,color:on?'#ffe1a2':'#9df9eb',lh:1.45})
 if(live&&ui.focused('cite'+id))ui.stroke(X,yy,W,h,theme.gold,6,2)
 if(live&&ui.hit('cite'+id,X,yy,W,h,{focusable:true,label:(on?'Uncite: ':'Cite: ')+text})){inv.cited=on?inv.cited.filter(x=>x!==id):[...inv.cited,id];cue('tap')}
 return yy+h+6
}
function winBody(id,X,yy,W,live){
 const inv=sh.inv,v=inv.v,app=deskApps.find(a=>a.id===id)
 if(id==='finding'){
  yy=P.small('Cite the lines that support your call. '+(ui.touch?'Tap':'Click')+' a line in any window to cite it.',X,yy,W)
  if(!inv.cited.length)yy=P.small('Nothing cited yet.',X,yy,W,theme.amber)
  for(const c of inv.cited)yy=citeRow(c,lineText(v,c),X,yy,W,live)
  yy=ui.text('Your call',X,yy+4,W,{size:15,weight:700,color:theme.text})+6
  decisions.forEach((d,i)=>{const [on,ny]=P.btn('dec'+d.id,(inv.decision===d.id?'● ':'○ ')+d.text,X,yy,W,{selected:inv.decision===d.id});yy=ny;if(on&&live)inv.decision=d.id})
  const [go,ny]=P.btn('submitInv','Submit finding',X,yy+4,W,{kind:'primary',disabled:!inv.decision||!inv.cited.length})
  if(go&&live)submitInvestigation()
  return ny
 }
 if(!inv.have.has(app.needs||id))return P.small(app.needs?'Waiting for the drive. Bring it from the lot to the lab first.':'Not collected yet. Get it from '+app.from.toLowerCase()+'.',X,yy,W,theme.amber)
 yy=P.small(app.from,X,yy,W)
 for(const l of v.lines[id])yy=citeRow(l.id,l.text,X,yy,W,live)
 return yy
}
function drawDesk(now){
 const inv=sh.inv
 investigationBar('Workstation')
 const wide=ui.W>=760,top=56
 desktop()
 // Dock: apps down the left on wide screens, a grid on top otherwise.
 const dockW=wide?180:ui.W-16,cols=wide?1:3,bh=wide?52:44,bw=(dockW-(cols-1)*6)/cols
 deskApps.forEach((a,i)=>{
  const x=8+(i%cols)*(bw+6),y=top+Math.floor(i/cols)*(bh+6),ready=a.id==='finding'||inv.have.has(a.needs||a.id)
  if(ui.button('app'+a.id,x,y,bw,bh,a.title,{sub:wide?(ready?a.from:'Not available yet'):null,size:wide?14:12,selected:inv.wins.at(-1)?.id===a.id}))openWin(a.id)
 })
 const areaX=wide?dockW+16:8,areaY=wide?top:top+Math.ceil(deskApps.length/cols)*(bh+6)+4,areaW=ui.W-areaX-8,areaH=ui.H-areaY-8
 if(!inv.wins.length){ui.text(wide?'Open a document from the dock. Click any line to cite it in your finding.':'Pick a document above. Tap a line to cite it.',areaX+12,areaY+12,areaW-24,{size:14,color:theme.muted});drawToasts(now);return}
 // Narrow screens show the front window filling the area.
 const rect=w=>wide?{
  x:areaX+Math.max(0,Math.min(w.x,areaW-w.w)),y:areaY+Math.max(0,Math.min(w.y,areaH-w.h)),
  w:Math.min(w.w,areaW),h:Math.min(w.h,areaH)
 }:{x:areaX,y:areaY,w:areaW,h:areaH}
 const t=ui.inert?null:ui.tap,front=inv.wins.at(-1)
 // A tap on a window behind the front one brings it forward first.
 if(wide&&t){const fr=rect(front);if(!(t.x>=fr.x&&t.x<=fr.x+fr.w&&t.y>=fr.y&&t.y<=fr.y+fr.h)){const hit=[...inv.wins].reverse().find(w=>{const r=rect(w);return t.x>=r.x&&t.x<=r.x+r.w&&t.y>=r.y&&t.y<=r.y+r.h});if(hit&&hit!==front){openWin(hit.id);ui.tap=null}}}
 // Drag the front window by its title bar.
 const p=ui.pointer
 if(!ui.inert&&wide&&p&&p.type!=='touch'){
  const fr=rect(front)
  if(!inv.drag&&p.sy>=fr.y&&p.sy<=fr.y+30&&p.sx>=fr.x&&p.sx<=fr.x+fr.w-40)inv.drag={id:front.id,dx:p.sx-fr.x,dy:p.sy-fr.y}
  if(inv.drag?.id===front.id){front.x=p.x-inv.drag.dx-areaX;front.y=p.y-inv.drag.dy-areaY}
 }else inv.drag=null
 const shown=wide?inv.wins:[front]
 shown.forEach(w=>{
  const live=w===inv.wins.at(-1),r=rect(w),app=deskApps.find(a=>a.id===w.id),was=ui.inert
  ui.inert=was||!live
  ui.rect(r.x,r.y,r.w,r.h,theme.panel,8);ui.stroke(r.x,r.y,r.w,r.h,live?'#6f86a8':theme.edge,8)
  ui.rect(r.x,r.y,r.w,30,live?'#22304a':'#1a2232',8)
  ui.text(app.title,r.x+12,r.y+7,r.w-60,{size:14,weight:700,color:live?theme.text:theme.muted})
  if(ui.button('close'+w.id,r.x+r.w-36,r.y+2,32,26,'✕',{kind:'quiet',align:'center',size:13})){inv.wins=inv.wins.filter(x=>x!==w)}
  ui.scroll('win'+w.id,r.x+12,r.y+38,r.w-24,r.h-46,yy=>winBody(w.id,r.x+12,yy,r.w-24,live)+4)
  ui.inert=was
 })
 drawToasts(now)
}
function submitInvestigation(){
 const inv=sh.inv,a=sh.queue.find(q=>q.type==='case');if(!a)return
 const g=gradeFinding(inv.v,inv.decision,inv.cited)
 inv.graded=g
 closeCase(sh,a,g.right,[inv.decision,...inv.cited])
 cue(g.right?'done':'held')
 const call=decisions.find(d=>d.id===g.want).text
 result={title:sh.caseRow.title,good:g.right,partial:g.rightCall&&!g.right,
  head:g.right?'Finding accepted.':g.rightCall?'Right call, thin evidence.':'Wrong call.',
  text:(g.rightCall?'':'The call was: '+call+'. ')+'Key evidence: '+g.hits.length+' of 3 cited.'+(g.missed.length?' Missed: '+g.missed.map(id=>lineText(inv.v,id)).join(' · ')+'.':''),
  more:g.extra.length?g.extra.length+' other line'+(g.extra.length>1?'s':'')+' cited. They don’t decide this case.':null}
 sel=a.id;tab='alert';inv.wins=[];sh.place='console';ui.resetScroll('detail')
}
function investigationDetail(a,X,yy,W){
 const inv=sh.inv,c=sh.caseRow,left=1-(sh.t-a.born)/a.ttl
 yy=P.small((a.followUp?'Follow-up':'Featured case')+' · '+c.id+' · '+clients[c.client].name+' · due '+clockAt(a.born+a.ttl),X,yy,W,theme.gold);ui.bar(X,yy,W,4,left,theme.gold);yy+=12
 if(a.followUp)yy=P.small(a.followUp.missed?'It ran past its deadline last time.':'Last time: '+(decisions.find(d=>d.id===a.followUp.picked[0])?.text||a.followUp.picked.join(' · '))+'. The evidence is the same tonight. Check it again.',X,yy,W,theme.amber)
 yy=ui.text(c.title,X,yy,W,{size:20,weight:700,color:theme.text})+6
 yy=P.p('Femi Adeyemi: “Walt found a USB drive in our lot tonight and bagged it. Can you check it before the branch opens?”',X,yy,W)
 const steps=[['Meet Walt at the lot for the handoff record',inv.have.has('handoff')],['Check the bag and take the drive to the lab',inv.have.has('bag')],['Review the lab report, threat feed and policy at the workstation',inv.wins.length>0||inv.cited.length>0],['Submit a finding with evidence',!!inv.graded]]
 for(const [t,done] of steps)yy=P.small((done?'Done · ':'To do · ')+t,X,yy,W,done?theme.mint:theme.soft)
 yy=P.small('The shift stays paused during travel and at the workstation. Choose Back to queue to resume.',X,yy,W)
 let [go,ny]=P.btn('goSite','Drive to Copperline',X,yy+4,W,{kind:inv.have.has('bag')?'':'primary'});yy=ny;if(go)travelTo(inv)
 ;[go,ny]=P.btn('goDesk','Open workstation',X,yy,W,{kind:inv.have.has('bag')?'primary':''});yy=ny;if(go)goDesk()
 return caseInbox(a,X,yy,W)
}

// Offer every current action a keyboard shortcut, including controls below
// the fold. Freeze the list until dismissal, then activate its original ID
// through normal hit testing. Disabled and background controls never enter it.
function shortcuts(){
 const layer=modals.at(-1)?.id
 const actions=ui.previous.filter(r=>r.layer===layer)
 if(!actions.length)return
 let prefix=''
 const code=i=>actions.length<=26?String.fromCharCode(97+i):
  String.fromCharCode(97+Math.floor(i/26),97+i%26)
 const run=id=>{close();ui.nextAction=id}
 const panel=open('Controls and shortcuts',(x,y,w)=>{
  if(ui.key?.match(/^[a-z]$/)){
   ui.keysDown.delete(ui.key)
   const letters=prefix+ui.key;ui.key=null
   const i=actions.findIndex((_,i)=>code(i)===letters)
   if(i>=0){run(actions[i].id);return y}
   prefix=actions.some((_,i)=>code(i).startsWith(letters))?letters:''
   ui.resetScroll(panel.id)
  }
  y=P.p(ui.hint('Type the letters beside an action, or use Tab and Enter.','Use the D-pad to choose an action. Press A to confirm and B to return.','Choose an action below.'),x,y,w)
  const pad=ui.device==='gamepad'
  const action=mode==='hub'||sh?.place==='site'
   ?pad?'Left stick moves. X uses a station.':'WASD moves. E uses a station. G opens travel from the office.'
   :sh?.place==='desk'
    ?pad?'Select a document with the D-pad. A opens it or cites a line.':'1–6 open workstation apps. Tab and Enter select evidence.'
    :pad?'X opens the first queue item. LB and RB switch panes.':'E opens the first queue item. Q, R and C open Queue, Alert and Clients. L opens logs, T traces and H checks a hash.'
  y=P.small(action+(pad?' Triggers scroll. Start pauses. Y opens this list.':' Page Up and Down scroll. Esc pauses or closes. / opens this list.'),x,y,w)
  actions.forEach((a,i)=>{
   const keys=code(i)
   if(!keys.startsWith(prefix))return
   const title=a.label==='✕'?'Close':a.label
   const [on,end]=P.btn('shortcut'+i,pad?title:keys.toUpperCase()+'  ·  '+title,x,y,w)
   y=end
   if(on)run(a.id)
  })
  return y
 })
 panel.shortcuts=true
}
function commands(){
 const m=modals.at(-1),walk=!m&&(mode==='hub'||sh?.place==='site')
 if(m?.padTest&&ui.device==='gamepad'&&ui.key!=='Back'){ui.key=null;return}
 // Keep X separate from the keyboard letter E inside action lists.
 if(ui.key==='Use')ui.key=m?null:'e'
 const k=ui.key
 if(!k)return
 if(!m&&mode==='shift'&&sh.place==='console'&&(ui.W>=760||tab==='alert')&&['Back','Backspace','Escape'].includes(k)){
  const a=sh.queue.find(q=>q.id===sel)
  if(a?.app){ui.key=null;closeTool(a);return}
 }
 if(k==='/'||k==='?'){
  ui.key=null
  if(m?.shortcuts)close();else shortcuts()
  return
 }
 if(k==='Pause'||k==='m'&&!m){
  ui.key=null
  if(m){if(m.closable)close()}else menu()
  return
 }
 if(k==='Back'||k==='Backspace'&&!m){
  ui.key=null
  if(m){if(m.closable)close()}
  else if(mode==='hub')menu()
  else if(sh.place!=='console')goConsole()
  else if(sel!=null||result||tab!=='queue')backToQueue()
  else menu()
  return
 }
 if(k.startsWith('Arrow')&&(!walk||ui.device==='gamepad')){
  ui.key='Tab';ui.shift=k==='ArrowLeft'||k==='ArrowUp'
  return
 }
 if(m)return
 if(walk){
  if(mode==='hub'&&k==='g'){ui.key=null;travelTo();return}
  if(heldDir())ui.focus=null
  if(/^[1-5]$/.test(k)){ui.key=null;useStation(Number(k)-1)}
  return
 }
 if(sh.place==='desk'){
  if(/^[1-6]$/.test(k)){ui.key=null;openWin(deskApps[Number(k)-1].id)}
  return
 }
 const tabs=['queue','alert','map']
 const dest={q:'queue',r:'alert',c:'map'}[k]||
  (k==='['||k===']'?tabs[(tabs.indexOf(tab)+(k==='['?2:1))%3]:null)
 if(dest){
  ui.key=null;tab=dest
  if(dest==='queue'&&ui.W>=760)backToQueue()
  const item=sh.queue.find(a=>a.id===sel)
  ui.focusFirst=dest==='alert'&&item?.type==='alert'&&toolsFor(item).length?/^tool/:{queue:/^q\d/,map:/^client\d/,alert:/^(tool|a\d|t\d|r\d|k\d|goSite|nextq|returnQueue)/}[dest]
  ui.resetScroll({map:'clients',alert:'detail',queue:'queue'}[dest])
 }else if(k==='e'){
  ui.key=null
  const next=queueItems()[0]
  if(next){sel=next.id;result=null;tab='alert';ui.resetScroll('detail')}
 }
}
function pauseButton(){
 return ui.button('menu',ui.W-56,6,50,36,trial?'Test Ⅱ':ui.hint('Esc','Start','❚❚'),{kind:trial?'':'quiet',size:12,align:'center',key:'Escape',description:'Pause shift'})
}

// What the playtest log compares from frame to frame (playtest.js).
function playView(){
 const inv=sh?.inv,visible=sh?.place!=='console'||ui.W>=760||tab==='alert'
 const labels={}
 for(const a of sh?.queue??[])labels[a.id]={kind:a.type,title:a.type==='alert'?a.tpl.title:a.type==='case'?sh.caseRow.title:a.type==='duty'?a.duty.title:a.type==='clue'?a.clue.title:'Client question'}
 return {mode,night:s.night,story:sh?.story,t:sh?.t,modal:modals.at(-1)?.title,
  build:BUILD,layout:ui.W+'×'+ui.H,device:ui.lastInput,pad:ui.padConnected,
  sel:visible?sel:null,...labels[sel],labels,early:sh?.done&&sh.t<SHIFT,
  outcome:visible&&result&&!result.expired?(result.good?'right':result.partial?'partial':'wrong'):null,
  queue:sh?sh.queue.map(q=>q.id):null,place:sh?.place,
  have:inv?[...inv.have].join(' '):null,front:inv?.wins.at(-1)?.id,
  cited:inv?inv.cited.join(' '):null,decision:inv?.decision}
}

// ---------- Main loop ----------
let introPlaying=false
function intro(){introPlaying=true;playIntro({ui,reduced:s.quiet,cue:()=>cue('finish')}).then(()=>{introPlaying=false;s.intro=true;save();if(s.night===1&&!s.history.length&&!modals.length)briefing()})}
function frame(now){
 requestAnimationFrame(frame)
 ui.poll(now,!introPlaying&&!modals.length&&(mode==='hub'||sh?.place==='site'))
 if(introPlaying){
  ui.padPause=null
  if(ui.device==='gamepad')ui.introCommand?.(ui.key)
  lastNow=now;ui.key=null;ui.tap=null;ui.keysTapped.clear();return
 }
 ui.begin()
 if(ui.padPause&&mode==='shift'&&!modals.length&&!sh.done){
  ui.key=ui.tap=ui.activate=null
  menu(ui.padPause)
 }
 ui.padPause=null
 commands()
 ui.inert=modals.length>0
 if(mode==='shift'&&sh)drawShift(now);else drawHub(now)
 ui.inert=false
 drawModal()
 if(playtest.on&&!debug)playtest.observe(playView())
 if(!modals.length&&mode==='hub')ui.say('Night '+s.night+'. Lantern Security office. Stations: '+stationNames.join(', ')+'. Use the arrow keys to walk and E to use the nearest station, or Tab to the station labels.')
 else if(!modals.length&&mode==='shift'){const a=sh?.queue.find(q=>q.id===sel);ui.say(a?(a.app?apps[a.app].title+'. '+a.text.hidden[a.app]:a.type==='alert'?a.tpl.title+'. '+a.text.lines.join('. '):a.type==='duty'?a.duty.title+'. '+a.duty.rule:a.type==='clue'?a.clue.title+'. '+a.clue.lines.join('. '):'Selected item'):(clients[sh.clientFilter]?.name||'Shift console')+'. '+queueItems().length+' items in the queue.')}
 ui.end()
 lastNow=now
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&mode==='shift'&&!modals.length){
  menu()
  // Hidden tabs may stop receiving animation frames immediately.
  if(playtest.on&&!debug)playtest.observe(playView())
 }
})
if(!s.intro)intro();else if(s.night===1&&!s.history.length)briefing()
requestAnimationFrame(frame)
window.__ns={get s(){return s},get sh(){return sh},get mode(){return mode},modals}
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn)
