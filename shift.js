// The night queue simulation. Pure logic: no DOM, so tests can run a whole
// shift. Time is in seconds of real play; a shift is 22:00 to 06:00.
import {alerts,noise,campaigns,controls,clients,tools} from './threats.js'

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

// Start a night. `story` is the next featured case (cases.js index) or null.
export function createShift({night=1,controls:owned=[],cards,seen={},story=null,caseRow=null,focusBonus=0,seed=Date.now()}){
 const r=rng(seed),index=cardIndex(cards)
 const pool=campaigns.filter(c=>night>=4||c.actor!=='Tidewater')
 const count=Math.min(pool.length,1+Math.floor((night+1)/2))
 const active=mix(r,pool).slice(0,count).map((c,i)=>({...c,stage:0,timer:20+i*35+r()*20,beaten:false,hit:false,resolve:2}))
 return {night,r,index,cards,seen,owned:new Set(owned),t:0,done:false,
  focus:6+focusBonus,rep:0,streak:0,best:0,integrity:clients.map(()=>100),trust:clients.map(()=>0),
  campaigns:active,queue:[],next:1,noiseAt:25,askAt:45,storyAt:story==null?Infinity:60,story,caseRow,
  stats:{handled:0,right:0,tags:0,tagsRight:0,stopped:0,impacts:0,asked:0,answered:0,expired:0},
  reviews:[],log:[]}
}
const pace=(sh,kind)=>{let k=1-Math.min(.6,sh.night*.05);for(const c of controls)if(sh.owned.has(c.id)&&c.kinds?.includes(kind)&&c.id!=='seg'&&c.id!=='backup')k*=1.4;return k}
const stageTime=(sh,c)=>(70+sh.r()*30)*pace(sh,alerts[c.stages[c.stage]].kind)
function note(sh,text,tone='info',client=null){sh.log.push({t:sh.t,text,tone,client})}

function push(sh,a){a.id=sh.next++;a.born=sh.t;a.revealed=[];a.step='tag';sh.queue.push(a);return a}
function spawnAlert(sh,camp){
 const key=camp.stages[camp.stage],tpl=alerts[key],card=sh.index.get(tpl.tag)
 const a=push(sh,{type:'alert',key,tpl,client:camp.client,camp,card,ttl:85,choices:conceptChoices(sh.cards,card,sh.r),responses:mix(sh.r,[['fix',...tpl.fix],['weak',...tpl.weak],['bad',...tpl.bad]])})
 if(sh.owned.has('siem'))a.revealed.push(Object.keys(tpl.hidden)[0])
 return a
}
function spawnNoise(sh){
 const key=pickOne(sh.r,Object.keys(noise)),tpl=noise[key],card=sh.index.get(tpl.tag)
 const a=push(sh,{type:'alert',key,tpl,client:Math.floor(sh.r()*clients.length),camp:null,card,ttl:70,choices:conceptChoices(sh.cards,card,sh.r),responses:mix(sh.r,[['fix',...tpl.fix],['weak',...tpl.weak],['bad',...tpl.bad]])})
 if(sh.owned.has('siem'))a.revealed.push(Object.keys(tpl.hidden)[0])
}
// A client host asks a quick question: a card from the deck, due ones first.
function spawnAsk(sh){
 const now=Date.now(),ids=sh.cards.map((_,i)=>i)
 const due=ids.filter(i=>sh.seen[i]?.due<=now),fresh=ids.filter(i=>!sh.seen[i]?.last)
 const card=pickOne(sh.r,due.length?due:fresh.length?fresh:ids),client=Math.floor(sh.r()*clients.length)
 push(sh,{type:'ask',card,client,ttl:30,choices:answerChoices(sh.cards,card,sh.r)})
 sh.stats.asked++
}

export function update(sh,dt){
 if(sh.done)return
 sh.t+=dt
 for(const c of sh.campaigns){
  if(c.beaten||c.hit)continue
  if(sh.queue.some(a=>a.camp===c))continue // an open alert holds the stage
  c.timer-=dt
  if(c.timer<=0){spawnAlert(sh,c);c.timer=stageTime(sh,c)}
 }
 if(sh.t>=sh.noiseAt){spawnNoise(sh);sh.noiseAt=sh.t+38+sh.r()*30}
 if(sh.t>=sh.askAt){spawnAsk(sh);sh.askAt=sh.t+50+sh.r()*30}
 if(sh.t>=sh.storyAt&&sh.caseRow){sh.storyAt=Infinity;push(sh,{type:'case',ttl:200,picked:[],client:sh.caseRow.client})}
 for(const a of [...sh.queue])if(sh.t-a.born>a.ttl)expire(sh,a)
 sh.focus=Math.min(12,sh.focus+dt/60)
 if(sh.t>=SHIFT){sh.done=true;for(const a of [...sh.queue])if(a.type!=='case')expire(sh,a);note(sh,'06:00. Shift over.')}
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
 if(a.type==='alert'){if(a.camp)advance(sh,a.camp);note(sh,'Missed: '+a.tpl.title+'.','warn')}
 if(a.type==='ask'){sh.trust[a.client]-=1;note(sh,clients[a.client].host.split(' ')[0]+'’s question went unanswered.','warn')}
 if(a.type==='case'){sh.trust[a.client]-=5;note(sh,'The featured case is still open at dawn.','bad')}
}

// Console tools reveal hidden evidence for one focus point.
// A run of right calls multiplies reputation: ×1.5 at 3, ×2 at 6.
export const mult=sh=>sh.streak>=6?2:sh.streak>=3?1.5:1

export function useTool(sh,a,tool){
 if(a.revealed.includes(tool)||!a.tpl.hidden[tool])return false
 const free=tool==='hash'&&sh.owned.has('edr')
 if(!free){if(sh.focus<1)return false;sh.focus-=1}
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
export function respond(sh,a,i){
 const [kind,,outcome]=a.responses[i]
 remove(sh,a);sh.stats.handled++
 if(kind==='fix'){sh.stats.right++;sh.streak++;sh.best=Math.max(sh.best,sh.streak);sh.rep+=Math.round((a.camp?2:1)*mult(sh));sh.trust[a.client]+=1;if(a.camp)setback(sh,a.camp)}
 else{sh.streak=0;if(a.camp){advance(sh,a.camp);if(kind==='bad')advance(sh,a.camp)}
 else if(kind==='bad')sh.trust[a.client]-=2}
 return {kind,outcome}
}
export function answer(sh,a,choice){
 const right=choice===sh.cards[a.card][4]
 remove(sh,a);sh.reviews.push([a.card,right?2:0])
 if(right){sh.stats.answered++;sh.streak++;sh.best=Math.max(sh.best,sh.streak);sh.rep+=Math.round(mult(sh));sh.trust[a.client]+=1}else sh.streak=0
 return right
}
// Featured case: pick every required action and none of the conflicting ones.
export function submitCase(sh,a){
 const [,,,yes,no]=sh.caseRow.row,need=yes.split(';'),bad=no.split(';')
 const right=need.every(x=>a.picked.includes(x))&&!a.picked.some(x=>bad.includes(x))
 remove(sh,a);sh.caseDone=right?'right':'wrong'
 if(right){sh.rep+=5;sh.trust[a.client]+=4}else sh.trust[a.client]-=2
 return right
}
export function caseActions(sh){const [,,,yes,no]=sh.caseRow.row;return mix(rng(sh.night*7),[...yes.split(';'),...no.split(';')])}

export function summary(sh){
 const s=sh.stats
 return {...s,rep:sh.rep,best:sh.best,accuracy:s.handled?Math.round(100*s.right/s.handled):0,tagAccuracy:s.tags?Math.round(100*s.tagsRight/s.tags):0,
  integrity:sh.integrity,trust:sh.trust,campaigns:sh.campaigns.map(c=>({actor:c.actor,client:c.client,stage:c.stage,beaten:c.beaten,hit:c.hit})),caseDone:sh.caseDone||null}
}
