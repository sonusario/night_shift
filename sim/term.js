// Analyst terminal: the only interface to the night shift. Text in, text out.
// The front end draws the scrollback and a prompt; it never calls net.js.
// A command may return {ask} to hand a question to the game (tag choices,
// control deployment); the game opens it and writes the result back here.
import {UserError,label} from './net.js'

const pad=(x,n)=>String(x).padEnd(n).slice(0,n)
const clock=t=>{const m=22*60+Math.floor(t);return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}

export function terminal(g,net){
 const C={
  help:{use:'help',does:'List commands',run:()=>Object.entries(C).filter(([k])=>!g.s.shift?.tools||!['logs','trace','hash'].includes(k)||g.s.shift.tools.includes(k)).map(([k,c])=>pad(c.use,26)+c.does)},
  ls:{use:'ls',does:'Open alerts, most urgent first',run:()=>{
   const s=need();const list=net.list().sort((a,b)=>(a.born+a.ttl)-(b.born+b.ttl))
   if(!list.length)return ['Queue empty. '+clock(s.t)]
   return [`${clock(s.t)}  focus ${s.focus}`,...list.map(a=>`[${a.id}] ${pad(g.reg.get('client',a.client).short,11)}${pad(a.type,7)}${pad(Math.max(0,Math.ceil(a.born+a.ttl-s.t))+'m',5)}${a.tag===null?'  ':a.tag?'✓ ':'✗ '}${a.title}`)]
  }},
  open:{use:'open <id>',does:'Read an alert',run:([id])=>{
   const a=net.list().find(x=>x.id===id)||(Object.hasOwn(g.s.shift?.alerts||{},id)?g.s.shift.alerts[id]:null);if(!a)throw new UserError('No alert '+id)
   const out=[`[${a.id}] ${a.title} · ${g.reg.get('client',a.client).name}`,...a.lines.map(l=>'  '+l)]
   for(const t of a.revealed)out.push(`  ${t}: ${a.hidden[t]}`)
   if(a.type==='duty'){a.items.forEach((it,i)=>out.push(`  ${a.flags.includes(i)?'⚑':' '} ${i+1}. ${it.text}`));out.push('flag <id> <n...> then submit <id>')}
   else{
    const tools=Object.keys(a.hidden).filter(t=>!a.revealed.includes(t));if(tools.length)out.push('tools: '+tools.join(', '))
    if(a.tag!==null)a.responses.forEach((r,i)=>out.push(`  ${i+1}. ${r[1]}`))
    out.push(a.done?'closed: '+a.done:a.tag===null?`tag ${a.id} <what is it?>  (or tag ${a.id} for choices)`:`respond ${a.id} <1-3>`)
   }
   return out
  }},
  logs:{use:'logs <id>',does:'Pull logs (1 focus)',run:([id])=>net.tool(id,'logs')},
  trace:{use:'trace <id>',does:'Trace the source (1 focus)',run:([id])=>net.tool(id,'trace')},
  hash:{use:'hash <id>',does:'Check a file hash (1 focus)',run:([id])=>net.tool(id,'hash')},
  tag:{use:'tag <id> [concept]',does:'Name the attack, or the practice a routine item falls under',run:([id,...w])=>w.length?net.tag(id,w.join(' ')):{ask:{kind:'tag',alert:id,options:net.tagChoices(id)}}},
  pick:{use:'pick <id> <n>',does:'Tag with choice n',run:([id,n])=>{const o=net.tagChoices(id)[+n-1];if(!o)throw new UserError('Pick 1 to 4.');return net.tag(id,o,true)}},
  respond:{use:'respond <id> <n>',does:'Act on a tagged alert',run:([id,n])=>net.respond(id,+n)},
  flag:{use:'flag <id> <n...>',does:'Toggle duty lines',run:([id,...ns])=>net.flag(id,ns.map(Number))},
  submit:{use:'submit <id>',does:'Hand in a duty',run:([id])=>net.submit(id)},
  clients:{use:'clients',does:'Trust and active campaigns',run:()=>g.reg.all('client').map(c=>`${pad(c.short,12)}trust ${pad(Math.round(g.s.trust[c.id]),4)}${(g.s.shift?.camps||[]).filter(x=>g.reg.get('campaign',x.id).client===c.id).map(x=>g.reg.get('campaign',x.id).actor+' stage '+(x.stage+1)).join(', ')}`)},
  controls:{use:'controls',does:'Security controls and cost',run:()=>g.reg.all('control').map(c=>`${g.s.controls.includes(c.id)?'✓':' '} ${pad(c.id,8)}$${pad(c.cost*g.reg.rule('controlPrice'),6)}${c.name}`)},
  deploy:{use:'deploy <control>',does:'Buy and configure a control',run:([id])=>{
   const c=g.reg.get('control',id);if(!c)throw new UserError('No control '+id+'. Try controls.')
   if(g.s.controls.includes(id))throw new UserError(c.name+' is already deployed.')
   const price=c.cost*g.reg.rule('controlPrice');if(g.s.money<price)throw new UserError(`Need $${price}, you have $${g.s.money}.`)
   return {ask:{kind:'control',control:id,card:g.reg.cardsBy.concept[c.tag]}}
  }},
  status:{use:'status',does:'Night, money, reputation',run:()=>[`Night ${g.s.night} · $${g.s.money} · reputation ${g.s.rep} · act ${g.s.act+1}`]},
  clear:{use:'clear',does:'Clear the screen',run:()=>({clear:true})},
  exit:{use:'exit',does:'Step away from the terminal',run:()=>({exit:true})}
 }
 for(const c of g.reg.all('cmd'))C[c.id]=c
 function need(){if(!g.s.shift)throw new UserError('No shift running. The console opens at 22:00.');return g.s.shift}
 // Structured view of the same console for tap-first play. Every action is a
 // command line, so tapping and typing go through one path and the player
 // sees the command they could have typed.
 function model(sel){
  const s=g.s.shift;if(!s)return null
  const short=id=>g.reg.get('client',id).short
  const list=net.list().sort((a,b)=>(a.born+a.ttl)-(b.born+b.ttl))
  const a=list.find(x=>x.id===sel)||list[0]
  const alerts=list.map(x=>({id:x.id,title:x.title,client:short(x.client),type:x.type,left:Math.max(0,Math.ceil(x.born+x.ttl-s.t)),fraction:(x.born+x.ttl-s.t)/x.ttl,urgent:x.born+x.ttl-s.t<x.ttl*.3,tag:x.tag,line:'open '+x.id}))
  let detail=null
  if(a){
   detail={id:a.id,title:a.title,client:g.reg.get('client',a.client).name,type:a.type,lines:a.lines,revealed:a.revealed.map(t=>[t,a.hidden[t]])}
   if(a.type==='duty'){detail.duty=a.items.map((it,i)=>({text:it.text,flagged:a.flags.includes(i),line:`flag ${a.id} ${i+1}`}));detail.submit='submit '+a.id}
   else{
    detail.tools=Object.keys(a.hidden).filter(t=>!a.revealed.includes(t)&&(!s.tools||s.tools.includes(t))).map(t=>({label:{logs:'Pull logs',trace:'Trace source',hash:'Check hash'}[t]||t,cost:a.free===t||(t==='hash'&&g.s.controls.includes('edr'))?0:1,line:`${t} ${a.id}`}))
    if(a.tag===null){detail.tags=net.tagChoices(a.id).map((label,i)=>({label,line:`pick ${a.id} ${i+1}`}));detail.tagKind=net.tagKind(a.id)}
    else detail.responses=a.responses.map((r,i)=>({label:r[1],line:`respond ${a.id} ${i+1}`}))
   }
  }
  return {clock:clock(s.t),focus:s.focus,alerts,detail,quick:['ls','clients','status','help'].map(l=>({label:l,line:l}))}
 }
 return {
  commands:C,model,
  run(line){
   const [name,...args]=line.trim().split(/\s+/),c=C[name?.toLowerCase()]
   if(!name)return []
   if(!Object.hasOwn(C,name.toLowerCase()))return [`${name}: unknown. Type help.`]
   try{return c.run(args)}catch(e){if(e instanceof UserError)return [e.message];throw e}
  },
  complete(prefix){const [w,...rest]=prefix.split(' ');if(!rest.length)return Object.keys(C).filter(k=>k.startsWith(w));return net.list().map(a=>a.id).filter(id=>id.startsWith(rest.at(-1)))}
 }
}
export {label}
