import {SEATS} from './seats.js'
// Life: what people do while they are where their day puts them, in the spirit
// of park-sim guests. Each citizen in the player's zone runs a small state
// machine driven by needs (food, sleep, community, exercise from sim/people.js; thirst and fun here) plus a little
// chance: stand about, wander, sit on a sofa or bench, order at a counter, eat
// at a table, watch TV, type at a desk, browse shelves, work out, check the
// kit, sleep, wave at the player, or walk over to someone and chat.
// Story people (npc) keep their marks for the quests but fidget, sip coffee,
// type, check their phone, turn to face the player and mutter now and then.
//
// Nothing here is saved: entity fields act {kind,pose,left,at?,yaw?,with?},
// say {text,left}, think {text,left}, needs and yaw are rebuilt on load. The
// client reads pose/at/yaw for animation and say/think for bubbles.
// Content: kinds 'chat' {lines,when}, 'bark' {lines} by activity, 'thought'
// {lines} by need (content/chatter.js).

// what each activity needs and does: prop kinds it uses (stand beside, or sit on
// with seat), its pose, how long it lasts, what it does to needs, its weight
const ACTS={
 idle:{pose:'idle',dur:[3,7]},
 look:{pose:'look',dur:[2,4]},
 phone:{pose:'phone',dur:[4,10],needs:{fun:-.25}},
 stretch:{pose:'stretch',dur:[1.6,2.6],needs:{exercise:-.05}},
 yawn:{pose:'yawn',dur:[1.4,2.2]},
 type:{props:['desk','laptop','pc','console','screen'],pose:'type',dur:[8,20],needs:{fun:.05}},
 browse:{props:['books','shelf','board'],pose:'browse',dur:[5,11],needs:{fun:-.4}},
 sit:{props:['sofa','bench'],seat:true,pose:'sit',dur:[8,22],needs:{sleep:-.08,fun:-.1}},
 watch:{props:['tv'],pose:'watch',dur:[8,18],needs:{fun:-.55},far:true},
 order:{props:['counter'],pose:'order',dur:[3,5],needs:{thirst:-.7,food:-.3},then:'drink'},
 drink:{pose:'drink',dur:[4,8],needs:{thirst:-.3}},
 eat:{props:['table'],pose:'eat',dur:[6,12],needs:{food:-.7,community:-.1}},
 run:{props:['treadmill'],seat:true,pose:'run',dur:[8,16],needs:{fun:-.3,exercise:-.45,sleep:.03}},
 lift:{props:['weights'],pose:'lift',dur:[6,10],needs:{fun:-.2,exercise:-.35}},
 water:{props:['plant'],pose:'water',dur:[3,5]},
 check:{props:['rack','ups','generator','tank','box','locker'],pose:'check',dur:[4,8]},
 sleep:{props:['bed'],seat:true,pose:'sleep',dur:[40,90],needs:{sleep:-.3}},
 rest:{props:['tree'],pose:'look',dur:[5,10],needs:{sleep:-.05}},
 cheer:{pose:'cheer',dur:[2,4],needs:{fun:-.3,community:-.15}}
}
// how fast the moment-to-moment needs grow per second (0 fine … 1 urgent); food,
// sleep, community and exercise move with the clock in sim/people.js
const DRIFT={thirst:.008,fun:.005}
const BUSY=new Set(['sleep','chat','order','run','lift'])

export function life(g,W){
 const {reg}=g,R=g.rand('life'),claims=new Map()
 const pick=a=>a[Math.floor(R()*a.length)],span=([a,b])=>a+R()*(b-a)
 const hour=()=>Math.floor(g.s.clock.min/60)%24
 const raining=()=>(Number(g.s.seed)%5+g.s.night+Math.floor(g.s.clock.min/150))%5===0
 const season=()=>['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'][new Date(g.now()).getMonth()]
 const lines=(kind,id)=>reg.get(kind,id)?.lines||[]
 const first=n=>(n||'').split(' ')[0]
 // ---- places and props ------------------------------------------------------
 const ok=(z,x,y)=>!z.block(x,y)&&!z.pmap.has(y*z.w+x)
 function standFor(z,p){
  const out=[]
  for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]])if(ok(z,p.x+dx,p.y+dy))out.push({x:p.x+dx,y:p.y+dy})
  return out
 }
 const claimKey=(zid,p)=>zid+':'+p.x+','+p.y
 function propsFor(e,act,z,r){
  const kinds=ACTS[act].props,a=e.spot||e.pos
  const mine=g.ent('player')?.sit?.key
  return (z.def.props||[]).filter(p=>kinds.includes(p.kind)&&Math.hypot(p.x+.5-a.x,p.y+.5-a.y)<=r&&!claims.has(claimKey(z.def.id,p))&&claimKey(z.def.id,p)!==mine)
 }
 function context(e,z){
  const h=hour(),tv=(z.def.props||[]).some(p=>p.kind==='tv')
  return {kind:z.def.kind,outdoor:!!z.def.outdoor,rain:!!z.def.outdoor&&raining(),night:h>=21||h<6,day:h>=7&&h<19,morning:h>=6&&h<11,evening:h>=17&&h<22,
   camp:!!g.s.shift?.camps?.length,season:season(),tv,role:roleOf(e)}
 }
 const roleOf=e=>e.cit?reg.get('cit',e.cit)?.role||'':reg.get('npc',e.npc)?.role||''
 function fits(when,c){
  if(!when)return true
  if(when.kinds&&!when.kinds.includes(c.kind))return false
  for(const k of ['rain','night','day','morning','evening','outdoor','camp','tv'])if(when[k]&&!c[k])return false
  if(when.dry&&c.rain)return false
  if(when.indoor&&c.outdoor)return false
  if(when.season&&when.season!==c.season)return false
  if(when.role&&!new RegExp(when.role,'i').test(c.role))return false
  return true
 }
 function fill(text,e,other,z){
  const show=reg.all('program').find(p=>p.kind==='show')
  return text.replace(/\{name\}/g,first(other?.name)||'mate').replace(/\{place\}/g,z.def.name||'the corner').replace(/\{show\}/g,show?.show||'the late show')
   .replace(/\{season\}/g,season()).replace(/\{role\}/g,roleOf(e))
 }
 // ---- doing things ------------------------------------------------------------
 function stop(id,e){
  if(!e.act)return
  if(e.act.claim)claims.delete(e.act.claim)
  const w=e.act.with&&g.ent(e.act.with)
  if(w?.act?.with===id){w.act={kind:'idle',pose:'idle',left:1+R()*2};delete w.say}
  if(e.goal?.life){delete e.goal;delete e.path}
  delete e.act
 }
 function begin(e,kind,extra={}){
  const a=ACTS[kind]||ACTS.idle
  e.act={kind,pose:a.pose,left:span(a.dur),...extra}
 }
 // walk somewhere, then do `next`
 function walkTo(id,e,x,y,next){
  const z=W.zone(e.pos.z)
  const p=W.path(e.pos.z,e.pos.x,e.pos.y,x+.5,y+.5,true,false,z.def.outdoor?'ped':null)
  if(!p||p.length>14){if(next.claim)claims.delete(next.claim);return false}
  e.act={kind:'walk',pose:'walk',left:20,next}
  e.goal={z:z.def.id,x:x+.5,y:y+.5,life:true};W.plan(id)
  return true
 }
 function startProp(id,e,act,z){
  const a=ACTS[act],list=propsFor(e,act,z,a.far?7:6);if(!list.length)return false
  // the nearest free one, with some chance of another
  list.sort((p,q)=>Math.hypot(p.x-e.pos.x,p.y-e.pos.y)-Math.hypot(q.x-e.pos.x,q.y-e.pos.y))
  const p=R()<.75?list[0]:pick(list)
  let stand
  if(a.far){
   // watch from a free floor tile a couple of steps in front of the set
   const spots=[];for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){const d=Math.hypot(dx,dy);if(d>=1.5&&d<=3.2&&ok(z,p.x+dx,p.y+dy)&&W.visibleFrom(z.def.id,p.x+dx+.5,p.y+dy+.5,{z:z.def.id,x:p.x+.5,y:p.y+.5}))spots.push({x:p.x+dx,y:p.y+dy})}
   stand=spots.length&&pick(spots)
  }else{const s=standFor(z,p);stand=s.length&&s.sort((u,v)=>Math.hypot(u.x-e.pos.x,u.y-e.pos.y)-Math.hypot(v.x-e.pos.x,v.y-e.pos.y))[0]}
  // a bed, bench or sofa is sat on from the front, facing the way it is built (seats.js)
  const facing=a.seat&&SEATS.has(p.kind)?W.seatFacing(z.def.id,p):null
  if(facing&&ok(z,p.x+facing.dx,p.y+facing.dy))stand={x:p.x+facing.dx,y:p.y+facing.dy}
  if(!stand)return false
  const claim=claimKey(z.def.id,p);claims.set(claim,id)
  const yaw=Math.atan2(p.y-stand.y,p.x-stand.x)
  // a seat puts the person on the prop, facing out to the floor they came from
  const next={kind:act,claim,yaw:facing?Math.atan2(facing.dy,facing.dx):a.seat?yaw+Math.PI:yaw,at:facing?{x:p.x+.5+facing.dx*.08,y:p.y+.5+facing.dy*.08}:a.seat?{x:p.x+.5-(p.x-stand.x)*.1,y:p.y+.5-(p.y-stand.y)*.1}:null}
  if(Math.floor(e.pos.x)===stand.x&&Math.floor(e.pos.y)===stand.y){arrive(e,next);return true}
  return walkTo(id,e,stand.x,stand.y,next)
 }
 function arrive(e,next){
  begin(e,next.kind,{claim:next.claim,at:next.at})
  if(next.yaw!=null)e.yaw=next.yaw
  if(R()<.3)bark(e,next.kind)
 }
 function bark(e,kind){const l=lines('bark',kind);if(l.length)e.say={text:pick(l),left:2.6}}
 function wander(id,e,z){
  const a=e.spot||e.pos,r=z.def.outdoor?4:3
  for(let i=0;i<8;i++){
   const x=Math.floor(a.x+(R()*2-1)*r),y=Math.floor(a.y+(R()*2-1)*r)
   if(!ok(z,x,y)||(Math.floor(e.pos.x)===x&&Math.floor(e.pos.y)===y))continue
   if(z.def.outdoor&&!'+.v'.includes(z.def.map[y][x]))continue
   if(!W.visibleFrom(z.def.id,x+.5,y+.5,a))continue
   if(walkTo(id,e,x,y,{kind:R()<.5?'look':'idle'}))return true
  }
  return false
 }
 // pair up: walk over to someone standing about, then trade lines
 function chat(id,e,z,people){
  const free=people.filter(([oid,o])=>oid!==id&&o.cit&&!o.driving&&!o.goal&&(!o.act||!BUSY.has(o.act.kind)&&o.act.kind!=='walk')&&Math.hypot(o.pos.x-e.pos.x,o.pos.y-e.pos.y)<6)
  if(!free.length)return false
  const [oid,o]=pick(free),c=context(e,z)
  const pool=reg.all('chat').filter(t=>fits(t.when,c))
  if(!pool.length)return false
  const topic=pick(pool)
  // stand beside them on the side nearest you
  const z0=z,side=standFor(z0,{x:Math.floor(o.pos.x),y:Math.floor(o.pos.y)}).sort((u,v)=>Math.hypot(u.x-e.pos.x,u.y-e.pos.y)-Math.hypot(v.x-e.pos.x,v.y-e.pos.y))[0]
  if(!side)return false
  stop(oid,o)
  o.act={kind:'chat',pose:'listen',left:14,with:id,wait:true}
  const next={kind:'chat',topic:topic.id,with:oid}
  if(Math.floor(e.pos.x)===side.x&&Math.floor(e.pos.y)===side.y){startChat(id,e,next);return true}
  if(!walkTo(id,e,side.x,side.y,next)){o.act={kind:'idle',pose:'idle',left:2};return false}
  e.act.with=oid
  return true
 }
 function startChat(id,e,next){
  const o=g.ent(next.with)
  if(!o||o.act?.with!==id){begin(e,'idle');return}
  const t=reg.get('chat',next.topic),z=W.zone(e.pos.z)
  const script=t.lines.map((l,i)=>({who:i%2?'b':'a',text:fill(l,i%2?o:e,i%2?e:o,z)}))
  e.act={kind:'chat',pose:'talk',left:.6,with:next.with,script,i:0,lead:true}
  o.act={kind:'chat',pose:'listen',left:99,with:id}
  face(e,o);face(o,e)
 }
 const face=(a,b)=>{a.yaw=Math.atan2(b.pos.y-a.pos.y,b.pos.x-a.pos.x)}
 function stepChat(id,e,dt){
  const a=e.act,o=g.ent(a.with)
  if(!o||o.act?.with!==id||o.pos.z!==e.pos.z){stop(id,e);return}
  face(e,o);face(o,e)
  if((a.left-=dt)>0)return
  if(a.i>=a.script.length){
   // a good chat lifts both moods
   for(const p of [e,o]){p.needs.community=Math.max(0,p.needs.community-.35);p.needs.fun=Math.max(0,p.needs.fun-.2)}
   o.act={kind:'idle',pose:'idle',left:1+R()*3};begin(e,R()<.5?'idle':'look');return
  }
  const line=a.script[a.i++],who=line.who==='a'?e:o,other=who===e?o:e
  who.say={text:line.text,left:2.9};delete other.say
  e.act.pose=who===e?'talk':'listen';o.act.pose=who===o?'talk':'listen'
  a.left=3.2
 }
 // ---- choosing ----------------------------------------------------------------
 function choose(id,e,z,people,P){
  const n=e.needs,c=context(e,z),h=hour(),out=!!z.def.outdoor
  const away=e.spot&&Math.hypot(e.pos.x-e.spot.x,e.pos.y-e.spot.y)
  if(away>5&&walkTo(id,e,Math.floor(e.spot.x),Math.floor(e.spot.y),{kind:'idle'}))return
  const atHome=c.kind==='flats'||c.kind==='house',def=reg.get('cit',e.cit),worker=e.spot&&def?.work===z.def.building,sleepy=e.why==='sleep'||def&&g.people?.asleep(def,h)
  const has=act=>propsFor(e,act,z,ACTS[act].far?7:6).length>0
  const w={
   idle:1,look:.7,phone:.6+n.fun*1.5,stretch:.2+n.exercise*.8,yawn:n.sleep>.6?.8:0,
   wander:out?1.6:.9,
   chat:.2+n.community*2.2,
   type:has('type')?(worker?3:.6)+n.fun*.3:0,
   browse:has('browse')?.6+n.fun*2:0,
   sit:has('sit')?.4+n.sleep*3:0,
   watch:has('watch')?.4+n.fun*2.5:0,
   order:has('order')&&!worker?.2+n.thirst*3+n.food*1.5:0,
   eat:has('eat')?.2+n.food*3:0,
   run:has('run')?.8+n.fun+n.exercise*3:0,lift:has('lift')?.6+n.fun*.6+n.exercise*2.4:0,
   water:has('water')?.15:0,
   check:has('check')&&(worker||/tech|engineer|operator|loader|stocker|guard/i.test(c.role))?1.2:0,
   sleep:atHome&&sleepy&&has('sleep')?8:0,
   rest:out&&has('rest')?.3+n.sleep:0,
   cheer:c.kind==='arena'?2.5:0
  }
  if(atHome&&sleepy){w.wander=.1;w.chat=.1}
  let sum=0;for(const k in w)sum+=w[k]
  let r=R()*sum,kind='idle';for(const k in w){r-=w[k];if(r<=0){kind=k;break}}
  if(kind==='wander'&&wander(id,e,z))return
  if(kind==='chat'&&chat(id,e,z,people))return
  if(ACTS[kind]?.props&&startProp(id,e,kind,z))return
  if(ACTS[kind]&&!ACTS[kind].props){begin(e,kind);if(R()<.15)bark(e,kind);return}
  begin(e,R()<.6?'idle':'look')
 }
 function finish(id,e){
  const a=ACTS[e.act.kind]
  if(a?.needs)for(const [k,v] of Object.entries(a.needs))e.needs[k]=Math.max(0,Math.min(1,e.needs[k]+v))
  const then=a?.then
  stop(id,e)
  if(then){begin(e,then);if(R()<.4)bark(e,then)}
 }
 // a thought bubble for the most pressing need, now and then
 function ponder(e,dt){
  if((e.ponder=(e.ponder??8+R()*30)-dt)>0)return
  e.ponder=25+R()*40
  const [need,v]=Object.entries(e.needs).sort((a,b)=>b[1]-a[1])[0]
  const l=v>.7?lines('thought',need):Object.values(e.needs).every(x=>x<.35)?lines('thought','happy'):[]
  if(l.length)e.think={text:pick(l),left:3.5}
 }
 // ---- story people on their marks -------------------------------------------------
 function fidget(id,e,z,P,dt){
  const d=P.pos.z===e.pos.z?Math.hypot(P.pos.x-e.pos.x,P.pos.y-e.pos.y):99
  if(!e.act||(e.act.left-=dt)<=0){
   const desk=(z.def.props||[]).find(p=>['desk','console','laptop','pc','screen','counter'].includes(p.kind)&&Math.hypot(p.x+.5-e.pos.x,p.y+.5-e.pos.y)<1.6)
   const opts=[['idle',3],['look',1.5],['phone',1],['drink',1],['stretch',.4],['type',desk?3:0]]
   let sum=0;for(const [,v] of opts)sum+=v
   let r=R()*sum,kind='idle';for(const [k,v] of opts){r-=v;if(r<=0){kind=k;break}}
   begin(e,kind)
   if(kind==='type'&&desk)e.yaw=Math.atan2(desk.y+.5-e.pos.y,desk.x+.5-e.pos.x)
   else if(kind!=='type')e.yaw=(e.yaw??0)+(R()-.5)*1.2
   // a word to nobody in particular while you are around
   if(d<7&&R()<.25){const own=reg.get('npc',e.npc)?.idle?.filter(Boolean)||[],l=R()<.4&&own.length?own:lines('bark','shift');if(l.length)e.say={text:pick(l),left:3.4}}
  }
  // turn to face the player who walks up
  if(d<2.6){e.yaw=Math.atan2(P.pos.y-e.pos.y,P.pos.x-e.pos.x);if(e.act.pose==='type'||e.act.pose==='phone')e.act.pose='idle'}
 }
 // ---- the system ------------------------------------------------------------------
 g.system('life',dt=>{
  if(g.stack.length)return
  const P=g.ent('player'),zid=P.pos.z,z=W.zone(zid),people=[]
  for(const [id,e] of g.q('pos')){
   if(!(e.cit||e.npc))continue
   for(const k of ['say','think'])if(e[k]&&(e[k].left-=dt)<=0)delete e[k]
   if(e.pos.z!==zid){if(e.act){stop(id,e);delete e.yaw}continue}
   people.push([id,e])
  }
  for(const [id,e] of people){
   if(e.npc){fidget(id,e,z,P,dt);continue}
   if(e.driving||e.leg){stop(id,e);continue}
   // the day moves them on: a walk that life did not start wins
   if(e.goal&&!e.goal.life){if(e.act)stop(id,e);continue}
   e.needs??={food:R()*.5,sleep:R()*.5,community:R()*.6,exercise:R()*.5}
   for(const k in DRIFT){e.needs[k]??=R()*.6;e.needs[k]=Math.min(1,e.needs[k]+DRIFT[k]*dt)}
   ponder(e,dt)
   const a=e.act
   if(!a){choose(id,e,z,people,P);continue}
   if(a.kind==='walk'){
    if(e.goal&&(a.left-=dt)>0)continue
    const next=a.next;delete e.act
    if(e.goal){delete e.goal;delete e.path;if(next.claim)claims.delete(next.claim);if(next.with)stop(next.with,g.ent(next.with)||{});continue}
    if(next.kind==='chat')startChat(id,e,next)
    else arrive(e,next)
    continue
   }
   if(a.kind==='chat'){
    if(a.lead)stepChat(id,e,dt)
    else if(a.wait&&(a.left-=dt)<=0)stop(id,e)
    continue
   }
   // say hello to the player walking past
   const d=P.pos.z===e.pos.z?Math.hypot(P.pos.x-e.pos.x,P.pos.y-e.pos.y):99
   if(d<2.4&&!BUSY.has(a.kind)&&!a.at&&!(e.greeted>g.s.clock.min)){
    e.greeted=g.s.clock.min+90
    if(R()<.45){e.yaw=Math.atan2(P.pos.y-e.pos.y,P.pos.x-e.pos.x);begin(e,'idle',{pose:'wave',left:1.6});const l=lines('bark','hello');if(l.length)e.say={text:pick(l),left:2.4};continue}
   }
   if((a.left-=dt)<=0)finish(id,e)
  }
 })
 // what someone is up to, for the conversation panel
 function doing(id){
  const e=g.ent('cit:'+id);if(!e)return null
  const t=e.think?.text,k=e.act?.kind
  const say={sit:'Just taking the weight off.',watch:'Watching the telly.',order:'Getting a drink.',drink:'Enjoying this.',eat:'Lunch. Finally.',type:'Catching up on work.',browse:'Looking for something to read.',run:'Keeping fit.',lift:'Building up.',phone:'Catching up on messages.',check:'Checking the kit.',chat:'Just catching up with a friend.',sleep:'…zzz.',cheer:'Great match!'}[k]
  const [need,v]=e.needs?Object.entries(e.needs).sort((a,b)=>b[1]-a[1])[0]:[null,0]
  const felt=t||(v>.7?lines('thought',need)[0]:null)
  return [say,felt].filter(Boolean)
 }
 return {doing,ACTS,taken:(zid,p)=>claims.has(claimKey(zid,p))}
}
