// Plan 5D: the Tidewater epic.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {clues,clueFor,clueLines,settleClue,emptyArcs,epicFound,validArcs,CLUE_AT,EPIC_LINK} from '../arcs.js'
import {validSave2} from '../model.js'
import {createShift,update,resolveClue,tag,respond,label} from '../shift.js'
import {game,text,tick,press,pointer,send,canvas} from './canvas.mjs'

const {cards}=JSON.parse(readFileSync(new URL('../content.json',import.meta.url)))
for(const c of clues){assert(cards.some(x=>x[1]===c.tag),c.id+' card');assert.deepEqual(c.choices.map(([k])=>k),['log','dismiss','bad'])}
assert(new Set(clues.map(c=>c.night)).size>=3,'the chain spans three nights or more')

// Logging every clue: one per night, each later clue cites the file, reveal at the end.
{
 let a=emptyArcs(),nights=[]
 assert.equal(clueFor(a,1),null)
 for(let night=2;night<=8;night++){
  const c=clueFor(a,night);if(!c)continue
  nights.push(night)
  const lines=clueLines(c,a)
  if(c.linked)assert(lines.includes(c.linked),c.id+' cites the earlier finding')
  a=settleClue(a,c.id,'log')
 }
 assert.deepEqual(nights,[2,3,4])
 assert.equal(epicFound(a),3)
 assert(a.revealed)
}
// Missing: one retry, then the second clue recovers the first by correlation.
{
 let a=settleClue(emptyArcs(),'relay','dismiss')
 let c=clueFor(a,3)
 assert.equal(c.id,'relay');assert(c.retry);assert(clueLines(c,a)[0].startsWith('Back from last night'))
 a=settleClue(a,'relay','expired')
 c=clueFor(a,4)
 assert.equal(c.id,'proxy')
 const lines=clueLines(c,a)
 assert(lines.includes(c.recover)&&!lines.includes(c.linked),'without the first finding the evidence differs')
 a=settleClue(a,'proxy','log')
 assert.equal(a.epic.relay,'recovered')
 assert.equal(clueFor(a,5).id,'signer')
 a=settleClue(a,'signer','log')
 assert(a.revealed&&epicFound(a)===3)
 // Missing the last clue twice leaves the file unrevealed but the game goes on.
 let b=settleClue(settleClue(emptyArcs(),'relay','log'),'proxy','log')
 b=settleClue(b,'signer','bad');assert.equal(clueFor(b,9).id,'signer')
 b=settleClue(b,'signer','dismiss');assert.equal(clueFor(b,10),null);assert(!b.revealed)
}
assert(validArcs(emptyArcs()))
assert(!validArcs({epic:{nope:'logged'},retried:[],revealed:false}))
assert(!validArcs({epic:{relay:'won'},retried:[],revealed:false}))

// In a shift. A clue arrives once, grades its card, never touches the campaign stream.
{
 const c=clueFor(emptyArcs(),2),clue={...c,lines:clueLines(c,emptyArcs())}
 const sh=createShift({night:2,cards,seed:9,clue}),plain=createShift({night:2,cards,seed:9})
 while(sh.t<CLUE_AT){update(sh,.25);update(plain,.25)}
 const a=sh.queue.find(q=>q.type==='clue')
 assert(a&&!plain.queue.some(q=>q.type==='clue'))
 assert.equal(sh.r(),plain.r())
 assert.equal(resolveClue(sh,a,'log').kind,'log')
 assert.deepEqual(sh.clueResult,{id:'relay',outcome:'log'})
 assert(sh.reviews.some(([id,g])=>id===a.card&&g===2))
 assert.equal(resolveClue(sh,a,'log'),null)
 const late=createShift({night:2,cards,seed:9,clue})
 while(!late.done)update(late,1)
 assert.deepEqual(late.clueResult,{id:'relay',outcome:'expired'})
}
// A built-up file changes Tidewater's alerts: traced already, tied to the file,
// and a right call earns Hank's trust twice over. Same campaign stream.
{
 let seen=0
 for(let seed=1;seed<=60&&seen<5;seed++){
  const on=createShift({night:8,cards,seed,epic:EPIC_LINK}),off=createShift({night:8,cards,seed})
  while(!on.done){update(on,.5);update(off,.5)
   const a=on.queue.find(q=>q.camp?.actor==='Tidewater'),b=off.queue.find(q=>q.camp?.actor==='Tidewater')
   if(a&&b){
    assert(a.epic&&!b.epic)
    assert(a.revealed.length>b.revealed.length,'already traced')
    assert(a.text.lines.at(-1).includes('Tidewater file'))
    const t=on.trust[2],u=off.trust[2]
    tag(on,a,label(cards[a.card]));respond(on,a,a.responses.findIndex(([k])=>k==='fix'))
    tag(off,b,label(cards[b.card]));respond(off,b,b.responses.findIndex(([k])=>k==='fix'))
    assert.equal(on.trust[2]-t,2);assert.equal(off.trust[2]-u,1)
    seen++;break
   }
   if(a||b)assert.fail('Tidewater alerts must arrive in both runs together')
  }
 }
 assert(seen>=3,'found Tidewater alerts on several seeds: '+seen)
}

// Through the game: night 2, log the finding, end the shift, and the save keeps it.
const key=k=>{press(k);tick(2)}
const tap=prefix=>{
 const label=[...text.keys()].find(t=>t.startsWith(prefix))
 assert(label,'Missing '+prefix)
 let [x,y]=text.get(label)
 if(y<115||y>innerHeight-65){send(canvas,'wheel',{clientX:x,clientY:innerHeight/2,deltaY:y-innerHeight/2});tick(2);[x,y]=text.get(label)}
 pointer('down',x+3,y+3,'touch');pointer('up',x+3,y+3,'touch');tick(2)
}
game.s.night=2
key('3');tick(120);key('Enter')
const sh=game.sh
assert(sh.clue&&sh.clue.id==='relay')
while(sh.t<CLUE_AT)update(sh,.25)
tick();tap(clues[0].title)
assert(text.has(clues[0].lines[0]))
key('1')
assert.equal(sh.clueResult?.outcome,'log')
key('Enter');key('Escape');tap('End the shift now')
assert.equal(game.s.arcs.epic.relay,'logged')
const exported=JSON.parse(JSON.stringify(game.s))
assert(validSave2(exported,cards.length),'a save with arcs exports and imports')
assert.deepEqual(exported.arcs,game.s.arcs)
console.log('PASS 5D arcs: a three-night clue chain, retries and recovery by correlation, file-linked Tidewater alerts, own random stream, save round trip')
