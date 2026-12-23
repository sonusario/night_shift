// Citizens: people with a home, maybe a job and a shift, habits and needs.
// Definitions (kind 'cit') come from content; each is {id,name,look,role,
// home:{zone,x,y}, slots:[{from,to,at:{zone,x,y},when?}], speed, bike,
// prefs:{food,sleep,community,exercise}, bed, wake, days (bit per weekday the
// job runs, 0 = Monday), fav:{food,community,exercise} (usual places)}.
//
// Needs (s.lives[id] = {food,sleep,community,exercise}, 0 fine … 1 urgent) grow
// all day at each person's own rates and fall while they do something about it.
// Every ten game minutes each citizen picks where to be, in this order:
//  1. work or school, on a working day, during their hours (a slot's `when`:
//     'camp:<id>' = that campaign is running in tonight's shift, or a flag)
//  2. bed, in their sleeping hours or when exhausted
//  3. a community event they decided to go to (sim/events.js)
//  4. their most pressing need over a threshold: eat, see people, exercise
//     (they stick with it until it is met)
//  5. an old habit slot (an evening at the arena), else home.
// Being where the need is met (or asleep at home) lowers it. sim/life.js adds
// the small moment-to-moment things (eating at a table, chatting) on top.
//
// Positions are rebuilt from the needs and the clock on load, so citizens
// themselves are not saved; their needs are. Drivers walk to their car, drive,
// park near where they are going and walk in. Entity id 'cit:<id>'.

export function people(g,W){
 const {reg}=g,s=g.s
 const hour=()=>Math.floor(s.clock.min/60)%24
 const inSlot=(sl,h)=>sl.from<=sl.to?h>=sl.from&&h<sl.to:h>=sl.from||h<sl.to
 const holds=w=>!w||(w.startsWith('camp:')?!!s.shift?.camps.some(c=>c.id===w.slice(5)):!!s.flags[w])
 const gone=c=>c.actor&&s.flags['caught:'+c.actor]
 const NEEDS=['food','sleep','community','exercise']
 // per game minute: how fast each need grows (× the person's pref), and how fast it falls when met
 const GROW={food:.0019,sleep:.0008,community:.0009,exercise:.0006}
 const MEET={food:.03,sleep:.0028,community:.008,exercise:.012}
 const START=.55,DONE=.12
 const R=(c,k)=>{let h=2166136261;for(const ch of c.id+k+s.seed){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0)/4294967296}
 function lives(c){
  s.lives??={}
  // a fresh city wakes up rested, some hungrier or lonelier than others
  return s.lives[c.id]??=Object.fromEntries(NEEDS.map(k=>[k,+(R(c,k)*(k==='sleep'?.25:.6)).toFixed(3)]))
 }
 const asleepHours=(c,h)=>{const b=c.bed??23,w=c.wake??7;return b<w?h>=b&&h<w:h>=b||h<w}
 const workday=c=>c.days==null||!!(c.days>>(g.calendar().dow)&1)
 // a spread of free tiles round a spot, so a crowd doesn't stand on one tile
 const fans=new Map()
 function spread(t,c){
  if(!t||t.zone===c.home.zone&&t.x===c.home.x&&t.y===c.home.y)return t
  const key=t.zone+':'+t.x+':'+t.y
  let list=fans.get(key)
  if(!list){
   list=[];const z=W.zone(t.zone)
   for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const x=t.x+dx,y=t.y+dy;if(!z.block(x,y,true)&&!z.pmap.has(y*z.w+x)&&W.visibleFrom(t.zone,x+.5,y+.5,{z:t.zone,x:t.x+.5,y:t.y+.5}))list.push({x,y})}
   if(!list.length)list=[{x:t.x,y:t.y}]
   fans.set(key,list)
  }
  const p=list[Math.floor(R(c,key)*list.length)]
  return {...t,x:p.x,y:p.y}
 }
 // where this citizen should be now, and why ({zone,x,y,why})
 // dry: answer without changing their mind (used when placing people on load)
 function target(c,dry=false){
  const h=hour(),L=dry?{...lives(c),evSkip:[...(lives(c).evSkip||[])]}:lives(c),at=(t,why)=>t&&{zone:t.zone,x:t.x,y:t.y,why}
  // 1. work, school and campaign nights
  for(const [i,sl] of (c.slots||[]).entries()){
   if(!inSlot(sl,h)||!holds(sl.when))continue
   if(sl.when)return at(sl.at,'crew')
   if(i===0&&(c.work||c.role==='student')){if(workday(c))return at(sl.at,c.role==='student'?'school':'work');continue}
  }
  // 2. bed
  // (tired enough to go to bed early: stay there until rested, or a short nap would
  // send them straight back out and in again)
  if(L.sleep>.92)L.rest=true
  if(L.rest&&L.sleep<.3)delete L.rest
  if(asleepHours(c,h)||L.rest){delete L.go;return at(c.home,'sleep')}
  // 3. a community event
  const ev=g.events?.attend(c,L);if(ev)return at(ev,'event')
  // 4. the most pressing need, kept until it is met
  if(L.go&&L[L.go]<DONE)delete L.go
  if(!L.go){
   const top=['food','community','exercise'].filter(k=>L[k]>START).sort((a,b)=>L[b]-L[a])[0]
   if(top)L.go=top
  }
  if(L.go)return at(spread(c.fav?.[L.go]||c.home,c),L.go)
  // 5. habits, then home
  // (an outing that would end within 20 minutes isn't started: they'd only turn round)
  const left=sl=>((sl.to*60-s.clock.min%1440)+1440)%1440
  for(const sl of (c.slots||[]).slice(c.work||c.role==='student'?1:0))if(inSlot(sl,h)&&holds(sl.when)&&(g.ent('cit:'+c.id)?.why==='out'||left(sl)>20))return at(spread(sl.at,c),'out')
  return at(c.home,'home')
 }
 const key=t=>t.zone+':'+t.x+':'+t.y
 function spawn(){
  for(const id in s.e)if(id.startsWith('cit:')||id.startsWith('car:'))delete s.e[id]
  for(const c of reg.all('cit')){
   if(gone(c))continue
   const t=target(c,true)
   s.e['cit:'+c.id]={pos:{z:t.zone,x:t.x+.5,y:t.y+.5},body:{r:.28},cit:c.id,name:c.name,look:c.look,use:{kind:'chat',ref:c.id},speed:c.speed||.7,bike:!!c.bike,car:!!c.car,carColor:c.carColor,aim:key(t),why:t.why,spot:{z:t.zone,x:t.x+.5,y:t.y+.5},needs:lives(c)}
  }
 }
 // needs move with the clock: met where they are, growing otherwise
 let lastMin=null
 function tickNeeds(){
  const now=s.clock.min+s.day*1440,dm=lastMin==null?0:Math.max(0,Math.min(240,now-lastMin));lastMin=now
  if(!dm)return
  for(const c of reg.all('cit')){
   const e=s.e['cit:'+c.id],L=lives(c),p=c.prefs||{}
   const there=e&&!e.goal&&!e.path?.length&&e.spot&&e.spot.z===e.pos.z&&Math.hypot(e.pos.x-e.spot.x,e.pos.y-e.spot.y)<1.6
   const why=e?.why,meet=new Set()
   if(there){
    if(why==='sleep'||why==='home'&&asleepHours(c,hour()))meet.add('sleep')
    if(why==='food')meet.add('food')
    if(why==='community'||why==='event'){meet.add('community');for(const k of ['exercise','food'])if(g.events?.running().some(ev=>ev.key===L.ev&&ev.def.draw?.[k]))meet.add(k)}
    if(why==='exercise')meet.add('exercise')
    if(why==='home'&&L.food>.5)meet.add('food') // a meal at home
    if(why==='work'){meet.add('community');if(hour()===12||hour()===13)meet.add('food')} // lunch at work
   }
   for(const k of NEEDS){
    const grow=GROW[k]*(p[k]||1)*(why==='work'&&k==='food'?1.2:1)
    L[k]=Math.max(0,Math.min(1,L[k]+(meet.has(k)?-MEET[k]*(k==='community'&&why==='work'?.15:1):grow)*dm))
   }
  }
 }
 let last=null
 function update(force=false){
  const tick=Math.floor(s.clock.min/10)+':'+!!s.shift+':'+s.day
  if(tick===last&&!force)return;last=tick
  tickNeeds()
  for(const c of reg.all('cit')){
   const id='cit:'+c.id,e=g.ent(id)
   if(!e)continue
   if(gone(c)){g.kill(id);continue}
   e.needs=lives(c)
   const t=target(c),k=key(t)
   if(e.aim===k){e.why=t.why;continue}
   e.aim=k;e.why=t.why;e.spot={z:t.zone,x:t.x+.5,y:t.y+.5};e.goal={...e.spot};W.plan(id)
  }
 }
 // back to their spot once the player is a few steps away
 let settle=0
 function resettle(dt){
  if((settle-=dt)>0)return;settle=.5
  const P=g.ent('player').pos
  for(const [id,e] of g.q('cit','pos')){
   if(e.act||e.goal||e.path?.length||!e.spot||e.spot.z!==e.pos.z)continue
   if(Math.hypot(e.pos.x-e.spot.x,e.pos.y-e.spot.y)<.2)continue
   if(P.z===e.pos.z&&Math.hypot(P.x-e.pos.x,P.y-e.pos.y)<2.5)continue
   e.goal={...e.spot};W.plan(id)
  }
 }
 // Personal space: two people standing on top of each other step apart, and
 // take the new place as theirs (so resettling doesn't walk them back). Only
 // where the player can see, and never someone seated or a story character.
 const SPACE=.62
 function separate(){
  const P=g.ent('player').pos,z=W.zone(P.z),cells=new Map(),list=[]
  const add=(id,e,fixed)=>{const k=Math.floor(e.pos.x)+','+Math.floor(e.pos.y);(cells.get(k)||cells.set(k,[]).get(k)).push(list.length);list.push({id,e,fixed})}
  for(const [id,e] of g.q('cit','pos'))if(e.pos.z===P.z&&!e.driving)add(id,e,!!(e.act?.at||e.path?.length))
  for(const [id,e] of g.q('npc','pos'))if(e.pos.z===P.z)add(id,e,true)
  for(let i=0;i<list.length;i++){
   const a=list[i];if(a.fixed)continue
   const ax=a.e.pos.x,ay=a.e.pos.y
   let px=0,py=0
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)for(const j of cells.get((Math.floor(ax)+dx)+','+(Math.floor(ay)+dy))||[]){
    if(j===i)continue
    const b=list[j],rx=ax-b.e.pos.x,ry=ay-b.e.pos.y,d=Math.hypot(rx,ry)
    if(d>=SPACE)continue
    // exactly on top of each other: split by id so both don't pick the same way
    const ux=d>1e-4?rx/d:(a.id<b.id?1:-1),uy=d>1e-4?ry/d:0,share=b.fixed?1:.5
    px+=ux*(SPACE-d)*share;py+=uy*(SPACE-d)*share
   }
   if(!px&&!py)continue
   const m=Math.hypot(px,py),k=Math.min(1,.12/m) // at most an eighth of a tile a step
   const nx=ax+px*k,ny=ay+py*k,r=.22
   if(z.block(nx-r,ny-r)||z.block(nx+r,ny-r)||z.block(nx-r,ny+r)||z.block(nx+r,ny+r))continue
   a.e.pos.x=nx;a.e.pos.y=ny
   if(a.e.spot&&a.e.spot.z===P.z&&Math.hypot(a.e.spot.x-nx,a.e.spot.y-ny)<1.5)a.e.spot={z:P.z,x:nx,y:ny}
  }
 }
 g.system('people',dt=>{if(!g.stack.length){update();resettle(dt);separate()}})
 // What a citizen says depends on what their day looks like right now.
 function talk(id){
  const c=reg.get('cit',id),t=target(c),where=reg.get('zone',t.zone)?.name||'around',e=g.ent('cit:'+id),L=lives(c)
  const ev=t.why==='event'&&g.events?.running().find(x=>x.key===L.ev)
  const say={
   work:`I’m ${a(c.role)} at ${where}.`,school:'School. Don’t tell my teacher you saw me looking out of the window.',crew:'Just getting some air.',
   sleep:'It’s late. I’m heading to bed.',
   event:ev?`I came for the ${ev.def.name.toLowerCase()}. Half the street is here.`:'There’s something on tonight.',
   food:t.zone===c.home.zone?'Getting something to eat at home.':`Grabbing something to eat at ${where}.`,
   community:`I come to ${where} to see people.`,exercise:t.zone==='city'?'Getting my steps in.':`Working out at ${where}.`,
   out:`I usually end up at ${where} about now.`,
   home:!workday(c)&&c.work?'Day off. I’m around if the building needs anything.':'Just a quiet one at home.'
  }[t.why]||`I’m at ${where}.`
  const lines=c.lines||[]
  return {name:c.name,role:c.role,look:c.look,lines:[say,...lines].slice(0,2),needs:{...L},why:t.why,busy:!!e?.act}
 }
 return {spawn,update,target,talk,lives,workday,asleep:asleepHours}
}
const a=s=>(/^[aeiou]/i.test(s)?'an ':'a ')+s
