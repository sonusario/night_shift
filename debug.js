// Developer tools use the same canvas controls as the game. Configuration
// stays local until launch so backing out can't disturb an active shift.
import {theme} from './ui.js'
import {update,SHIFT} from './shift.js'

export function debugSetup({ui,P,open,close,scenes,config,launch}){
 const next={...config}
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
   const choice=i=>{
    const [on,bottom]=P.btn('scene'+i,sceneName(i),x,y,w,{selected:next.story===i})
    if(on){next.story=i;close()}
    y=bottom
   }
   choice(null)
   for(let i=20*page;i<Math.min(scenes.length,20*(page+1));i++)choice(i)
   return y
  })
 }
 function number(field,title,max){
  let value='',edited=false
  open(title,(x,y,w)=>{
   const bw=(w-12)/3
   const input=k=>{
    if(!edited&&k==='⌫')value=String(next[field])
    edited=true
    if(k==='⌫')value=value.slice(0,-1)
    else if(k==='Clear')value=''
    else if(+(value+k)<=max)value=String(+(value+k))
   }
   y=P.h(edited?value||'—':String(next[field]),x,y,w)
   y=P.small('Enter a number from 1 to '+max+'.',x,y,w)
   ;['1','2','3','4','5','6','7','8','9','Clear','0','⌫'].forEach((k,i)=>{
    if(ui.button('digit'+i,x+i%3*(bw+6),y+50*Math.floor(i/3),bw,44,k,{align:'center',key:k==='⌫'?'Backspace':k}))input(k)
   })
   const [on,bottom]=P.btn('apply','Apply',x,y+202,w,{kind:'primary',disabled:!+value,key:ui.focus?null:'Enter'})
   if(on){next[field]=+value;close()}
   return bottom
  })
 }
 open('Debug mode',(x,y,w)=>{
  y=P.small('DEVELOPER TOOLS   /   TEMPORARY SESSION',x,y,w,theme.mint)
  y=P.p('Your game stays on hold. Debug runs start fresh and never overwrite your save.',x,y,w)
  const button=(id,label,action,opts={})=>{
   const [on,bottom]=P.btn(id,label,x,y,w,opts)
   y=bottom
   if(on)action()
  }
  y=P.small('Scenario',x,y+4,w)
  button('choose',sceneName(next.story),picker,{selected:true})
  button('night','Night '+next.night,()=>number('night','Set night',99999))
  button('seed','Seed '+next.seed,()=>number('seed','Set seed',4294967295))
  y=P.small('Starting resources',x,y+4,w)
  const names=['Standard','100 rep','All controls'],bw=(w-12)/3
  names.forEach((label,i)=>{
   if(ui.button('preset'+i,x+i*(bw+6),y,bw,48,label,{size:13,align:'center',selected:next.preset===i}))next.preset=i
  })
  y=P.small('Use DEBUG to step the clock, replay a run or exit.',x,y+62,w,theme.soft)
  button('begin','Start paused shift',()=>launch(next,true),{kind:'primary',align:'center'})
  button('office','Open debug office',()=>launch(next,false),{align:'center'})
  return y
 })
}

// Real time, single steps and jumps use the same fixed clock. A jump
// processes every intervening deadline, including the one at dawn.
export function advanceDebug(sh,seconds){
 const until=Math.min(SHIFT,sh.t+seconds)
 while(!sh.done&&sh.t<until)update(sh,Math.min(.25,until-sh.t))
}
