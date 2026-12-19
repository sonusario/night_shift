// Night shift: campaigns walk the kill chain against clients, routine noise
// and duties fill the queue, the analyst investigates and responds through
// the terminal. Times are in-game minutes from 22:00 (0..480).
//
// Pressure rules (agreed in the v13 plan, kept): a campaign clock runs while
// its alert is open. fix: resolve-1, stage back one, full gap. weak: stage
// holds, gap × weakGap. bad or expired: stage +1, gap × missGap. Passing the
// last stage is an impact: trust and reputation drop, the stage resets to 3.
import {rng,hash,shuffle,pick} from './core.js'
import {review,typedMatch,weakness} from './learn.js'
import {shiftNames,alertText} from '../content/names.js'

export const label=concept=>{const t=concept.replace(/^[^:]+: /,'').replace(/ port$/,'');return t[0].toUpperCase()+t.slice(1)}
const SHIFT=480

export function net(g){
 const R=id=>g.reg.rule(id),sh=()=>g.s.shift
 const act=()=>g.s.act
 const owned=id=>g.s.controls.includes(id)
 const pace=kind=>g.reg.all('control').reduce((k,c)=>owned(c.id)&&c.kinds?.includes(kind)?k*R('controlSlow'):k,1)
 const gap=c=>{const a=g.reg.get('alert',g.reg.get('campaign',c.id).stages[Math.min(4,c.stage)]);return (R('stageGap')+rnd()*R('stageGapJitter'))*pace(a.kind)*Math.max(.6,1-.03*g.s.night)}
 const cardOf=concept=>{const id=g.reg.cardsBy.concept[concept];if(!id)throw Error('No card for '+concept);return id}
 // one draw per call from a saved counter, so a reloaded shift continues the same stream
 const rnd=()=>{const s=sh();s.rc=(s.rc||0)+1;return rng(hash(s.seed,s.rc))()}
 const note=(text,tone='info',client=null)=>{sh().log.push({t:sh().t,text,tone,client});g.emit('log',{text,tone,client})}

 // Onboarding ramp by shifts worked (policy: rule 'ramp'): fewer campaigns
 // and alerts, longer timers and fewer tools on a player's first nights.
 const ramp=()=>R('ramp')(g.s.history.length+1)
 function start(){
  const seed=hash(g.s.seed,'night',g.s.night),r=rng(seed),rp=ramp()
  const pool=g.reg.all('campaign').filter(c=>c.act<=act()&&!g.s.flags['beat:'+c.id])
  // the current act's antagonist first, so act finales can always be reached
  const camps=shuffle(r,pool).sort((a,b)=>b.act-a.act).slice(0,Math.min(rp.camps,R('campaignsPerNight')(g.s.night,act()))).map((c,i)=>({id:c.id,stage:g.s.camp[c.id]?.stage||0,next:20+i*45+r()*30}))
  g.s.shift={night:g.s.night,seed,t:0,focus:R('focus')+focusBonus()+(g.s.buffs?.focus||0),camps,alerts:{},nextId:1,noiseAt:15+r()*20,noiseLeft:rp.noise,ttl:rp.ttl,tools:rp.tools,dutyAt:rp.duty&&g.s.night>=R('dutyFromNight')?120:Infinity,log:[],
   stats:{fixed:0,weak:0,bad:0,missed:0,impacts:0,tags:0,tagsRight:0,duty:null,noise:0}}
  if(g.s.buffs)g.s.buffs.focus=0
  g.emit('shiftStart',{night:g.s.night,campaigns:camps.map(c=>c.id)})
 }
 const focusBonus=()=>g.s.owned.reduce((a,id)=>a+(g.reg.get('item',id)?.focus||0),0)
 const names=()=>shiftNames(sh().seed)

 function push(a){
  const s=sh();a.id=String(s.nextId++);a.born=s.t;a.ttl=Math.min(a.ttl*(s.ttl||1),SHIFT-s.t);a.revealed=[];a.tag=null;a.done=null
  s.alerts[a.id]=a;g.emit('alert',{id:a.id,alertType:a.type,client:a.client,title:a.title});return a
 }
 function render(key,kind,twin){
  const base=g.reg.get(kind,key),tpl=twin?{...base,...base.twin,hidden:{...base.hidden,...base.twin.hidden}}:base
  return {tpl,text:alertText(tpl,names())}
 }
 // Responses keep one order for a template and its twin, so the options never give the variant away.
 const order=(key,t)=>[['fix',...t.fix],['weak',...t.weak],['bad',...t.bad]].sort((a,b)=>hash(key,a[1])-hash(key,b[1]))
 function spawnStage(c){
  const def=g.reg.get('campaign',c.id),key=def.stages[c.stage],{tpl,text}=render(key,'alert')
  // the traffic comes from somewhere real in the city (content kind 'origin'); trace names it
  const o=g.reg.get('origin',c.id),hidden=o?{...text.hidden,trace:(text.hidden.trace?text.hidden.trace+'. ':'')+'Source: '+o.text}:text.hidden
  const a=push({type:'attack',key,camp:c.id,stage:c.stage,client:def.client,title:tpl.title,card:cardOf(tpl.tag),ttl:R('alertTTL')(g.s.night),lines:text.lines,hidden,responses:order(key,text),origin:o?.id})
  if(owned('siem'))a.revealed.push(Object.keys(tpl.hidden)[0])
 }
 function spawnNoise(){
  const s=sh(),w=weakness(g),keys=g.reg.all('noise').map(n=>n.id)
  const objOf=k=>g.reg.get('card',cardOf(g.reg.get('noise',k).tag)).obj
  const weights=keys.map(k=>1+R('directorBoost')*(w[objOf(k)]??1)),total=weights.reduce((a,b)=>a+b,0)
  let u=rnd()*total,key=keys[0];for(let i=0;i<keys.length;i++){u-=weights[i];if(u<=0){key=keys[i];break}}
  const base=g.reg.get('noise',key),twin=!!base.twin&&rnd()<R('twinShare')(w[objOf(key)]??1)
  const {tpl,text}=render(key,'noise',twin)
  const clients=g.reg.all('client'),client=base.client??clients[Math.floor(rnd()*clients.length)].id
  push({type:'noise',key,twin,client,title:tpl.title,card:cardOf(tpl.tag),ttl:R('noiseTTL'),lines:text.lines,hidden:text.hidden,responses:order(key,text),free:base.includedTool})
  s.stats.noise++
 }
 function spawnDuty(){
  const s=sh(),kinds=g.reg.all('duty'),d=kinds[(g.s.night-1)%kinds.length],made=d.make(s.seed)
  push({type:'duty',key:d.id,client:pick(rng(s.seed^7),g.reg.all('client')).id,title:made.title,lines:[made.lead,made.rule],items:made.items,flags:[],ttl:R('dutyTTL'),card:made.card?cardOf(made.card):null,grader:d.id})
 }
 function advance(c,why){
  const def=g.reg.get('campaign',c.id)
  c.stage++
  if(c.stage>4){
   c.stage=3;sh().stats.impacts++
   g.s.trust[def.client]=Math.max(0,g.s.trust[def.client]-R('impactTrust'));g.s.rep=Math.max(0,g.s.rep-R('impactRep'))
   note(`${def.actor} reached impact at ${g.reg.get('client',def.client).short}.`,'bad',def.client)
   g.emit('impact',{camp:c.id,client:def.client})
  }else note(`${def.actor} moved to stage ${c.stage+1} (${why}).`,'warn',def.client)
 }
 function settle(a,outcome){
  const s=sh();a.done=outcome
  if(a.type==='attack'){
   const c=s.camps.find(x=>x.id===a.camp),def=g.reg.get('campaign',c.id)
   if(outcome==='fix'){
    s.stats.fixed++;c.stage=Math.max(0,c.stage-1);c.next=s.t+gap(c)
    const left=(g.s.camp[c.id]?.resolve??def.resolve??R('campaignResolve'))-1
    g.s.camp[c.id]={...g.s.camp[c.id],resolve:left}
    g.s.trust[def.client]=Math.min(100,g.s.trust[def.client]+R('fixTrust'));g.s.rep+=R('fixRep')
    if(left<=0){g.s.flags['beat:'+c.id]=true;s.camps=s.camps.filter(x=>x!==c);note(`${def.actor} is beaten.`,'good',def.client);g.emit('beat',{camp:c.id})}
   }else if(outcome==='weak'){s.stats.weak++;c.next=s.t+gap(c)*R('weakGap')}
   else{s.stats[outcome==='bad'?'bad':'missed']++;advance(c,outcome==='bad'?'bad call':'missed');c.next=s.t+gap(c)*R('missGap')}
  }else{
   s.stats[outcome==='fix'?'fixed':outcome==='weak'?'weak':outcome==='bad'?'bad':'missed']++
   if(outcome==='fix')g.s.rep+=1
   if(outcome==='bad'||outcome==='missed')g.s.trust[a.client]=Math.max(0,g.s.trust[a.client]-R('noiseTrust'))
  }
  g.emit('settled',{id:a.id,outcome,alertType:a.type})
 }

 g.system('shift',dt=>{
  const s=sh();if(!s||g.paused())return
  s.t+=dt*R('shiftMinPerSec')
  for(const c of s.camps)if(s.t>=c.next&&!Object.values(s.alerts).some(a=>a.camp===c.id&&!a.done)){spawnStage(c);c.next=Infinity}
  if(s.t>=s.noiseAt&&(s.noiseLeft??99)>0){spawnNoise();s.noiseLeft=(s.noiseLeft??99)-1;s.noiseAt=s.t+R('noiseGap')+rnd()*R('noiseGap')}
  if(s.t>=s.dutyAt){spawnDuty();s.dutyAt=Infinity}
  for(const a of Object.values(s.alerts))if(!a.done&&s.t>=a.born+a.ttl){
   if(a.type==='duty')gradeDutyAlert(a,true)
   else{settle(a,'missed');review(g,a.card,1)}
  }
  if(s.t>=SHIFT)end()
 })

 function gradeDutyAlert(a,expired){
  const d=g.reg.get('duty',a.grader),res=d.grade({items:a.items},expired?[]:a.flags)
  for(const [concept,grade] of res.reviews)review(g,cardOf(concept),grade?3:1)
  const out=res.grade==='right'?'fix':res.grade==='partial'?'weak':'missed'
  sh().stats.duty=res.grade;settle(a,out);a.result=res;return res
 }
 function end(){
  const s=sh();for(const c of s.camps)g.s.camp[c.id]={...g.s.camp[c.id],stage:c.stage}
  const pay=R('pay')(s.stats,g.s)
  g.s.money+=pay;g.s.history.push({night:s.night,...s.stats,pay})
  const summary={night:s.night,...s.stats,pay,log:s.log}
  g.s.shift=null;g.s.night++
  g.emit('shiftEnd',summary)
 }

 // Terminal-facing actions. Each returns lines of output.
 const get=id=>{const a=sh()?.alerts[id];if(!Object.hasOwn(sh()?.alerts||{},id))throw new UserError('No alert '+id);return a}
 const live=id=>{const a=get(id);if(a.done)throw new UserError(`Alert ${id} is already closed (${a.done}).`);return a}
 return {start,end,ramp,
  list:()=>Object.values(sh()?.alerts||{}).filter(a=>!a.done),
  tool(id,tool){
   const a=live(id),s=sh();if(s.tools&&!s.tools.includes(tool))throw new UserError(`${tool} is not on your console yet. It unlocks on a later shift.`)
   if(!a.hidden?.[tool])throw new UserError(`${tool} finds nothing on ${id}.`)
   if(!a.revealed.includes(tool)){if(a.free!==tool&&!(tool==='hash'&&owned('edr'))){if(s.focus<=0)throw new UserError('No focus left tonight.');s.focus--}a.revealed.push(tool)}
   g.emit('tool',{id,tool})
   return [a.hidden[tool]]
  },
  // a source machine seized in the field: counts as a fix on that campaign tonight
  seize(camp,caught=0){
   const s=sh(),c=s?.camps.find(x=>x.id===camp);if(!c)return false
   const def=g.reg.get('campaign',camp)
   s.stats.fixed++;c.stage=Math.max(0,c.stage-1);c.next=s.t+gap(c)
   const left=(g.s.camp[camp]?.resolve??def.resolve??R('campaignResolve'))-1-(caught?1:0)
   g.s.camp[camp]={...g.s.camp[camp],resolve:left}
   g.s.trust[def.client]=Math.min(100,g.s.trust[def.client]+R('fixTrust'));g.s.rep+=R('fixRep')+(caught?2:0)
   for(const a of Object.values(s.alerts))if(a.camp===camp&&!a.done){a.done='fix';g.emit('settled',{id:a.id,outcome:'fix',alertType:a.type})}
   note(`Seized ${def.actor}’s machine${caught?' and caught them at it':''}.`,'good',def.client)
   if(left<=0){g.s.flags['beat:'+camp]=true;s.camps=s.camps.filter(x=>x!==c);note(`${def.actor} is beaten.`,'good',def.client);g.emit('beat',{camp})}
   return true
  },
  // typed tags grade Easy when right; a picked choice (pick) grades Good
  tag(id,text,picked=false){
   const a=live(id);if(a.type==='duty')throw new UserError('Duties are flagged, not tagged.')
   const c=g.reg.get('card',a.card),ok=typedMatch(label(c.concept),text)||typedMatch(c.concept,text)
   if(a.tag===null){review(g,a.card,ok?(picked?3:4):1);sh().stats.tags++;if(ok)sh().stats.tagsRight++}
   a.tag=a.tag||ok
   return ok?[`Tagged: ${label(c.concept)}.`]:[`Not quite. This is ${label(c.concept)}: ${c.answer}.`]
  },
  // Attacks and threat indicators are named; routine items are filed under the
  // practice that covers them (so "Patching" never reads as an action you take).
  tagKind(id){
   const a=live(id),c=g.reg.get('card',a.card)
   return a.type==='attack'||c.obj.startsWith('2.')||/^(False positive|Indicator)/.test(c.concept)?'event':'practice'
  },
  tagChoices(id){
   const a=live(id)
   if(a.type==='duty')throw new UserError('Use flag and submit for duties.')
   const c=g.reg.get('card',a.card),r=rng(hash(sh().seed,id)),group=x=>(x.concept.match(/^([^:]+): /)||[])[1],mine=group(c)
   const pool=g.reg.all('card').filter(x=>x.id!==c.id)
   const tiers=[pool.filter(x=>mine&&x.obj===c.obj&&group(x)===mine),pool.filter(x=>x.obj===c.obj),pool.filter(x=>x.obj[0]===c.obj[0])]
   const out=[label(c.concept)];for(const x of tiers.flatMap(t=>shuffle(r,t))){const l=label(x.concept);if(!out.some(y=>y.toLowerCase()===l.toLowerCase()))out.push(l);if(out.length===4)break}
   return shuffle(r,out)
  },
  respond(id,n){
   const a=live(id);if(a.type==='duty')throw new UserError('Use submit for duties.')
   if(a.tag===null)throw new UserError(`Tag ${id} first: what is it?`)
   const resp=a.responses[n-1];if(!resp)throw new UserError('Pick 1, 2 or 3.')
   settle(a,resp[0]);return [resp[2]]
  },
  flag(id,ns){const a=live(id);if(a.type!=='duty')throw new UserError('Only duties take flags.');for(const n of ns){const i=n-1;if(!a.items[i])throw new UserError('No line '+n);a.flags=a.flags.includes(i)?a.flags.filter(x=>x!==i):[...a.flags,i]}return [`Flagged: ${a.flags.map(i=>i+1).sort((x,y)=>x-y).join(', ')||'none'}`]},
  submit(id){const a=live(id);if(a.type!=='duty')throw new UserError('Only duties are submitted.');const r=gradeDutyAlert(a,false);return [`Duty ${r.grade}: ${r.hits}/${r.total} found, ${r.falses} false flags.`,...a.items.filter(it=>it.bad).map(it=>'· '+it.why)]}
 }
}
export class UserError extends Error{}
