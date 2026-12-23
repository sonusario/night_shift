import {defaults} from './audio.js'
import {portrait} from './art.js'
import {worldView} from './gl/world.js'
import {intro,endings} from '../content/story-text.js'
import {BUILD,repo,hub,changes,update,download,pickSave,loadGame} from './system.js'

const wrapped=new Map()
const bg='#0c1323',rim='#35496a',slate='#192942',white='#edf6ff',muted='#abc1d9',gold='#ffd27c',mint='#65f0c8',rose='#ff9184'
const clock=m=>[Math.floor(m/60)%24,Math.floor(m%60)].map(v=>String(v).padStart(2,'0')).join(':')
const jump=url=>window.open(url,'_blank','noopener,noreferrer')
export function display(ui,c,W,H,time){
 const {g,view:v}=ui,a=v.activity
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h))}
 const font=(size,bold=false,mono=false)=>{c.font=(bold?'bold ':'')+size+'px '+(mono?'monospace':'system-ui,sans-serif')}
 function text(str,x,y,color=white,size=15,align='left',max=W,bold=false,mono=false){
  font(size,bold,mono);c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y,max)
 }
 function wrap(str,w,size,mono=false){
  const key=[w,size,mono,str].join('|')
  if(wrapped.has(key))return wrapped.get(key)
  font(size,false,mono)
  const out=[]
  for(const line of String(str).split('\n')){
   let row=''
   for(let word of line.split(' ')){
    if(row&&c.measureText(row+' '+word).width>w){out.push(row);row=''}
    for(const ch of word){
     if(c.measureText(row+ch).width>w){out.push(row);row=''}
     row+=ch
    }
    row+=' '
   }
   out.push(row.trimEnd())
  }
  if(wrapped.size>=1000)wrapped.clear()
  wrapped.set(key,out)
  return out
 }
 ui.buttons=[]
 let area=null
 function hit(id,x,y,w,h,fn){
  const b={id,x,y,w,h,fn,area}
  ui.buttons.push(b)
  if(ui.focus===id){
   c.strokeStyle=gold;c.lineWidth=3;c.strokeRect(x+1.5,y+1.5,w-3,h-3)
  }
 }
 function button(id,label,x,y,w,h,fn,color=slate,sz=14){
  const light=color===white||color===gold||color===mint||color===rose
  box(x,y,w,h,bg);box(x+1,y+1,w-2,h-3,color);box(x+2,y+1,w-4,2,light?'#ffffff70':rim)
  text(label,x+w/2,y+h/2,light?bg:white,sz,'center',w-10,true,true)
  hit(id,x,y,w,h,fn)
 }
 // a tick or a cross: success and failure differ in shape, not only colour
 const mark=(ok,x,yy,size=22)=>{box(x,yy,size,size,ok?mint:rose);c.strokeStyle=bg;c.lineWidth=3;c.beginPath();if(ok){c.moveTo(x+size*.22,yy+size*.52);c.lineTo(x+size*.43,yy+size*.72);c.lineTo(x+size*.8,yy+size*.3)}else{c.moveTo(x+size*.27,yy+size*.27);c.lineTo(x+size*.73,yy+size*.73);c.moveTo(x+size*.73,yy+size*.27);c.lineTo(x+size*.27,yy+size*.73)}c.stroke()}
 const menu=id=>ui.open(id),send=(t,o)=>ui.send(t,o)
 const main=v.tracker.find(q=>q.line==='main')
 const calls=g.s.field.calls.filter(c=>c.state==='open'&&c.due>=v.clock&&!v.shift)
 const call=calls.find(c=>c.id===ui.callId)||calls[0]
 const task=v.shift?{do:'shift',title:'Night watch'}:main
 const target=ui.target?.id||(task?.do==='shift'?'use:console':task&&g.quests.where(task.quest)?.ent)
 const targetName=task?.do==='shift'?'SOC console':task&&g.ent(g.quests.where(task.quest)?.ent)?.name||task?.where
 const heading=task?.blocked?'Retake after shift':task?.do==='shift'?(v.shift?v.shift.open+' open  /  '+v.focus+' focus':'Clock in at Lantern'):task?.title
 // Keep the pad under a held thumb when a call arrives or expires.
 ui.padArea=null
 if(!ui.page&&!a&&ui.touch&&g.s.settings.pad!=='drag'){
  const s=Math.min(46,Math.floor((H-62-60-56)/3),Math.floor((W-24)/4))
  ui.padArea=ui.stick?.area||{x:8+s*1.5,y:H-62-60-s*1.5,s}
 }
 v.padArea=ui.padArea
 box(0,0,W,H,bg)
 c.textBaseline='alphabetic'
 ui.target3d=target
 if(!a||a.kind==='dialog'||ui.page)ui.map=worldView(ui,c,W,H,time,ui.gl||{})
 c.textBaseline='middle'
 if(!ui.page&&!a){
  box(0,0,W,51,bg);box(0,50,W,2,rim)
  text(v.cal.short+'  '+clock(v.clock),12,15,mint,15,'left',104,true,true)
  text(v.cal.off&&!v.shift?'NIGHT OFF  $'+v.money:'$'+v.money+'   REP '+v.rep,12,36,v.cal.off&&!v.shift?gold:muted,12,'left',110,true,true)
  text(v.zone.name,124,25,white,14,'left',W-211,true)
  button('menu','MENU',W-77,4,72,43,()=>menu('menu'))
  // camera: turn 45° either way; the needle points north
  {
   const s=44,x=W-s-5,y0=58
   const turnBtn=(id,dir,yy)=>{
    box(x,yy,s,s,'#0d1a30d0');box(x,yy,s,1,rim);hit(id,x,yy,s,s,()=>ui.turn(dir))
    c.strokeStyle=mint;c.lineWidth=2.5;c.beginPath();c.arc(x+s/2,yy+s/2,10,dir<0?-.4:Math.PI+.4,dir<0?Math.PI+1.2:-1.2,dir<0);c.stroke()
    const a=dir<0?Math.PI+1.2:-1.2,hx=x+s/2+Math.cos(a)*10,hy=yy+s/2+Math.sin(a)*10
    c.fillStyle=mint;c.beginPath();c.moveTo(hx+dir*5,hy-1);c.lineTo(hx-dir*2,hy-6);c.lineTo(hx-dir*2,hy+5);c.fill()
    if(!ui.touch)text(dir<0?'Z':'C',x+s-7,yy+s-8,muted,9,'center',10,true,true)
   }
   turnBtn('turn-left',-1,y0)
   const cy=y0+s+21,yaw=ui.cam.yaw??0
   c.beginPath();c.arc(x+s/2,cy,17,0,Math.PI*2);c.fillStyle='#0d1a30d0';c.fill()
   const nx=Math.sin(-yaw),ny=-Math.cos(-yaw)
   c.strokeStyle=rose;c.lineWidth=3;c.beginPath();c.moveTo(x+s/2,cy);c.lineTo(x+s/2+nx*12,cy+ny*12);c.stroke()
   c.strokeStyle=muted;c.lineWidth=2;c.beginPath();c.moveTo(x+s/2,cy);c.lineTo(x+s/2-nx*9,cy-ny*9);c.stroke()
   text('N',x+s/2+nx*12,cy+ny*12-(ny<0?7:-7),white,9,'center',12,true)
   turnBtn('turn-right',1,cy+21)
   // the weather beside the compass: temperature and what it is doing
   const wx=v.weather
   if(wx){
    const word=wx.kind==='snow'?(wx.precip>.6?'Heavy snow':'Snow'):wx.kind==='rain'?(wx.precip>.6?'Heavy rain':'Rain'):wx.wind>.72?'Windy':'Dry'
    const bw=66,bx=x-bw-6,by=cy-17
    box(bx,by,bw,34,'#0d1a30d0')
    text((wx.temp<0?'−':'')+Math.abs(Math.round(wx.temp))+'°C',bx+bw/2,by+11,white,12,'center',bw-6,true,true)
    text(word,bx+bw/2,by+25,muted,10,'center',bw-6,true)
    hit('weather',bx,by,bw,34,()=>ui.notify(Math.round(wx.temp)+'°C  ·  '+word+(wx.snow>.3?'  ·  snow on the ground':'')+(g.s.settings.liveWeather?'  ·  live':''),'#a9c7e8'))
   }
  }
  const y=H-62
  box(0,y,W,62,bg)
  button('map','MAP',5,y+7,55,49,()=>menu('map'))
  if(task){
   box(66,y+6,W-151,50,'#332c2b');box(66,y+6,3,50,gold)
   text(heading,77,y+21,gold,14,'left',W-171,true)
   text('› '+targetName,77,y+41,white,13,'left',W-171)
   hit('objective',66,y+6,W-151,50,()=>ui.track(task))
  }else button('journal','Journal',66,y+7,W-151,49,()=>menu('journal'))
  if(call){
   const left=Math.ceil(call.due-v.clock),w=Math.min(W-94,330),tone=left<=10?rose:mint
   box(6,y-52,w,45,bg);box(6,y-52,4,45,tone)
   text('CALL  '+clock(call.due)+'  ·  '+left+'m left',17,y-39,tone,13,'left',w-18,true,true)
   text(call.title,17,y-20,white,14,'left',w-18,true)
   hit('phone',6,y-52,w,45,()=>ui.phone(call.id))
  }
  if(v.zone.outdoor&&(v.rides.length||v.ride)){
   const label=(ui.touch?'':'B · ')+(v.ride?(v.ride==='boat'?'ASHORE':g.world.carried(v.ride)?'FOLD':'PARK'):ui.mount?'CANCEL':v.rides.length>1?'RIDES':'BIKE')
   button('ride',label,W-80,y-52,75,44,()=>ui.ride(),v.ride?gold:slate)
  }
  const nearby=ui.near()
  button('use',nearby?(nearby.npc||nearby.cit||nearby.temp?'TALK':'USE'):v.sitting?'STAND':v.seat?(v.seat==='bed'?'LIE DOWN':'SIT'):'E · USE',W-80,y+7,75,49,()=>ui.use(),nearby?mint:slate)
  if(nearby){
   const name=nearby.name
   const ny=call||v.zone.outdoor&&v.rides.length?y-78:y-26
   box(W-154,ny,149,25,bg);text(name,W-80,ny+12,mint,13,'center',141,true)
  }
  // optional 8-way pad for touch (Menu → Touch controls)
  if(ui.padArea){
   const {x:cx,y:cy,s}=ui.padArea
   box(cx-s/2+2,cy-s/2+2,s-4,s-4,'#0d1a30aa')
   box(cx-3,cy-3,6,6,rim)
   const on=ui.stick?.pad?[Math.sign(Math.round(ui.stick.dx*1.4)),Math.sign(Math.round(ui.stick.dy*1.4))]:null
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    if(!i&&!j)continue
    const u=cx+i*s-s/2+2,l=cy+j*s-s/2+2,lit=on&&on[0]===i&&on[1]===j
    box(u,l,s-4,s-4,lit?mint:'#0d1a30e6');box(u,l,s-4,1,lit?white:rim)
    // an arrow pointing out from the centre
    const a=Math.atan2(j,i),mx=u+(s-4)/2,my=l+(s-4)/2
    c.beginPath();c.moveTo(mx+Math.cos(a)*11,my+Math.sin(a)*11)
    c.lineTo(mx+Math.cos(a+2.4)*9,my+Math.sin(a+2.4)*9);c.lineTo(mx+Math.cos(a-2.4)*9,my+Math.sin(a-2.4)*9)
    c.fillStyle=lit?bg:mint;c.fill()
   }
  }
  if(ui.stick&&!ui.stick.pad){
   const {x,y,dx,dy}=ui.stick
   for(const [u,l,r,color] of [[x,y,40,'#08112988'],[x+dx*30,y+dy*30,16,mint]]){
    c.beginPath();c.arc(u,l,r,0,Math.PI*2);c.fillStyle=color;c.fill()
   }
  }
  toast(60)
  flash()
  return
 }
 // the result flash: a coloured frame with a tick or cross, fading over half a second
 function flash(){
  const f=ui.flash;if(!f||f.ok==null||time-f.at>.7)return
  const k=1-(time-f.at)/.7,col=f.ok?'101,240,200':'255,145,132'
  c.fillStyle=`rgba(${col},${.55*k})`;for(const [x,y,w,h] of [[0,0,W,6],[0,H-6,W,6],[0,0,6,H],[W-6,0,6,H]])c.fillRect(x,y,w,h)
  c.globalAlpha=Math.min(1,k*1.6);mark(f.ok,W-96,64,34);c.globalAlpha=1
 }
 function toast(y){
  if(ui.message&&ui.until>time){
   const w=Math.min(W-16,480)
   box((W-w)/2,y,w,32,bg);box((W-w)/2,y,4,32,ui.tone)
   text(ui.message,W/2,y+16,ui.tone,14,'center',w-14,true)
  }
 }
 const page=ui.page||a.kind,term=page==='terminal',ask=page==='ask'
 const q=ask&&!a.done&&!a.feedback?a.questions[a.i]:null
 const typing=term||q?.mode==='typed'
 const keyboard=typing&&ui.keys
 const side=keyboard&&W>H*1.5&&W>=580
 const radio=['intro','dialog','ending'].includes(page)
 const width=Math.min(W-(side?Math.min(475,W*.49):0),term?1024:750)
 const x=side?0:(W-width)/2,top=radio?Math.max(0,H-380):0
 const bottom=H-(keyboard&&!side?Math.min(222,H*.39):0)
 const live=term&&v.shift
 const shortcuts=live&&ui.pane==='case'&&!keyboard&&!ui.input
 const start=top+48+(live?44:0),end=bottom-(typing?(term&&!shortcuts?85:45):0)
 const L=x+16,B=width-32
 box(0,0,W,H,'#050a15aa');box(x,top,width,bottom-top,bg)
 box(x,top,width,46,slate);box(x,top,width,3,radio?gold:mint)
 const titles={rides:'Your vehicles',phone:'Field phone  /  '+clock(v.clock),debug:'Debug',intro:'NIGHT SHIFT   /   01',ending:'DAYBREAK',menu:'LANTERN   /   PAUSE',notes:'Field notes',sound:'Sound mixer',journal:'Field journal',map:'Lantern City',save:'Save station',reset:'Reset progress?',restore:'Replace progress?',about:'About Night Shift',help:'Field guide',terminal:'SOC   '+clock(v.clock)+'   '+(v.shift?v.shift.open+' open · '+v.focus+' focus':'Standby'),travel:'City bus',shop:'Supply desk   $'+v.money,notice:'Dispatch',dialog:a?.quest?g.reg.get('quest',a.quest)?.title:'Conversation',report:a?.title,ask:a?.title,brief:'Clock in',recovery:'Save recovery',mesh:'Lantern Mesh   $'+v.money}
 const canClose=!['intro','dialog','report','notice','recovery'].includes(page)&&!(page==='ask'&&a.done)
 text(titles[page]||page,L,top+24,radio?gold:mint,16,'left',B-(canClose?60:0),true,true)
 if(canClose)button('back',ui.touch?'BACK':'BKSP · BACK',x+width-(ui.touch?69:115),top+4,ui.touch?64:110,40,()=>ui.back())
 const model=live?g.term.model(ui.sel):null
 const incident=model?.alerts.find(al=>al.id===ui.sel)
 if(live){
  const tabs=[['queue','Queue '+v.shift.open],['case',incident?'#'+incident.id+' · '+incident.left+'m':'Alert'],['log','Terminal']]
  const tw=width/3
  tabs.forEach(([key,name],i)=>button('tab-'+key,name,x+i*tw,48,tw,42,()=>{
   if(key==='case'&&!incident){
    if(model.alerts.length)ui.command(model.alerts[0].line,true)
    else ui.notify('No active alerts')
   }else ui.consolePane(key)
  },ui.pane===key?(key==='case'&&incident?.urgent?gold:mint):slate))
 }
 const vh=end-start
 area=ui.area={top:start,end}
 c.save();c.beginPath();c.rect(x,start,width,vh);c.clip()
 let actionY=0
 let y=start+10-ui.scroll
 function para(s,color=white,size=16,mono=false){
  for(const row of wrap(s,B,size,mono)){
   if(y>start-size-9&&y<end)text(row,L,y+size*.7,color,size,'left',B,false,mono)
   y+=size+6
  }
  y+=6
 }
 const cap=s=>para(s,mint,13,true)
 const section=(s,color)=>{y+=8;box(L,y,B,2,color);y+=8;para(s,color,13,true)}
 function row(id,label,fn,active=false,accent=null){
  const lines=wrap(label,B-32,15),h=Math.max(45,lines.length*21+17)
  box(L,y,B,h,active?'#21483f':slate);box(L,y,accent?5:3,h,accent||(active?mint:rim))
  lines.forEach((l,i)=>text(l,L+13,y+18+i*21,active?mint:white,15,'left',B-28))
  hit(id,L,y,B,h,fn);y+=h+6
 }
 const next=()=>row('next','Continue  ›',()=>send('next'),true)
 function speaker(id,who){
  if(id==='tv'){
   box(L,y+16,58,42,rim);box(L+4,y+20,50,33,bg)
   for(let i=0;i<5;i++)box(L+7+9*i,y+23,8,21,[mint,gold,rose,white,'#76cbff'][i])
   box(L+7,y+46,44,3,white);box(L+26,y+58,6,5,rim);box(L+15,y+63,28,4,rim)
  }else portrait(c,who?.look||id,L+31,y+72,3.5,2,0,who?.role)
  const n=g.reg.get('npc',id)
  text(who?.name||n?.name||'Lantern City',L+67,y+30,gold,18,'left',B-70,true)
  text(who?.role||n?.role||'New analyst',L+67,y+54,muted,14,'left',B-70)
  y+=85
 }
 switch(page){
 case 'intro':
  speaker(ui.intro?'priya':'player')
  para(intro[ui.intro],white,18)
  row('begin',ui.intro?'Start walking':'Read message  ›',()=>{if(ui.intro++)ui.begin();else ui.resetView()},true)
  if(!ui.intro)row('import','Import a save',()=>ui.pick())
  break
 case 'dialog':
  speaker(a.who,a.look?a:null);para(a.lines[a.i],white,18);next();break
 case 'ending':
  speaker('priya');para(endings[v.ending],white,18);cap('SECURITY+   /   '+v.ending.toUpperCase())
  row('stay','Keep exploring',()=>menu(null),true);break
 case 'ask':
  if(a.done){
   const good=a.result.ratio>=(a.pass||0)&&a.result.ratio>=.5
   box(L,y,B,44,good?'#173d36':'#3d1f27');mark(good,L+10,y+11);text(a.result.right+' / '+a.result.total+' correct',L+44,y+22,good?mint:rose,22,'left',B-54,true);y+=54
   if(a.exam)para('Continue for your exam result.')
   else if(a.quest&&a.result.ratio<a.pass)para('Review the evidence and try again with your contact.',rose)
   next()
  }else if(a.feedback){
   const f=a.feedback
   box(L,y,B,38,f.ok?'#173d36':'#3d1f27');mark(f.ok,L+8,y+8);text(f.ok?'Correct':'Not quite',L+40,y+19,f.ok?mint:rose,20,'left',B-50,true);y+=48
   para(a.questions[a.i].prompt,muted)
   para([f.answer].flat().join('  ·  '),gold)
   if(f.why)para(f.why)
   next()
  }else{
   cap((a.exam?'EXAM':q.kind.toUpperCase())+'  '+(a.i+1)+' / '+a.questions.length+(q.obj?'    SY0-701 '+q.obj:''))
   if(q.framing)para(q.framing,muted,15)
   if(q.evidence)para(q.evidence,muted,15,true)
   para(q.prompt,white,17)
   if(q.mode==='select')cap('Select every required action.')
   if(typing)cap('Type your answer below.')
   else q.options.forEach((o,i)=>row('option'+i,(i+1)+'  '+(q.mode==='select'?(ui.selected.has(o)?'[x] ':'[ ] '):'')+o,()=>ui.choose(i),ui.selected.has(o)))
   if(q.mode==='select')row('submit','Submit '+ui.selected.size+' selected',()=>ui.answer([...ui.selected]),true)
  }
  break
 case 'notice':para(a.text);next();break
 case 'mesh':{
  para(a.name,gold,18)
  if(a.hostRep==null){para('Nobody here can host a node.',muted);break}
  if(a.node){
   cap(a.node.tier.toUpperCase()+'  /  reaches '+a.node.homes+' homes  /  since '+g.calendar(a.node.since).short+' (day '+(a.node.since+1)+')')
   para(a.node.issue?'Needs a visit: the fix below.':'Running fine.',a.node.issue?rose:mint,15)
  }else para('A ladder up to the roof. With the host’s say-so, a node here would bring the co-op’s Wi-Fi to every home nearby. Each covered home pays $'+g.reg.rule('mesh').pay+' every morning.',white,15)
  cap('Answer the set-up question to install. A miss costs nothing.')
  for(const o of a.options){
   const label=(o.op==='fix'?o.name:'$'+o.price+'  '+o.name)+'\n'+o.note+(o.why?'\n'+o.why:'')
   row('mesh-'+o.id,label,()=>ui.mesh(a.place,o.id),o.ready&&o.op==='fix',o.ready?null:rim)
  }
  const m=v.mesh
  cap('THE CO-OP  /  '+m.nodes.length+(m.nodes.length===1?' node':' nodes')+'  /  '+m.homes+' of '+m.total+' homes'+(m.last?'  /  last morning $'+m.last.pay:''))
  break
 }
 case 'report':
  for(const [name,value] of a.rows){text(name,L,y+14,muted);text(String(value),L+B,y+14,gold,16,'right',130,true,true);y+=30}
  next()
  for(const line of a.summary.log)para(clock(1320+line.t)+'   '+line.text,muted,13,true)
  break
 case 'shop':
  para('Answer correctly to buy. A missed answer costs nothing.',muted)
  for(const item of a.items){
   const need=item.needs?.filter(id=>!g.s.owned.includes(id)).map(id=>g.reg.get('item',id).name)
   row(item.id,(item.owned?'Owned':'$'+item.price)+'  '+item.name+'\n'+item.note+(need?.length?'\nRequires '+need.join(', '):''),()=>ui.buy(item.id),item.owned)
  }
  break
 case 'travel':
  para('$'+g.reg.rule('travelCost')+' fare  /  $'+v.money+' available. The bus drops you at the front door.',muted)
  const stop=calls.find(c=>c.id===ui.busCall)?.place
  for(const z of [...a.zones].sort((a,b)=>Number(b.id===stop)-Number(a.id===stop)))
   row(z.id,(z.id===stop?'CALL · ':'')+z.name+'   ~'+z.min+' min\n'+z.addr,()=>ui.board(z.id),z.id===stop||z.kind==='story')
  break
 case 'terminal':{
  if(!live&&v.cal?.off)row('start','Tonight is your night off\nRest until '+g.calendar(v.cal.day+1).name+' morning',()=>send('sleep'),true)
  else if(!live)row('start','Start the night shift at 22:00',()=>send('clockIn'),true)
  const run=line=>ui.command(line,true)
  if(!live||ui.pane==='log'){
   if(!live&&a.lines.length===1)para('Type help for commands. The queue opens at 22:00.',muted,14)
   for(const line of a.lines)para(line,line.startsWith('>')?mint:/^[·\[]/.test(line)?gold:white,14,true)
  }else if(ui.pane==='case'&&incident){
   const d=model.detail,tone=incident.urgent||incident.left<=10?rose:incident.left<=25?gold:mint
   // header: client and type, then a deadline bar that shrinks and turns red
   box(L,y,B,30,'#13233a');box(L,y,5,30,tone)
   text(d.client+'  ·  '+d.type,L+14,y+15,white,14,'left',B-110,true,true);text(incident.left+' min',L+B-10,y+15,tone,14,'right',90,true,true)
   y+=32;box(L,y,B,4,'#1b2b45');box(L,y,B*Math.max(0,Math.min(1,incident.fraction)),4,tone);y+=12
   para(d.title,gold,17)
   if(ui.reply?.id===d.id){
    const bad=ui.reply.lines.some(l=>/^Not quite/.test(l)),good=!bad&&ui.reply.lines.some(l=>/^Tagged:/.test(l))
    const h=ui.reply.lines.reduce((n,l)=>n+wrap(l,B-50,15).length,0)*21+16
    box(L,y,B,h,good?'#173d36':bad?'#3d1f27':'#1b2b45');if(good||bad)mark(good,L+8,y+8,20)
    let yy=y+18;for(const l of ui.reply.lines)for(const w of wrap(l,B-50,15)){text(w,L+38,yy,good?mint:bad?rose:white,15,'left',B-46);yy+=21}
    y+=h+8
   }
   section('EVIDENCE','#76cbff')
   for(const l of d.lines)para(l,white,14,true)
   for(const [t,l] of d.revealed)if(!ui.reply?.lines.includes(l))para(t+' · '+l,gold,14,true)
   actionY=y+ui.scroll-start
   if(d.duty){
    section(d.duty.filter(it=>it.flagged).length+' FLAGGED  /  '+d.duty.length+' RECORDS',gold)
    d.duty.forEach((it,i)=>row('flag'+i,(it.flagged?'[x] ':'[ ] ')+(i+1)+'. '+it.text,()=>run(it.line),it.flagged,it.flagged?gold:null))
    row('submit','Submit duty',()=>run(d.submit),true)
   }else{
    if(d.tools.length){section('INVESTIGATE  ·  tools cost focus','#76cbff');for(const t of d.tools)row('tool'+t.line,t.label+(t.cost?'  ·  1 focus':'  ·  free'),()=>run(t.line),false,'#76cbff')}
    if(d.tags){actionY=y+ui.scroll-start;section(d.tagKind==='practice'?'FILE UNDER  ·  which practice covers this?':'IDENTIFY  ·  what is this attack or event?',gold);d.tags.forEach((t,i)=>row('tag'+i,t.label,()=>run(t.line),false,gold))}
   }
   if(d.responses){actionY=y+ui.scroll-start;section('RESPOND  ·  choose one',mint);d.responses.forEach((r,i)=>row('resp'+i,(i+1)+'.  '+r.label,()=>run(r.line),false,mint))}
  }else{
   if(ui.receipt){
    const o=ui.receipt.outcome,bad=o?o==='bad'||o==='missed':/expired/i.test(ui.receipt.lines[0]),good=o==='fix'
    const label=good?'Resolved':o==='weak'?'Partial':o==='bad'?'Incorrect':bad?'Missed':'Result'
    const lines=wrap(ui.receipt.lines[0],B-24,15),h=44+lines.length*21
    box(L,y,B,h,good?'#173d36':bad?'#3d1f27':'#1b2b45')
    if(good||bad)mark(good,L+9,y+7)
    text('#'+ui.receipt.id+'  '+label,L+40,y+18,good?mint:bad?rose:gold,15,'left',B-50,true)
    lines.forEach((l,i)=>text(l,L+12,y+44+i*21,white,15,'left',B-24))
    y+=h+10
    if(ui.receipt.lines.length>1)row('details','Review duty in terminal',()=>ui.consolePane('log'))
   }
   if(!model.alerts.length)para('All clear. New alerts appear here.',muted)
   else{
    cap('Soonest deadline first')
    for(const al of model.alerts){
     const tag=al.tag===null?'':al.tag?'  ·  tagged':'  ·  tag missed'
     row('alert'+al.id,'['+al.id+']  '+al.client+'  ·  '+al.left+' min'+tag+(al.urgent?'  ·  URGENT':'')+'\n'+al.title,()=>run(al.line),al.id===ui.sel,al.urgent||al.left<=10?rose:al.left<=25?gold:mint)
    }
   }
   const hint=a.lines.findLast(l=>l.startsWith('· '))
   if(hint)para(hint.slice(2),muted,14)
  }
  break}
 case 'menu':
  cap(v.zone.name+'   /   '+clock(v.clock))
  row('resume','Resume',()=>menu(null),true)
  row('journal','Journal  ·  tasks & progress',()=>menu('journal'))
  row('map','Map  ·  walk to a destination',()=>menu('map'))
  row('help','How to play',()=>menu('help'))
  if(v.ending)row('ending','Replay ending',()=>menu('ending'))
  row('sound','Sound mixer  ·  '+(g.s.settings.mute?'muted':'on'),()=>menu('sound'))
  row('save','Save  /  import  /  reset',()=>menu('save'))
  row('about','About  /  updates',()=>ui.about())
  row('pad','Touch controls  ·  '+(g.s.settings.pad!=='drag'?'8-way pad':'drag to walk'),()=>{g.s.settings.pad=g.s.settings.pad!=='drag'?'drag':'dpad';ui.save()})
  {const modes=['pixel','sharp','chunky'],names={pixel:'crisp pixels',sharp:'full detail',chunky:'big pixels, fastest'},m=ui.autoLow?'chunky':g.s.settings.gfx||'pixel'
   row('gfx','Picture  ·  '+names[m]+(ui.autoLow?' (auto)':''),()=>{ui.autoLow=false;g.s.settings.gfx=modes[(modes.indexOf(m)+1)%3];ui.save()})}
  row('camera','Camera  ·  turn with '+(ui.touch?'the arrows at the right':'Z and C')+'  ·  facing '+['north','north-east','east','south-east','south','south-west','west','north-west'][ui.cam.heading],()=>ui.turn(1))
  if(ui.liveWx){const on=!!g.s.settings.liveWeather,st=ui.liveWx.status(),wx=v.weather
   const note={locating:'finding your area',asking:'checking',denied:'no location permission',unavailable:'unavailable, using the city’s own'}[st]
   row('weather','Weather  ·  '+(on?'live where you are'+(note?' ('+note+')':''):'the city’s own')+(wx?'  ·  '+Math.round(wx.temp)+'°C':'')+'\nLive weather asks your browser for an approximate location and fetches current conditions from Open-Meteo.',()=>{g.s.settings.liveWeather=!on;ui.save()})}
  if(ui.fullscreen)row('fullscreen',(ui.isFullscreen?.()?'Leave full screen':'Full screen')+(ui.touch?'':'  ·  F11'),()=>ui.fullscreen())
  if(g.s.settings.debug)row('debug','Debug  ·  jump anywhere',()=>menu('debug'))
  break
 case 'debug':{
  const d=(op,o={})=>{const r=g.do({t:'debug',op,...o});ui.notify(r?'Done':'Not available now');ui.view=g.view()}
  cap('Night '+v.night+'   /   '+clock(v.clock)+'   /   $'+v.money)
  row('dbg-call','Ring a timed job now',()=>d('call'))
  row('dbg-time','Clock to 21:50',()=>d('time',{min:21*60+50}))
  row('dbg-morning','Clock to 09:00',()=>d('time',{min:9*60}))
  row('dbg-shift',v.shift?'End the shift now':'Start the shift now',()=>d('shift',{start:!v.shift}))
  row('dbg-money','+$500',()=>d('money',{add:500}))
  row('dbg-car','Own a car',()=>d('own',{item:'car'}))
  row('dbg-trace','Mark every campaign source traced',()=>d('trace'))
  cap('JUMP TO A STORY QUEST')
  for(const id of g.reg.line('quest','main')){const q=g.reg.get('quest',id);row('dbg-'+id,id+'  '+q.title,()=>{d('jump',{quest:id});menu(null)},g.s.quests[id]?.done)}
  cap('TELEPORT')
  for(const p of g.reg.all('place').filter(p=>p.kind!=='flats'&&p.kind!=='house'||p.id==='flat-home'||p.id==='myhouse'))row('dbg-tp-'+p.id,p.name,()=>{d('teleport',{zone:p.id});menu(null)})
  break}
 case 'sound':
  row('mute',g.s.settings.mute?'Unmute audio':'Mute all audio',()=>ui.sound('mute'))
  for(const [id,name] of Object.entries({sfx:'Effects & voices',mus:'Music',amb:'Ambience'})){
   const level=g.s.settings.mix?.[id]??defaults[id]
   y+=10;cap(name+'   '+level+'%')
   button(id+'-','−',L,y,48,46,()=>ui.sound(id,-25))
   button(id+'+','+',L+B-48,y,48,46,()=>ui.sound(id,25))
   const length=(B-116)/4
   for(let i=0;i<4;i++)box(L+60+length*i,y+15,length-4,15,i*25<level?mint:rim)
   y+=52
  }
  break
 case 'notes':{
  const broadcasts=g.reg.all('program').filter(p=>g.s.notes['tv:'+p.id])
  if(broadcasts.length){
   cap('LANTERN CITY TV  /  '+broadcasts.length+' watched')
   for(const p of broadcasts){
    const card=g.reg.get('card',g.reg.cardsBy.concept[p.card])
    para(p.title,gold,17)
    para(p.show,muted,14)
    if(card)para(card.concept+' · '+card.answer)
   }
  }
  const notes=[]
  for(const z of g.reg.all('zone'))for(const e of z.ents){
   if(e.kind==='inspect'&&g.s.notes[e.id])notes.push({z,e})
  }
  cap(notes.length+' observations   /   Physical security')
  if(!notes.length)para('Inspect the reader by the lobby gate at Lantern. Finish its question to record your first observation.')
  for(const {z,e} of notes){
   const card=g.reg.get('card',g.reg.cardsBy.concept[e.card])
   para(e.name,gold,18)
   cap(z.name+'  /  '+(card?.obj||'Fieldwork'))
   para(e.note)
   if(card)para(card.concept+' · '+card.answer,muted,14)
   row('visit-'+e.id,'Return to '+e.name,()=>ui.go('use:'+e.id))
   y+=12
  }
  break
 }
 case 'rides':
  cap('Choose a ride')
  for(const mode of v.rides)row('get-'+mode,mode==='car'?'Drive car':g.world.carried(mode)?'Unfold bike':'Ride bike',()=>ui.pickup(mode))
  break
 case 'phone':{
  if(call){
   const place=g.reg.get('place',call.place),reward=g.reg.get('call',call.tpl).reward
   const left=Math.ceil(call.due-v.clock)
   speaker(null,call.who)
   cap('BY '+clock(call.due)+'  /  '+left+' min left  /  $'+reward.money+' + '+reward.rep+' rep')
   para(call.title,gold,18)
   para(call.text)
   const unit=call.unit&&g.reg.get('unit',call.unit)
   para(place.name+(unit?' · Unit '+unit.num:'')+'\n'+place.addr,muted,14)
   cap('TRAVEL ESTIMATES  /  Clock paused')
   const modes=g.travel.modes().map(mode=>g.travel.best(v.player.pos,call.place,[mode])).sort((a,b)=>a.min-b.min)
   for(const {mode,min} of modes){
    const bus=mode==='bus'
    const label=bus?'Go to bus stop · $'+g.reg.rule('travelCost'):({walk:'Walk',bike:'Bike',car:'Drive'})[mode]
    row('route-'+mode,label+'  ~'+min+' min'+(min>call.due-v.clock?' · likely late':''),()=>{
     ui.callId=call.id
     if(bus)return ui.busStop(call.id)
     ui.busCall=null
     ui.pickup(mode==='walk'?null:mode,call.id)
    },mode===modes[0].mode)
   }
   for(const other of calls)if(other!==call)row('call-'+other.id,clock(other.due)+' · '+other.title,()=>ui.phone(other.id))
  }else para('No active calls. Daytime jobs appear here.',muted)
  cap('TODAY  /  '+v.cal.name+(v.cal.off?'  /  night off':'  /  shift at 22:00'))
  if(!v.events.length)para('Nothing on in the city today.',muted,14)
  const hm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
  for(const e of v.events)row('event-'+e.key,(e.live?'ON NOW  ':String(e.from).padStart(2,'0')+':00  ')+e.name+(e.sec&&!e.done?'  ·  help needed':e.done?'  ·  helped':'')+'\n'+e.place+'  ·  until '+String(e.to).padStart(2,'0')+':00'+(e.race?'  ·  race '+hm(e.race.from)+'–'+hm(e.race.to):''),()=>ui.goEvent(e),e.live,e.past?rim:e.sec&&!e.done?gold:null)
  const m=v.mesh
  cap('LANTERN MESH  /  '+m.nodes.length+(m.nodes.length===1?' node':' nodes')+'  /  '+m.homes+' homes'+(m.last?'  /  $'+m.last.pay+' this morning':''))
  if(!m.nodes.length)para('Build a neighbourhood Wi-Fi co-op: climb the roof hatch in a café, shop or block of flats and install a node. Every home it reaches pays each morning.',muted,14)
  for(const n of m.nodes)if(n.issue)row('node-'+n.place,'!  '+n.issue+'\n'+n.name,()=>ui.goZone(n.place),false,rose)
  const past=g.s.field.calls.filter(c=>!calls.includes(c))
  if(past.length)cap('RECENT CALLS')
  for(const c of past)para(c.title+' · '+(c.state==='open'?'overdue':c.state),muted,14)
  break
 }
 case 'journal':
  row('phone','Field phone  ·  '+calls.length+' active',()=>ui.phone(call?.id),!!call)
  row('notes','Field notes  ·  '+Object.values(g.s.notes).filter(Boolean).length+' collected',()=>menu('notes'))
  cap('ACT '+(v.act+1)+'   /   '+Object.keys(g.s.seen).length+' of '+g.reg.all('card').length+' cards seen')
  for(const item of v.tracker.filter(q=>!q.field))row(item.quest,item.quest+'  '+item.title+'\n'+(item.blocked?'Retake after shift':item.do==='shift'?'Work the shift at Lantern':item.do+'  ·  '+item.where),()=>ui.track(item),item.line==='main'||item.field)
  const src=g.field.sources()
  if(src.length){cap('TRACED SOURCES')
   for(const o of src)row('src-'+o.id,g.reg.get('campaign',o.id).actor+'  ·  '+o.place+(o.seized?'  ·  seized':o.live?'  ·  live now':'')+'\n'+o.addr+(o.lock&&!v.access(o.lock)?'  ·  locked: ask Det. Alvarez':''),()=>ui.goZone(o.zone),o.live)}
  cap('CLIENT TRUST')
  for(const [id,n] of Object.entries(v.trust))para(g.reg.get('client',id).name+'   '+Math.round(n))
  cap('EXAMS')
  for(const e of [...g.s.exams].reverse())para(e.id+'  ·  '+e.score)
  break
 case 'map':{
  const city=g.reg.get('zone','city'),cols=city.map[0].length,scale=Math.max(1,Math.min(9,B/cols))
  const h=ui.cam.heading
  cap('North up  ·  Camera '+['↑ N','↗ NE','→ E','↘ SE','↓ S','↙ SW','← W','↖ NW'][h]+'  ·  Tap a number')
  for(const [i,[label,color]] of [['You',gold],['⌂ Home',white],['Bus','#76cbff'],['! Call',rose],['Park','#86bf83'],['E Event',gold],['Mesh',mint]].entries()){
   const u=L+(i%5)*B/5,yy=y+Math.floor(i/5)*20
   box(u,yy+4,9,9,color);text(label,u+14,yy+9,white,13,'left',B/5-16)
  }
  y+=46
  const mh=city.map.length*scale
  box(L,y,cols*scale,mh,'#204047')
  const colour={'=':'#2b3550','+':'#5c6c80','v':'#5c6c80',':':'#2f384c','b':'#2f384c','_':'#6b5a4c','w':'#25577b','#':'#16253b','G':'#16253b','.':'#86bf83'}
  city.map.forEach((line,j)=>{let run=null,start=0;for(let i=0;i<=line.length;i++){const k=colour[line[i]]||null;if(k!==run){if(run)box(L+start*scale,y+j*scale,(i-start)*scale,scale,run);run=k;start=i}}})
  for(const e of city.ents)if(e.kind==='travel')box(L+e.x*scale-1,y+e.y*scale-1,3,3,'#76cbff')
  // the mesh: a soft ring for each node's reach
  for(const n of v.mesh.nodes)if(n.door){
   c.beginPath();c.arc(L+(n.door.x+.5)*scale,y+(n.door.y+.5)*scale,n.range*scale,0,Math.PI*2);c.fillStyle=n.issue?'#fa776f22':'#66f6ca22';c.fill();c.strokeStyle=n.issue?'#fa776f88':'#66f6ca88';c.lineWidth=1.5;c.stroke()
   box(L+n.door.x*scale-2,y+n.door.y*scale-2,5,5,n.issue?rose:mint)
  }
  const homePlace=g.reg.get('place',v.home.place)
  // Map destinations use the current ride. Only the phone offers a transfer.
  const trip=id=>g.travel.best(v.player.pos,id,[v.ride||'walk'])
  const key=g.reg.all('place').filter(p=>p.kind==='story'||['police','dealer','library','arena','school','community','gym'].includes(p.kind))
  // Keep close markers individually selectable even at phone scale.
  const me=g.travel.street(v.player.pos),slots=[]
  for(let x=L;x<=L+B-26;x+=26)for(let row=y;row<=y+mh-26;row+=26){
   // Keep the whole camera arrow clear of every numbered button.
   if(me&&Math.abs(x+13-L-me.x*scale)<28&&Math.abs(row+13-y-me.y*scale)<28)continue
   slots.push({x,h:row})
  }
  function pin(p,label,color,fn){
   const u=L+p.city.x*scale,l=y+p.city.y*scale
   if(!slots.length)return
   const distance=a=>(a.x+13-u)**2+(a.h+13-l)**2
   const best=slots.reduce((a,b)=>distance(a)<distance(b)?a:b)
   slots.splice(slots.indexOf(best),1)
   button('pin-'+label,label,best.x,best.h,26,26,fn,color,12)
  }
  if(homePlace)pin(homePlace,'⌂',white,()=>ui.goHome())
  for(const c of calls)pin(g.reg.get('place',c.place),'!'+(calls.length>1?c.id.slice(1):''),rose,()=>ui.phone(c.id))
  key.forEach((p,i)=>pin(p,String(i+1),slate,()=>ui.goZone(p.id)))
  for(const e of v.events)if(!e.past){const at=e.at||g.reg.get('place',e.zone)?.city;if(at)pin({city:at},'E',e.live?gold:slate,()=>ui.goEvent(e))}
  for(const mode of v.rides)if(mode!==v.ride&&!g.world.carried(mode)){
   const at=g.world.vehicleAt(mode)
   if(at?.z==='city')pin({city:at},mode==='bike'?'B':'C',mint,()=>ui.pickup(mode))
  }
  if(me){
   const x=L+me.x*scale,z=y+me.y*scale,a=h*Math.PI/4
   const dx=Math.sin(a),dz=-Math.cos(a)
   for(const [width,color] of [[5,bg],[3,gold]]){
    for(let j=0;j<=11;j++){
     const u=x+j*dx-width/2,v=z+j*dz-width/2
     box(u,v,width,width,color)
     if(j>=6)for(const s of [-1,1])box(u+s*(11-j)*dz,v-s*(11-j)*dx,width,width,color)
    }
   }
   box(x-3,z-3,7,7,gold)
  }
  y+=mh+10
  for(const c of calls)row('map-'+c.id,'!  '+clock(c.due)+' · '+c.title+'\n'+g.reg.get('place',c.place).name,()=>ui.phone(c.id),true)
  for(const e of v.events)if(!e.past)row('mapev-'+e.key,'E  '+(e.live?'On now':String(e.from).padStart(2,'0')+':00')+' · '+e.name+'\n'+e.place,()=>ui.goEvent(e),e.live)
  if(homePlace)row('home','⌂  Home  ·  '+homePlace.name+'\n'+homePlace.addr+'  ·  '+(t=>t.mode+' ~'+t.min+' min')(trip(homePlace.id)),()=>ui.goHome(),true)
  for(const mode of v.rides)if(mode!==v.ride&&!g.world.carried(mode))
   row('get-'+mode,mode==='bike'?'B  ·  Get your bike':'C  ·  Get your car',()=>ui.pickup(mode))
  if(g.world.carried('bike')&&v.ride!=='bike'){
   if(v.zone.outdoor)row('get-bike','Unfold bike here',()=>ui.pickup('bike'))
   else para('Bike folded · Unfold it outside or choose a bike trip on the phone.',muted,14)
  }
  row('bus','Nearest bus stop',()=>ui.busStop())
  key.forEach((p,i)=>row('place-'+p.id,(i+1)+'  '+p.name+'\n'+p.addr+'  ·  '+(t=>t.mode+' ~'+t.min+' min')(trip(p.id)),()=>ui.goZone(p.id),p.id===g.travel.placeOf(v.zone.id)?.id))
  cap('AROUND TOWN')
  for(const p of g.reg.all('place').filter(p=>!key.includes(p)&&p.kind!=='flats'&&p.kind!=='house'))row('place-'+p.id,p.name+'  ·  '+p.kind+'\n'+p.addr,()=>ui.goZone(p.id))
  break
 }
 case 'help':
  para('Tap the gold objective to walk to your contact. The journal lists other tasks. Tap a person or station to approach and interact.')
  para('The camera looks down at 45° and turns in eighth turns: Z and C (or [ and ]), the bumpers or a flick of the right stick, or the curved arrows at the right. Up always walks away from the camera. The needle points north. Anything that hides you completely turns see-through, and turns solid again once you step clear. Pinch to zoom and twist two fingers on the world to turn. The mouse wheel, + and - zoom.')
  para('Map → Home walks you home. Your flat is on Lantern Flats floor 2; buy a house from the laptop shop and Home moves there.')
  para('Menu → Touch controls switches between dragging and an eight-way pad. Hold a direction and tap Use with a second finger. Slide into the center to stop.')
  para('The folding bike upgrade at Ridge Motors lets you carry your bike indoors. The gold objective uses a nearby or folded bike for long trips.')
  para('Your bike and car stay where you leave them: tap the ride button to walk to them and get on, tap again to park. Cars keep to roads, car parks and driveways; a tapped destination drives to the nearest kerb, parks and walks the rest.')
  para('P opens the field phone. B gets a ride or parks outdoors. On a controller, click the right stick for calls or the left stick for rides. Bus jobs still require you to confirm the fare.')
  para('Q or X follows the gold objective. Drag to walk or use WASD, arrows or the left stick. E or A interacts. M opens the map, J the journal, Esc, Backspace or Start the menu. D-pad moves focus. B goes back. Scroll with a swipe, wheel or Page Up / Down.')
  para('On a controller, hold LT, RT or both and every button and label on screen shows a face button or d-pad direction. Press it to click that thing, no stick needed. LT holds the first eight in reading order, RT the next eight, both triggers the eight after that. LB and RB page through longer lists while a trigger is held.')
  para('At the SOC console, clock in to skip to 22:00. Use ls to list alerts and open 1 to inspect alert 1. Try logs 1, trace 1 or hash 1 when available. Use tag 1, then open 1 again and respond 1 2 to send option 2.')
  para('For a duty, flag 3 1 4 toggles rows 1 and 4 on duty 3. Submit with submit 3. Type help for all commands. Shift time runs while working. At dawn, read your report.')
  para('The week has two nights off, Saturday and Sunday. On a night off the console offers rest until the next morning instead of a shift.')
  para('Every day the phone lists community events: markets, matches, quiz nights, clean-ups and more. Crowds turn up, and many have a security problem to sort out for money and reputation.')
  para('The weather changes through the day and with the season. Snow settles when it is cold and melts above freezing. Menu → Weather switches to the weather where you are (off until you turn it on; it asks for your location).')
  para('Stand by a bench, sofa or bed and press Use to sit; Use again or walking off stands you up. On a keyboard, hold Shift to ride your bike and let go to walk (the bike has to be with you).')
  para('The jetties at both ends of the river lend out rowing boats. Use the boats to take one out, and tap ASHORE (B) at a jetty or slipway to get out. The rowing club practises weekday mornings and evenings; on warm summer days there are river swim races.')
  para('Lantern Mesh is the co-op Wi-Fi. Climb a roof hatch to put up a node: answer its question to install it. Every home in range pays each morning. Nodes break now and then; fix them with another question. Better nodes need mastery of their objective.')
  para('Study at desks. Use the laptop for home gear and Procurement for security controls. Speak to your contact to retry a failed step. Exam retries require another shift.')
  break
 case 'save':
 case 'recovery':
  if(page==='recovery')para('This save could not be opened. Export a copy before replacing it.',rose)
  else para(ui.error||'Progress saves between activities and during terminal work.',muted)
  row('export','Export JSON',()=>download(ui.broken||g.save()))
  row('import','Import JSON',()=>ui.pick())
  row('reset','Reset progress',()=>menu('reset'));break
 case 'reset':
 case 'restore':{
  const reset=page==='reset'
  para(reset?'Erase the Secnet save on this device and start over?':'Replace your current progress? Legacy files transfer study history only.',gold)
  row('cancel','Cancel',()=>ui.back())
  row('confirm',reset?'Erase and restart':'Replace save',()=>ui.replace(reset?loadGame():ui.pending,reset));break
 }
 case 'about':
  cap(BUILD)
  row('repo','GitHub  ↗',()=>jump(repo))
  row('hub','Project hub  ↗',()=>jump(hub))
  row('check','Check for update',()=>{ui.status='Checking…';update().then(s=>ui.status=s,()=>ui.status='Cannot check while offline.')})
  row('reload','Reload',()=>{ui.save();location.reload()})
  row('debug-toggle','Debug tools: '+(g.s.settings.debug?'on (Menu → Debug)':'off'),()=>{g.s.settings.debug=!g.s.settings.debug;ui.save()})
  if(ui.status)para(ui.status,gold)
  cap('MERGED CHANGES')
  if(typeof ui.log==='string')para(ui.log,muted)
  else for(const p of ui.log)row(p.url,p.label+' ↗',()=>jump(p.url))
  break
 }
 c.restore()
 ui.max=Math.max(0,y+ui.scroll-end+8)
 if(ui.follow){ui.scroll=term&&(live?ui.pane!=='log':a.lines.length===1)?0:ui.max;ui.follow=false}
 ui.scroll=Math.min(ui.max,ui.scroll)
 if(ui.max>0)box(x+width-6,start+vh*ui.scroll/(ui.max+vh),4,vh*vh/(ui.max+vh),mint)
 area=null
 if(shortcuts&&incident){
  if(ui.max>0){
   const label=model.detail.duty?'Records':model.detail.tags?'Identify':'Respond'
   button('evidence','Overview',x,bottom-44,width/2,44,()=>{ui.scroll=0;ui.focus=null})
   button('actions',label+' ↓',x+width/2,bottom-44,width/2,44,()=>{
    ui.scroll=Math.min(actionY,ui.max);ui.focus=null
   },mint)
  }
 }else if(typing){
  if(term){
   const picks=ui.suggestions()
   const w=width/(picks.length||1)
   picks.forEach((s,i)=>button('suggest'+i,s,x+i*w,end,w,39,()=>ui.complete(s)))
  }
  const by=bottom-44
  button('keys',keyboard?'Hide':'Keys',x,by,54,44,()=>{ui.keys=!keyboard;ui.follow=term})
  box(x+54,by,width-119,42,'#132d39')
  text('> '+ui.input.slice(-Math.max(3,Math.floor((width-156)/9)))+'_',x+61,by+22,mint,15,'left',width-134,false,true)
  button('send','Send',x+width-65,by,65,44,()=>ui.submit(),mint)
  if(keyboard){
   const rows=ui.symbols?['1234567890','-+./:()_%=','@#&,!?$*[]',['abc','Space','Del','Enter']]:['1234567890','qwertyuiop','asdfghjkl','zxcvbnm',['#+','Space','Del','Enter']]
   const sx=side?width:0,sy=side?0:bottom,kh=(H-sy)/rows.length
   rows.forEach((line,j)=>{
    const kw=(W-sx)/line.length
    ;[...line].forEach((key,i)=>button('key'+key,key,sx+i*kw,sy+j*kh,kw,kh,()=>ui.type(key),key==='Enter'?mint:slate,16))
   })
  }
 }
 toast(start)
 flash()
}
export function attachServices(ui){
 ui.about=()=>{
  ui.open('about')
  if(!Array.isArray(ui.log)){
   ui.log='Checking GitHub…'
   changes().then(rows=>ui.log=rows,()=>ui.log='History unavailable offline.')
  }
 }
 ui.pick=()=>pickSave(g=>{ui.pending=g;ui.open('restore')},()=>ui.notify('Invalid save. Progress unchanged.',rose))
}
