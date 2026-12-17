// Canvas panels for consent, optional feedback and local review.
// Trials share gameplay with the campaign but never edit its profile.
import {caseId,stats} from './playtest.js'
import {theme} from './ui.js'

const name=run=>'Night '+run.night+' · '+caseId(run.story)
const status=run=>run.end==null?'Partial log':run.early?'Ended early':'Complete'
const date=run=>new Date(run.start).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})

export function playtests(env,launch){
 const {log,P,open,close,download}=env
 open('Playtests',(x,y,w)=>{
  const button=(id,title,fn,opts={})=>{
   const [on,end]=P.btn(id,title,x,y,w,opts);y=end
   if(on)fn()
  }
  if(launch){
   y=P.small('One shift. Your save is not touched.',x,y,w,theme.mint)
   y=P.p('Play on a temporary profile. Starting a test records actions, timing, screen size and input type on this device. Your game returns after the report.',x,y,w)
   button('trialFirst','Try night 1',()=>launch(0),{sub:'Intro, briefing and first shift',kind:'primary'})
   button('trialCase','Try S03',()=>launch(2),{sub:'Night 3 · The USB in the Parking Lot'})
  }else y=P.p('Return to the office between shifts to start a temporary playtest.',x,y,w)
  y=P.small('Your regular game',x,y+8,w,theme.mint)
  button('playlog','Playtest log: '+(log.on?'on':'off'),()=>log.set(!log.on),{selected:log.on})
  y=P.small('Record the same details during normal play. Debug sessions are always excluded. Nothing is sent automatically.',x,y,w)
  if(!log.saved)y=P.small('Storage unavailable. Export before closing the game.',x,y,w,theme.amber)
  if(log.count){
   y=P.small('Results on this device · '+log.count+' events',x,y+6,w,theme.mint)
   button('runs','Review shifts',()=>history(env))
   button('playexp','Export playtest log',()=>download(log.json(),'night-shift-playtest.json'))
   button('playclr','Clear playtest log',()=>{
    open('Clear playtest log?',(X,Y,W)=>{
     Y=P.p('Erase local playtest results and feedback? Your game and exported files will stay intact.',X,Y,W)
     const [cancel,end]=P.btn('keepLog','Keep results',X,Y,W,{kind:'primary'})
     if(cancel)close()
     const [erase,bottom]=P.btn('eraseLog','Erase results',X,end,W,{kind:'danger'})
     if(erase){log.clear();close()}
     return bottom
    })
   },{kind:'quiet'})
  }
  return y
 })
}

function history(env){
 const {log,P,open}=env
 const runs=log.runs().reverse()
 open('Recorded shifts',(x,y,w)=>{
  if(!runs.length)return P.p('No shifts recorded yet. Clock in with the log on to see results here.',x,y,w)
  for(const [i,run] of runs.entries()){
   const [on,end]=P.btn('run'+i,name(run)+(run.trial?' · Playtest':''),x,y,w,{sub:date(run)+' · '+status(run)})
   if(on)review(env,run)
   y=end
  }
  return y
 })
}

export function review(env,run){
 const {log,P,ui,open,download}=env
 const {answered,expired,unfinished,median}=stats(run)
 let page=0
 const m=open('Playtest results',(x,y,w)=>{
  y=P.small([status(run),run.layout,run.build].filter(Boolean).join('   ·   '),x,y,w,theme.mint)
  y=P.h(name(run)+(run.trial?' · Playtest':''),x,y,w)
  if(!log.saved)y=P.small('Storage unavailable. Export before closing the game.',x,y,w,theme.amber)
  const bw=(w-12)/3
  for(const [i,[value,label,color]] of [[answered,'Answered',theme.mint],[expired,'Expired',theme.amber],[median==null?'—':median+'s','Median',theme.text]].entries()){
   const left=x+i*(bw+6)
   ui.rect(left,y,bw,64,theme.raised)
   ui.text(String(value),left,y+6,bw,{align:'center',weight:700,size:bw<100?16:19,color})
   ui.text(label,left,y+36,bw,{align:'center',size:12,color:theme.soft})
  }
  y=P.small('Median time viewing answered items, excluding menus and time spent elsewhere.',x,y+74,w)
  if(unfinished)y=P.small(unfinished+' left in the queue at early exit.',x,y,w,theme.amber)
  if(run.feedback)for(const [k,v] of Object.entries(run.feedback))y=P.small(k+' · '+v,x,y,w,theme.gold)
  ;['Items','Case','Inputs'].forEach((tab,i)=>{
   if(ui.button('results'+i,x+i*(bw+6),y,bw,42,tab,{size:14,align:'center',selected:i===page})){
    page=i;ui.resetScroll(m.id)
   }
  })
  y+=56
  if(page===0){
   if(!run.items.length)y=P.p('No items resolved yet.',x,y,w)
   for(const item of run.items){
    const color={right:theme.mint,wrong:theme.red,partial:theme.amber}[item.outcome]||theme.muted
    y=ui.text(item.title||'Item '+item.id,x,y,w,{size:14,weight:600,color:theme.text})+4
    y=P.small(item.outcome+'   ·   '+(item.viewed!=null?item.viewed+' s viewed':run.build?'unopened':'time unavailable'),x,y,w,color)
    ui.rect(x,y,w,1,theme.edge,0);y+=10
   }
  }else{
   const rows=page===1?run.steps:run.inputs
   y=P.small(rows.length?'Seconds since clock-in, excluding menus.':page===1?'No case steps recorded.':'No input changes recorded.',x,y,w)
   for(const row of rows){
    ui.text(row.at+'s',x,y,70,{size:13,color:theme.gold})
    y=ui.text(row.step||row.device,x+74,y,w-74,{size:14,color:theme.text})+9
   }
  }
  const [on,end]=P.btn('exportResults','Export playtest log',x,y+4,w)
  if(on)download(log.json(),'night-shift-playtest.json')
  return end
 })
}

export function feedback(env,finish){
 const {P,ui,open,close,log}=env
 const answers={}
 const questions=[
  ['Reading time','Enough time to read the alerts?',['Yes','Barely','No','Unsure']],
  ['Stuck','Where did you get stuck?',['Nowhere','Controls','Queue','Travel','Evidence','Decision']],
  ['Play again','What would bring you back?',['Cases','Story','Learning','Challenge','Other','Nothing']]
 ]
 open('How was the shift?',(x,y,w)=>{
  y=P.small('Optional. Select any answers to keep with this test on this device. Closing skips feedback.',x,y,w)
  const cols=w>=450?3:2,bw=(w-(cols-1)*6)/cols
  questions.forEach(([key,question,options],i)=>{
   y=P.p(question,x,y+6,w,{weight:600,color:theme.text})
   options.forEach((opt,j)=>{
    const selected=answers[key]===opt
    if(ui.button('answer'+i+j,x+j%cols*(bw+6),y+Math.floor(j/cols)*48,bw,42,opt,{size:14,align:'center',selected})){
     if(selected)delete answers[key];else answers[key]=opt
    }
   })
   y+=Math.ceil(options.length/cols)*48
  })
  const [save,end]=P.btn('sendFeedback','Save feedback',x,y+8,w,{kind:'primary',disabled:!Object.keys(answers).length})
  if(save){log.feedback(answers);close()}
  const [skip,bottom]=P.btn('skipFeedback','Skip feedback',x,end,w)
  if(skip)close()
  return bottom
 },{onClose:finish})
}
