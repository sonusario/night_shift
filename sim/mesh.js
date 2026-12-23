// Lantern Mesh: the daytime building game (policy in content/mesh.js, rule 'mesh').
// s.mesh.nodes[placeId] = {tier, issue|null, since}; s.mesh.log = recent mornings.
//
// A roof hatch (entity kind 'mesh', ref = place id) opens the mesh activity for
// that building: install or upgrade a node (setting it up asks the tier's card),
// or fix today's problem (asks one of the problem's cards). Each morning
// ('newDay') every home whose building door is within a working node's range
// pays, venues hosting events pay a bonus, and each node may develop a problem.
import {rng,hash,pick} from './core.js'
import {question,mastery} from './learn.js'

export function mesh(g,ui,W){
 const {reg}=g,s=g.s,M=()=>reg.rule('mesh')
 s.mesh??={nodes:{},log:[]}
 const place=id=>reg.get('place',id)
 const doorOf=id=>place(id)?.city
 const tierOf=id=>M().tiers.find(t=>t.id===id)
 const rank=id=>M().tiers.findIndex(t=>t.id===id)
 // homes: flats units and houses, by the door of their building
 let homes=null
 function homeList(){
  if(homes)return homes
  homes=reg.all('unit').map(u=>({unit:u.id,building:u.building,door:doorOf(u.building)})).filter(h=>h.door)
  return homes
 }
 const near=(a,b,r)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<=r
 function working(){return Object.entries(s.mesh.nodes).filter(([,n])=>n.issue?.cut!==1)}
 // which homes the network reaches (a node with a problem still reaches, it just earns less)
 function coverage(nodes=s.mesh.nodes){
  const out=new Set()
  for(const [pid,n] of Object.entries(nodes)){const d=doorOf(pid),t=tierOf(n.tier);if(!d||!t)continue;for(const h of homeList())if(near(h.door,d,t.range))out.add(h.unit)}
  return out
 }
 function homesFor(pid,tier){const d=doorOf(pid),t=tierOf(tier);return homeList().filter(h=>near(h.door,d,t.range)).length}
 const unlocked=t=>!t.needs||mastery(g,t.needs.obj)>=t.needs.mastery
 const hostRep=pid=>M().hosts[place(pid)?.kind]??null
 // ---- morning -------------------------------------------------------------
 g.on('newDay',()=>{
  const nodes=Object.entries(s.mesh.nodes);if(!nodes.length)return
  let pay=0,homesPaid=0,bonus=0
  const today=g.events?.plan(s.day)||[]
  for(const [pid,n] of nodes){
   const t=tierOf(n.tier),d=doorOf(pid),k=1-(n.issue?.cut||0)
   const mine=homeList().filter(h=>near(h.door,d,t.range))
   // a home covered by two nodes pays once: count it for the first node only
   const fresh=mine.filter(h=>!paidSet.has(h.unit));for(const h of fresh)paidSet.add(h.unit)
   homesPaid+=Math.round(fresh.length*k);pay+=fresh.length*M().pay*k*(t.pays||1)
   if(k>0&&today.some(e=>near(doorOf(e.venue.zone)||e.venue.rect&&{x:e.venue.rect.x+e.venue.rect.w/2,y:e.venue.rect.y+e.venue.rect.h/2},d,t.range)))bonus+=M().eventBonus
  }
  paidSet.clear()
  pay=Math.round(pay+bonus);s.money+=pay
  // problems for tomorrow: better kit, and knowing your wireless, break less
  const r=rng(hash(s.seed,'mesh',s.day)),skill=mastery(g,'4.1'),fresh=[]
  for(const [pid,n] of nodes){
   if(n.issue)continue
   if(r()<tierOf(n.tier).fail*(1-.5*skill)){
    const list=M().issues,tot=list.reduce((a,b)=>a+b.weight,0);let u=r()*tot,is=list[0]
    for(const x of list){u-=x.weight;if(u<=0){is=x;break}}
    n.issue={id:is.id,cut:is.cut,day:s.day};fresh.push(pid)
   }
  }
  const entry={day:s.day,pay,homes:homesPaid,bonus,issues:fresh}
  s.mesh.log=[entry,...s.mesh.log].slice(0,7)
  g.emit('meshDay',entry)
 })
 const paidSet=new Set()
 // ---- the roof hatch ------------------------------------------------------
 function options(pid){
  const n=s.mesh.nodes[pid],rep=hostRep(pid),out=[]
  if(rep==null)return out
  if(n?.issue){const is=M().issues.find(i=>i.id===n.issue.id);out.push({op:'fix',id:'fix',name:'Fix: '+is.title,price:0,note:fill(is.text,pid),ready:true})}
  for(const t of M().tiers){
   if(n&&rank(t.id)<=rank(n.tier))continue
   const why=s.rep<rep?`The host wants ${rep} reputation first (you have ${s.rep}).`:!unlocked(t)?`Needs ${Math.round(t.needs.mastery*100)}% mastery of objective ${t.needs.obj} (now ${Math.round(mastery(g,t.needs.obj)*100)}%). Study or work nights to raise it.`:null
   out.push({op:n?'upgrade':'install',id:t.id,name:(n?'Upgrade to ':'Install ')+t.name,price:t.price,note:t.note+` Here it would reach ${homesFor(pid,t.id)} homes.`,why,ready:!why})
  }
  return out
 }
 const fill=(t,pid)=>t.replace('{place}',place(pid)?.name||'the building')
 function open(pid){
  const p=place(pid);if(!p)return
  const n=s.mesh.nodes[pid]
  g.stack.push({kind:'mesh',pause:true,place:pid,name:p.name,node:n?{...n,tier:tierOf(n.tier).name,homes:homesFor(pid,n.tier)}:null,options:options(pid),hostRep:hostRep(pid)})
  g.emit('activity',{kind:'mesh'})
 }
 function refresh(){const a=g.stack.find(x=>x.kind==='mesh');if(a){const n=s.mesh.nodes[a.place];a.node=n?{...n,tier:tierOf(n.tier).name,homes:homesFor(a.place,n.tier)}:null;a.options=options(a.place)}}
 g.handle('mesh',({place:pid,id})=>{
  const o=options(pid).find(x=>x.id===id);if(!o)return 'none'
  if(!o.ready)return 'locked'
  if(o.price>s.money)return 'money'
  const r=rng(hash(s.seed,pid,id,s.day,s.clock.min|0))
  if(o.op==='fix'){
   const n=s.mesh.nodes[pid],is=M().issues.find(i=>i.id===n.issue.id),card=reg.cardsBy.concept[pick(r,is.cards.filter(c=>reg.cardsBy.concept[c]))]
   ui.ask({title:is.title,questions:[question(g,card,'choice',fill(is.text,pid))],pass:1,onDone:res=>{
    if(res.ratio>=1){n.issue=null;g.emit('meshFixed',{place:pid})}else g.emit('meshFailed',{place:pid})
    refresh()}})
   return 'asking'
  }
  const t=tierOf(id),card=reg.cardsBy.concept[t.card]
  ui.ask({title:'Set up: '+t.name,questions:[question(g,card,'choice',t.note)],pass:1,onDone:res=>{
   if(res.ratio>=1){s.money-=t.price;s.mesh.nodes[pid]={tier:t.id,issue:null,since:s.day};g.emit('meshBuilt',{place:pid,tier:t.id,homes:homesFor(pid,t.id)})}
   else g.emit('buyFailed',{id:'mesh:'+id})
   refresh()}})
  return 'asking'
 })
 // for the map, the phone and the 3D roofs
 function view(){
  const cov=coverage()
  return {nodes:Object.entries(s.mesh.nodes).map(([pid,n])=>({place:pid,name:place(pid)?.name,tier:n.tier,range:tierOf(n.tier)?.range||0,issue:n.issue?M().issues.find(i=>i.id===n.issue.id)?.title:null,door:doorOf(pid)})),
   homes:cov.size,total:homeList().length,last:s.mesh.log[0]||null}
 }
 return {open,view,coverage,options,homesFor}
}
