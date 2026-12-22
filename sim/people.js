// Citizens: people with a home, maybe a job and a shift, and evening plans.
// Definitions (kind 'cit') come from content; each is {id,name,look,role,
// home:{zone,x,y}, slots:[{from,to,at:{zone,x,y},when?}], speed, bike}.
// A slot holds when the hour is in [from,to) (wrapping midnight) and its
// `when` holds: 'camp:<id>' = that campaign is running in tonight's shift,
// or a flag. Otherwise the citizen heads home.
//
// Citizens are not saved: their position is a function of the seed and the
// clock, so a reload puts everyone where their day says they should be.
// Drivers (`car`) walk to their car, drive, park near where they are going and
// walk in; their parked cars are entities 'car:<id>'. Someone the player has
// bumped out of their spot goes back to it once the player has moved on.
// Entity id 'cit:<id>'; they walk the same world (portals, locks they hold keys
// for) using the shared movement system.

export function people(g,W){
 const {reg}=g
 const hour=()=>Math.floor(g.s.clock.min/60)%24
 const inSlot=(sl,h)=>sl.from<=sl.to?h>=sl.from&&h<sl.to:h>=sl.from||h<sl.to
 const holds=w=>!w||(w.startsWith('camp:')?!!g.s.shift?.camps.some(c=>c.id===w.slice(5)):!!g.s.flags[w])
 const gone=c=>c.actor&&g.s.flags['caught:'+c.actor]
 function target(c){const h=hour();for(const sl of c.slots||[])if(inSlot(sl,h)&&holds(sl.when))return sl.at;return c.home}
 const key=t=>t.zone+':'+t.x+':'+t.y
 function spawn(){
  for(const id in g.s.e)if(id.startsWith('cit:')||id.startsWith('car:'))delete g.s.e[id]
  for(const c of reg.all('cit')){
   if(gone(c))continue
   const t=target(c)
   g.s.e['cit:'+c.id]={pos:{z:t.zone,x:t.x+.5,y:t.y+.5},body:{r:.28},cit:c.id,name:c.name,look:c.look,use:{kind:'chat',ref:c.id},speed:c.speed||.7,bike:!!c.bike,car:!!c.car,carColor:c.carColor,aim:key(t),spot:{z:t.zone,x:t.x+.5,y:t.y+.5}}
  }
 }
 let last=null
 function update(force=false){
  const tick=Math.floor(g.s.clock.min/10)+':'+!!g.s.shift
  if(tick===last&&!force)return;last=tick
  for(const c of reg.all('cit')){
   const id='cit:'+c.id,e=g.ent(id)
   if(!e)continue
   if(gone(c)){g.kill(id);continue}
   const t=target(c),k=key(t)
   if(e.aim===k)continue
   e.aim=k;e.spot={z:t.zone,x:t.x+.5,y:t.y+.5};e.goal={...e.spot};W.plan(id)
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
 g.system('people',dt=>{if(!g.stack.length){update();resettle(dt)}})
 // What a citizen says depends on what their day looks like right now.
 function talk(id){
  const c=reg.get('cit',id),h=hour(),t=target(c),at=t===c.home?'home':(c.slots.find(sl=>sl.at===t&&inSlot(sl,h))?.when?'out':t.zone===c.slots[0]?.at.zone&&c.work?'work':'out')
  const where=reg.get('zone',t.zone)?.name||'around'
  const lines=c.lines||[]
  const say=at==='work'?`I’m ${a(c.role)} at ${where}. Shift runs ${span(c.slots[0])}.`
   :at==='home'?(h>=22||h<6?'It’s late. I’m heading home.':'Day off. I’m around if the building needs anything.')
   :c.actor?'Just getting some air.'
   :`I usually end up at ${where} about now.`
  return {name:c.name,role:c.role,look:c.look,lines:[say,...lines].slice(0,2)}
 }
 return {spawn,update,target,talk}
}
const a=s=>(/^[aeiou]/i.test(s)?'an ':'a ')+s
const span=sl=>sl?`${String(sl.from).padStart(2,'0')}:00 to ${String(sl.to%24).padStart(2,'0')}:00`:'all day'
