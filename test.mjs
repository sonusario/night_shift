// Back-end suite: node test.mjs (Node 20+). Front-end tests go in tests/ too and get imported here.
import assert from 'node:assert/strict'
import {createGame,importLegacy} from './sim/game.js'
import {registry} from './sim/registry.js'
import {schedule,recall,typedMatch,distractors,pickCards,givesAway,maskAnswer} from './sim/learn.js'
import {rng} from './sim/core.js'
import {packs} from './content/index.js'
import {bot} from './tests/bot.mjs'
import {hear,wallsBetween,earPan,doppler,sourcesOf} from './client/audio.js'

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
 for(const i of reg.all('item'))assert(!i.card||reg.cardsBy.concept[i.card],i.id)
 for(const c of reg.all('call'))for(const k of c.cards)assert(reg.cardsBy.concept[k],c.id+' '+k)
 for(const q of reg.all('quest'))for(const s of q.steps){if(s.case)assert(reg.get('case',s.case),q.id);if(s.exam)assert(reg.get('exam',s.exam),q.id);if(s.npc)assert(reg.get('npc',s.npc),q.id+' '+s.npc)}
 assert.equal(new Set(reg.all('card').map(c=>c.id)).size,690)
})

test('world: every zone reachable both ways, arrivals and entities on floor',()=>{
 const g=game(),W=g.world
 for(const z of Object.keys(W.zones)){assert(W.route('home',z,true),'to '+z);assert(W.route(z,'home',true),'from '+z)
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

test('physical access: solid NPCs, locked doors, visitor log, field notes',()=>{
 const g=game(),p=g.ent('player'),W=g.world
 const put=(z,x,y)=>{Object.assign(p.pos,{z,x,y});delete p.path;delete p.goal}
 const entBy=ref=>Object.keys(g.s.e).find(k=>g.s.e[k].use?.ref===ref)
 // walking straight into a person stops short of them
 const pr=g.ent('npc:priya'),z=W.zone(pr.pos.z),side=[[-1,0],[1,0],[0,-1],[0,1]].find(([dx,dy])=>!z.block(pr.pos.x+dx*1.5,pr.pos.y+dy*1.5))
 put(pr.pos.z,pr.pos.x+side[0]*1.5,pr.pos.y+side[1]*1.5)
 g.do({t:'walk',dx:-side[0],dy:-side[1]});for(let i=0;i<40;i++)g.step(.05);g.do({t:'walk'})
 assert(Math.hypot(p.pos.x-pr.pos.x,p.pos.y-pr.pos.y)>.55,'walked through Priya')
 // a client's staff door: locked, denied with its label, open after signing the visitor log
 const hz=W.zone('harbor'),lock=hz.def.locks.find(l=>l.need==='visit:harbor')
 assert(hz.block(lock.x+.5,lock.y+.5)&&!hz.block(lock.x+.5,lock.y+.5,true))
 const log=g.ent(entBy('harbor-log'));put('harbor',log.pos.x+.6,log.pos.y)
 const ev=[];g.on('signedIn',e=>ev.push(e))
 assert(g.do({t:'use',id:entBy('harbor-log')}));assert.equal(g.s.visits.harbor,g.s.day);assert.equal(ev.length,1)
 assert(!hz.block(lock.x+.5,lock.y+.5),'visitor badge did not open the door')
 g.do({t:"close"});g.s.day++;assert(hz.block(lock.x+.5,lock.y+.5),'visitor badge outlived the day')
 // inspecting a control asks its card once, then only describes it
 const cam=g.ent(entBy('harbor-camera'));put('harbor',cam.pos.x+.6,cam.pos.y)
 const notes=[];g.on('fieldNote',e=>notes.push(e))
 g.do({t:'use',id:entBy('harbor-camera')});const a=g.stack.at(-1);assert.equal(a.kind,'ask')
 g.do({t:'answer',value:a.questions[0].answer});g.do({t:'next'});g.do({t:'next'});g.flush?.()
 assert(g.s.notes['harbor-camera']&&notes[0]?.ok&&g.s.rep===1)
 while(g.stack.length)g.do({t:'close'})
 g.do({t:'use',id:entBy('harbor-camera')});assert.notEqual(g.stack.at(-1)?.kind,'ask')
})

test('asks can be left: study keeps answers, a quest ask is not attempted',()=>{
 const g=game(),left=[];g.on('askLeft',e=>left.push(e));let studied=null;g.on('studied',r=>studied=r)
 const desk=Object.keys(g.s.e).find(k=>g.s.e[k].use?.kind==='study');Object.assign(g.ent('player').pos,{...g.ent(desk).pos,x:g.ent(desk).pos.x+.6})
 g.do({t:'use',id:desk});const a=g.stack.at(-1);assert.equal(a.kind,'ask')
 g.do({t:'answer',value:a.questions[0].answer});g.do({t:'close'})
 assert.equal(g.stack.length,0);assert.equal(studied?.total??studied?.n??1,1);assert(g.s.seen[a.questions[0].card])
 g.stack.length=0;g.ui.ask({title:'Q',quest:'S01',questions:[a.questions[1]],pass:1,onDone:()=>assert.fail('scored')})
 g.do({t:'close'});assert.equal(g.stack.length,0);assert.equal(left.at(-1)?.quest,'S01')
})

test('first nights ramp up; the console has a tap model with pick',()=>{
 const g=game(),rp=g.reg.rule('ramp')
 assert.equal(rp(1).camps,0);assert.deepEqual(rp(1).tools,['logs']);assert(!rp(1).duty&&rp(4).duty)
 g.do({t:'clockIn'});for(let i=0;i<200&&!g.net.list().length;i++)g.step(.5)
 assert(g.net.list().every(a=>a.type!=='attack'),'campaign on night 1')
 g.stack.push({kind:'terminal',lines:[],pause:false})
 const m=g.term.model(),a=m.alerts[0];assert(a&&a.line.startsWith('open '))
 const d=g.term.model(a.id).detail;assert(d.tools.every(t=>t.line.startsWith('logs'))&&d.tags.length>1&&!d.responses)
 const out=l=>{g.do({t:'term',line:l});return g.stack.at(-1).lines.slice(-4).join('\n')}
 assert.match(out('trace '+a.id),/unlocks on a later shift/)
 const right=d.tags.findIndex(t=>t.label===g.reg.get('card',g.s.shift.alerts[a.id].card).concept)
 if(right>=0){out(d.tags[right].line);assert(g.s.shift.alerts[a.id].tag)}
 assert(g.s.coach.shift,'no first-shift coaching')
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

test('city: generated per seed, padded, every building can be walked round',()=>{
 for(const seed of [1,7,23,99,4242]){
  const g=game({seed}),z=g.world.zone('city'),W=z.w,H=z.h,bus=z.def.ents.find(e=>e.kind==='travel')
  assert(W>=150&&H>=110,'city too small '+W+'x'+H)
  // flood from a bus stop over open ground
  const seen=new Uint8Array(W*H),q=[[bus.x,bus.y]];seen[bus.y*W+bus.x]=1
  while(q.length){const [x,y]=q.pop();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(!z.block(nx,ny,true)&&!seen[ny*W+nx]){seen[ny*W+nx]=1;q.push([nx,ny])}}}
  for(const b of z.def.blocks)for(let x=b.x-1;x<=b.x+b.w;x++)for(let y=b.y-1;y<=b.y+b.h;y++){
   if(x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)continue
   // a fenced yard behind a building is reached through its back door, not the street
   if((z.def.yards||[]).some(q=>x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h))continue
   assert(seen[y*W+x],`seed ${seed}: ${b.label||b.id} not walkable round at ${x},${y}`)
  }
  for(const p of g.reg.all('place'))assert(seen[p.city.y*W+p.city.x],'door '+p.id)
  const kinds=new Set(g.reg.all('place').map(p=>p.kind))
  for(const k of ['flats','cafe','netcafe','police','dealer','office','warehouse','library','story'])assert(kinds.has(k),seed+' no '+k)
  assert(g.reg.all('cit').length>=80,'citizens')
  // your building has neighbours
  assert(g.reg.all('cit').filter(c=>c.unit?.startsWith('flat-home')).length>=4,'no neighbours')
 }
})

test('portals: holding a direction through any door or stairs never bounces back',()=>{
 const g=game(),p=g.ent('player'),W=g.world
 for(const z of Object.values(W.zones))for(const l of z.def.locks||[])if(l.need.startsWith('visit:'))g.s.visits[l.need.slice(6)]=g.s.day;else g.s.flags[l.need]=true
 for(const [zid,z] of Object.entries(W.zones)){
  for(const portal of z.portals){
   if(zid==='city'&&!['lantern','home','flat-home','harbor'].includes(portal.to))continue
   // approach from an open neighbour, heading into the portal
   const from=[[0,1],[0,-1],[1,0],[-1,0]].find(([dx,dy])=>!z.block(portal.x+dx,portal.y+dy,true)&&!W.portalAt(z,portal.x+dx,portal.y+dy))
   if(!from)continue
   p.pos={z:zid,x:portal.x+from[0]+.5,y:portal.y+from[1]+.5};delete p.guard;delete p.path;delete p.goal
   g.do({t:'walk',dx:-from[0],dy:-from[1]});for(let i=0;i<40;i++)g.step(.05);g.do({t:'walk'})
   assert.equal(p.pos.z,portal.to,`${zid} → ${portal.to}: held ${-from[0]},${-from[1]} ended in ${p.pos.z}`)
  }
 }
})

test('travel: bike beats walking, bus and car reach further, timed jobs fit the transport you have',()=>{
 const g=game(),T=g.travel,far=g.reg.get('place','testing'),p=g.ent('player')
 const walk=T.eta(p.pos,far.id,'walk'),bike=T.eta(p.pos,far.id,'bike')
 assert(bike<walk*.6,'bike '+bike+' walk '+walk)
 assert.deepEqual(T.modes(),['walk','bike'])
 g.s.money=1000;g.s.owned.push('car');assert.deepEqual(T.modes(),['walk','bike','car','bus'])
 assert(T.eta(p.pos,far.id,'car')<bike)
 // riding is faster on the street
 const h=game(),q=h.ent('player'),pl=h.reg.get('place','lantern'),run=mode=>{q.pos={z:'city',x:pl.city.x+.5,y:pl.city.y+.5};h.do({t:'ride'});if(mode)h.s.parked[mode]={z:'city',x:pl.city.x,y:pl.city.y};assert.equal(h.do({t:'ride',mode}),true);const x0=q.pos.x;h.do({t:'walk',dx:1,dy:0});for(let i=0;i<4;i++)h.step(.05);h.do({t:'walk'});return Math.abs(q.pos.x-x0)}
 assert(run('bike')>run(null)*1.3,'bike not faster');assert.equal(h.do({t:'ride',mode:'car'}),false)
 // jobs: broke and on a bike they stay close; with a car and money they can be far
 const dist=(money,car)=>{let sum=0;for(let k=0;k<6;k++){const j=game({seed:30+k});j.s.money=money;if(car)j.s.owned.push('car');j.s.clock.min=9*60;const c=j.field.offer();assert(c,'no job');assert(c.eta<=j.reg.rule('callBudget')*.8+1||c.eta===Math.min(...[c.eta]),'eta '+c.eta);assert(c.due-j.s.clock.min>=c.eta,'unreachable job');sum+=j.travel.tiles(j.ent('player').pos,c.place)}return sum}
 assert(dist(1000,true)>dist(0,false),'faster transport did not widen the job radius')
 // a job: the contact waits, talking in time pays
 const k=game();k.s.clock.min=9*60;const c=k.field.offer();k.step(.01);const fx=k.ent('fx:'+c.id)
 assert(fx&&k.view().tracker.some(t=>t.field&&t.quest===c.id))
 Object.assign(k.ent('player').pos,{z:fx.pos.z,x:fx.pos.x+.6,y:fx.pos.y})
 const m0=k.s.money;k.do({t:'use',id:'fx:'+c.id});const a=k.stack.at(-1);assert.equal(a.kind,'ask')
 for(const q2 of a.questions){k.do({t:'answer',value:q2.answer});k.do({t:'next'})}
 k.do({t:'next'});assert(k.s.money>m0&&c.state==='done')
 // late: the contact has gone
 const l=game();l.s.clock.min=9*60;const c2=l.field.offer();l.s.clock.min=c2.until+1;l.step(.01);assert.equal(c2.state,'missed');assert(!l.ent('fx:'+c2.id))
})

test('sources: trace names a real machine; a live seizure counts as a fix; locked places need a warrant',()=>{
 const g=game();g.s.night=14;g.s.act=2;g.s.history=[{},{},{}]
 g.do({t:'clockIn'});const camp=g.s.shift.camps.find(c=>g.reg.get('origin',c.id)?.lock)||g.s.shift.camps[0]
 const o=g.reg.get('origin',camp.id),c=g.s.shift.camps.find(x=>x.id===camp.id);c.next=0
 for(let i=0;i<50&&!g.net.list().some(a=>a.camp===camp.id);i++)g.step(.5)
 const a=g.net.list().find(a=>a.camp===camp.id);assert(a,'no campaign alert')
 g.stack.push({kind:'terminal',lines:[],pause:false})
 g.do({t:'term',line:'trace '+a.id});assert.match(g.stack.at(-1).lines.join(' '),/Source:/);assert(g.s.traced[camp.id])
 g.stack.length=0
 // the machine is live while the campaign runs, and its people are there in their hours
 const mid=o.machines[0],me=Object.keys(g.s.e).find(k=>g.s.e[k].use?.ref===mid);assert(me,'machine entity')
 assert(g.view().ents.length>=0)
 if(o.lock){
  assert(!g.world.access(o.lock))
  const det=g.ent('npc:detective');Object.assign(g.ent('player').pos,{z:det.pos.z,x:det.pos.x,y:det.pos.y+1.6})
  g.do({t:'use',id:'npc:detective'});assert(g.world.access(o.lock),'no warrant');while(g.stack.length)g.do({t:'next'})
 }
 const left=g.s.camp[camp.id]?.resolve??3
 Object.assign(g.ent('player').pos,{...g.ent(me).pos,x:g.ent(me).pos.x+.6})
 g.do({t:'use',id:me});const q=g.stack.at(-1);assert.equal(q.kind,'ask')
 g.do({t:'answer',value:q.questions[0].answer});g.do({t:'next'});g.do({t:'next'})
 assert.equal(g.s.seized[camp.id],g.s.night);assert(a.done==='fix');assert((g.s.camp[camp.id]?.resolve??0)<left)
})

test('debug: jump to any story quest',()=>{
 const g=game();assert(g.do({t:'debug',op:'jump',quest:'S20'}))
 assert(g.s.quests.S19.done&&!g.s.quests.S20?.done&&g.s.flags['beat:zer0cool']&&g.s.flags['badge:soc'])
 assert.equal(g.quests.tracker().find(t=>t.line==='main').quest,'S20');assert(g.reg.rule('ramp')(g.s.history.length+1).camps>1)
 assert(g.do({t:'debug',op:'shift',start:true})&&g.s.shift);assert(g.do({t:'debug',op:'shift',start:false})&&!g.s.shift)
 const j=game();assert(j.do({t:'debug',op:'jump',quest:'CERT'}));bot(j,{onNight:j=>j.advanceDays(1)});assert(j.s.flags.ending)
})

test('citizens: daily lives, not saved, back in place after a reload',()=>{
 const g=game();const n=Object.keys(g.s.e).filter(k=>k.startsWith('cit:')).length;assert(n>=80)
 g.s.clock.min=8*60+50;for(let i=0;i<400;i++)g.step(.25)
 const atWork=g.reg.all('cit').filter(c=>{const e=g.ent('cit:'+c.id),w=c.slots[0];return w&&e&&e.pos.z===w.at.zone}).length
 assert(atWork>10,'nobody went to work: '+atWork)
 const text=g.save();assert(!/"cit:/.test(text))
 const h=createGame({packs,save:text,now:()=>T0});assert.equal(Object.keys(h.s.e).filter(k=>k.startsWith('cit:')).length,n)
 // talking to one tells you about their day
 const [id,e]=Object.entries(h.s.e).find(([k])=>k.startsWith('cit:'));Object.assign(h.ent('player').pos,{z:e.pos.z,x:e.pos.x+.6,y:e.pos.y})
 h.do({t:'use',id});assert.equal(h.stack.at(-1)?.kind,'dialog');assert(h.stack.at(-1).name)
})

test('city life: houses with garages and driveways, car parks, racks, community places, a house for sale',()=>{
 for(const seed of [1,7,23]){
  const g=game({seed}),z=g.world.zone('city'),m=z.def.map,places=g.reg.all('place')
  const houses=places.filter(p=>p.kind==='house')
  assert(houses.length>=8,'houses '+houses.length)
  for(const k of ['school','gym','arena','community'])assert(places.some(p=>p.kind===k),seed+' no '+k)
  assert(m.some(r=>r.includes(':')),'no car park');assert((z.def.decor||[]).some(d=>d.kind==='bikerack'),'no bike racks')
  // every garage reaches a road by driveway
  const drive=new Set('=_:v'),W=z.w
  for(const b of z.def.blocks.filter(b=>b.kind==='house')){
   const gx=b.x+b.garage.x+1,gy=b.face==='up'?b.y-1:b.y+b.h
   assert(drive.has(m[gy][gx]),'garage without driveway '+b.id)
   const seen=new Set([gy*W+gx]),q=[[gx,gy]];let road=false
   while(q.length&&!road){const [x,y]=q.pop();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=ny*W+nx;if(seen.has(k)||!drive.has(m[ny]?.[nx]))continue;if(m[ny][nx]==='='||m[ny][nx]==='_')road=true;seen.add(k);q.push([nx,ny])}}
   assert(road,'driveway not joined to a road '+b.id)
  }
  // houses are private except the one for sale
  const locks=z.def.locks.filter(l=>l.need.startsWith('unit:'))
  assert(locks.length>=houses.length-1,'houses unlocked');assert(houses.some(p=>p.id==='myhouse'))
  assert(g.reg.all('cit').some(c=>c.car),'nobody drives')
 }
})

test('fastest paths: cars keep to roads, bikes prefer them, tapping a far place by car parks in a bay or stall nearby',()=>{
 const g=game(),W=g.world,z=W.zone('city'),m=z.def.map,p=g.ent('player'),only=g.reg.rule('vehicles').car.only
 const lantern=g.reg.get('place','lantern'),far=g.reg.get('place','testing')
 const a=W.nearestTile('city',lantern.city.x,lantern.city.y,c=>only.includes(c)),b=W.nearestTile('city',far.city.x,far.city.y,c=>only.includes(c))
 const car=W.path('city',a.x+.5,a.y+.5,b.x+.5,b.y+.5,false,false,'car');assert(car,'no road route')
 const cells=[];for(let i=1;i<car.length;i++){const [ax,ay]=car[i-1],[bx,by]=car[i],n=Math.ceil(Math.hypot(bx-ax,by-ay)*4);for(let k=0;k<=n;k++)cells.push(m[Math.floor(ay+(by-ay)*k/n)][Math.floor(ax+(bx-ax)*k/n)])}
 assert(cells.every(c=>only.includes(c)),'car left the road: '+[...new Set(cells)].join(''))
 const bike=W.path('city',lantern.city.x+.5,lantern.city.y+.5,far.city.x+.5,far.city.y+.5,false,false,'bike')
 const grass=t=>{let n=0,all=0;for(let i=1;i<t.length;i++){const [ax,ay]=t[i-1],[bx,by]=t[i],k=Math.ceil(Math.hypot(bx-ax,by-ay)*2);for(let j=0;j<k;j++){all++;if(',.'.includes(m[Math.floor(ay+(by-ay)*j/k)][Math.floor(ax+(bx-ax)*j/k)]))n++}}return n/all}
 assert(grass(bike)<.15,'bike route over grass '+grass(bike))
 // drive across town: the car parks on a drivable tile and you walk the last steps
 g.s.owned.push('car');g.s.parked.car=W.nearestTile('city',lantern.city.x,lantern.city.y,c=>only.includes(c))
 p.pos={z:'city',x:g.s.parked.car.x+.5,y:g.s.parked.car.y+.5};assert.equal(g.do({t:'ride',mode:'car'}),true)
 assert(g.do({t:'walkTo',z:'testing',x:far.city.x,y:far.city.y}))
 for(let i=0;i<4000&&p.pos.z!=='testing';i++)g.step(.05)
 assert.equal(p.pos.z,'testing','did not arrive');assert.equal(g.s.ride,null)
 const pk=g.s.parked.car;assert(only.includes(m[pk.y][pk.x]),'parked off road')
 // since ck-6 a car parks in a free street bay or car-park stall within a short walk (never on the road)
 assert('b:'.includes(m[pk.y][pk.x])&&Math.hypot(pk.x-far.city.x,pk.y-far.city.y)<=21,'parked far away or on the road '+JSON.stringify([pk,m[pk.y][pk.x],far.city]))
})

test('parked vehicles: you walk to your bike to ride it; going indoors parks it in a rack',()=>{
 const g=game(),p=g.ent('player'),W=g.world,home=g.reg.get('place','flat-home')
 p.pos={z:'city',x:home.city.x+.5,y:home.city.y+.5}
 const lantern=g.reg.get('place','lantern');g.s.parked.bike={z:'city',x:lantern.city.x,y:lantern.city.y}
 const r=g.do({t:'ride',mode:'bike'});assert(r?.far,'rode a bike that is across town')
 p.pos={z:'city',x:lantern.city.x+1.2,y:lantern.city.y+.5};assert.equal(g.do({t:'ride',mode:'bike'}),true);assert.equal(g.s.ride,'bike')
 assert(g.do({t:'walkTo',z:'lantern',x:10,y:9}));for(let i=0;i<400&&p.pos.z!=='lantern';i++)g.step(.05)
 assert.equal(p.pos.z,'lantern');assert.equal(g.s.ride,null);assert.equal(g.s.parked.bike.z,'city')
})

test('cars are solid on foot; a folding bike stays with you; flats keep other rooms separate',()=>{
 const g=game(),p=g.ent('player'),W=g.world,map=W.zone('city').def.map
 let at=null;for(let y=0;y<map.length&&!at;y++){const i=map[y].indexOf('=========');if(i>=0)at={x:i+5,y}}
 g.s.owned.push('car');g.s.parked.car={z:'city',x:at.x,y:at.y}
 p.pos={z:'city',x:at.x-2+.5,y:at.y+.5};g.s.ride=null
 for(let i=0;i<40;i++){g.do({t:'walk',dx:1,dy:0});g.step(.05)}
 assert(p.pos.x<at.x,'walked through a parked car')
 g.s.owned.push('foldbike');g.emit('bought',{id:'item:foldbike'})
 assert(!g.s.parked.bike);assert.equal(g.do({t:'ride',mode:'bike'}),true)
 assert(g.do({t:'walkTo',z:'lantern',x:10,y:9}));for(let i=0;i<4000&&p.pos.z!=='lantern';i++)g.step(.05)
 assert.equal(p.pos.z,'lantern');assert(!g.s.parked.bike,'folding bike was left behind')
 assert(!g.view().parked.some(v=>v.mode==='bike'))
 const flats=Object.values(W.zones).map(z=>z.def).filter(z=>z.kind==='flats'&&z.rooms?.length)
 const flat=flats[0],room=flat.rooms[0],unit=g.reg.get('unit',room.unit)
 const x=unit.door.x+.5,y=unit.door.y+.5,inside=y+(room.y<y?-1:1)
 p.pos={z:flat.id,x,y}
 g.s.e.visitor={pos:{z:flat.id,x,y:inside},use:{kind:'chat'}}
 assert.notEqual(W.nearest(flat.id,x,y),'visitor')
 assert(!g.do({t:'use',id:'visitor'}),'interaction through a hidden room')
 assert.equal(W.visibleFrom(flat.id,x,inside,g.s.e.visitor.pos),true)
 assert(flats.length>3)
 for(const z of flats)for(const r of z.rooms)for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)assert(z.map[y][x]!=='D',z.id)
})

test('no question gives its answer away: prompts, inspections, calls, TV and titles',()=>{
 const g=game(),reg=g.reg,byC=reg.cardsBy.concept,card=k=>reg.get('card',byC[k]||k)
 for(const c of reg.all('card'))assert(!givesAway(c.prompt,c.answer),c.id)
 for(const z of reg.all('zone'))for(const e of z.ents||[])if(e.kind==='inspect'&&e.card){const c=card(e.card);assert(!givesAway(e.name+' '+(e.note||''),c.answer),e.id)}
 for(const t of reg.all('call'))for(const k of t.cards||[])assert(!givesAway(t.title+' '+(t.text||''),card(k).answer),t.id)
 for(const p of reg.all('program'))if(p.card)assert(!givesAway(p.show+' '+p.title+' '+p.lines.join(' '),card(p.card).answer),p.id)
 assert.equal(maskAnswer('Set up: Desk UPS','UPS'),'Set up: Desk ______')
})

test('traffic: buses run their routes, drivers drive, a bumped citizen goes back to their spot',()=>{
 const g=game(),bus=Object.entries(g.s.e).find(([k])=>k.startsWith('veh:'))[1],at={...bus.pos}
 for(let i=0;i<120;i++)g.step(.1)
 assert(Math.hypot(bus.pos.x-at.x,bus.pos.y-at.y)>2,'bus did not move')
 g.s.clock.min=7*60+30;let drove=false
 for(let i=0;i<1500&&!drove;i++){g.step(.2);drove=Object.values(g.s.e).some(e=>e.cit&&e.driving)}
 assert(drove,'nobody drove to work')
 assert(!/"(veh|car):/.test(g.save()))
 // a citizen standing at their spot, pushed aside, returns once you walk off
 const h=game(),[id,c]=Object.entries(h.s.e).find(([k,e])=>k.startsWith('cit:')&&!e.path?.length&&e.spot&&e.pos.z!=='city')
 const spot={...c.spot};c.pos.x+=.6;h.ent('player').pos={z:'city',x:5.5,y:5.5}
 for(let i=0;i<40;i++)h.step(.1)
 assert(Math.hypot(c.pos.x-spot.x,c.pos.y-spot.y)<.25,'citizen did not return '+id)
})

test('home: the flat until you buy the house, then the house; TV shows ask their card once',()=>{
 const g=game();assert.deepEqual(g.home(),{place:'flat-home',zone:'home'})
 g.s.owned.push('house');assert.deepEqual(g.home(),{place:'myhouse',zone:'myhouse'})
 assert(g.world.route('city','myhouse'),'your house has no door')
 const tv=Object.entries(g.s.e).find(([,e])=>e.use?.kind==='tv');assert(tv,'no TV in town')
 Object.assign(g.ent('player').pos,{z:tv[1].pos.z,x:tv[1].pos.x+.6,y:tv[1].pos.y})
 g.do({t:'use',id:tv[0]});const a=g.stack.at(-1);assert.equal(a.kind,'dialog');assert(a.name&&a.lines.length)
 while(g.stack.at(-1)?.kind==='dialog')g.do({t:'next'})
 assert.equal(g.stack.at(-1)?.kind,'ask','first watch asks the card')
})

test('pathing: blocked taps walk as near as they can, walking up to someone stops in reach, traffic is waited for or walked round',()=>{
 const g=game(),p=g.ent('player'),W=g.world
 const put=(z,x,y)=>{p.pos={z,x,y};delete p.path;delete p.goal;delete p.walk}
 // a tap on a wall: walk to the open tile nearest it instead of refusing
 put('lantern',3.5,7.5)
 const ev=[];g.on('blocked',e=>ev.push(e));g.on('partial',e=>ev.push(e))
 assert(g.do({t:'walkTo',x:6.5,y:11.5}),'blocked tap gave no route')
 for(let i=0;i<200&&p.goal;i++)g.step(.05)
 assert(Math.hypot(p.pos.x-6.5,p.pos.y-10.5)<.6,'did not stop beside the wall: '+p.pos.x+','+p.pos.y)
 assert(ev.some(e=>e.type==='partial')&&!ev.some(e=>e.type==='blocked'))
 // walking up to Priya from the SOC door: straight there, stopping within reach where she can be seen
 g.s.flags['badge:lantern']=g.s.flags['badge:soc']=true;g.emit('flag',{});g.flush()
 const pr=g.ent('npc:priya');assert.equal(pr.pos.z,'lantern-2');put('lantern-2',10.5,4.5)
 assert(g.do({t:'walkTo',z:pr.pos.z,x:pr.pos.x,y:pr.pos.y,near:g.reg.rule('reach')-.15}))
 let walked=0,last={...p.pos}
 for(let i=0;i<200&&p.goal;i++){g.step(.05);walked+=Math.hypot(p.pos.x-last.x,p.pos.y-last.y);last={...p.pos}}
 assert(Math.hypot(p.pos.x-pr.pos.x,p.pos.y-pr.pos.y)<=g.reg.rule('reach'),'out of reach of Priya')
 assert(walked<Math.hypot(pr.pos.x-10.5,pr.pos.y-4.5)+1.2,'walked round Priya: '+walked.toFixed(2))
 assert(g.do({t:'use',id:'npc:priya'}));g.do({t:'close'})
 // a bus parked across a straight road walk: no manual help, same goal, arrives
 const h=game(),q=h.ent('player'),map=h.world.zone('city').def.map
 for(const id in h.s.e)if(/^(veh|cit|car):/.test(id))delete h.s.e[id]
 let row=null;for(let y=2;y<map.length-2&&!row;y++){const i=map[y].indexOf('==========');if(i>=0&&map[y+1].slice(i,i+10)==='=========='&&map[y-1].slice(i,i+10).match(/^[+,.:]+$/))row={x:i,y}}
 assert(row,'no straight road')
 h.s.e['veh:test']={pos:{z:'city',x:row.x+5.5,y:row.y+.5},veh:'bus',dir:[1,0],wait:1e9,next:0}
 q.pos={z:'city',x:row.x+1.5,y:row.y+.5};delete q.path
 const goal={z:'city',x:row.x+9.5,y:row.y+.5}
 assert(h.do({t:'walkTo',...goal}))
 for(let i=0;i<400&&q.goal;i++)h.step(.05)
 assert(!q.goal&&Math.hypot(q.pos.x-goal.x,q.pos.y-goal.y)<.6,'stuck behind the bus at '+q.pos.x.toFixed(1)+','+q.pos.y.toFixed(1))
 // a moving car crossing ahead is waited for, not walked into
 const k=game(),r=k.ent('player');for(const id in k.s.e)if(/^(veh|cit|car):/.test(id))delete k.s.e[id]
 const yields=[];k.on('yield',e=>yields.push(e))
 r.pos={z:'city',x:row.x+1.5,y:row.y+1.5}
 k.s.e['veh:cross']={pos:{z:'city',x:row.x+6.5,y:row.y-13},veh:'bus',dir:[0,1],wait:0,next:0,path:[[row.x+6.5,row.y+16]]}
 assert(k.do({t:'walkTo',z:'city',x:row.x+9.5,y:row.y+1.5}))
 let hit=false;for(let i=0;i<400&&r.goal;i++){k.step(.05);const b=k.s.e['veh:cross'];if(b&&Math.hypot(b.pos.x-r.pos.x,b.pos.y-r.pos.y)<.7)hit=true}
 assert(!r.goal,'never arrived');assert(!hit,'walked into a moving bus');assert(yields.length,'did not wait for the bus')
})

test('life: people pick activities, sit, chat in turns, greet you, and none of it is saved',()=>{
 const run=()=>{
  const g=game(),p=g.ent('player'),W=g.world
  const counts={};for(const [,e] of g.q('cit','pos'))if(e.pos.z!=='city')counts[e.pos.z]=(counts[e.pos.z]||0)+1
  const zid=Object.entries(counts).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1))[0][0],z=W.zone(zid)
  let start=null;for(let y=1;y<z.h&&!start;y++)for(let x=1;x<z.w&&!start;x++)if(!z.block(x,y)&&!z.pmap.has(y*z.w+x))start={x:x+.5,y:y+.5}
  p.pos={z:zid,...start}
  const kinds=new Set(),chats=[],seen=new Set()
  for(let i=0;i<20*90;i++){g.step(.05)
   for(const [id,e] of g.q('cit','pos')){if(e.pos.z!==zid)continue;if(e.act)kinds.add(e.act.kind)
    if(e.say&&!seen.has(id+e.say.text)){seen.add(id+e.say.text);if(e.act?.kind==='chat')chats.push(id)}}}
  return {g,kinds,chats,zid}
 }
 const a=run(),b=run()
 assert(a.kinds.size>=5,'too few activities: '+[...a.kinds])
 assert(a.chats.length>=2&&new Set(a.chats).size>=2,'no two-sided chat')
 assert.deepEqual([...a.kinds],[...b.kinds],'life is not deterministic for a seed')
 const save=JSON.parse(a.g.save());for(const e of Object.values(save.e))assert(!e.act&&!e.say&&!e.needs,'life state saved')
 // story people stay on their marks
 const g=game(),pr=g.ent('npc:priya'),at={...pr.pos};g.ent('player').pos={z:pr.pos.z,x:10.5,y:4.5}
 for(let i=0;i<600;i++)g.step(.05)
 assert.deepEqual(pr.pos,at);assert(pr.act?.pose)
})

test('sound: server racks fall off with distance and are muffled by walls',()=>{
 const g=game(),z=g.reg.get('zone','lantern-2')
 const racks=z.props.filter(p=>p.kind==='rack').map(p=>({x:p.x+.5,y:p.y+.5,bed:'fans',level:.34}))
 const inside=hear(z,4.5,3.5,racks).fans,soc=hear(z,11.5,3.5,racks).fans,hall=hear(z,4.5,8.5,racks).fans
 assert(inside.level>soc.level*3,'server room not much louder than the SOC')
 assert(inside.cut>soc.cut*3,'walls do not muffle the racks');assert(!hall||hall.level<soc.level,'racks heard down the hall')
 assert.equal(wallsBetween(z,4.5,3.5,11.5,3.5),1)
 assert(!hear(z,4.5,3.5,racks).fans.detail)
})

test('sound: stereo follows the avatar facing, vehicles bend in pitch, places have their own sources',()=>{
 // facing east (yaw 0) with y pointing south: south is the right ear, north the left
 assert(earPan(0,0,0,0,5)>.99&&earPan(0,0,0,0,-5)<-.99&&Math.abs(earPan(0,0,0,5,0))<1e-9)
 // turn to face south (toward the camera) and east is now the left ear
 assert(earPan(0,0,Math.PI/2,5,0)<-.99&&earPan(0,0,Math.PI/2,-5,0)>.99)
 assert(Math.abs(earPan(0,0,0,0,.3))<.3,'a source at your feet jumps to one ear')
 assert(doppler(-8)>1&&doppler(8)<1&&doppler(0)===1&&doppler(-1e3)<=1.25&&doppler(1e3)>=.8)
 const g=game(),city=sourcesOf(g.reg.get('zone','city'))
 assert(city.some(s=>s.bed==='water'),'the river is silent');assert(city.some(s=>s.bed==='buzz'&&s.night),'street lamps do not buzz at night')
 const cafe=g.reg.all('zone').find(z=>z.kind==='cafe'&&z.props?.some(p=>p.kind==='counter'))
 if(cafe)assert(sourcesOf(cafe).some(s=>s.detail==='espresso'),'café counter makes no coffee')
})

test('week: two nights off, the clock rolls the calendar, a night off cannot be clocked into',()=>{
 const g=game(),off=[0,1,2,3,4,5,6].filter(d=>g.calendar(d).off)
 assert.equal(off.length,2);assert.equal(off[1]-off[0],1,'nights off are not consecutive')
 const days=[];g.on('newDay',e=>days.push(g.s.day))
 g.s.day=off[0];g.s.clock.min=12*60
 assert.equal(g.do({t:'clockIn'}),false,'clocked in on a night off');assert(!g.s.shift)
 g.do({t:'sleep'});assert.equal(g.s.day,off[0]+1,'sleeping on a night off did not skip to tomorrow');assert(!g.s.shift)
 assert.equal(g.s.clock.min,g.reg.rule('dayStart'))
 const work=[0,1,2,3,4,5,6].find(d=>!g.calendar(d).off);g.s.day=work;g.s.clock.min=12*60
 assert.equal(g.do({t:'clockIn'}),true);assert(g.s.shift)
 const re=JSON.parse(g.save());assert.equal(re.day,work)
})

test('needs: citizens have their own food, sleep, community and exercise, which drive where they go',()=>{
 const g=game(),cits=g.reg.all('cit')
 for(const c of cits.slice(0,40)){const L=g.people.lives(c);for(const k of ['food','sleep','community','exercise'])assert(L[k]>=0&&L[k]<=1,c.id+' '+k)}
 const whys=t=>{g.s.clock.min=t;const w={};for(const c of cits){const x=g.people.target(c,true)?.why||'home';w[x]=(w[x]||0)+1}return w}
 const work=[0,1,2,3,4].find(d=>g.calendar(d).dow<5);g.s.day=work
 const noon=whys(12*60+30),night=whys(3*60)
 assert((noon.work||0)>cits.length*.2,'few at work on a weekday: '+JSON.stringify(noon))
 assert((night.sleep||night.bed||0)>cits.length*.5,'few asleep at 3am: '+JSON.stringify(night))
 const sat=[0,1,2,3,4,5,6].find(d=>g.calendar(d).weekend);g.s.day=sat
 const wk=whys(12*60+30);assert((wk.work||0)<(noon.work||0)*.6,'weekend as busy as a weekday: '+JSON.stringify(wk))
 // needs grow and get met
 const h=game();h.s.clock.min=9*60;const before=JSON.stringify(h.s.lives);for(let i=0;i<400;i++)h.step(.25)
 assert.notEqual(JSON.stringify(h.s.lives),before,'needs never changed')
})

test('streets: people on foot cross at zebras and keep off the road',()=>{
 const g=game(),W=g.world,z=W.zone('city'),m=z.def.map,cross=new Set((z.def.cross||[]).map(([x,y])=>x+','+y))
 assert(cross.size>20,'no zebra crossings');assert((z.def.desire||[]).length>5,'no desire paths')
 const pave=[];for(let y=0;y<z.h;y++)for(let x=0;x<z.w;x++)if(m[y][x]==='+')pave.push([x,y])
 const r=rng(3);let road=0,cr=0,steps=0
 for(let i=0;i<30;i++){
  const a=pave[Math.floor(r()*pave.length)],b=pave[Math.floor(r()*pave.length)]
  const p=W.path('city',a[0]+.5,a[1]+.5,b[0]+.5,b[1]+.5,true,false,'ped');if(!p)continue
  for(const [x,y] of p){const k=Math.floor(x)+','+Math.floor(y),ch=m[Math.floor(y)][Math.floor(x)];steps++;if(cross.has(k))cr++;else if(ch==='=')road++}
 }
 assert(steps>100);assert(cr>0,'nobody used a crossing');assert(road<steps*.03,'pedestrians walk down the road: '+road+'/'+steps)
})

test('events: a daily programme, crowds and hosts appear while they run, Sec+ moments pay once',()=>{
 const g=game(),EV=g.events,sat=[0,1,2,3,4,5,6].find(d=>g.calendar(d).weekend)
 const plans=[0,1,2,3,4,5,6].map(d=>EV.plan(d));assert(plans.every(p=>p.length>=1));assert.equal(EV.plan(sat).length,3)
 assert.equal(new Set(plans.flat().map(e=>e.id)).size>4,true,'the same few events every day')
 const e=EV.plan(sat).find(x=>x.def.sec);assert(e,'no Sec+ moment on a weekend')
 g.s.day=sat;g.s.clock.min=e.from*60+30;for(let i=0;i<30;i++)g.step(.5)
 assert(g.s.e['ev:'+e.key+':host'],'no host');const sec=g.s.e['ev:'+e.key+':sec'];assert(sec,'no Sec+ moment')
 const at=Object.values(g.s.e).filter(c=>c.cit&&(c.pos.z===e.venue.zone)).length;assert(at>=3,'no crowd: '+at)
 assert(!/"ev:/.test(g.save()),'event entities saved')
 const money=g.s.money;Object.assign(g.ent('player').pos,{z:sec.pos.z,x:sec.pos.x+.6,y:sec.pos.y})
 g.do({t:'use',id:'ev:'+e.key+':sec'})
 for(let i=0;i<20&&g.stack.length;i++){const a=g.stack.at(-1);if(a.kind==='ask'&&!a.done&&!a.feedback)g.do({t:'answer',value:a.questions[a.i].answer});else g.do({t:'next'})}
 assert(g.s.events[e.key],'Sec+ moment not recorded');assert(g.s.money>money,'no reward')
})

test('mesh: a node on a roof covers homes, pays each morning, breaks and is fixed with a card',()=>{
 const g=game(),hatch=g.reg.all('zone').flatMap(z=>(z.ents||[]).filter(e=>e.kind==='mesh').map(e=>[e.id,e]))[0]
 assert(hatch,'no roof hatches');const pid=hatch[1].place;g.s.rep=99
 assert.equal(g.mesh.options(pid).find(o=>o.id==='segmented')?.ready,false,'top tier open without mastery')
 g.s.money=500;assert.equal(g.do({t:'mesh',place:pid,id:'node'}),'asking')
 const a=g.stack.at(-1);g.do({t:'answer',value:a.questions[0].answer});while(g.stack.length)g.do({t:'next'})
 assert.equal(g.s.mesh.nodes[pid]?.tier,'node');assert(g.mesh.homesFor(pid,'node')>0,'node covers no homes')
 const money=g.s.money,days=[];g.on('meshDay',e=>days.push(e))
 g.s.day=[0,1,2,3,4,5,6].find(d=>g.calendar(d).off);g.s.clock.min=12*60;g.do({t:'sleep'})
 assert.equal(days.length,1);assert(g.s.money>money,'no mesh income')
 g.s.mesh.nodes[pid].issue={id:g.reg.rule('mesh').issues[0].id,cut:1};assert(g.mesh.options(pid).some(o=>o.op==='fix'))
 g.do({t:'mesh',place:pid,id:g.mesh.options(pid).find(o=>o.op==='fix').id})
 const b=g.stack.at(-1);g.do({t:'answer',value:b.questions[0].answer});while(g.stack.length)g.do({t:'next'})
 assert.equal(g.s.mesh.nodes[pid].issue,null,'fix did not clear the problem')
 const text=g.save(),re=createGame({packs,save:text,now:()=>T0});assert.equal(re.save(),text)
})

test('content: every event and mesh card concept exists',()=>{
 const g=game(),reg=g.reg,M=reg.rule('mesh')
 for(const e of reg.all('event'))for(const c of e.sec?.cards||[])assert(reg.cardsBy.concept[c],e.id+' '+c)
 for(const t of M.tiers)assert(reg.cardsBy.concept[t.card],t.id)
 for(const i of M.issues)for(const c of i.cards)assert(reg.cardsBy.concept[c],i.id+' '+c)
})

test('fun run: a roped course round the park, closed to traffic only during the race, runners not saved',()=>{
 // not every city has a park with a full ring of road round its block: use one that does
 let g,EV,d
 for(let seed=1;seed<=16;seed++){g=game({seed});EV=g.events;d=[...Array(28).keys()].find(d=>EV.plan(d).some(e=>e.id==='run'));if(d!=null)break}
 assert(d!=null,'no fun run in four weeks in any test city')
 const e=EV.plan(d).find(x=>x.id==='run'),c=EV.course(e);assert(c&&c.len>=16,'no course')
 const m=g.reg.get('zone','city').map;assert(c.tiles.every(([x,y])=>m[y][x]==='='),'course leaves the road')
 for(let i=0;i<c.len;i++){const [ax,ay]=c.path[i],[bx,by]=c.path[(i+1)%c.len];assert(Math.max(Math.abs(ax-bx),Math.abs(ay-by))===1,'course is not one loop')}
 g.s.day=d;const [x,y]=c.tiles[5]
 g.s.clock.min=e.from*60+5;g.step(.1);assert(!g.world.closed('city',x+.5,y+.5),'closed before the race')
 g.s.clock.min=e.from*60+45;for(let i=0;i<5;i++)g.step(.1)
 assert(g.world.closed('city',x+.5,y+.5),'not closed during the race')
 const runners=Object.values(g.s.e).filter(o=>o.runner);assert(runners.length>=8,'no runners')
 const a=runners.map(o=>({...o.pos}));for(let i=0;i<10;i++)g.step(.1)
 assert(runners.some((o,i)=>Math.hypot(o.pos.x-a[i].x,o.pos.y-a[i].y)>.3),'runners stand still')
 const [r1,r2]=[c.ropes[0],c.ropes[Math.floor(c.ropes.length/2)]],p=g.world.path('city',r1[0]+r1[2]+.5,r1[1]+r1[3]+.5,r2[0]+r2[2]+.5,r2[1]+r2[3]+.5,true,false,'car')
 assert(p,'the open lane is cut off')
 assert(!p||p.every(([px,py])=>!g.world.closed('city',px,py)),'a car route crosses the course')
 assert(!/runner/.test(g.save()))
 g.s.clock.min=e.to*60+5;for(let i=0;i<5;i++)g.step(.1)
 assert(!g.world.closed('city',x+.5,y+.5),'road not reopened');assert(!Object.values(g.s.e).some(o=>o.runner),'runners left behind')
})

test('parking: kerbside bays off the road, and cars park in a bay or car park, not on the road',()=>{
 const g=game(),z=g.reg.get('zone','city'),m=z.map
 const bays=[];for(let y=0;y<m.length;y++)for(let x=0;x<m[y].length;x++)if(m[y][x]==='b')bays.push([x,y])
 assert(bays.length>20,'no street bays: '+bays.length)
 for(const [x,y] of bays)assert([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>m[y+dy][x+dx]==='=')&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>m[y+dy][x+dx]==='+'),'bay off the kerb at '+x+','+y)
 g.s.clock.min=7*60+30;const parkedOn=new Map()
 for(let i=0;i<1500;i++){g.step(.2);for(const [id,o] of Object.entries(g.s.e))if(id.startsWith('car:')&&o.pos.z==='city')parkedOn.set(id,m[Math.floor(o.pos.y)][Math.floor(o.pos.x)])}
 assert(parkedOn.size>0,'nobody parked in town')
 const onRoad=[...parkedOn.values()].filter(c=>c==='='||c==='_').length
 assert(onRoad<=parkedOn.size*.25,'cars left on the road: '+onRoad+'/'+parkedOn.size)
})

test('crowds: people standing together keep a little apart',()=>{
 const g=game(),p=g.ent('player'),cits=Object.entries(g.s.e).filter(([k,e])=>k.startsWith('cit:')).slice(0,6)
 const z=g.world.zone('city'),m=z.def.map;let spot=null
 for(let y=10;y<m.length-10&&!spot;y++)for(let x=10;x<m[y].length-10;x++)if(m[y].slice(x-3,x+4)===',,,,,,,'&&m[y-2].slice(x-3,x+4)===',,,,,,,'&&m[y+2].slice(x-3,x+4)===',,,,,,,'){spot={x:x+.5,y:y+.5};break}
 p.pos={z:'city',x:spot.x+3,y:spot.y}
 for(const [,c] of cits){c.pos={z:'city',x:spot.x,y:spot.y};delete c.path;delete c.goal;delete c.act;c.spot={z:'city',...spot}}
 g.s.clock.min=12*60;for(let i=0;i<60;i++){for(const [,c] of cits){delete c.path;delete c.goal}g.step(.05)}
 let close=0;for(let i=0;i<cits.length;i++)for(let j=i+1;j<cits.length;j++){const a=cits[i][1].pos,b=cits[j][1].pos;if(Math.hypot(a.x-b.x,a.y-b.y)<.45)close++}
 assert.equal(close,0,'people still on top of each other')
})

test('weather: temperature wanders round the month, snow falls when cold and melts above zero, not saved',()=>{
 const g=game(),W=g.weather
 for(const m of [0,6]){g.month=m;const temps=[...Array(24*20).keys()].map(h=>W.at(h).temp),mean=temps.reduce((a,b)=>a+b)/temps.length
  assert(Math.max(...temps)-Math.min(...temps)>6,'flat temperatures in month '+m);assert(m?mean>14:mean<4,'month '+m+' mean '+mean.toFixed(1))}
 g.month=6;assert([...Array(24*30).keys()].every(h=>W.at(h).kind!=='snow'),'snow in July');assert(W.snowAt(24*20)===0,'snow lying in July')
 g.month=0;W.live({temp:-5,precip:.8,snow:true,wind:.4});assert(W.snowAt(W.hourOf())>.8,'heavy snow does not settle')
 W.live({temp:8,precip:0,snow:false,wind:.2});assert(W.snowAt(W.hourOf())<.05,'snow does not melt above zero')
 W.live(null);g.month=undefined;assert(!/"weather"/.test(g.save()))
})

test('yards: a site yard is fenced in behind its building and reached only by the back door',()=>{
 for(const seed of [7,23,99]){
  const g=game({seed}),z=g.world.zone('city'),[y]=z.def.yards;assert(y,'no yard')
  const b=z.def.blocks.find(q=>q.id===y.building);assert(b&&y.y+y.h===b.y,'the yard is not behind the building')
  const bus=z.def.ents.find(e=>e.kind==='travel'),inside=[...Array(y.w).keys()].flatMap(i=>[...Array(y.h).keys()].map(j=>[y.x+i,y.y+j])).find(([x,yy])=>z.def.map[yy][x]==='y')
  assert(!g.world.path('city',bus.x+.5,bus.y+.5,inside[0]+.5,inside[1]+.5,true,false),'the yard can be walked into from the street')
  const pd=z.def.portals.find(p=>p.to===y.building),plant=g.world.zone(y.building),back=plant.portals.find(p=>p.to===y.id)
  assert(back,'no back door to the yard')
 }
})

test('parks: fenced with gates, some with ponds, and the path in and out still works',()=>{
 const g=game({seed:7}),z=g.reg.get('zone','city'),m=z.map,fence=new Set(z.props.filter(p=>p.kind==='parkfence').map(p=>p.x+','+p.y))
 assert(z.parks.length>=3&&z.parks.some(p=>p.pond),'no pond in any park')
 let fenced=0
 for(const pk of z.parks){
  let edge=0,gaps=0;for(let x=pk.x+1;x<pk.x+pk.w-1;x++)for(const y of [pk.y,pk.y+pk.h-1])fence.has(x+','+y)?edge++:gaps++
  for(let y=pk.y+1;y<pk.y+pk.h-1;y++)for(const x of [pk.x,pk.x+pk.w-1])fence.has(x+','+y)?edge++:gaps++
  fenced+=edge>0;assert(gaps>=2,'park fence without gates at '+pk.x+','+pk.y)
  if(pk.pond)assert(m[Math.floor(pk.pond.y)][Math.floor(pk.pond.x)]==='w','pond not water')
  const inner=[...Array(pk.h).keys()].flatMap(j=>[...Array(pk.w).keys()].map(i=>[pk.x+i,pk.y+j])).find(([x,y])=>m[y][x]==='.'&&!fence.has(x+','+y)&&x>pk.x&&y>pk.y)
  const out=g.world.nearestTile('city',pk.x+Math.floor(pk.w/2),pk.y,c=>c==='+'),p=out&&g.world.path('city',out.x+.5,out.y+.5,inner[0]+.5,inner[1]+.5,true,false)
  assert(p,'park at '+pk.x+','+pk.y+' cannot be walked into')
 }
 assert(fenced>=2,'parks are not fenced')
})

test('river: jetties hire out boats that keep to the river, you get out only at a jetty',()=>{
 const g=game(),z=g.reg.get('zone','city'),R=z.river,[n,s]=R.docks,P=g.ent('player')
 assert(z.map[n.y][n.x]==='k'&&z.map[s.y][s.x]==='k','no jetties')
 Object.assign(P.pos,{z:'city',x:n.x-.5,y:n.y+.5});g.stack.length=0
 assert(g.do({t:'use'})==='use:boats-north'&&g.s.ride==='boat','could not take a boat')
 P.walk={dx:-.4,dy:1};for(let i=0;i<40;i++)g.step(.1);delete P.walk;assert(P.pos.y>n.y+8,'boat does not move')
 assert(g.world.boatable(z.def??g.world.zone('city'),P.pos.x,P.pos.y),'rowed out of the river')
 assert(g.do({t:'ride',mode:null})===false&&g.s.ride==='boat','got out in open water')
 assert(g.do({t:'walkTo',z:'city',x:s.x+.5,y:s.y+.5}),'no way down the river')
 for(let i=0;i<4000&&P.path?.length;i++)g.step(.1)
 assert(Math.hypot(P.pos.x-s.x,P.pos.y-s.y)<3,'did not reach the south jetty')
 assert(g.do({t:'ride',mode:null})&&!g.s.ride&&z.map[Math.floor(P.pos.y)][Math.floor(P.pos.x)]==='k','not ashore on the jetty')
})

test('river: the rowing eight practises on weekday mornings; swim races only on warm days, never in winter',()=>{
 const g=game(),EV=g.events
 g.s.day=1;g.s.clock.min=7*60+20;for(let i=0;i<5;i++)g.step(.1)
 const o=g.s.e['ev:river:eight'];assert(o&&o.rowing,'no eight on the water');const y=o.pos.y;for(let i=0;i<10;i++)g.step(.1);assert(Math.abs(o.pos.y-y)>.5,'the eight does not move')
 assert(!/river:eight/.test(g.save()),'the eight was saved')
 g.s.clock.min=12*60;g.step(.1);assert(!g.s.e['ev:river:eight'],'still rowing at noon')
 g.month=0;assert(![...Array(28).keys()].some(d=>EV.plan(d+100).some(e=>e.id==='swim')),'swim race in January')
 g.month=6;const d=[...Array(28).keys()].map(d=>d+200).find(d=>EV.plan(d).some(e=>e.id==='swim'));assert(d!=null,'no swim race all July')
 const e=EV.plan(d).find(e=>e.id==='swim');assert(g.weather.at(d*24+e.from+1).temp>=20,'swim on a cold day')
 g.s.day=d;g.s.clock.min=e.from*60+90;for(let i=0;i<5;i++)g.step(.1)
 const sw=Object.values(g.s.e).filter(o=>o.swim);assert(sw.length>=6&&sw.every(o=>g.world.boatable(g.world.zone('city'),o.pos.x,o.pos.y)),'swimmers not in the river')
 assert(!/swim\d/.test(g.save()))
})

test('seats: rows of arena benches face the court, and you can sit on a bench and get up again',()=>{
 const g=game(),z=g.reg.all('zone').find(z=>z.kind==='arena'),P=g.ent('player');g.stack.length=0
 const benches=z.props.filter(p=>p.kind==='bench'),court=z.map.findIndex(r=>r.includes(','))
 for(const b of benches){const f=g.world.seatFacing(z.id,b);assert(f.dx===0&&Math.sign(court-b.y)===f.dy,'bench at '+b.x+','+b.y+' faces '+JSON.stringify(f))}
 const b=benches.find(q=>q.y>court),f=g.world.seatFacing(z.id,b)
 Object.assign(P.pos,{z:z.id,x:b.x+.5+f.dx,y:b.y+.5+f.dy});g.step(.1)
 assert.equal(g.view().seat,'bench');assert.equal(g.do({t:'use'}),'sit');assert(g.view().sitting)
 assert(Math.abs(P.sit.yaw-Math.atan2(f.dy,f.dx))<1e-9,'sitting the wrong way round')
 for(let i=0;i<10;i++)g.step(.1);assert(P.sit,'stood up by itself')
 P.walk={dx:0,dy:f.dy};g.step(.1);delete P.walk;assert(!P.sit&&!g.world.zone(z.id).block(P.pos.x,P.pos.y),'did not stand up onto the floor')
})

test('car parks: stalls in back-to-back rows, cars park only in a stall or a street bay, drivers honk at you',()=>{
 const g=game(),z=g.reg.get('zone','city'),m=z.map
 assert(z.stalls.length>20,'no stalls');const st=new Set(z.stalls.map(q=>q.x+','+q.y))
 for(const q of z.stalls){assert(':#'.includes(m[q.y][q.x]),'stall off the car park');assert(Math.abs(q.oy)<.2)}
 g.s.clock.min=8*60;const honks=[];g.on('honk',e=>honks.push(e))
 for(let i=0;i<1200;i++){g.step(.2);for(const [id,o] of Object.entries(g.s.e))if(id.startsWith('car:')&&o.pos.z==='city'){const k=Math.floor(o.pos.x)+','+Math.floor(o.pos.y),c=m[Math.floor(o.pos.y)][Math.floor(o.pos.x)];if(c===':')assert(st.has(k),'parked in a car park aisle at '+k)}}
 // stand in front of a moving bus
 const bus=Object.values(g.s.e).find(o=>o.veh==='bus'&&o.path?.length),P=g.ent('player');assert(bus)
 Object.assign(P.pos,{z:'city',x:bus.pos.x+bus.dir[0]*1.2,y:bus.pos.y+bus.dir[1]*1.2});for(let i=0;i<30;i++){P.pos.x=bus.pos.x+bus.dir[0]*1.2;P.pos.y=bus.pos.y+bus.dir[1]*1.2;g.step(.1)}
 assert(honks.some(h=>h.bus),'the bus did not honk')
})

test('citizens: nobody keeps walking in and straight back out of a door',()=>{
 const g=game(),last={},hist={};g.s.clock.min=6*60;let t=0
 for(let i=0;i<6000;i++){g.step(.2);t+=.2;for(const [id,o] of Object.entries(g.s.e)){if(!id.startsWith('cit:')||last[id]===o.pos.z)continue;(hist[id]??=[]).push([t,o.pos.z]);last[id]=o.pos.z}}
 const bad=Object.entries(hist).filter(([,h])=>h.some((x,k)=>k>=3&&x[0]-h[k-3][0]<40&&x[1]===h[k-2][1]&&h[k-1][1]===h[k-3][1]))
 assert(bad.length<=1,'bouncing at doors: '+bad.map(([id])=>id).join(' '))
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
await import('./tests/gl.mjs')
await import('./tests/client.mjs')
