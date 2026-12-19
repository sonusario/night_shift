// Study mechanics: scheduling, questions, grading, mastery, exams.
// Records live in s.seen[cardId] = {S,D,last,due,reps,lapses}. Scheduling
// uses real time (g.now) because forgetting happens in real life, not in-game.
import {shuffle,hash,rng} from './core.js'

const DAY=864e5
// FSRS-4.5 default weights, trimmed to what the formulas below use.
const W=[0.4,0.9,2.3,10.9,4.93,0.94,0.86,0.01,1.49,0.14,0.94,2.18,0.05,0.34,1.26,0.29,2.61]
export const GRADES={again:1,hard:2,good:3,easy:4}
export const recall=(r,now)=>!r?.last?0:Math.pow(1+(now-r.last)/DAY/(9*r.S),-1)

export function schedule(r,grade,now){
 let {S,D,reps=0,lapses=0}=r||{}
 if(!r?.last){S=W[grade-1];D=W[4]-(grade-3)*W[5]}
 else{
  const R=recall(r,now)
  S=grade===1?W[11]*Math.pow(D,-W[12])*(Math.pow(S+1,W[13])-1)*Math.exp(W[14]*(1-R))
   :S*(1+Math.exp(W[8])*(11-D)*Math.pow(S,-W[9])*(Math.exp(W[10]*(1-R))-1)*(grade===2?W[15]:1)*(grade===4?W[16]:1))
  D=W[7]*W[4]+(1-W[7])*(D-W[6]*(grade-3))
 }
 D=Math.min(10,Math.max(1,D));S=Math.max(.01,Math.min(36500,S))
 return {S,D,last:now,due:now+Math.max(.0007,S)*DAY,reps:reps+1,lapses:lapses+(grade===1)}
}

export function review(g,id,grade){
 g.s.seen[id]=schedule(g.s.seen[id],grade,g.now())
 g.emit('reviewed',{card:id,grade})
}
export const cardRecall=(g,id)=>recall(g.s.seen[id],g.now())
export function mastery(g,obj){
 const ids=g.reg.cardsBy.obj[obj]||[]
 return ids.reduce((a,id)=>a+cardRecall(g,id),0)/(ids.length||1)
}
export const weakness=g=>Object.fromEntries(g.reg.all('objective').map(o=>[o.id,1-mastery(g,o.id)]))

// Due first (lowest recall), then never seen, then weakest. Deterministic per call key.
// fresh: at least this many never-seen cards when any are left (so the whole deck gets met).
// Does this text give the answer away? The whole answer as a phrase, or every
// longer word of it (by stem), counts.
const words=s=>(s||'').toLowerCase().replace(/[^a-z0-9+ ]/g,' ').split(/\s+/).filter(Boolean)
const stem=w=>w.length>4?w.replace(/(ing|ed|es|s|ion|ive|al)$/,''):w
const keyWords=answer=>{const a=words(answer).filter(w=>w.length>3);return a.length?a:words(answer)}
export function givesAway(text,answer){
 const t=' '+words(text).join(' ')+' ',a=words(answer).join(' ')
 if(!a)return false
 if(t.includes(' '+a+' '))return true
 const have=new Set(words(text).map(stem));return keyWords(answer).every(w=>have.has(stem(w)))
}
// Blank out the answer's words in a title or framing line.
export function maskAnswer(text,answer){
 if(!text||!givesAway(text,answer))return text
 const keys=new Set(keyWords(answer).map(stem))
 return text.replace(/[A-Za-z0-9+]+/g,w=>keys.has(stem(w.toLowerCase()))?'______':w).replace(/______(\W+______)+/g,'______')
}
export function pickCards(g,{objs=[],links=[],n=3,exclude=[],key='pick',fresh=0,avoid=''}){
 const by=g.reg.cardsBy,set=new Set([...links.flatMap(l=>by.link[l]||[]),...objs.flatMap(o=>by.obj[o]||[])])
 for(const x of exclude)set.delete(x)
 const now=g.now(),r=rng(hash(g.s.seed,key)),list=shuffle(r,[...set])
 const rank=id=>{const rec=g.s.seen[id];if(!rec)return 1;const R=recall(rec,now);return rec.due<=now?R-1:1+R}
 // links come first among equals so quest cards beat objective fill
 const linked=new Set(links.flatMap(l=>by.link[l]||[]))
 // cards the title or framing would give away go last
 const told=id=>avoid&&givesAway(avoid,g.reg.get('card',id).answer)?1:0
 const sorted=list.sort((a,b)=>told(a)-told(b)||rank(a)-rank(b)||(linked.has(b)-linked.has(a)))
 const unseen=sorted.filter(id=>!g.s.seen[id]).slice(0,fresh)
 return [...new Set([...unseen,...sorted])].slice(0,n)
}

// Typed answers accept the full answer, the part outside brackets, the
// bracketed short form, and small typos.
const squash=x=>String(x).toLowerCase().replace(/e\.g\.,?/g,'').replace(/[^a-z0-9]/g,'')
function near(a,b){
 if(Math.abs(a.length-b.length)>2)return 99
 let row=Array.from({length:b.length+1},(_,j)=>j)
 for(let i=1;i<=a.length;i++){let prev=row[0];row[0]=i
  for(let j=1;j<=b.length;j++){const t=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=t}}
 return row[b.length]
}
export function typedMatch(answer,guess){
 const q=squash(guess);if(!q)return false
 const forms=[answer,answer.replace(/\s*\(.*?\)\s*/g,' '),...[...answer.matchAll(/\((.*?)\)/g)].map(m=>m[1])].map(squash).filter(Boolean)
 return forms.some(f=>f===q||(f.length>=5&&near(f,q)<=(f.length>=10?2:1)))
}

// Distractors: same "Group:" first, then objective, then domain, so a sibling
// group can't offer a second right answer.
export function distractors(g,id,r){
 const cards=g.reg.all('card'),c=g.reg.get('card',id)
 const group=x=>(x.concept.match(/^([^:]+): /)||[])[1],mine=group(c),port=c.concept.endsWith(' port')
 const pool=cards.filter(x=>x.id!==id&&(!port||x.concept.endsWith(' port')))
 const tiers=[pool.filter(x=>x.obj===c.obj&&mine&&group(x)===mine),pool.filter(x=>x.obj===c.obj&&!(mine&&group(x))),pool.filter(x=>x.obj[0]===c.obj[0]&&x.obj!==c.obj)]
 const out=[c.answer]
 for(const x of tiers.flatMap(t=>shuffle(r,t))){if(!out.some(y=>squash(y)===squash(x.answer)))out.push(x.answer);if(out.length===4)break}
 return shuffle(r,out)
}

// A question is plain data the front end renders. mode 'auto' asks typed once
// the card is learned (stability ≥ 7 days), multiple choice before that.
export function question(g,id,mode='auto',framing=''){
 const c=g.reg.get('card',id),rec=g.s.seen[id]
 if(mode==='auto')mode=rec?.S>=7?'typed':'choice'
 const r=rng(hash(g.s.seed,id,rec?.reps||0))
 return {kind:'card',card:id,obj:c.obj,mode,prompt:c.prompt,framing,options:mode==='choice'?distractors(g,id,r):null,answer:c.answer}
}
export function caseQuestion(g,id){
 const c=g.reg.get('case',id),r=rng(hash(g.s.seed,id))
 return {kind:'case',case:id,obj:c.obj,mode:'select',prompt:c.order,evidence:c.evidence,options:shuffle(r,[...c.required,...c.conflicting]),answer:c.required,why:c.why}
}
export function correct(q,value){
 if(q.mode==='typed')return typedMatch(q.answer,value)
 if(q.mode==='select'){const v=new Set(value||[]);return v.size===q.answer.length&&q.answer.every(a=>v.has(a))}
 return value===q.answer
}
// Grade a card question. Typed right = Easy-ish recall, choice right = Good.
export function grade(g,q,value){
 const ok=correct(q,value)
 if(q.kind==='card')review(g,q.card,ok?(q.mode==='typed'?4:3):1)
 return ok
}

// Exams: objective or domain weighted card draws plus case PBQs.
export function examQuestions(g,def){
 const r=rng(hash(g.s.seed,def.id,g.s.examTries?.[def.id]||0))
 let ids=[]
 if(def.domains){
  const total=def.domains.reduce((a,b)=>a+b,0),cards=def.n-(def.cases||0)
  def.domains.forEach((w,d)=>{const pool=g.reg.all('card').filter(c=>+c.obj[0]===d+1).map(c=>c.id);ids.push(...shuffle(r,pool).slice(0,Math.round(cards*w/total)))})
 }else ids=pickCards(g,{objs:def.objs,n:def.n-(def.cases||0),key:def.id+(g.s.examTries?.[def.id]||0)})
 const cases=shuffle(r,g.reg.all('case').filter(c=>!def.objs||def.objs.includes(c.obj))).slice(0,def.cases||0)
 return shuffle(r,[...ids.map(id=>question(g,id,'choice')),...cases.map(c=>caseQuestion(g,c.id))])
}
// SY0-701 reports 100–900 with 750 to pass. This scale is linear (the real one is not).
export const scaled=(right,total)=>Math.round(100+800*right/Math.max(1,total))
