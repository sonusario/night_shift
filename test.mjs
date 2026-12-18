// Back-end suite: node test.mjs (Node 20+). Front-end tests go in tests/ too and get imported here.
import assert from 'node:assert/strict'
import {createGame,importLegacy} from './sim/game.js'
import {registry} from './sim/registry.js'
import {schedule,recall,typedMatch,distractors,pickCards} from './sim/learn.js'
import {rng} from './sim/core.js'
import {packs} from './content/index.js'
import {bot} from './tests/bot.mjs'

let n=0
const test=(name,fn)=>{fn();n++;console.log('ok',name)}
const DAY=864e5,T0=Date.parse('2027-01-01')
const game=(o={})=>{let t=T0;const g=createGame({packs,seed:7,now:()=>t,...o});g.advanceDays=d=>{t+=d*DAY};return g}

test('registry: patch, splice after/before, schema',()=>{
 const r=registry().add('quest',[{id:'a',line:'m',title:'A',steps:[]},{id:'b',line:'m',title:'B',steps:[]}])
 r.add('quest',[{id:'x',line:'m',after:'a',title:'X',steps:[]},{id:'y',line:'m',after:'a',title:'Y',steps:[]},{id:'w',line:'m',before:'a',title:'W',steps:[]}])
 r.add('quest',[{id:'b',title:'B2'}]).freeze()
 assert.deepEqual(r.line('quest','m'),['w','a','x','y','b'])
 assert.equal(r.get('quest','b').title,'B2')
 assert.throws(()=>registry().add('card',[{id:'c',obj:'1.1'}]).freeze(),/missing concept/)
 assert.throws(()=>registry().add('quest',[{id:'q',line:'m',after:'nope',title:'',steps:[]}]).freeze(),/Unresolvable/)
})

test('content: every objective has cards and is taught in play',()=>{
 const g=game(),{reg}=g
 assert.equal(reg.all('objective').length,28);assert.equal(reg.all('card').length,690)
 const taught=new Set([...reg.all('quest').flatMap(q=>q.objs||[]),...['alert','noise'].flatMap(k=>reg.all(k).map(a=>reg.get('card',reg.cardsBy.concept[a.tag]).obj))])
 for(const o of reg.all('objective')){assert((reg.cardsBy.obj[o.id]||[]).length>0,o.id);assert(taught.has(o.id),'untaught '+o.id)}
 for(const k of ['alert','noise'])for(const a of reg.all(k))assert(reg.cardsBy.concept[a.tag],k+' '+a.id)
 for(const c of reg.all('control'))assert(reg.cardsBy.concept[c.tag],c.id)
 for(const i of reg.all('item'))assert(reg.cardsBy.concept[i.card],i.id)
 for(const q of reg.all('quest'))for(const s of q.steps){if(s.case)assert(reg.get('case',s.case),q.id);if(s.exam)assert(reg.get('exam',s.exam),q.id);if(s.npc)assert(reg.get('npc',s.npc),q.id+' '+s.npc)}
 assert.equal(new Set(reg.all('card').map(c=>c.id)).size,690)
})

test('world: every zone reachable both ways, arrivals and entities on floor',()=>{
 const g=game(),W=g.world
 for(const z of Object.keys(W.zones)){assert(W.route('home',z),'to '+z);assert(W.route(z,'home'),'from '+z)
  for(const p of W.zones[z].portals){const t=W.zone(p.to);assert(!t.block(p.tx,p.ty),'arrival '+z+'→'+p.to);assert(!t.portals.some(q=>q.x===p.tx&&q.y===p.ty),'arrival on portal '+p.to)}}
 for(const [id,e] of g.q('pos'))assert(!W.zone(e.pos.z).block(e.pos.x,e.pos.y),id)
})

test('movement: held direction moves, walls stop, click-to-walk crosses zones',()=>{
 const g=game(),p=g.ent('player'),x0=p.pos.x
 g.do({t:'walk',dx:1,dy:0});for(let i=0;i<100;i++)g.step(.05);g.do({t:'walk'})
 assert(p.pos.x>x0&&p.pos.x<14-.3+1e-9,'stops at wall '+p.pos.x)
 const priya=g.ent('npc:priya');assert(g.do({t:'walkTo',...priya.pos}))
 for(let i=0;i<2000&&(p.pos.z!=='lantern'||Math.hypot(p.pos.x-priya.pos.x,p.pos.y-priya.pos.y)>.5);i++)g.step(.05)
 assert.equal(p.pos.z,'lantern')
})

test('learn: schedule, typed answers, distractors, fresh picks',()=>{
 let r=schedule(null,3,T0);assert(r.S>2&&r.due>T0)
 const good=schedule(r,3,r.due),again=schedule(r,1,r.due);assert(good.S>r.S&&again.S<r.S)
 assert(recall(r,T0)===1&&recall(r,r.due)<.95)
 assert(typedMatch('Full-disk encryption (FDE)','fde')&&typedMatch('Full-disk encryption (FDE)','full disk encryptoin')&&!typedMatch('Phishing','vishing'))
 const g=game()
 for(const c of g.reg.all('card').slice(0,200)){const d=distractors(g,c.id,rng(1));assert(d.includes(c.answer)&&new Set(d).size===d.length)}
 g.s.seen[g.reg.cardsBy.obj['1.1'][0]]=schedule(null,1,T0-5*DAY)
 const p=pickCards(g,{objs:['1.1'],n:3,fresh:2});assert.equal(p.filter(id=>!g.s.seen[id]).length,2)
})

test('terminal: tag, tools, respond, duty, pressure',()=>{
 const g=game();g.do({t:'clockIn'});assert(g.s.shift)
 for(let i=0;i<200&&!g.net.list().length;i++)g.step(.5)
 const a=g.net.list()[0];assert(a)
 g.stack.push({kind:'terminal',lines:[],pause:false})
 const out=l=>{g.do({t:'term',line:l});return g.stack.at(-1).lines.slice(-3).join('\n')}
 assert.match(out('respond '+a.id+' 1'),/Tag/)
 assert.match(out('tag '+a.id+' definitely wrong'),/Not quite/)
 assert.equal(g.s.seen[a.card].lapses,1)
 const fix=a.responses.findIndex(r=>r[0]==='fix')+1;out('respond '+a.id+' '+fix);assert.equal(a.done,'fix')
 assert.match(out('open zz'),/No alert/);assert.match(out('nonsense'),/unknown/)
 // ignoring everything costs trust by dawn on a later night
 const h=game();h.s.night=12;h.s.act=2;h.do({t:'clockIn'});const t0={...h.s.trust}
 for(let i=0;i<2000&&h.s.shift;i++)h.step(.5)
 assert(Object.keys(t0).some(k=>h.s.trust[k]<t0[k]),'ignored shift had no cost');assert(h.s.history[0].missed>0)
})

test('full game: perfect bot finishes, meets most of the deck, passes every exam',()=>{
 const g=game();const r=bot(g,{onNight:g=>g.advanceDays(1)})
 assert.equal(g.s.flags.ending,'trusted');assert(r.nights<=45,'nights '+r.nights)
 for(const id of g.reg.line('quest','main'))assert(g.s.quests[id]?.done,id)
 for(const q of g.reg.all('quest').filter(q=>q.line==='side'))assert(g.s.quests[q.id]?.done,q.id)
 assert.equal(g.s.history.reduce((a,h)=>a+h.impacts,0),0,'perfect play took an impact')
 const reach=Object.keys(g.s.seen).length/690;assert(reach>=.8,'reach '+reach);console.log('   nights',r.nights,'reach',reach.toFixed(2))
})

test('full game: 75% bot with save/load every night still finishes',()=>{
 let t=T0,g=createGame({packs,seed:11,now:()=>t});const r0=rng(3)
 for(let k=0;k<200&&!g.s.flags.ending;k++){
  bot(g,{acc:.75,rand:r0,untilNextNight:true})
  t+=DAY;const s=g.save();g=createGame({packs,save:s,now:()=>t});assert.equal(g.save(),s)
 }
 assert(g.s.flags.ending,'no ending');console.log('   nights',g.s.night,'exams',g.s.exams.map(e=>e.id+':'+e.score).join(' '))
})

test('legacy save: lantern.v2 study progress carries over by card order',()=>{
 const g=game(),n=importLegacy(g,{seen:{0:{interval:4,due:T0+4*DAY,last:T0,count:2,grade:2},689:{interval:1,due:T0,last:T0-DAY,count:1}}})
 assert.equal(n,2);assert.equal(g.s.seen[g.reg.all('card')[0].id].S,4)
})

test('injection: a quest spliced mid-line and a new card are played',()=>{
 const extra=reg=>{
  reg.add('card',[{id:'x/new',obj:'2.2',concept:'Watering hole',prompt:'Compromising a site the target visits',answer:'Watering hole attack',links:['X1']}])
  reg.add('quest',[{id:'X1',line:'main',after:'S02',act:0,title:'Injected',giver:'walt',steps:[{do:'talk',npc:'walt'},{do:'ask',links:['X1'],n:1,pass:1}]}])
  reg.add('quest',[{id:'S03',title:'Renamed by a story pack'}])
 }
 const g=createGame({packs:[...packs,extra],seed:5,now:()=>T0})
 assert.deepEqual(g.reg.line('quest','main').slice(1,4),['S02','X1','S03'])
 assert.equal(g.reg.get('quest','S03').steps.length,5)
 for(let k=0;k<10&&!g.s.quests.S03?.done;k++)bot(g,{sideQuests:false,untilNextNight:true})
 assert(g.s.quests.X1.done&&g.s.seen['x/new'])
})
console.log(n,'passed')
await import('./tests/client.mjs')
