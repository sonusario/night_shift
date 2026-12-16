import {exteriorFor} from './navigation.js'
import {play,volume} from './sound.js'
import {layouts,decisions} from './labs.js'
import {cases} from './cases.js'
import {walk,setWorld,reset,step,closest,hosts,roomName} from './world.js'
import {playIntro} from './intro.js'
import {about,BUILD} from './about.js'
import {validSave,domainPool,fullExam,shuffle,schedule,mastery,check,pick,day,typedMatch,distractors} from './model.js'
const $=s=>document.querySelector(s), modal=$('dialog'), body=$('article')
const data=await fetch('./content.json').then(r=>r.json()),{cards,scenes,acts,objectives}=data
const ids=cards.map((_,i)=>i),clients=['Lantern','Harbor','Copperline','Brightwater','Paperkite','Ridgeway'],sites=['Lantern Security','Harbor Street Clinic','Copperline Credit Union','Brightwater Municipal Water','Paperkite','Ridgeway County Records']
const paths={moon:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11',sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6 M22 9l-6 6',gear:'M10 2h4l1 3 3 1 3-1 2 4-3 3 2 4-3 3-4-1-1 4h-4l-1-4-4 1-3-3 2-4-3-3 2-4 4 1 2-1z M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17 M15 5v17',ticket:'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4z M15 6v2m0 3v2m0 3v2',review:'M4 6h15v14H4z M8 2h14v14 M8 11h7m-7 4h4',chart:'M3 20V10h4v10z M10 20V4h4v16z M17 20v-7h4v7z',exam:'M6 4h12v17H4V4h2 M8 2h7v4H8z M8 13l3 3 5-6',pc:'M2 4h20v13H2z M12 17v4 M7 21h10 M6 8l3 3-3 3m6-1h5',pin:'M19 10q0 5-7 12-7-7-7-12a7 7 0 1 1 14 0 M14 10a2 2 0 1 1-4 0a2 2 0 1 1 4 0',arrow:'M4 12h16m-7-7 7 7-7 7',close:'M6 6l12 12M6 18 18 6',expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',chat:'M3 3h18v14H9l-6 4z M7 10h1m4 0h1m4 0h1',info:'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20 M12 11v6 M12 7.5v.5',flag:'M5 22V3h14l-3 5 3 5H5'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const pad=n=>String(n).padStart(2,'0'), pct=n=>Math.round(n)+'%',mean=a=>a.reduce((x,y)=>x+y,0)/(a.length||1)
const key='lantern.v1'
let state=JSON.parse(localStorage.getItem(key)||'null')||{v:1,story:0,seen:{},trust:clients.map(()=>70),log:[],sound:true,quiet:matchMedia('(prefers-reduced-motion: reduce)').matches,cal:[0,0],exams:[],reviews:0}
let s=state,run=s.run,installPrompt,exam=s.exam
function save(){s.run=run;s.exam=exam;localStorage.setItem(key,JSON.stringify(s))}
const cue=name=>play(name,s.sound,s.volume??55)
document.addEventListener('click',event=>{
 const b=event.target.closest('button')
 if(!b||b.id==='audio'||b.textContent.startsWith('Sound effects'))return
 cue(b.matches('nav button,#stations button,#mission button')?'open':'tap')
})
const due=()=>ids.filter(i=>s.seen[i]?.due<=Date.now()).sort((a,b)=>s.seen[a].due-s.seen[b].due)
function close(){modal.close();draw()}
function show(title,html){$('#bar').innerHTML=icon('pc')+esc(title)+'<span class="space"></span><button class="flat" aria-label="Close">'+icon('close')+'</button>';$('#bar button').onclick=close;body.innerHTML=html;if(!modal.open)modal.showModal();modal.scrollTop=0}
function btn(label,fn,style='',target=body){const b=document.createElement('button');b.innerHTML=label;b.className=style;b.onclick=fn;target.append(b);return b}
const primary=(label,fn)=>btn(label+icon('arrow'),fn,'primary')
const bar=n=>'<div class="stripe"><i style="width:'+pct(n)+'"></i></div>'
function start(i){
 const a=scenes[i],site=clients.indexOf(a.site)
 run={i,site:site<0?1+Math.floor(Math.random()*5):site,stage:0,list:pick(data,i,s.seen),pos:0,err:0,hint:false,time:0,choice:null}
 reset();save();close()
}
const scene=()=>scenes[run.i]
const exterior=()=>exteriorFor(scene().id,run.stage)
const usbCase=()=>scene().id==='S03'
// Keep the lab result out of the briefing, terminal and records until it exists.
function task({i,stage,labDone}=run){
 const base=cases[i]
 if(scenes[i].id!=='S03'||labDone||stage>2)return base
 const current=[...base]
 current[1]=stage<2
  ?'Walt spotted a USB drive by the curb outside Copperline. Document the find and check a copy in the lab.'
  :'Walt sealed the drive as USB-07. A read-only copy is ready in the isolated lab.'
 return current
}
// Priya runs the shift from Lantern. At a client site the client's own host meets you.
function contact(){
 if(!run.i||exteriorFor(scene().id,0))return 'Walt Brennan'
 if([24,25,26].includes(run.i))return 'Inés Vargas'
 if([29,31,39].includes(run.i))return 'Marcus Hale'
 if(run.i===28)return 'Jules Okafor'
 return hosts[run.site]||'Priya Raman'
}
const target=()=>run.stage
function labels(){
 if(!run.i)return ['Meet Walt at reception','Collect your access badge','Set up your account','Sign the acceptable use policy','Finish the office tour']
 if(usbCase())return ['Meet Walt in the parking lot','Inspect the USB drive','Open the isolated lab inside','Complete field checks','Send the handoff']
 return ['Meet '+contact().split(' ')[0], 'Inspect the case file','Open '+task()[0], 'Complete field checks','Send the handoff']
}
function fieldNote(){
 if(run.stage===0){
   if(!run.i)return '“Walt’s at the front desk. He’ll get you cleared for the floor.”'
   if(exterior())return usbCase()?'“Meet Walt in the parking lot.”':'“Meet Walt at the loading dock.”'
   if(run.site)return '“'+contact().split(' ')[0]+' will meet you at the front desk. The case file is ready.”'
   return '“Follow the gold label to meet your contact. The case file is ready.”'
 }
 if(run.stage===1){
   if(usbCase())return 'Look beside the orange cone. Log the drive and Walt will take it inside.'
   if(exterior())return 'Check the clipboard on the pallet by the dock.'
   return 'Open the yellow folder at the marked cabinet.'
 }
 if(run.stage===2)return task()[2]
 if(run.stage===3)return (run.pos-1)+' of '+(run.list.length-1)+' checks complete.'
 return 'Choose a handoff and clock out.'
}
function draw(){
 const a=scene(),n=run.stage,t=task(),first=!run.i,m=1320+run.time,labelsNow=labels()
 $('#audio').setAttribute('aria-pressed',s.sound);$('#audio').innerHTML=icon(s.sound?'sound':'mute');$('#prefs').innerHTML=icon('gear')
 $('#clock').innerHTML=icon('moon')+pad(Math.floor(m/60)%24)+':'+pad(m%60)
 $('#line').innerHTML='<small>Shift '+pad(s.log.length+1)+'</small><strong>'+(run.i<40?'Act '+(a.act+1)+' · '+acts[a.act]:'Side ticket · '+a.id)+'</strong><span class="space"></span><small class="extra">'+['Analyst I','Analyst II','Senior Analyst','Lead Analyst','Shift Lead'][Math.min(4,[6,15,24,33].filter(x=>s.story>=x).length)]+'</small>'
 const outside=exterior()
 const place=outside||roomName(run.site)
 $('#where').innerHTML=icon('pin')+sites[run.site]+' · '+place
 $('#world').setAttribute('aria-label',place+'. Tap to walk or use the labeled actions.')
 $('#keys').innerHTML='<span class="desktop"><kbd>W A S D</kbd> &nbsp; Move</span><span class="desktop"><kbd>E</kbd> &nbsp; Interact</span><span class="desktop hide">Click to walk</span><span class="mobile">Tap to move or interact</span><span class="space"></span><button aria-label="Expand game">'+icon('expand')+'</button>'
 $('#keys button').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(settings)
 let intro=first?'Welcome to Lantern Security. Get your badge and set up your workstation before your first shift.':t[1]
 $('#mission').innerHTML='<div class="brief"><small class="gold">'+icon('flag').replace('<svg','<svg style="width:15px;height:15px;vertical-align:middle"')+' '+(run.i<40?'Story mission':'Ticket')+' &nbsp; / &nbsp; '+a.id+'</small><h2>'+a.title+'</h2><p>'+intro+'</p></div><div class="row"><small>Objectives</small><span class="space"></span><small>'+n+' / 5</small></div><div class="tasks">'+labelsNow.map((v,i)=>'<div class="task '+(i<n?'checked':i===n?'active':'')+'"><span class="dot">'+(i<n?'✓':'')+'</span>'+v+'</div>').join('')+'</div><div class="space"></div><div class="note"><small class="mint">'+(n===0?'Shift lead · Priya':'Field notes')+'</small><p>'+fieldNote()+'</p></div>'
 const name=contact().split(' ')[0]
 const actions=['Talk to '+name,usbCase()?'Inspect USB':'Inspect file',usbCase()?'Open lab':'Use workstation','Continue checks','Clock out']
 const pins=['Talk · '+name,first?'Badge':'Case file','Use PC','Field checks','Handoff']
 if(usbCase()){pins[1]=actions[1];pins[2]=actions[2]}
 btn(icon(['chat','review','pc','review','ticket'][n])+actions[n]+icon('arrow'),()=>window.interact(n),'primary',$('#mission'))
 $('nav').innerHTML=''
 ;[['map','Campaign',campaign],['ticket','Tickets',tickets],['pc','LanternOS',desktop],['review','Reviews',reviews],['chart','Mastery',map],['exam','Practice',practice]].forEach(([k,l,f])=>btn(icon(k)+l+(k==='review'?'<span class="count">'+due().length+'</span>':''),f,'',$('nav')))
 setWorld(run.site,target(),s.quiet,contact(),outside,pins[n])
}
function advance(){run.stage++;run.time+=8;save();close()}
window.interact=i=>{if(modal.open)return;let active=run;walk(i,()=>{if(modal.open||run!==active)return
 if(i===1&&exterior()&&run.stage===0){
   show(exterior(),'<h2>'+(usbCase()?'USB drive':'Clipboard')+'</h2><p>Check in with Walt before recording evidence.</p>')
   primary('Talk to Walt',()=>{close();window.interact(0)})
   return
 }
 if(i===target())[dialogue,inspect,workstation,checks,handoff][i]()
 else [()=>show('Contact','<h2>'+contact()+'</h2><p>Follow the gold label to continue your assignment.</p>'),locker,desktop,map,reviews][i]()
})}
document.onkeydown=e=>{if(modal.open||e.ctrlKey||e.metaKey||e.altKey)return
 let k=e.key.toLowerCase(),v={w:[0,-1],s:[0,1],a:[-1,0],d:[1,0],arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0]}[k]
 if(v){e.preventDefault();step(...v)}
 if(k==='e')window.interact(closest())}
function effect(){
 const prev={15:12,16:12,17:12,21:12,30:23,33:8,34:8,36:9,37:8,38:33}[run.i]
 const log=s.log.find(l=>l.i===prev)
 if(!log)return ''
 return log.choice===0?'Your earlier work on “'+scenes[prev].title+'” was verified. The team has a clean handoff.':'The deferred check from “'+scenes[prev].title+'” is still open. Allow another 15 minutes for verification.'
}
function dialogue(){
 show((exterior()||'Reception')+' · '+sites[run.site],'<small class="mint">'+contact()+'</small><h2>'+scene().title+'</h2><p>'+(run.i===0?'“Welcome aboard. Before I issue a badge, I need to match your ID with the new hire record. What would you like to check?”':usbCase()?'“I found a drive by the curb. I put a cone next to it. Can you log the find while I get an evidence bag?”':'“'+task()[1]+'”')+'</p><p class="gold">'+effect()+'</p>')
 btn(run.i===0?'Who gets access to this floor?':'What should I look for?',()=>{show(contact(),'<p>'+(run.i===0?'“Only cleared staff. Visitors need a sponsor and an escort. A badge identifies you, but your assigned role determines what you can access.”':usbCase()?'“Look for the gold drive by the parking sign on the right. Read the label and leave the drive where it is.”':task()[2])+'</p>');primary('Accept assignment',accept)})
 primary(run.i===0?'Present staff ID':'Accept assignment',accept)
 function accept(){if(effect().includes('deferred'))run.time+=15;advance()}
}
function inspect(){
 const title=usbCase()?'USB drive · Q3 Salaries':!run.i?'New hire record':task()[0]
 const evidence=usbCase()?'Gold USB drive marked “Q3 Salaries” · Curb beside the parking sign · Found by Walt Brennan':task()[1]
 const instruction=usbCase()?'Log the location and hand custody to Walt. The team will examine a copy in the isolated lab inside the branch.':task()[2]
 show('Inspect · '+scene().id,'<small class="mint">'+sites[run.site]+' / Evidence</small><h2>'+title+'</h2><div class="panel">'+evidence+'</div><p>'+instruction+'</p>')
 primary(!run.i?'Verify identity':usbCase()?'Log USB-07':'Record evidence',()=>card(run.list[0],()=>{run.pos=1;advance()}))
}
function checks(){
 if(run.pos<run.list.length)return card(run.list[run.pos],()=>{run.pos++;save();checks()},run.pos+' / '+(run.list.length-1))
 if(!run.i){show('Lantern · Acceptable use','<h2>Acceptable use policy</h2><p>Use assigned accounts only for authorized work. Protect client records, lock unattended devices and report suspected incidents to the shift lead.</p><small>In-game acknowledgement only</small>');primary('Sign as Analyst I',advance)}else advance()
}
function handoff(){
 const dec=decisions[run.i]
 if(dec){
 show('Decision / '+scene().id,'<h2>'+dec[0]+'</h2><p>'+task()[5]+'</p>')
 for(let j of shuffle([0,1]))btn(dec[j+1],()=>report(j))
 return
 }
 show('Handoff · '+scene().id,'<h2>'+(!run.i?'Your tour is complete':'Shift handoff')+'</h2><p>'+(!run.i?'Reception handles badges. Your desk opens LanternOS. Use the whiteboard for mastery and the left workstation for reviews.':'The change is staged. Priya needs a final disposition.')+'</p><div class="note" style="display:block">'+task()[5]+'</div><p>How should the team close this case?</p>')
 btn('Verify and document now · 15 min',()=>report(0));btn('Defer verification to the next shift · 0 min',()=>report(1))
}
function report(choice){
 cue('finish')
 let delta=(choice?-2:4)-Math.min(3,run.err),j=run.site
 s.trust[j]=Math.max(0,Math.min(100,s.trust[j]+delta))
 run.time+=choice?0:15
 s.log.push({i:run.i,j,choice,delta,minutes:run.time,errors:run.err})
 if(run.i===s.story&&s.story<40)s.story++
 let runForReport=run.i;let next=s.story;let last=run.i===39,sc=scene(),num=run.list.length,duration=run.time
 if(s.parked){run=s.parked;delete s.parked;reset();save();close()}else start(next<40?next:freeIndex())
 show('Shift report · '+sc.id,'<small class="mint">'+sites[j]+'</small><h2>'+sc.title+' complete</h2><div class="panel"><b>'+num+' field checks · '+duration+' min</b>Client trust '+(delta>=0?'+':'')+delta+' · '+s.trust[j]+'/100<p>'+(choice?(decisions[runForReport]?.[3]||'Verification pending in the risk register.'):'Verified controls added to the register.')+'</p></div>'+(last?'<h3>'+(mean(s.trust)>=80?'Trusted partners':'Rebuilding trust')+'</h3><p>'+(mean(s.trust)>=80?'The board renews Lantern’s contracts and asks you to lead the team.':'The board requests a remediation plan for outstanding risks.')+' Free Shift is available.</p>':'')+'<p>Up next · '+scene().title+'</p>')
 primary('Start next shift',close);btn('View records',locker)
}
function consoleTask(i,test=false){
 const [app,ev,goal,yes,no,why]=cases[i]
 const selected=new Set(test?exam.draft||[]:run.draft||[])
 show('LanternOS / '+app,'<small class="mint">'+scenes[i].id+' · '+(test?'Performance task':'Change request')+'</small><h2>'+goal+'</h2><div class="panel">'+ev+'</div><small>Select all required actions</small><div id="actions" style="display:grid;gap:8px"></div><p id="feedback" role="status"></p>')
 for(let x of shuffle([...yes.split(';'),...no.split(';')])){
  const b=btn('',()=>{selected.has(x)?selected.delete(x):selected.add(x);update();(test?exam:run).draft=[...selected];save()},'',$('#actions'))
  function update(){b.textContent=(selected.has(x)?'☑  ':'☐  ')+x;b.className=selected.has(x)?'selected':'';b.setAttribute('aria-pressed',selected.has(x))}
  update()
 }
 if(!test)btn('Ask Priya for a hint',()=>{run.hint=true;save();$('#feedback').textContent=why+' Start with “'+yes.split(';')[0]+'”.'})
 primary(test?'Submit task':'Apply changes',()=>{
  let ok=check(cases[i],[...selected])
  if(test)return examAnswer(ok,[...selected].join(', '))
  if(!ok){cue('held');run.err++;run.time+=5;save();$('#feedback').className='bad';$('#feedback').textContent='Change held. '+[...selected].filter(x=>no.split(';').includes(x)).length+' conflicting, '+yes.split(';').filter(x=>!selected.has(x)).length+' missing. Review the request and retry.';return}
  for(let id of run.list){let m=s.seen[id]??={};m.application=Math.max(m.application||0,Math.max(.3,1-(run.hint?.1:0)-.1*run.err))}
  cue('done');save();show(app+' / Verified','<h2 class="mint">Changes applied</h2><p>'+why+'</p><div class="panel">'+yes.split(';').map(x=>'✓ '+x).join('<br>')+'</div>');primary('Return to the floor',advance)
 })
}
function desktop(){
 show('LanternOS 1.0 · '+scene().id,'<h2>Analyst workstation</h2><small>'+sites[run.site]+' · Local simulation</small><div class="tile"></div>')
 for(let [name,desc,fn] of [[task()[0],'Active case',()=>run.stage===2?workstation():show(task()[0],'<h2>'+scene().title+'</h2><p>'+task()[1]+'</p><p>'+task()[2]+'</p><small>'+(run.stage<2?'Inspect evidence to enable changes':'Changes applied')+'</small>')],['Mail','Shift briefing',()=>show('Inbox / Priya Raman','<h2>'+scene().title+'</h2><p>'+scene().summary+'</p><p>'+effect()+'</p><small>Objectives · '+scene().objs.join(' / ')+'</small>')],['Terminal','Read-only shell',terminal],['Records','Controls & risks',locker],['Runbook','Search concepts',search],['Review desk',due().length+' due',reviews]])btn(name+'<small>'+desc+'</small>',fn,'',$('.tile'))
}
function terminal(){
 show('LanternOS / Terminal','<pre>Analyst shell · isolated simulation\nType help for commands.</pre><form><input aria-label="Command" autocomplete="off" placeholder="$ help"></form>')
 let input=$('input'),pre=$('pre');input.focus()
 $('form').onsubmit=e=>{e.preventDefault();let c=input.value.trim();input.value=''
 const commands={help:'ls · cat case · cat evidence · whoami · history · clear',ls:'case   evidence','cat case':task()[2],'cat evidence':task()[1],whoami:'analyst / '+sites[run.site],history:s.log.slice(-8).map(l=>scenes[l.i].title).join('\n')||'No closed cases'}
 pre.textContent=c==='clear'?'':pre.textContent+'\n$ '+c+'\n'+(Object.hasOwn(commands,c)?commands[c]:'Unknown command. Try help.')
 input.scrollIntoView({block:'nearest'})}
}
function locker(){
 show('LanternOS / Records','<h2>Client trust</h2>'+sites.map((x,i)=>'<div>'+x+' · '+s.trust[i]+'%'+bar(s.trust[i])+'</div>').join('')+'<h3>Controls, risks & evidence</h3><p>'+task()[1]+'</p>')
 if(!s.log.length)body.insertAdjacentHTML('beforeend','<small>No closed cases yet</small>')
 for(let l of [...s.log].reverse()){
 let c=cases[l.i]
 body.insertAdjacentHTML('beforeend','<details><summary>'+scenes[l.i].id+' · '+scenes[l.i].title+' · '+(l.choice?'Open risk':'Verified')+'</summary><p>'+sites[l.j]+' / '+c[0]+'</p><p>'+c[1]+'</p><b>'+c[3].split(';').join(' · ')+'</b><p>'+c[5]+'</p></details>')}
}
function campaign(){
 show('Shift board','<h2>Campaign</h2><p>'+s.story+' of 40 missions completed</p>'+bar(s.story/40*100))
 acts.forEach((a,j)=>{
 let d=document.createElement('details');d.open=j===scenes[Math.min(39,s.story)].act;d.innerHTML='<summary>Act '+(j+1)+' · '+a+'</summary>';body.append(d)
 scenes.slice(0,40).forEach((sc,i)=>{if(sc.act===j){let b=btn((i<s.story?'✓ ':i===s.story?'▶ ':'')+sc.id+' · '+sc.title,()=>{if(i===run.i)return close();if(i===s.story&&s.parked){run=s.parked;delete s.parked;save();reset();return close()}side(i)},'',d);b.disabled=i>s.story}})
 })
 btn('Open side tickets',tickets)
}
function side(i){
 show(scenes[i].id,'<h2>'+scenes[i].title+'</h2><p>'+task({i,stage:0})[1]+'</p><small>Your active story mission is saved. Starting replaces any unfinished side ticket or replay.</small>')
 primary('Start assignment',()=>{if(run.i===s.story&&s.story<40)s.parked=run;start(i)})
}
function freeIndex(){return shuffle(scenes.slice(40).map((_,j)=>j+40)).sort((a,b)=>mean(scenes[a].objs.map(score))-mean(scenes[b].objs.map(score)))[0]}
function tickets(){
 show('Dispatch','<h2>Side tickets</h2><p>Short assignments across five client sites. Your story progress is saved while you work.</p>')
 primary('Free shift · target weak areas',()=>side(freeIndex()))
 scenes.slice(40).forEach((a,j)=>btn((s.log.some(l=>l.i===j+40)?'✓ ':'')+a.id+' · '+a.title,()=>side(j+40)))
}
function options(id){return distractors(cards,id)}
function card(id,after,progress='',mode='Recall'){
 const [o,concept,,q,a]=cards[id],rec=s.seen[id]
 const kind=mode==='Recall'&&rec?.count%2===1?'Choice':mode
 const head='<small class="mint">Objective '+o+' · '+kind+' &nbsp; '+progress+'</small><h2>'+esc(q)+'</h2>'
 show('Field check / '+scene().id,head)
 function reveal(guess){
 cue('turn')
 let ok=guess==null?null:kind==='Typed'?typedMatch(a,guess):guess===a
 show('Runbook · '+o,head+'<div class="panel"><small>'+esc(concept)+'</small><strong class="answer">'+esc(a)+'</strong>'+(ok===null?'':'<p class="'+(ok?'mint':'bad')+'">Your answer · '+esc(guess)+'<br>Suggested grade · '+(ok?'Good':'Again')+'</p>')+'</div><p>How well did you remember?</p><div class="row" id="grades"></div>')
 ;['Again','Hard','Good','Easy'].forEach((label,n)=>{
 if(s.simple&&[1,3].includes(n))return
 const d=schedule(rec,n).interval
 btn(label+'<br>'+(n===0?'10m':d<1?Math.round(d*24)+'h':Math.round(d*10)/10+'d'),()=>{
 if(ok!==null){s.cal[1]++;if(ok===(n>=2))s.cal[0]++}
 s.seen[id]=schedule(rec,n);if(n===0)run.time+=5;s.reviews++;save();after()
 },n===2?'selected':'',$('#grades'))})
 }
 if(kind==='Choice')options(id).forEach(x=>btn(esc(x),()=>reveal(x)))
 else if(kind==='Typed'){body.insertAdjacentHTML('beforeend','<input placeholder="Your answer" aria-label="Your answer">');$('input').onkeydown=e=>{if(e.key==='Enter')reveal($('input').value)};primary('Check answer',()=>reveal($('input').value))}
 else primary('Reveal answer',()=>reveal(null))
}
function round(list,mode='Recall'){
 let j=0;function next(){if(j<list.length){card(list[j],()=>{j++;next()},(j+1)+' / '+list.length,mode)}else{show('Review desk','<h2>Round complete</h2><p>'+list.length+' checks recorded. '+due().length+' due now.</p>');primary('Back to shift',close);btn('Review desk',reviews)}}next()
}
function reviews(){
 let q=due(),unseen=ids.filter(i=>!s.seen[i]?.last)
 show('Review desk','<h2>'+q.length+' due now</h2><p>'+(cards.length-unseen.length)+' of '+cards.length+' prompts seen · '+s.reviews+' ratings</p><select aria-label="Review format"><option>Recall</option><option>Choice</option><option>Typed</option></select>')
 let play=a=>round(a.slice(0,10),$('select').value)
 if(q.length)primary('Work due checks',()=>play(q))
 if(unseen.length)btn('Learn new concepts',()=>play(shuffle(unseen)))
 btn('Practice ports',()=>play(shuffle(ids.filter(i=>cards[i][1].endsWith(' port')))))
 btn('Weakest concepts',()=>play(shuffle(ids).sort((a,b)=>mastery(s.seen[a])-mastery(s.seen[b]))))
 btn('Browse runbook',search)
}
function search(){
 show('Runbook','<input aria-label="Search concepts" placeholder="Find a term, answer or objective…"><div id="results"></div>')
 function filter(){let q=$('input').value.toLowerCase();$('#results').innerHTML=cards.filter(c=>c.join(' ').toLowerCase().includes(q)).map(([o,c,,q,a])=>'<details><summary>'+o+' · '+esc(c)+'</summary><p>'+esc(q)+'</p><b class="mint">'+esc(a)+'</b></details>').join('')||'No matches'}
 $('input').oninput=filter;filter()
}
const objIDs=Object.keys(objectives),members=o=>ids.filter(i=>cards[i][0]===o),score=o=>mean(members(o).map(i=>mastery(s.seen[i])))
const domains=['General security concepts','Threats & mitigations','Security architecture','Security operations','Program management'],weights=[12,22,18,28,20]
function map(){
 const scores=domains.map((_,j)=>mean(objIDs.filter(o=>+o[0]===j+1).map(score)))
 const ready=scores.reduce((a,v,j)=>a+v*weights[j]/100,0)
 show('Priya’s whiteboard','<h2>'+pct(ready)+' readiness</h2><p>Weighted study estimate based on recall, applied tasks and repetition. Calibration · '+(s.cal[1]?pct(100*s.cal[0]/s.cal[1]):'No checked cards yet')+'</p>')
 domains.forEach((name,j)=>{
 let d=document.createElement('details');d.innerHTML='<summary>'+name+' · '+pct(scores[j])+'<br><small>Exam weight '+weights[j]+'%</small>'+bar(scores[j])+'</summary>';body.append(d)
 objIDs.filter(o=>+o[0]===j+1).forEach(o=>btn(o+' · '+objectives[o]+' · '+pct(score(o)),()=>objective(o),'',d))})
 let forecast=Array.from({length:14},(_,i)=>ids.filter(k=>Math.floor((s.seen[k]?.due-Date.now())/day)===i).length)
 body.insertAdjacentHTML('beforeend','<h3>Next 14 days</h3><p>'+forecast.join(' · ')+'</p>')
 btn('Review due cards',reviews)
}
function objective(o){
 let list=shuffle(members(o)).sort((a,b)=>mastery(s.seen[a])-mastery(s.seen[b]))
 show('Objective '+o,'<h2>'+objectives[o]+'</h2><p>'+list.length+' concepts · '+pct(score(o))+'</p>')
 primary('Practice weakest',()=>round(list.slice(0,10)))
 list.forEach(i=>btn(esc(cards[i][1])+' · '+pct(mastery(s.seen[i])),()=>round([i])))
}
function practice(){
 show('Training lab','<h2>Practice exams</h2><p>Original study material. Scores are raw percentages. Practice leaves your campaign unchanged.</p>')
 if(exam){primary('Resume · '+exam.name,question);btn('Finish and score now',finish);return}
 const weak=shuffle(ids).sort((a,b)=>score(cards[a][0])-score(cards[b][0]))
 const pool=j=>domainPool(cards,j)
 primary('Quick quiz · 10',()=>begin('Quick quiz',weak.slice(0,10)))
 const pbqs=shuffle(Array.from({length:40},(_,i)=>-1-i)).slice(0,5)
 btn('Performance tasks · 5',()=>begin('Tasks',pbqs))
 btn('Full exam · 90 questions / 90 min',()=>begin('Full exam',fullExam(cards),true))
 domains.forEach((x,j)=>btn(x+' · 25',()=>begin(x,pool(j).slice(0,25))))
 if(s.exams.length)body.insertAdjacentHTML('beforeend','<h3>Recent results</h3>'+s.exams.slice(-5).reverse().map(x=>'<p>'+esc(x.name)+' · '+x.score+'/'+x.total+'</p>').join(''))
}
function begin(name,list,timed){exam={name,list,answers:[],end:timed?Date.now()+90*60000:null};save();question()}
function countdown(){if(!exam?.end)return '';const t=Math.max(0,Math.ceil((exam.end-Date.now())/1000));return pad(Math.floor(t/60))+':'+pad(t%60)}
setInterval(()=>{if(exam?.end&&Date.now()>=exam.end){if($('#timer'))finish()}else if($('#timer'))$('#timer').textContent=countdown()},500)
function question(){
 let k=exam.answers.length,id=exam.list[k]
 if(id===undefined||exam.end&&Date.now()>=exam.end)return finish()
 if(id<0)consoleTask(-1-id,true)
 else{show('Practice / '+exam.name,'<h2>'+esc(cards[id][3])+'</h2>');options(id).forEach(x=>btn(esc(x),()=>examAnswer(x===cards[id][4],x)))}
 body.insertAdjacentHTML('afterbegin','<div class="row"><small>Question '+(k+1)+' of '+exam.list.length+'</small><div class="space"></div><b id="timer" class="gold">'+countdown()+'</b></div>'+bar(100*k/exam.list.length))
 btn('Skip question',()=>examAnswer(false,'Skipped'),'flat')
}
function examAnswer(ok,x){if(exam.end&&Date.now()>=exam.end)return finish();exam.answers.push({ok,x});exam.draft=[];save();question()}
function finish(){
 const {name,list,answers}=exam,score=answers.filter(x=>x.ok).length,total=list.length
 s.exams.push({name,score,total});exam=null;save()
 show('Practice report','<h2>'+score+' / '+total+' · '+pct(100*score/total)+'</h2><p>'+esc(name)+' · '+(total-score)+' to revisit</p>')
 const missed=new Set()
 list.forEach((id,j)=>{if(!answers[j]?.ok){if(id>=0)missed.add(id);else pick(data,-id-1,s.seen).forEach(i=>missed.add(i))}})
 if(missed.size)primary('Add missed concepts to reviews',()=>{for(let i of missed)s.seen[i]={...s.seen[i],due:Date.now()};save();reviews()})
 list.forEach((id,j)=>{if(!answers[j]?.ok){
 let c=cases[-1-id];body.insertAdjacentHTML('beforeend','<div class="panel"><b>'+esc(id<0?c[2]:cards[id][3])+'</b><p>Your answer · '+esc(answers[j]?.x||'Unanswered')+'</p><strong class="mint">'+esc(id<0?c[3].split(';').join(' · '):cards[id][4])+'</strong>'+(id<0?'<p>'+c[5]+'</p>':'')+'</div>')}})
 btn('Practice menu',practice)
}
function settings(){
 show('Settings','<h2>Night Shift</h2><p>Tap a marker or the gold button to act. On a keyboard use WASD or arrows to walk and E to interact. Ratings schedule real-time reviews. Mistakes cost shift minutes and can affect trust.</p>')
 for(let [k,label] of [['sound','Sound effects'],['quiet','Reduce motion'],['simple','Two grade buttons']]){
 let b=btn('',()=>{s[k]=!s[k];if(k==='sound')syncAudio();save();update();draw()});function update(){b.textContent=label+' · '+(s[k]?'On':'Off')}update()}
 body.insertAdjacentHTML('beforeend','<label for="volume">Effects volume · <output id="level"></output></label><input type="range" id="volume" min="0" max="100" step="5">')
 const slider=$('#volume')
 slider.value=s.volume??55
 const level=()=>$('#level').textContent=slider.value+'%'
 level()
 slider.oninput=()=>{s.volume=+slider.value;level();volume(s.sound,s.volume);save()}
 slider.onchange=()=>cue('open')
 btn('About Night Shift',()=>{show('About','');about(body)})
 btn('Replay intro',()=>{modal.close();intro()})
 btn('Install on this device',async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null}else show('Installation','<h2>Install Night Shift</h2><p>Open this site in Chrome on Android and use the browser menu → Add to Home screen → Install. On iPhone or iPad use Safari → Share → Add to Home Screen. Desktop browsers may show an install icon in the address bar.</p><p id="swstatus">Checking offline support…</p>'),offlineStatus()})
 btn('Export save file',()=>{save();let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}));a.download='night-shift-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)})
 btn('Import save file',()=>{let f=document.createElement('input');f.type='file';f.accept='.json';f.onchange=async()=>{try{
 let t=JSON.parse(await f.files[0].text())
 if((t.volume!=null&&(!Number.isFinite(t.volume)||t.volume<0||t.volume>100))||!validSave(t,cards.length))throw Error()
 if(confirm('Replace local progress with this save?')){localStorage.setItem(key,JSON.stringify(t));location.reload()}
 }catch{alert('Unable to read a valid Night Shift save.')}};f.click()})
 body.insertAdjacentHTML('beforeend','<p>Saved in this browser only. Export before switching sites, devices or clearing site data.</p><small>Night Shift · SY0-701 study game · Independent project</small>')
}
async function offlineStatus(){
 const el=$('#swstatus');if(!el)return
 let ok=await caches.open(BUILD).then(c=>c.match('./content.json')).catch(()=>false)
 el.textContent=ok?'Game assets cached for offline play.':'Offline cache not ready. Reload on HTTPS and check again.'
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e})
function syncAudio(){volume(s.sound,s.volume??55);if(s.sound)cue('open')}
$('#info').onclick=()=>{show('About','');about(body)};$('#info').innerHTML=icon('info');$('#prefs').onclick=settings;$('#audio').onclick=()=>{s.sound=!s.sound;syncAudio();save();draw()}
modal.oncancel=()=>draw()
if(!run)start(s.story);else draw()
if(!s.intro&&!s.log.length&&s.story===0)intro()
function intro(){modal.open&&modal.close();playIntro({reduced:s.quiet,cue:()=>cue('finish')}).then(()=>{s.intro=true;save();draw()})}
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(console.warn)

// Specialized console interactions precede the case's final change request.
function workstation(){
 if(run.labDone)return consoleTask(run.i)
 if(usbCase())return lab()
 let plan=layouts[run.i]
 if(!plan)return consoleTask(run.i)
 const [title,goal,...rows]=plan, pairs=rows.map(x=>x.split('|')),values=shuffle(pairs.map(p=>p[1]))
 show('LanternOS / '+task()[0],'<h2>'+title+'</h2><p>'+goal+'</p><p>'+task()[1]+'</p><div class="tile" id="zones"></div><p id="msg" role="status"></p>')
 const inputs=pairs.map(([label],j)=>{
 let b=document.createElement('label');b.className='panel';b.textContent=label
 let el=document.createElement('select');el.add(new Option('Assign…',''))
 values.forEach(x=>el.add(new Option(x,x)));el.value=run.grid?.[j]||''
 el.onchange=()=>{run.grid=inputs.map(x=>x.value);save()}
 b.append(el);$('#zones').append(b);return el})
 btn('Ask Priya for a hint',()=>{run.hint=true;const j=inputs.findIndex((el,k)=>el.value!==pairs[k][1]);$('#msg').textContent=j<0?'Everything is in place.':pairs[j].join(' → ');save()})
 primary('Validate plan',()=>{
 let errors=0
 inputs.forEach((el,k)=>{let ok=el.value===pairs[k][1];el.parentElement.classList.toggle('selected',ok);el.setAttribute('aria-invalid',!ok);if(!ok)errors++})
 if(errors){run.err++;run.time+=5;save();$('#msg').textContent=errors+' assignments need attention. Correct assignments are highlighted.'}
 else{run.labDone=true;save();consoleTask(run.i)}
 })
}
function lab(){
 show('LanternOS / Isolated media lab','<h2>Q3 Salaries</h2><p>Walt found USB-07 in the parking lot. Use the read-only evidence copy to compare its digest with the local intelligence feed.</p><div class="panel"><pre id="output">Lab ready · no network\nList the files to begin.</pre></div><form><input aria-label="Lab command" placeholder="ls" autocomplete="off"></form><div class="row" id="cmds"></div>')
 const hash='9f02c7425493edb74a67b0dbc319974bd5cb30c94d6fca739871daa770d1ab31'
 const actions=['ls','sha256sum salary.bin','Compare with feed']
 let n=0
 function execute(c){
 const out=$('#output')
 if(c!==actions[n]){out.textContent+='\nNext step · '+actions[n];return}
 out.textContent+='\n$ '+c+'\n'+['salary.bin  ·  read-only copy',hash,'Exact match · suspicious · retain evidence'][n++]
 $('input').placeholder=actions[n]||'Complete'
 if(n===3){$('form').remove();$('#cmds').remove();primary('Record match',()=>{run.labDone=true;save();consoleTask(run.i)})}}
 actions.forEach(c=>btn(c,()=>execute(c),'',$('#cmds')))
 $('form').onsubmit=e=>{e.preventDefault();let c=$('input').value.trim();$('input').value='';execute(c)}
}
