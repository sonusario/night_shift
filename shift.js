// The night queue simulation. Pure logic: no DOM, so tests can run a whole
// shift. Time is in seconds of real play; a shift is 22:00 to 06:00.
import {LATE} from './model.js'
import {alerts,noise,campaigns,controls,clients,tools,stageNames} from './threats.js'
import {shiftNames,alertText} from './names.js'
import {CLUE_AT,CLUE_TTL,EPIC_LINK} from './arcs.js'
import {DUTIES,dutyFor,makeDuty,gradeDuty,dutyCards,DUTY_AT,DUTY_TTL} from './duties.js'
import {weight,twinShare,pickWeighted,dutyWeakness,DUTY_FREE_NIGHTS} from './director.js'

export const SHIFT=360 // seconds of play per night
export const clockAt=t=>{const m=22*60+Math.floor(t/SHIFT*480);return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}

export function rng(seed){let s=seed>>>0||1;return()=>(s=(s*1664525+1013904223)>>>0)/4294967296}
const pickOne=(r,a)=>a[Math.floor(r()*a.length)]
function mix(r,a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

// Tag choices are concept names. Cards labelled "Group: item" draw siblings
// from their own group first so no second option is also right.
export const label=c=>{const t=c[1].replace(/^[^:]+: /,'').replace(/ port$/,'');return t[0].toUpperCase()+t.slice(1)}
export function conceptChoices(cards,id,r=Math.random){
 const [o,concept]=cards[id],group=c=>(c[1].match(/^([^:]+): /)||[])[1],mine=group(cards[id])
 const ids=cards.map((_,i)=>i).filter(j=>j!==id)
 const tiers=[ids.filter(j=>mine&&cards[j][0]===o&&group(cards[j])===mine),ids.filter(j=>cards[j][0]===o&&!(mine&&group(cards[j]))),ids.filter(j=>cards[j][0][0]===o[0]&&cards[j][0]!==o)]
 const out=[label(cards[id])],seen=new Set(out.map(x=>x.toLowerCase()))
 for(const tier of tiers)for(const j of mix(r,tier)){const l=label(cards[j]);if(!seen.has(l.toLowerCase())&&out.length<4){out.push(l);seen.add(l.toLowerCase())}}
 return mix(r,out)
}
// Answer choices for a question card: the card's answer and three siblings.
export function answerChoices(cards,id,r=Math.random){
 const [o,concept,,,ans]=cards[id],port=concept.endsWith(' port'),group=c=>(c[1].match(/^([^:]+): /)||[])[1],mine=group(cards[id])
 const ids=cards.map((_,i)=>i).filter(j=>j!==id&&(!port||cards[j][1].endsWith(' port')))
 const tiers=[ids.filter(j=>mine&&cards[j][0]===o&&group(cards[j])===mine),ids.filter(j=>cards[j][0]===o&&!(mine&&group(cards[j]))),ids.filter(j=>cards[j][0][0]===o[0]&&cards[j][0]!==o)]
 const clean=x=>x.toLowerCase().replace(/[^a-z0-9]/g,''),out=[ans]
 for(const tier of tiers)for(const j of mix(r,tier)){const b=cards[j][4];if(!out.some(x=>clean(x)===clean(b))&&out.length<4)out.push(b)}
 return mix(r,out)
}

export const cardIndex=cards=>{const m=new Map();cards.forEach((c,i)=>{if(!m.has(c[1]))m.set(c[1],i)});return m}

// Campaigns tonight. The briefing uses the same count as the shift.
export const campaignCount=night=>Math.min(campaigns.filter(c=>night>=4||c.actor!=='Tidewater').length,1+Math.floor((night+1)/2))
// How long an alert waits before its attacker moves on. Late nights leave
// less slack, so ignoring a campaign can reach impact before dawn.
export const alertWindow=night=>Math.max(45,85-4*(night-1))
// The featured case is due an hour before dawn.
export const CASE_DUE=SHIFT-45

// Start a night. `story` is the next featured case (cases.js index) or null.
export function createShift({night=1,controls:owned=[],cards,seen={},story=null,caseRow=null,followUp=null,focusBonus=0,seed=Date.now(),now=Date.now(),review=false,clue=null,epic=0,director=null}){
 const r=rng(seed),index=cardIndex(cards)
 const pool=campaigns.filter(c=>night>=4||c.actor!=='Tidewater')
 const count=campaignCount(night)
 const active=mix(r,pool).slice(0,count).map((c,i)=>({...c,stage:0,timer:20+i*35+r()*20,beaten:false,hit:false,resolve:2}))
 return {night,r,caseRandom:rng(seed^0x5a92bc61),index,cards,seen,owned:new Set(owned),t:0,done:false,
  focus:6+focusBonus,rep:0,streak:0,best:0,integrity:clients.map(()=>100),trust:clients.map(()=>0),
  campaigns:active,queue:[],next:1,names:shiftNames(seed^0x3c6ef372),variantRandom:rng(Math.imul(seed^0x1b873593,0x9e3779b1)),dutyAt:DUTY_AT,dutySeed:seed,clue,clueAt:clue?CLUE_AT:Infinity,epic,director,noiseAt:25,askAt:review?20:45,review,storyAt:story==null?Infinity:60,story,caseRow,followUp,wall:now,asked:{},
  stats:{handled:0,right:0,tags:0,tagsRight:0,stopped:0,impacts:0,asked:0,answered:0,caseReplies:0,caseCorrect:0,expired:0,duty:null},
  reviews:[],log:[]}
}
const pace=(sh,kind)=>{let k=1-Math.min(.6,sh.night*.05);for(const c of controls)if(sh.owned.has(c.id)&&c.kinds?.includes(kind)&&c.id!=='seg'&&c.id!=='backup')k*=1.4;return k}
const stageTime=(sh,c)=>(70+sh.r()*30)*pace(sh,alerts[c.stages[Math.min(4,c.stage)]].kind)
// After a miss or a bad call the attacker is already moving, so the next
// stage shows up soon. A partial response holds the stage for longer.
const MISS_GAP=.25,PARTIAL_GAP=.8
function note(sh,text,tone='info',client=null){sh.log.push({t:sh.t,text,tone,client})}

function push(sh,a){a.id=sh.next++;a.born=sh.t;a.ttl=Math.min(a.ttl,SHIFT-sh.t);a.revealed=[];a.step='tag';sh.queue.push(a);return a}
// Plan 5B: alert text is filled from this shift's names, so hosts, people,
// counts and times change by seed. The right tag and response never do.
function spawnAlert(sh,camp){
 const key=camp.stages[camp.stage],tpl=alerts[key],card=sh.index.get(tpl.tag),text=alertText(tpl,sh.names)
 const a=push(sh,{type:'alert',key,tpl,text,client:camp.client,camp,card,ttl:alertWindow(sh.night),choices:conceptChoices(sh.cards,card,sh.r),responses:mix(sh.r,[['fix',...text.fix],['weak',...text.weak],['bad',...text.bad]])})
 if(sh.owned.has('siem'))a.revealed.push(Object.keys(tpl.hidden)[0])
 // Plan 5D: with the Tidewater file built up, their alerts arrive already
 // traced and tied to it. Nothing here draws from the campaign stream.
 if(camp.actor==='Tidewater'&&sh.epic>=EPIC_LINK){
  a.epic=true
  a.text={...a.text,lines:[...a.text.lines,'Ties to tide-relay.net in your Tidewater file']}
  const k=tpl.hidden.trace?'trace':Object.keys(tpl.hidden).find(x=>!a.revealed.includes(x))
  if(k&&!a.revealed.includes(k))a.revealed.push(k)
 }
 return a
}
function spawnNoise(sh){
 // Plan 5I: with a director, weaker objectives are likelier. Same single draw.
 const keys=Object.keys(noise),objOf=k=>sh.cards[sh.index.get(noise[k].tag)][0]
 const key=sh.director?pickWeighted(sh.r(),keys,keys.map(k=>weight(sh.director[objOf(k)]))):pickOne(sh.r,keys),base=noise[key],card=sh.index.get(base.tag)
 // Plan 5B: some routine items have a twin with one fact flipped. Which one
 // turns up comes from its own stream, so the campaign stream is untouched.
 const twin=base.twin&&sh.variantRandom()<(sh.director?twinShare(sh.director[objOf(key)]):TWIN_SHARE)
 const tpl=twin?{...base,...base.twin,hidden:{...base.hidden,...base.twin.hidden},twin:undefined}:base,text=alertText(tpl,sh.names)
 // Shuffle the same actions in the same order even if the facts flip.
 // Only the grade and explanation attached to an action may change.
 const actions=[['fix',...text.fix],['weak',...text.weak],['bad',...text.bad]]
 if(base.twin)actions.sort((a,b)=>a[1]<b[1]?-1:a[1]>b[1]?1:0)
 const a=push(sh,{type:'alert',key,twin,tpl,text,client:tpl.client??Math.floor(sh.r()*clients.length),camp:null,card,ttl:70,choices:conceptChoices(sh.cards,card,sh.r),responses:mix(sh.r,actions)})
 if(sh.owned.has('siem'))a.revealed.push(Object.keys(tpl.hidden)[0])
}
// A client host asks a quick question: a card from the deck, due ones first.
// Tonight's answers count too. A card answered right is not asked again
// while others remain, and a missed one waits RETRY seconds for a retry.
export const RETRY=90
export const TWIN_SHARE=.4
function spawnAsk(sh){
 const ids=sh.cards.map((_,i)=>i).filter(i=>{const q=sh.asked[i];return !q||(!q.right&&sh.t-q.at>=RETRY)})
 const due=ids.filter(i=>sh.seen[i]?.due<=sh.wall&&!sh.asked[i]),retry=ids.filter(i=>sh.asked[i]),fresh=ids.filter(i=>!sh.seen[i]?.last&&!sh.asked[i])
 let pool=due.length?due:retry.length?retry:fresh.length?fresh:ids.length?ids:sh.cards.map((_,i)=>i)
 // Plan 2G: every other question is a card the player has never met,
 // preferably one linked to tonight's case, so play reaches the whole deck
 // instead of cycling the same due cards.
 if(!sh.review&&sh.stats.asked%2===1&&fresh.length){
  const scene=sceneId(sh)
  const linked=fresh.filter(i=>sh.cards[i][2]?.includes(scene))
  pool=linked.length?linked:fresh
 }
 // Spend due slots on cards that count toward the hold. A tag already
 // graded tonight will be rescheduled at dawn, so prefer a different card.
 if(pool===due){
  const graded=new Set(sh.reviews.map(([id])=>id))
  const late=due.filter(i=>sh.seen[i].due<=sh.wall-LATE&&!graded.has(i))
  if(late.length)pool=[late.reduce((a,b)=>sh.seen[b].due<sh.seen[a].due?b:a)]
 }
 const card=pickOne(sh.r,pool),client=Math.floor(sh.r()*clients.length)
 sh.asked[card]={at:sh.t,right:false}
 push(sh,{type:'ask',card,client,ttl:30,choices:answerChoices(sh.cards,card,sh.r)})
 sh.stats.asked++
}

// Plan 5A: one duty a night, rotating. Its own seed keeps the campaign
// random stream (and the pressure simulation) unchanged.
// Plan 5I: the first nights rotate so every duty is seen; after that the
// director picks the duty whose objectives are weakest.
const dutyObjectives=Object.fromEntries(DUTIES.map(k=>[k,null]))
function chooseDuty(sh){
 const base=dutyFor(sh.night)
 if(!sh.director||sh.night<=DUTY_FREE_NIGHTS)return base
 const objs=k=>dutyObjectives[k]??=[...new Set(dutyCards(k).map(t=>sh.cards[sh.index.get(t)][0]))]
 const order=[base,...DUTIES.filter(k=>k!==base)]
 return order.reduce((best,k)=>dutyWeakness(objs(k),sh.director)>dutyWeakness(objs(best),sh.director)+1e-9?k:best)
}
function spawnDuty(sh){
 const kind=chooseDuty(sh),duty=makeDuty(kind,(sh.dutySeed^0x2c1b3c6d)>>>0)
 const client=Math.floor(rng(Math.imul(sh.dutySeed^0x51ed27,0x9e3779b1))()*clients.length)
 push(sh,{type:'duty',duty,client,ttl:DUTY_TTL,flags:[]})
}
// Plan 5D: an odd finding for the epic. Logging it is right; it grades the
// clue's card and is folded into the save's arcs at dawn.
export function resolveClue(sh,a,choice){
 if(!sh.queue.includes(a))return null
 const c=a.clue,[kind]=c.choices.find(([k])=>k===choice)||[]
 if(!kind)return null
 remove(sh,a)
 if(a.card!=null)sh.reviews.push([a.card,kind==='log'?2:0])
 sh.clueResult={id:c.id,outcome:kind}
 if(kind==='log'){sh.streak++;sh.best=Math.max(sh.best,sh.streak);sh.rep+=Math.round(mult(sh))}else sh.streak=0
 return {kind,outcome:c.outcome[kind]}
}
export function toggleFlag(a,i){a.flags=a.flags.includes(i)?a.flags.filter(x=>x!==i):[...a.flags,i];return a.flags}
// Right: +2 trust and reputation. Partial: nothing gained, streak broken.
// Wrong: −2 trust. Cards behind the entries are graded either way.
export function submitDuty(sh,a){
 if(!sh.queue.includes(a))return null
 const g=gradeDuty(a.duty,a.flags)
 remove(sh,a)
 for(const [concept,v] of g.reviews){const id=sh.index.get(concept);if(id!=null)sh.reviews.push([id,v])}
 sh.stats.duty={kind:a.duty.kind,grade:g.grade}
 if(g.grade==='right'){sh.streak++;sh.best=Math.max(sh.best,sh.streak);sh.rep+=Math.round(2*mult(sh));sh.trust[a.client]+=2}
 else{sh.streak=0;if(g.grade==='wrong')sh.trust[a.client]-=2}
 return g
}

function sceneId(sh){
 const n=sh.story
 return n==null?null:(n<40?'S':'T')+String(n<40?n+1:n-39).padStart(2,'0')
}

// The contact can ask about new concepts linked to this case. Keep these
// separate from the timed queue and never draw from the campaign RNG.
export const CASE_LIMIT=4
function casePrompts(sh){
 const scene=sceneId(sh)
 const ids=sh.cards.map((_,i)=>i).filter(i=>sh.cards[i][2]?.includes(scene)&&!sh.seen[i]?.last)
 // Prioritize cards with fewer opportunities to appear in another case.
 return mix(sh.caseRandom,ids).sort((a,b)=>sh.cards[a][2].length-sh.cards[b][2].length)
}
export function pendingPrompts(sh,a){
 if(!sh.queue.includes(a)||a.type!=='case'||sh.stats.caseReplies>=CASE_LIMIT)return []
 const busy=new Set([...sh.queue.map(item=>item.card),...sh.reviews.map(([id])=>id)])
 return a.prompts.filter(id=>!sh.asked[id]&&!busy.has(id)).slice(0,CASE_LIMIT-sh.stats.caseReplies)
}
export function casePrompt(sh,a){
 const card=pendingPrompts(sh,a)[0]
 if(card==null)return null
 if(a.prompt?.card!==card)a.prompt={card,choices:answerChoices(sh.cards,card,sh.caseRandom)}
 return a.prompt
}
export function replyToCase(sh,a,prompt,choice){
 if(!prompt||a.prompt!==prompt||!prompt.choices.includes(choice)||pendingPrompts(sh,a)[0]!==prompt.card)return null
 const right=recordAnswer(sh,prompt.card,choice)
 sh.stats.caseReplies++
 if(right)sh.stats.caseCorrect++
 return right
}

export function update(sh,dt){
 if(sh.done)return
 // Close only work already on the desk. Nothing new can arrive at dawn.
 if(sh.t+dt>=SHIFT){sh.t=SHIFT;return endShift(sh)}
 sh.t+=dt
 for(const c of sh.campaigns){
  if(c.beaten||c.hit)continue
  if(sh.queue.some(a=>a.camp===c))continue // the open alert's window is the deadline
  c.timer-=dt
  if(c.timer<=0){spawnAlert(sh,c);c.timer=stageTime(sh,c)}
 }
 if(sh.t>=sh.noiseAt){spawnNoise(sh);sh.noiseAt=sh.t+38+sh.r()*30}
 if(sh.t>=sh.askAt){spawnAsk(sh);sh.askAt=sh.t+(sh.review?22+sh.r()*15:50+sh.r()*30)}
 if(sh.t>=sh.storyAt&&sh.caseRow){sh.storyAt=Infinity;push(sh,{type:'case',ttl:CASE_DUE-sh.t,picked:[],prompts:casePrompts(sh),client:sh.caseRow.client,followUp:sh.followUp})}
 if(sh.t>=sh.dutyAt){sh.dutyAt=Infinity;spawnDuty(sh)}
 if(sh.t>=sh.clueAt){sh.clueAt=Infinity;push(sh,{type:'clue',clue:sh.clue,client:sh.clue.client,card:sh.index.get(sh.clue.tag),ttl:CLUE_TTL})}
 for(const a of [...sh.queue])if(sh.t-a.born>a.ttl)expire(sh,a)
 sh.focus=Math.min(12,sh.focus+dt/60)
}

// Leaving early forfeits outstanding work without simulating future arrivals.
export function endShift(sh){
 if(sh.done)return
 sh.done=true
 for(const a of [...sh.queue])expire(sh,a)
 note(sh,clockAt(sh.t)+'. Shift over.')
}

function remove(sh,a){sh.queue=sh.queue.filter(x=>x!==a)}
function advance(sh,c){
 if(c.hit||c.beaten)return
 c.stage++
 if(c.stage>=5){
  c.hit=true;sh.stats.impacts++
  let dmg=35;if(sh.owned.has('seg'))dmg*=.5;if(sh.owned.has('backup')&&alerts[c.stages[4]].kind==='ransom')dmg*=.4
  sh.integrity[c.client]=Math.max(0,Math.round(sh.integrity[c.client]-dmg));sh.trust[c.client]-=8
  note(sh,c.actor+' hit '+clients[c.client].short+'. Integrity −'+Math.round(dmg)+'.','bad',c.client)
 }else note(sh,c.actor+' moved to '+['recon','access','foothold','spread','impact'][c.stage]+' at '+clients[c.client].short+'.','warn')
}
function setback(sh,c){
 if(c.stage===0&&--c.resolve>0){note(sh,c.actor+' is probing '+clients[c.client].short+' again.','warn');return}
 if(c.stage===0){c.beaten=true;sh.stats.stopped++;sh.rep+=4;note(sh,c.actor+' gave up on '+clients[c.client].short+'. +4 reputation.','good');return}
 c.stage--;note(sh,c.actor+' pushed back to '+['recon','access','foothold','spread'][c.stage]+'.','good')
}
function expire(sh,a){
 remove(sh,a);sh.stats.expired++;sh.streak=0
 if(a.type==='alert'){if(a.camp){advance(sh,a.camp);a.camp.timer=stageTime(sh,a.camp)*MISS_GAP}note(sh,'Missed: '+a.tpl.title+'.','warn')}
 if(a.type==='ask'){sh.trust[a.client]-=1;note(sh,clients[a.client].host.split(' ')[0]+'’s question went unanswered.','warn')}
 if(a.type==='clue'){sh.clueResult={id:a.clue.id,outcome:'expired'};note(sh,'An odd finding at '+clients[a.client].short+' was never looked at.','warn',a.client)}
 if(a.type==='duty'){sh.trust[a.client]-=1;sh.stats.duty={kind:a.duty.kind,grade:'missed'};note(sh,a.duty.title+' for '+clients[a.client].short+' was never done.','warn',a.client)}
 if(a.type==='case'){sh.trust[a.client]-=5;sh.caseDone='missed';note(sh,sh.t<CASE_DUE?'The shift ended with the featured case open.':'The featured case passed its '+clockAt(a.born+a.ttl)+' deadline.','bad',a.client)}
}

// Console tools reveal hidden evidence for one focus point.
// A run of right calls multiplies reputation: ×1.5 at 3, ×2 at 6.
export const mult=sh=>sh.streak>=6?2:sh.streak>=3?1.5:1

// Some paired alerts have identical public evidence. Their deciding
// check must be accessible even if the player has spent all focus.
export const freeTool=(sh,a,tool)=>a.tpl.includedTool===tool||(tool==='hash'&&sh.owned.has('edr'))
export function useTool(sh,a,tool){
 if(a.revealed.includes(tool)||!a.tpl.hidden[tool])return false
 if(!freeTool(sh,a,tool)){if(sh.focus<1)return false;sh.focus-=1}
 a.revealed.push(tool);return true
}
export const toolsFor=a=>Object.keys(tools).filter(k=>a.tpl.hidden[k])

// Tag step: right tag reveals which response the runbook recommends.
export function tag(sh,a,choice){
 const right=choice===label(sh.cards[a.card])
 sh.stats.tags++;if(right)sh.stats.tagsRight++
 a.tagged=choice;a.tagRight=right;a.step='respond'
 sh.reviews.push([a.card,right?2:0])
 if(!right)sh.focus=Math.max(0,sh.focus-1)
 return right
}
// Fix: push the attacker back. Partial: hold the stage and buy time.
// Bad: the attacker moves on at once. Ignoring moves it on at expiry.
export function respond(sh,a,i){
 const [kind,,outcome]=a.responses[i],c=a.camp
 remove(sh,a);sh.stats.handled++
 if(kind==='fix'){sh.stats.right++;sh.streak++;sh.best=Math.max(sh.best,sh.streak);sh.rep+=Math.round((c?2:1)*mult(sh));sh.trust[a.client]+=a.epic?2:1;if(c)setback(sh,c)}
 else{sh.streak=0
  if(c&&kind==='weak'){c.timer=stageTime(sh,c)*PARTIAL_GAP;note(sh,c.actor+' is held at '+stageNames[c.stage].toLowerCase()+' for now.','info',c.client)}
  else if(c){advance(sh,c);c.timer=stageTime(sh,c)*MISS_GAP}
  else if(kind==='bad')sh.trust[a.client]-=2}
 return {kind,outcome}
}
// The next moment each campaign moves: its open alert's deadline, or when
// its next alert lands. Null once it is stopped or has hit.
export function nextMove(sh,c){
 if(c.beaten||c.hit)return null
 const a=sh.queue.find(q=>q.camp===c)
 return a?{t:a.born+a.ttl,alert:a}:{t:Math.min(SHIFT,sh.t+Math.max(0,c.timer)),alert:null}
}
// Each card is graded once per shift: a miss anywhere tonight wins.
export function grades(sh){
 const g=new Map();for(const [id,v] of sh.reviews)g.set(id,Math.min(g.get(id)??v,v))
 return [...g]
}
function recordAnswer(sh,card,choice){
 const right=choice===sh.cards[card][4]
 sh.reviews.push([card,right?2:0])
 sh.asked[card]={at:sh.t,right}
 return right
}
export function answer(sh,a,choice){
 const right=recordAnswer(sh,a.card,choice)
 remove(sh,a)
 if(right){sh.stats.answered++;sh.streak++;sh.best=Math.max(sh.best,sh.streak);sh.rep+=Math.round(mult(sh));sh.trust[a.client]+=1}else sh.streak=0
 return right
}
// Featured case: pick every required action and none of the conflicting ones.
export function submitCase(sh,a){
 const [,,,yes,no]=sh.caseRow.row,need=yes.split(';'),bad=no.split(';')
 const right=need.every(x=>a.picked.includes(x))&&!a.picked.some(x=>bad.includes(x))
 return closeCase(sh,a,right,a.picked)
}
// Close the featured case, whoever graded it (the checklist above, or the
// S03 investigation in investigation.js).
export function closeCase(sh,a,right,picked){
 remove(sh,a);sh.caseDone=right?'right':'wrong';sh.casePicked=[...picked]
 if(right){sh.rep+=5;sh.trust[a.client]+=4}else sh.trust[a.client]-=2
 return right
}
export function caseActions(sh){const [,,,yes,no]=sh.caseRow.row;return mix(rng(sh.night*7),[...yes.split(';'),...no.split(';')])}

export function summary(sh){
 const s=sh.stats
 return {...s,rep:sh.rep,best:sh.best,accuracy:s.handled?Math.round(100*s.right/s.handled):0,tagAccuracy:s.tags?Math.round(100*s.tagsRight/s.tags):0,
  integrity:sh.integrity,trust:sh.trust,campaigns:sh.campaigns.map(c=>({actor:c.actor,client:c.client,stage:c.stage,beaten:c.beaten,hit:c.hit})),caseDone:sh.caseDone||null,picked:sh.casePicked||null,clue:sh.clueResult||null}
}
