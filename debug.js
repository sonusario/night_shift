// All edits target either a draft profile or the active temporary session.
// The regular save is only used as a reference for comparison.
import {theme} from './ui.js'
import {update,SHIFT} from './shift.js'
import {clients,controls} from './threats.js'

function number({ui,P,open,close},title,current,min,max,apply){
 let value='',edited=false
 open(title,(x,y,w)=>{
  const bw=(w-12)/3
  function input(k){
   if(!edited&&k==='⌫')value=String(current)
   edited=true
   if(k==='⌫')value=value.slice(0,-1)
   else if(k==='Clear')value=''
   else if(value.length<=String(max).length)value=String(+(value+k))
  }
  const valid=value!==''&&+value>=min&&+value<=max
  y=P.h(edited?value||'—':String(current),x,y,w)
  y=P.small('Enter '+min+' to '+max+'. The first digit replaces the value.',x,y,w,edited&&!valid?theme.red:theme.muted)
  ;['1','2','3','4','5','6','7','8','9','Clear','0','⌫'].forEach((k,i)=>{
   if(ui.button('digit'+i,x+i%3*(bw+6),y+50*Math.floor(i/3),bw,44,k,{align:'center',key:k==='⌫'?'Backspace':k}))input(k)
  })
  const [on,bottom]=P.btn('apply','Apply',x,y+202,w,{kind:'primary',disabled:!valid,key:ui.focus?null:'Enter'})
  if(on){apply(+value);close()}
  return bottom
 })
}

const count=(n,unit)=>n+' '+unit+(n===1?'':'s')
const resources=p=>p.rep+' rep · '+count(p.controls.length,'control')+' · '+count(p.reviews,'review')
export function editProgress(env,p,shift=null,draft=null){
 const {ui,P,open,close,normal}=env
 open('Edit progress',(x,y,w)=>{
  const button=(id,label,fn,opts={})=>{
   const [on,bottom]=P.btn(id,label,x,y,w,opts);y=bottom
   if(on)fn()
  }
  const field=(id,label,n,max,set)=>button(id,label+' · '+n,()=>number(env,label,n,0,max,set))
  y=P.small('Your saved game (read only)',x,y,w,theme.gold)
  y=P.p('Night '+normal.night+' · '+resources(normal),x,y,w)
  y=P.small('This debug session (temporary)',x,y,w,theme.mint)
  y=P.p('Night '+p.night+' · '+resources(p),x,y,w)
  if(draft){
   y=P.small('Choose a starting profile. My save copies your data. Other presets start fresh and keep the night and case.',x,y,w)
   const bw=(w-8)/2
   ;['My save','Fresh','100 rep','All controls'].forEach((label,i)=>{
    if(ui.button('preset'+i,x+i%2*(bw+8),y+Math.floor(i/2)*48,bw,42,label,{size:13,align:'center'})){
     const base=i===0?structuredClone(normal):env.fresh()
     if(i===2)base.rep=100
     if(i===3)base.controls=controls.map(c=>c.id)
     Object.assign(p,base,{night:p.night,followUp:base.followUp?.story===draft.story?base.followUp:null})
    }
   })
   y+=100
  }else y=P.small('Change night and case in Change scenario. Edits affect only this test run.',x,y,w)
  field('rep','Reputation',p.rep,999999,n=>p.rep=n)
  if(shift)field('focus','Focus now',Math.floor(shift.focus),12,n=>shift.focus=n)
  else field('bonus','Extra focus at shift start',p.focusBonus,6,n=>p.focusBonus=n)
  button('trust','Client trust'+(shift?' and integrity':''),()=>{
   open('Client status',(x,y,w)=>{
    for(const [i,c] of clients.entries()){
     const trust=Math.max(0,Math.min(100,p.trust[i]+(shift?.trust[i]||0)))
     y=P.small(c.name+' · saved trust '+normal.trust[i]+'%',x,y+4,w)
     const [on,end]=P.btn('trust'+i,c.short+' trust · '+trust+'%',x,y,w)
     if(on)number(env,c.short+' trust',trust,0,100,n=>{
      if(shift)shift.trust[i]=n-p.trust[i]
      else p.trust[i]=n
     })
     y=end
     if(shift){
      const [edit,bottom]=P.btn('integrity'+i,c.short+' integrity · '+shift.integrity[i]+'%',x,y,w)
      if(edit)number(env,c.short+' integrity',shift.integrity[i],0,100,n=>shift.integrity[i]=n)
      y=bottom
     }
    }
    return y
   })
  })
  const owned=id=>p.controls.includes(id)
  const change=ids=>{p.controls=ids;if(shift)shift.owned=new Set(ids)}
  y=P.small('Deployed controls · changes apply to future events',x,y+8,w)
  button('allControls',p.controls.length===controls.length?'Remove all controls':'Deploy all controls',()=>change(p.controls.length===controls.length?[]:controls.map(c=>c.id)))
  for(const c of controls)button('ctrl'+c.id,(owned(c.id)?'✓ ':'+ ')+c.name,
   ()=>change(owned(c.id)?p.controls.filter(k=>k!==c.id):[...p.controls,c.id]),{selected:owned(c.id)})
  button('done','Done',close,{kind:'primary'})
  return y
 })
}

export function debugSetup(env,config,launch){
 const {ui,P,open,close,scenes}=env
 const next=structuredClone(config)
 const sceneName=i=>i==null?'Free shift · no case':scenes[i].id+' · '+scenes[i].title
 function picker(){
  let page=next.story==null?0:Math.floor(next.story/20)
  const panel=open('Choose a scenario',(x,y,w)=>{
   const bw=(w-12)/3
   ;['S01–20','S21–40','Tickets'].forEach((label,i)=>{
    if(ui.button('group'+i,x+i*(bw+6),y,bw,44,label,{size:13,align:'center',selected:i===page})){
     page=i;ui.resetScroll(panel.id)
    }
   })
   y+=54
   y=P.small(page===2?'Tickets rotate after the 40 story cases.':'Story cases · S03 includes a site visit and workstation.',x,y,w)
   const choice=i=>{
    const [on,bottom]=P.btn('scene'+i,sceneName(i),x,y,w,{selected:next.story===i})
    if(on){
     if(i!==next.story){next.story=i;next.profile.followUp=null;next.variant=0}
     close()
    }
    y=bottom
   }
   choice(null)
   for(let i=20*page;i<Math.min(scenes.length,20*(page+1));i++)choice(i)
   return y
  })
 }
 open('Debug mode',(x,y,w)=>{
  const button=(id,label,action,opts={})=>{
   const [on,bottom]=P.btn(id,label,x,y,w,opts)
   y=bottom
   if(on)action()
  }
  const p=next.profile,usb=next.story===2
  y=P.small('A temporary session. Your save is not touched.',x,y,w,theme.mint)
  y=P.small('Time starts paused. Exit discards your edits.',x,y,w,theme.soft)
  button('choose',sceneName(next.story),picker,{selected:true,sub:'Choose a story case, ticket or free shift'})
  y=P.small(usb?'Collect evidence in the lot or skip to the lab.':next.story==null?'Practice the live queue without a featured case.':(next.story>=40?'Ticket':'Story case')+' · review the evidence and choose actions at the console.',x,y,w)
  if(!usb)y=P.small('Choose S03 for the parking lot and workstation.',x,y,w,theme.mint)
  const bw=(w-8)/2
  if(ui.button('night',x,y,bw,44,'Night '+p.night,{size:14}))number(env,'Set night',p.night,1,99999,n=>p.night=n)
  if(ui.button('seed',x+bw+8,y,bw,44,'Seed '+next.seed,{size:13}))number(env,'Set seed',next.seed,1,4294967295,n=>next.seed=n)
  y=P.small('Night sets difficulty. Seed repeats events and evidence.',x,y+52,w)
  button('edit','Edit progress',()=>editProgress(env,p,null,next),{sub:resources(p)})
  if(usb){
   const variants=['From seed','Broken seal','Malicious drive','Harmless drive']
   button('variant','Evidence · '+variants[next.variant],()=>open('S03 evidence',(x,y,w)=>{
    y=P.p('Change the deciding facts while keeping the same label and file names.',x,y,w)
    variants.forEach((label,i)=>{
     const [on,end]=P.btn('variant'+i,label,x,y,w,{selected:i===next.variant})
     if(on){next.variant=i;close()}
     y=end
    })
    return y
   }))
  }
  if(next.story!=null){
   button('retry',p.followUp?'Follow-up · on':'Follow-up · off',()=>{
    p.followUp=p.followUp?null:{story:next.story,night:Math.max(1,p.night-1),missed:true,picked:[]}
   },{selected:!!p.followUp})
  }
  y=P.small('Start at',x,y+2,w,theme.mint)
  if(next.story!=null)button('direct','Open featured case',()=>launch(next,'case'),{kind:'primary'})
  const paired=bw>=160
  if(ui.button('begin',x,y,paired?bw:w,44,'Start paused shift',{size:14,kind:next.story==null?'primary':''}))launch(next,'shift')
  if(!paired)y+=52
  if(ui.button('office',paired?x+bw+8:x,y,paired?bw:w,44,'Open debug office',{size:14}))launch(next,'office')
  y+=52
  if(usb){
   button('lot','Visit parking lot',()=>launch(next,'site'))
   button('lab','Open S03 workstation',()=>launch(next,'desk'),{sub:'Handoff and evidence bag supplied'})
  }
  return y
 })
}
// Real time, single steps and jumps use the same fixed clock. A jump
// processes every intervening deadline, including the one at dawn.
export function advanceDebug(sh,seconds){
 const until=Math.min(SHIFT,sh.t+seconds)
 while(!sh.done&&sh.t<until)update(sh,Math.min(.25,until-sh.t))
}
