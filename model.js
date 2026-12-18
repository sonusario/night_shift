import {validArcs} from './arcs.js'
import {validFamily} from './family.js'
import {validTrips} from './travel.js'
import {validHome} from './home.js'
export const day=86400000
// Only cards at least three full days past their due date can hold a case.
export const LATE=3*day,DEFAULT_LIMIT=40,REVIEW_LIMITS=[20,DEFAULT_LIMIT,80,0]
export function reviewLoad({seen,reviewLimit=DEFAULT_LIMIT},now=Date.now()){
 const late=Object.values(seen).filter(r=>r.due<=now-LATE).length
 return {late,limit:reviewLimit,excess:reviewLimit?Math.max(0,late-reviewLimit):0}
}
export function oldestDue(cards,seen,now=Date.now()){
 return cards.map((_,i)=>i).filter(i=>seen[i]?.due<=now).sort((a,b)=>seen[a].due-seen[b].due)
}
export function shuffle(list){
 let a=[...list]
 for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
export function schedule(old,grade,now=Date.now()){
 const prev=old?.interval||0
 let interval=grade===0?1/144:grade===1?Math.max(.5,prev*1.25):grade===2?Math.max(1,prev*2.5):Math.max(4,prev*3.5)
 interval=Math.min(365,interval)
 return {...old,interval,due:now+day*interval,last:now,count:(old?.count||0)+1,grade}
}
export function mastery(rec){
 if(!rec?.last)return 0
 const recall=[.15,.6,.9,1][rec.grade]*Math.pow(.9,Math.max(0,Date.now()-rec.last)/(rec.interval*day))
 const breadth=Math.min(1,rec.count/2)
 return Math.round(rec.application==null?75*recall+25*breadth:50*recall+35*rec.application+15*breadth)
}
export function check(c,chosen){
 let keys=c[3].split(';')
 return keys.length===chosen.length&&keys.every(k=>chosen.includes(k))
}
export function pick(data,index,seen){
 const scene=data.scenes[index]
 let ids=data.cards.map((_,i)=>i)
 let pool=shuffle(ids.filter(i=>data.cards[i][2].includes(scene.id)))
 let sort=(a,b)=>(seen[a]?.count||0)-(seen[b]?.count||0)
 pool.sort(sort)
 if(index===2)pool=[...new Set(["Removable device","Trojan"].map(key=>pool.find(i=>data.cards[i][1]===key)).filter(i=>i!=null).concat(pool))]
 if(index===0)pool=[...new Set(['Identity proofing','Least privilege','Security keys','Policy: acceptable use policy (AUP)'].map(key=>pool.find(i=>data.cards[i][1]===key)).filter(i=>i!=null).concat(pool))]
 let extra=shuffle(ids.filter(i=>scene.objs.includes(data.cards[i][0])&&!pool.includes(i))).sort(sort)
 return [...pool,...extra].slice(0,index<40?5:2)
}
export function domainPool(cards,j){
 return shuffle(cards.map((_,i)=>i).filter(i=>Number(cards[i][0].split('.')[0])===j+1))
}
export function fullExam(cards){
 const practical=shuffle(Array.from({length:40},(_,i)=>-1-i)).slice(0,5)
 return shuffle([...practical,...[10,19,15,24,17].flatMap((n,j)=>domainPool(cards,j).slice(0,n))])
}

// Imported progress is data only. Reject malformed references and untrusted markup.
export function validSave(t,cardCount){
 const range=(n,max)=>Number.isInteger(n)&&n>=0&&n<max
 const list=(a,test)=>Array.isArray(a)&&a.every(test)
 const text=x=>typeof x==='string'&&x.length<500
 const validRun=r=>r&&range(r.i,60)&&range(r.site,6)&&range(r.stage,5)&&
   list(r.list,n=>range(n,cardCount))&&r.list.length===(r.i<40?5:2)&&
   range(r.pos,r.list.length+1)&&range(r.time,1e8)&&range(r.err,1e8)&&
   (!r.draft||list(r.draft,text))&&(!r.grid||list(r.grid,text))
 const goodExam=e=>!e||(text(e.name)&&list(e.list,n=>Number.isInteger(n)&&n>=-40&&n<cardCount)&&
   list(e.answers,x=>x&&typeof x.ok==='boolean'&&text(x.x))&&(!e.draft||list(e.draft,text))&&(!e.end||Number.isFinite(e.end)))
 return !!(t&&t.v===1&&range(t.story,41)&&validRun(t.run)&&(!t.parked||validRun(t.parked))&&
   list(t.log,l=>l&&range(l.i,60)&&range(l.j,6)&&range(l.choice,2))&&
   list(t.trust,n=>range(n,101))&&t.trust.length===6&&list(t.cal,Number.isFinite)&&t.cal.length===2&&
   range(t.reviews,1e8)&&t.seen&&typeof t.seen==='object'&&Object.entries(t.seen).every(([i,m])=>range(+i,cardCount)&&m&&Object.values(m).every(Number.isFinite))&&
   list(t.exams,x=>x&&text(x.name)&&range(x.total,91)&&range(x.score,x.total+1))&&goodExam(t.exam))
}

// Typed answers accept the full answer, the part before brackets, the bracketed
// short form (FDE, CAB, mantrap) and small typos.
const squash=x=>String(x).toLowerCase().replace(/e\.g\.,?/g,'').replace(/[^a-z0-9]/g,'')
function near(a,b){
 if(Math.abs(a.length-b.length)>2)return 99
 let row=Array.from({length:b.length+1},(_,j)=>j)
 for(let i=1;i<=a.length;i++){let prev=row[0];row[0]=i
  for(let j=1;j<=b.length;j++){let t=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=t}}
 return row[b.length]
}
export function typedMatch(answer,guess){
 const g=squash(guess)
 if(!g)return false
 const forms=[answer,answer.replace(/\s*\(.*?\)\s*/g,' '),...[...answer.matchAll(/\((.*?)\)/g)].map(m=>m[1])].map(squash).filter(Boolean)
 return forms.some(f=>f===g||(f.length>=5&&near(f,g)<=(f.length>=10?2:1)))
}
// Choice distractors. Cards labelled "Group: item" (Category, Type, PKI…) draw
// from their own group first so a sibling group can't offer a second right answer.
export function distractors(cards,id,mix=shuffle){
 const [o,concept,,,ans]=cards[id],clean=squash
 const group=c=>(c[1].match(/^([^:]+): /)||[])[1]
 const mine=group(cards[id]),port=concept.endsWith(' port')
 const ids=cards.map((_,i)=>i).filter(j=>j!==id&&(!port||cards[j][1].endsWith(' port')))
 const same=mix(ids.filter(j=>cards[j][0]===o&&mine&&group(cards[j])===mine))
 const objective=mix(ids.filter(j=>cards[j][0]===o&&!(mine&&group(cards[j]))))
 const domain=mix(ids.filter(j=>cards[j][0][0]===o[0]&&cards[j][0]!==o))
 const out=[ans]
 for(const j of [...same,...objective,...domain]){
  const b=cards[j][4]
  if(!out.some(x=>clean(x)===clean(b)))out.push(b)
  if(out.length===4)break
 }
 return mix(out)
}

// Version 2 saves (the night queue). Imported progress is data only.
export function validSave2(t,cardCount){
 const range=(n,max)=>Number.isInteger(n)&&n>=0&&n<max
 const list=(a,test)=>Array.isArray(a)&&a.every(test)
 const text=x=>typeof x==='string'&&x.length<500
 return !!(t&&t.v===2&&range(t.night,100000)&&range(t.story,41)&&Number.isFinite(t.rep)&&t.rep>=0&&
  list(t.controls,text)&&list(t.trust,n=>Number.isFinite(n))&&t.trust.length===5&&
  t.seen&&typeof t.seen==='object'&&Object.entries(t.seen).every(([i,m])=>range(+i,cardCount)&&m&&Object.values(m).every(Number.isFinite))&&
  range(t.reviews,1e8)&&list(t.cal,Number.isFinite)&&list(t.exams,x=>x&&text(x.name)&&range(x.total,91)&&range(x.score,x.total+1))&&
  (t.reviewLimit===undefined||REVIEW_LIMITS.includes(t.reviewLimit))&&
  (t.arcs===undefined||validArcs(t.arcs))&&
  (t.family===undefined||validFamily(t.family))&&
  (t.trips===undefined||validTrips(t.trips))&&
  (t.home===undefined||validHome(t.home))&&
  range(t.focusBonus,7)&&list(t.history||[],h=>h&&typeof h==='object')&&(t.volume==null||(Number.isFinite(t.volume)&&t.volume>=0&&t.volume<=100))&&
  (t.followUp==null||(typeof t.followUp==='object'&&range(t.followUp.story,60)&&range(t.followUp.night,100000)&&typeof t.followUp.missed==='boolean'&&list(t.followUp.picked,text))))
}
// v13 copied the OS motion preference into quiet and used it for both
// animation and travel. Presence of the new option marks a migrated save.
export function upgradeMotion(t){
 if(typeof t.instantTravel==='boolean')return t
 return {...t,quiet:false,instantTravel:false}
}
// Carry study progress over from a version 1 save.
export function migrate(old,base){
 const t={...base,quiet:false,instantTravel:false}
 if(old.seen&&typeof old.seen==='object')t.seen=old.seen
 for(const k of ['reviews','intro','sound','volume'])if(old[k]!=null)t[k]=old[k]
 if(Array.isArray(old.cal)&&old.cal.length===2)t.cal=old.cal
 if(Array.isArray(old.exams))t.exams=old.exams
 if(Number.isInteger(old.story))t.story=Math.min(40,old.story)
 if(Array.isArray(old.trust)&&old.trust.length===6)t.trust=old.trust.slice(1)
 return t
}
