// Lantern City, generated per save from the save seed. Policy only: the
// algorithms (wave function collapse, components) live in sim/gen.js.
//
//  1. Roads: WFC over the intersections of an irregular lattice (column and
//     row widths vary). Each intersection is one of 16 tiles (which of N/E/S/W
//     carry road); downtown favours crossings, the outskirts favour bends,
//     dead ends and gaps. A river runs through one block column with two or
//     three bridges. Road pieces not joined to the main network are removed.
//  2. Blocks: the cells between road lines. Story buildings take whole blocks
//     at distances chosen so that some trips want a bike, some a bus, some a
//     car. Other blocks are split into lots; every building keeps one tile of
//     open ground on all sides, so everything can be walked around.
//  3. Interiors: flats (floors of units off a corridor, stairs up on the top
//     wall and down on the bottom wall), shops, offices, police, a car
//     dealer, internet cafes, libraries and warehouses.
//  4. People: citizens with a home unit, a job and shift, and evening plans.
//     Campaign actors are citizens too, and their machines sit somewhere real.
//     Some drive (houses have garages and driveways), some cycle.
//
// Outdoor tiles: '#' solid, 'w' water, '=' road, '_' bridge, '+' pavement and
// front walks, ',' grass, '.' park, ':' parking, 'b' street parking bay, 'v' driveway,
// 'D' door, 'G' garage door (solid). Cars may use '=', '_', ':', 'b' and 'v' only.
// Houses are mostly private (locked, residents hold keys); one is for sale and
// becomes the player's home when they buy the 'house' item.
//
// Output kinds: zone, cit (citizens), place (enterable buildings), origin
// (where each campaign's traffic comes from), unit, npc.
import {wfc,components,partition} from '../sim/gen.js'
import {rng,hash,shuffle,pick} from '../sim/core.js'
import {FLOORS,build} from './world.js'

const STORY={
 lantern:{w:9,h:8,paint:['LANTERN','#24547a','#66f6ca']},
 home:{w:8,h:8},
 harbor:{w:8,h:7,paint:['+ CLINIC','#38838b','#f8f0ce']},
 copperline:{w:7,h:6,paint:['CREDIT','#805045','#ffd170']},
 brightwater:{w:9,h:7,paint:['WATER','#2a6086','#76cbff']},
 paperkite:{w:8,h:6,paint:['KITE','#794a85','#ffc5e4']},
 ridgeway:{w:8,h:7,paint:['RECORDS','#76574b','#f8f0ce']},
 testing:{w:6,h:5,paint:['EXAMS','#455d91','#76cbff']}
}
// distance rank from home (0 nearest, 1 farthest) for each story site
const SPREAD={copperline:.22,paperkite:.36,harbor:.5,ridgeway:.68,brightwater:.62,testing:.92}

const STREETS=['Mill','Kettle','Ash','Harbor','Lantern','Copper','Reed','Tallow','Ferry','Gable','Quarry','Wick','Lark','Saltbox','Orchard','Pine']
const AVES=['North','Cannery','Market','Signal','River','Foundry','Chapel','Hollow','Beacon','South']
const FIRST=['Ana','Ben','Cora','Dev','Eli','Farah','Gus','Hana','Ivan','Jade','Kofi','Lena','Milo','Nia','Omar','Pia','Quinn','Rafa','Sana','Tom','Uma','Vic','Wren','Yara','Zane','Ada','Bo','Cal','Dina','Ezra','Fen','Gia','Hugo','Iris','Joss','Kai','Lou','Mae','Ned','Ola','Pax','Rue','Sol','Tess','Vera','Wes']
const LAST=['Abbott','Baker','Castro','Dunn','Ekwueme','Flores','Grant','Hale','Iqbal','Jensen','Kowalski','Lund','Moreau','Nakamura','Okafor','Price','Quist','Reyes','Sato','Tran','Underwood','Vance','Weber','Young','Zhou','Ortiz','Mensah','Novak','Silva','Haddad']
const SKIN=['#f1c29b','#e0a274','#c98a5c','#a96844','#83462f','#5e3424'],HAIR=['#211f2e','#4d2634','#7d442e','#b2acb0','#d9b45a','#993f2b','#2b233c'],COAT=['#456292','#7dd0e7','#9860ae','#55c8be','#618acb','#f39736','#c771c8','#8b80e0','#db5b48','#5b9c5b','#b07a3c','#6c7a89']

const KIND={
 flats:{paint:['FLATS','#7a5d6e','#ffd170']},
 cafe:{paint:['CAFE','#8a5a3c','#ffd170'],names:['Ember Cafe','Night Owl Coffee','The Kettle','Bean Counter','Dockside Cafe','Lamplight Coffee']},
 netcafe:{paint:['NET','#2f4f6f','#66f6ca'],names:['Byte Bar','Ping Lounge','LAN Den','Packet Café']},
 grocery:{paint:['MARKET','#4f7a45','#f8f0ce'],names:['Corner Market','Fresh Fare','Lantern Grocers','Night Market']},
 library:{paint:['LIBRARY','#5b4f86','#f8f0ce'],names:['Lantern Public Library','Ferry Branch Library']},
 police:{paint:['POLICE','#2c3f73','#76cbff'],names:['Lantern City Police']},
 dealer:{paint:['MOTORS','#6d6f77','#ffd170'],names:['Ridge Motors']},
 office:{paint:['OFFICE','#3d5068','#76cbff'],names:['Halyard Insurance','Meridian Logistics','Tallow & Finch Law','Gridline Studios','Beacon Tower','Foundry Works','Signal House','Northgate Holdings']},
 warehouse:{paint:['STORAGE','#5d5546','#ffd170'],names:['Pier 4 Storage','Kestrel Freight','Unit 9','Old Cannery','Saltbox Depot']},
 house:{paint:['','#b4694f','#f8f0ce']},
 school:{paint:['SCHOOL','#a47a34','#f8f0ce'],names:['Ferry Street School','Lantern Primary','Harbor High']},
 gym:{paint:['GYM','#7b3f52','#ffd170'],names:['Iron Lantern Gym','Dockside Fitness']},
 community:{paint:['CENTRE','#3f6f62','#f8f0ce'],names:['Lantern Community Centre','Riverside Hall']},
 arena:{paint:['ARENA','#3c4f7a','#ffd170'],names:['Lantern Arena']}
}
const HOUSE=['################','#B.l#k..a#xx..x#','#...d....d.....#','#...#....#..C..#','##d##....#.....#','#s.......V######','#s..T..........#','#............bp#','#######D########']
const ROOFS=['#a9524d','#7a5d6e','#5d6f8a','#8a6a45','#4f6f5a','#995c7a']
// lot mix by district density (0 outskirts .. 1 downtown)
const MIX=d=>d>.62?{office:5,flats:4,cafe:2,netcafe:1,grocery:1,library:.5,parking:1,gym:.3}
 :d>.32?{flats:3,house:4,cafe:1.2,grocery:1.2,office:1.5,netcafe:.7,park:1,library:.4,parking:.6,community:.3}
 :{house:7,flats:.8,warehouse:3,park:2.5,office:.6,grocery:.5}
const NEED={police:1,dealer:1,library:1,netcafe:2,warehouse:2,office:4,cafe:2,grocery:1,school:2,gym:1,community:1,parking:2,house:6}
// cars may drive on these outdoor tiles
export const DRIVE='=_:v'

export function makeCity(seed){
 for(let k=0;k<30;k++){try{return generate(hash(seed,'city',k))}catch(e){if(!/retry/.test(e.message))throw e}}
 throw Error('city generation failed')
}

function generate(seed){
 const r=rng(seed),NX=10,NY=7,M=7
 const widths=Array.from({length:NX},()=>15+Math.floor(r()*7)),heights=Array.from({length:NY},()=>15+Math.floor(r()*5))
 const river=3+Math.floor(r()*(NX-6))
 widths[river]=10+Math.floor(r()*3)
 const vx=[M],vy=[M];for(const w of widths)vx.push(vx.at(-1)+w);for(const h of heights)vy.push(vy.at(-1)+h)
 const W=vx.at(-1)+M+1,H=vy.at(-1)+M+1
 const cx=(NX)/2,cy=(NY)/2,dens=(i,j)=>Math.max(0,1-Math.hypot((i-cx)/(NX/2),(j-cy)/(NY/2))*.95)
 // --- 1. roads (WFC over intersections) ---
 const tiles=[];for(let m=0;m<16;m++){const e=[0,1,2,3].map(d=>m>>d&1?'r':'n');tiles.push({id:m,edges:e,n:e.filter(x=>x==='r').length})}
 const bridges=shuffle(r,Array.from({length:NY-1},(_,j)=>j+1)).slice(0,2+Math.floor(r()*2))
 const allow=(i,j)=>{
  const ok=[];for(let m=0;m<16;m++){
   const has=d=>!!(m>>d&1)
   if(j===0&&has(0)||i===NX&&has(1)||j===NY&&has(2)||i===0&&has(3))continue
   if(i===river&&has(1)!==bridges.includes(j))continue
   if(i===river+1&&has(3)!==bridges.includes(j))continue
   ok.push(m)}
  return ok
 }
 const weight=(t,i,j)=>{const d=dens(Math.min(i,NX-1),Math.min(j,NY-1)),n=t.n,straight=t.id===5||t.id===10
  return n===0?.25+.9*(1-d):n===1?.12+.3*(1-d):n===2?(straight?1:.7+.3*(1-d)):n===3?.5+1.1*d:.15+1.6*d}
 const grid=wfc({w:NX+1,h:NY+1,tiles,rand:r,allow,weight})
 const has=(i,j,d)=>!!(grid[j]?.[i]>>d&1)
 const comps=components(NX+1,NY+1,(i,j)=>grid[j][i]>0,(i,j,d)=>has(i,j,d))
 for(const c of comps.slice(1))for(const [i,j] of c)grid[j][i]=0
 if(!bridges.some(j=>has(river,j,1)))throw Error('retry: no bridge')
 // --- tiles ---
 const m=Array.from({length:H},(_,y)=>Array.from({length:W},(_,x)=>!x||!y||x===W-1||y===H-1?'#':','))
 const set=(x,y,ch)=>{if(x>0&&y>0&&x<W-1&&y<H-1)m[y][x]=ch}
 for(let y=1;y<H-1;y++)for(let x=vx[river]+2;x<=vx[river+1]-3;x++)m[y][x]='w'
 const road=(x0,y0,x1,y1)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)set(x,y,m[y][x]==='w'||m[y][x]==='_'?'_':'=')}
 for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){
  if(has(i,j,1))road(vx[i]-1,vy[j]-1,vx[i+1],vy[j])
  if(has(i,j,2))road(vx[i]-1,vy[j]-1,vx[i],vy[j+1])
 }
 // bridges get a walkway each side; pavements line the roads
 const copy=m.map(r=>[...r])
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
  if(copy[y][x]==='w'&&(copy[y-1][x]==='_'||copy[y+1][x]==='_'))m[y][x]='_'
  else if(copy[y][x]===','){let near=false;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(copy[y+dy][x+dx]==='=')near=true;if(near)m[y][x]='+'}
 }
 // --- 2. blocks and lots ---
 const blocks=[]
 for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){
  if(i===river)continue
  const x=vx[i]+2,y=vy[j]+2,w=widths[i]-4,h=heights[j]-4
  const roads=[has(i,j,1),has(i+1,j,2),has(i,j+1,1),has(i,j,2)].filter(Boolean).length
  blocks.push({i,j,x,y,w,h,d:dens(i,j),roads,cx:x+w/2,cy:y+h/2})
 }
 const used=new Set(),dist=(a,b)=>Math.hypot(a.cx-b.cx,a.cy-b.cy)
 const free=()=>blocks.filter(b=>!used.has(b))
 const take=b=>{used.add(b);return b}
 const lantern=take(free().filter(b=>b.roads).sort((a,b)=>b.d-a.d)[0])
 const sameSide=b=>(b.i<river)===(lantern.i<river)
 const near=free().filter(b=>b.roads&&sameSide(b)).sort((a,b)=>dist(a,lantern)-dist(b,lantern))
 const home=take(near[Math.min(3,near.length-1)]||free().sort((a,b)=>dist(a,lantern)-dist(b,lantern))[2])
 const sites={lantern,home}
 for(const [id,q] of Object.entries(SPREAD).sort((a,b)=>a[1]-b[1])){
  let list=free().sort((a,b)=>dist(a,home)-dist(b,home))
  if(id==='brightwater'){const bank=list.filter(b=>Math.abs(b.i-river)===1);if(bank.length)list=bank}
  sites[id]=take(list[Math.min(list.length-1,Math.floor(q*(list.length-1)))])
 }
 const buildings=[],city={props:[],decor:[],blocks:[],portals:[],locks:[],ents:[]},drives=[]
 // the river ends in open ground north and south: a jetty with the rowing boats on the
 // west bank and a slipway on the east bank at each end ('k' plank, 'r' ramp)
 const rx0=vx[river]+2,rx1=vx[river+1]-3,docks=[]
 for(const [y,end] of [[3,'north'],[H-4,'south']]){
  m[y][rx0]=m[y][rx0+1]='k';m[y+(end==='north'?1:-1)][rx0]='k'
  m[y][rx1]=m[y+1][rx1]='r'
  docks.push({end,x:rx0+1,y,water:{x:rx0+2,y}})
 }
 city.river={x0:rx0,x1:rx1,y0:1,y1:H-2,docks}
 for(const d of docks)city.ents.push({id:'boats-'+d.end,kind:'boat',x:d.x,y:d.y,name:'Rowing boats',look:'boats'})
 // a footprint of solid tiles with its front door on the bottom (or top) wall
 const foot=(x,y,w,h,b,o={})=>{
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)m[y+j][x+i]='#'
  const up=o.face==='up',door={x:o.doorX??x+Math.floor(w/2),y:up?y:y+h-1,dy:up?-1:1}
  m[door.y][door.x]='D';const blk={...b,x,y,w,h,face:up?'up':'down',door:{x:door.x-x,y:door.y-y}};city.blocks.push(blk);door.block=blk;return door
 }
 // a site with a yard (an outdoor floor whose exit is the building) stands at the
 // front of its block, and the yard fills the land behind it inside a fence: the
 // way in is the back door, never the street
 const yardOf=id=>FLOORS.find(f=>f.outdoor&&f.exit===id)
 function yard(id,x,y,w,h){
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const tx=x+i,ty=y+j,edge=i===0||i===w-1||j===0
   if(edge){m[ty][tx]='#';city.props.push({kind:'meshfence',x:tx,y:ty,ground:'y'})}else m[ty][tx]='y'
  }
  // bollards across the middle, and the pumps
  const my=y+Math.floor(h/2)
  for(let i=2;i<w-2;i+=2){m[my][x+i]='#';city.props.push({kind:'bollard',x:x+i,y:my,ground:'y'})}
  for(const tx of [x+2,x+w-3])if(m[y+1][tx]==='y'){m[y+1][tx]='#';city.props.push({kind:'tank',x:tx,y:y+1,ground:'y'})}
  ;(city.yards??=[]).push({id:yardOf(id).id,building:id,x,y,w,h})
 }
 for(const [id,bl] of Object.entries(sites)){
  const s=STORY[id],x=bl.x+Math.floor((bl.w-s.w)/2),y=yardOf(id)?bl.y+bl.h-s.h:bl.y+Math.floor((bl.h-s.h)/2)
  if(yardOf(id))yard(id,x-1,bl.y,s.w+2,y-bl.y)
  const door=foot(x,y,s.w,s.h,{id:id==='home'?'flat-home':id,paint:s.paint||KIND.flats.paint,kind:id==='home'?'flats':'story',label:id==='home'?'Lantern Flats':undefined})
  buildings.push({id:id==='home'?'flat-home':id,story:id!=='home',kind:id==='home'?'flats':'story',door,block:bl})
  plaza(bl,x,y,s.w,s.h)
 }
 function plaza(bl,x,y,w,h){ // trees and benches in the unused corners of a story block
  for(const [px,py] of [[bl.x,bl.y],[bl.x+bl.w-1,bl.y],[bl.x,bl.y+bl.h-1],[bl.x+bl.w-1,bl.y+bl.h-1]])
   if((px<x-1||px>x+w)&&(py<y-1||py>y+h)&&m[py][px]===','){m[py][px]='#';city.props.push({kind:'tree',x:px,y:py,ground:','})}
 }
 let bn=0
 const names={},nameOf=k=>{const list=KIND[k].names;const i=names[k]=(names[k]??-1)+1;return list[i%list.length]+(i>=list.length?' '+(Math.floor(i/list.length)+1):'')}
 const street=(x,y)=>{const i=Math.max(0,vx.findIndex(v=>v>x)-1),j=Math.max(0,vy.findIndex(v=>v>y)-1);return (r()<.5?STREETS[i%STREETS.length]+' Street':AVES[j%AVES.length]+' Avenue')}
 // the arena takes a whole block, with its car park below it
 {const bl=free().filter(b=>b.w>=13&&b.h>=12&&b.roads>=2).sort((a,b)=>Math.abs(a.d-.45)-Math.abs(b.d-.45))[0]
  if(!bl)throw Error('retry: no arena block')
  take(bl);const w=Math.min(15,bl.w-2),h=Math.min(8,bl.h-6),x=bl.x+Math.floor((bl.w-w)/2),y=bl.y+1
  const id='b'+(++bn),name=nameOf('arena'),addr=street(x,y+h)
  const door=foot(x,y,w,h,{id,paint:KIND.arena.paint,kind:'arena',label:name})
  buildings.push({id,kind:'arena',name,addr,door,floors:1,block:bl})
  parking(bl.x+1,y+h+1,bl.x+bl.w-2,bl.y+bl.h-2,door.x)}
 const lots=[]
 for(const bl of free()){
  const cols=bl.w>=16?2:1,rows=bl.h>=15?2:1
  const ws=cols===2?[Math.floor(bl.w/2),bl.w-Math.floor(bl.w/2)]:[bl.w],hs=rows===2?[Math.floor(bl.h/2),bl.h-Math.floor(bl.h/2)]:[bl.h]
  let oy=bl.y;for(const lh of hs){let ox=bl.x;for(const lw of ws){lots.push({x:ox,y:oy,w:lw,h:lh,d:bl.d,block:bl});ox+=lw}oy+=lh}
 }
 // kinds: required ones first on suitable lots, then the district mix
 const kinds=new Map(),shuffled=shuffle(r,lots)
 const roll=d=>{const mix=MIX(d),tot=Object.values(mix).reduce((a,b)=>a+b,0);let u=r()*tot;for(const [k,v] of Object.entries(mix)){u-=v;if(u<=0)return k}return 'flats'}
 for(const [k,n] of Object.entries(NEED)){
  const pref=l=>k==='warehouse'||k==='house'?l.d<.45:k==='dealer'?l.d<.5:k==='police'||k==='parking'?l.d>.25:k==='school'?l.d>.2&&l.d<.7&&l.h>=10:true
  const fit=[...shuffled.filter(l=>!kinds.has(l)&&pref(l)),...shuffled.filter(l=>!kinds.has(l)&&!pref(l))]
  if(fit.length<n)throw Error('retry: too few lots')
  for(const l of fit.slice(0,n))kinds.set(l,k)
 }
 for(const l of lots)if(!kinds.has(l))kinds.set(l,roll(l.d))
 for(const l of lots){
  const k=kinds.get(l)
  if(k==='park'){park(l);continue}
  if(k==='parking'){parking(l.x+1,l.y+1,l.x+l.w-2,l.y+l.h-2);continue}
  if(k==='house'){houses(l);continue}
  const cap=k==='flats'?[10,8]:k==='warehouse'?[11,9]:k==='office'||k==='school'?[10,8]:[7,6]
  const w=Math.max(5,Math.min(cap[0],l.w-2)),h=Math.max(5,Math.min(cap[1],l.h-2))
  const x=l.x+Math.floor((l.w-w)/2),y=l.y+Math.floor((l.h-h)/2)
  const id='b'+(++bn),addr=street(x,y+h)
  const floors=k==='flats'?(l.d>.6?3:w>=8&&r()<.6?2:1):k==='office'&&l.d>.6?2:1
  const name=k==='flats'?pick(r,[addr.split(' ')[0]+' Court',addr.split(' ')[0]+' Flats',pick(r,LAST)+' House']):nameOf(k)
  const door=foot(x,y,w,h,{id,paint:KIND[k].paint,kind:k,label:name})
  buildings.push({id,kind:k,name,addr,door,floors,block:l.block})
 }
 // Houses: a row along the lot's street side (both sides when the lot is a whole deep
 // block). Each has a garage beside the front door and a driveway to the road.
 function houses(l){
  const bl=l.block,top=l.y===bl.y,bottom=l.y+l.h===bl.y+bl.h
  const faces=top&&bottom?(l.h>=13?['up','down']:['down']):top?['up']:['down']
  const HW=Math.min(8,l.w-1),H=5,n=Math.max(1,Math.floor(l.w/(HW+1))),x0=l.x+Math.floor((l.w-(n*(HW+1)-1))/2)
  for(const face of faces)for(let i=0;i<n;i++){
   const x=x0+i*(HW+1),y=face==='up'?l.y+1:l.y+l.h-1-H,left=r()<.5,gx=left?x:x+HW-3,bx=left?x+3:x,bw=HW-3
   const id='b'+(++bn),addr=street(x,face==='up'?y-1:y+H),name=pick(r,LAST)+' house'
   const door=foot(x,y,HW,H,{id,paint:KIND.house.paint,kind:'house',roof:pick(r,ROOFS),garage:{x:gx-x,w:3},label:name},{face,doorX:bx+Math.floor(bw/2)})
   m[door.y][gx+1]='G'
   buildings.push({id,kind:'house',name,addr,door,floors:1,block:bl,garage:{x:gx+1,y:door.y,dy:door.dy}})
  }
 }
 // A park: grass paths, trees and benches, an open rail fence round it with gates in
 // the middle of every side and at the ends of long sides, and in the bigger ones a pond.
 function park(l){
  for(let y=l.y;y<l.y+l.h;y++)for(let x=l.x;x<l.x+l.w;x++)if(m[y][x]===',')m[y][x]='.'
  const pk={x:l.x,y:l.y,w:l.w,h:l.h}
  if(l.w>=10&&l.h>=8&&r()<.55){
   const cx=l.x+l.w/2,cy=l.y+l.h/2,rx=(l.w-4)/2*.72,ry=(l.h-4)/2*.72
   for(let y=l.y+2;y<l.y+l.h-2;y++)for(let x=l.x+2;x<l.x+l.w-2;x++)if(((x+.5-cx)/rx)**2+((y+.5-cy)/ry)**2<=1)m[y][x]='w'
   pk.pond={x:cx,y:cy,rx,ry}
  }
  for(let y=l.y+1;y<l.y+l.h-1;y+=3)for(let x=l.x+1+(y%2);x<l.x+l.w-1;x+=4)if(m[y][x]==='.'&&!nearWater(x,y)&&r()<.7){m[y][x]='#';city.props.push({kind:r()<.85?'tree':'bench',x,y,ground:'.'})}
  // the fence: every edge tile, except two-tile gates mid-side (and near the ends of long sides)
  const gate=(i,n)=>i===Math.floor(n/2)||i===Math.floor(n/2)-1||n>=16&&(i===4||i===n-5)
  // only the sides that face the street are fenced; a side against the next lot stays
  // open so the way round the neighbouring building is never cut off
  const street=(x,y,dx,dy)=>[1,2,3].some(k=>'+='.includes(m[y+dy*k]?.[x+dx*k]))
  const edge=(x,y,dx,dy)=>{if(m[y][x]==='.'&&street(x,y,dx,dy)){m[y][x]='#';city.props.push({kind:'parkfence',x,y,ground:'.'})}}
  for(let i=1;i<l.w-1;i++){if(!gate(i,l.w)){edge(l.x+i,l.y,0,-1);edge(l.x+i,l.y+l.h-1,0,1)}}
  for(let j=1;j<l.h-1;j++){if(!gate(j,l.h)){edge(l.x,l.y+j,-1,0);edge(l.x+l.w-1,l.y+j,1,0)}}
  city.parks=(city.parks||[]).concat([pk])
 }
 function nearWater(x,y){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(m[y+dy]?.[x+dx]==='w')return true}
 // A car park: parked cars in every third row, aisles between, joined to the road by a driveway.
 // A car park: rows of stalls in back-to-back pairs between aisles (every third row,
 // from the top). A car in a stall points its nose at its aisle and sits a little
 // toward it, so the two cars of a pair don't overlap. Stalls are listed in
 // city.stalls ({x,y,yaw,oy}); some start with a car in them (a solid prop).
 function parking(x0,y0,x1,y1,keep=-9){
  const tiles=[]
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(m[y][x]===','){m[y][x]=':';tiles.push([x,y])}
  for(const [x,y] of tiles){
   const row=(y-y0)%3;if(row===0||row===2&&y===y1||x===x0||x===x1)continue
   const st={x,y,yaw:row===1?-Math.PI/2:Math.PI/2,oy:row===1?-.13:.13};(city.stalls??=[]).push(st)
   if(Math.abs(x-keep)>1&&r()<.2){m[y][x]='#';city.props.push({kind:'car',x,y,ground:':',color:Math.floor(r()*6),yaw:st.yaw,oy:st.oy})}
  }
  city.lots=(city.lots||[]).concat([{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1}])
  if(tiles.length)drives.push(tiles)
 }
 // street furniture: lamps on pavements, bus stops by roads
 for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++)if(m[y][x]==='+'&&(x*7+y*13)%23===0&&!around(x,y,'D')&&!touches(x,y)){m[y][x]='#';city.props.push({kind:'lamp',x,y,ground:'+'})}
 function touches(x,y){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if('#DG'.includes(m[y+dy][x+dx]))return true}
 function around(x,y,ch){for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(m[y+dy]?.[x+dx]===ch)return true}
 // outer padding: a tree line one tile in from the edge, leaving open ground inside it
 for(let x=2;x<W-2;x+=3)for(const y of [1,H-2])if(m[y][x]===','){m[y][x]='#';city.props.push({kind:'tree',x,y,ground:','})}
 for(let y=2;y<H-2;y+=3)for(const x of [1,W-2])if(m[y][x]===','){m[y][x]='#';city.props.push({kind:'tree',x,y,ground:','})}
 // Paths: driveways (garages and car parks to the road), then a front walk from every door to the pavement.
 function connect(starts,isGoal,pass,paint,first=[0,1]){
  const prev=new Map(),q=[],dirs=[first,[first[0],-first[1]],[1,0],[-1,0]].filter((d,i,a)=>a.findIndex(e=>e[0]===d[0]&&e[1]===d[1])===i)
  if(!first[1])dirs.push([0,1],[0,-1])
  for(const [x,y] of starts){const k=y*W+x;if(!prev.has(k)){prev.set(k,-1);q.push(k)}}
  for(let i=0;i<q.length;i++){
   const k=q[i],x=k%W,y=(k-x)/W
   for(const [dx,dy] of dirs){
    const nx=x+dx,ny=y+dy,n=ny*W+nx
    if(nx<1||ny<1||nx>=W-1||ny>=H-1||prev.has(n))continue
    const ch=m[ny][nx]
    if(isGoal(ch)){for(let c=k;c!==-1;c=prev.get(c)){const cx=c%W,cy=(c-cx)/W,to=paint(m[cy][cx]);if(to)m[cy][cx]=to}return true}
    if(!pass(ch))continue
    prev.set(n,k);q.push(n)
   }
  }
  return false
 }
 for(const b of buildings)if(b.garage)drives.push([[b.garage.x,b.garage.y+b.garage.dy]])
 for(const tiles of drives)connect(tiles,ch=>ch==='='||ch==='_',ch=>',.+:v'.includes(ch),ch=>',.+'.includes(ch)?'v':null,[0,tiles[0][1]>H/2?1:-1])
 for(const b of buildings){
  const ax=b.door.x,ay=b.door.y+b.door.dy
  connect([[ax,ay]],ch=>ch==='+'||ch==='='||ch==='_',ch=>',.:v'.includes(ch),ch=>',.'.includes(ch)?'+':null,[0,b.door.dy])
  if(m[ay][ax]===','||m[ay][ax]==='.')m[ay][ax]='+'
  // a bike rack beside the walk for the places people cycle to
  if(!['house','warehouse','dealer','police'].includes(b.kind))for(const dx of [2,-2]){const x=ax+dx;if(',+'.includes(m[ay][x])&&m[ay][x+Math.sign(dx)]!=='D'){city.decor.push({kind:'bikerack',x,y:ay});b.rack={x,y:ay};break}}
 }
 // Zebra crossings on every arm of every junction: the two road tiles just past
 // the junction, joining the pavements on either side. Pedestrians cross only here.
 const cross=[],crossSet=new Set()
 const addCross=(x,y,along)=>{const k=y*W+x;if(!crossSet.has(k)&&m[y]?.[x]==='='){crossSet.add(k);cross.push([x,y,along])}}
 for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){
  const arms=[0,1,2,3].filter(d=>has(i,j,d));if(!arms.length)continue
  const x0=vx[i]-1,y0=vy[j]-1
  for(const d of arms){
   // along: 1 = people walk along x (stripes across it), 0 = along y
   if(d===1||d===3){const x=d===1?x0+2:x0-1;if(m[y0-1]?.[x]==='+'&&m[y0+2]?.[x]==='+'){addCross(x,y0,0);addCross(x,y0+1,0)}}
   else{const y=d===2?y0+2:y0-1;if(m[y]?.[x0-1]==='+'&&m[y]?.[x0+2]==='+'){addCross(x0,y,1);addCross(x0+1,y,1)}}
  }
 }
 // Desire paths: at some block corners people cut across the grass, and it wears.
 const desire=[]
 for(const bl of blocks){
  for(const [cx,cy,sx,sy] of [[bl.x,bl.y,1,1],[bl.x+bl.w-1,bl.y,-1,1],[bl.x,bl.y+bl.h-1,1,-1],[bl.x+bl.w-1,bl.y+bl.h-1,-1,-1]]){
   if(r()>.45)continue
   const tiles=[[cx,cy+sy],[cx+sx,cy],[cx,cy]],ends=[[cx-sx,cy+2*sy],[cx+2*sx,cy-sy]]
   if(tiles.every(([x,y])=>m[y]?.[x]===',')&&ends.every(([x,y])=>m[y]?.[x]==='+'))for(const [x,y] of tiles.slice(0,r()<.5?2:3))desire.push([x,y])
  }
 }
 const stops=[]
 for(const bl of blocks){
  if((bl.i+bl.j*2)%3!==0&&bl!==home)continue
  // a pavement tile beside a road, as close to the block's middle as possible
  const sides=[[0,bl.h,0,1],[0,-1,0,-1],[-1,0,-1,0],[bl.w,0,1,0]]
  let best=null
  for(const [ox,oy,dx,dy] of sides)for(let k=0;k<Math.max(bl.w,bl.h);k++){
   const along=(k%2?-1:1)*Math.ceil(k/2),x=dx?bl.x+ox:bl.x+Math.floor(bl.w/2)+along,y=dy?bl.y+oy:bl.y+Math.floor(bl.h/2)+along
   if(m[y]?.[x]==='+'&&m[y+dy]?.[x+dx]==='='){best={x,y,near:bl,road:{x:x+dx,y:y+dy}};break}
  }
  if(best)stops.push(best)
 }
 // Street parking: here and there the road widens into a lane of parallel bays ('b')
 // and the pavement steps back onto the grass, so a parked car never blocks traffic.
 {
  const stopTiles=new Set(stops.map(s=>s.y*W+s.x)),decorAt=new Set(city.decor.map(d=>d.y*W+d.x)),worn=new Set(desire.map(([x,y])=>y*W+x))
  const nearCross=(x,y)=>{for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(crossSet.has((y+dy)*W+x+dx))return true}
  // a pavement tile with road on one side and plain grass behind it, clear of crossings, stops and walks
  const ok=(x,y,dx,dy)=>m[y]?.[x]==='+'&&m[y+dy]?.[x+dx]==='='&&m[y-dy]?.[x-dx]===','&&!stopTiles.has(y*W+x)&&!decorAt.has((y-dy)*W+x-dx)&&!worn.has((y-dy)*W+x-dx)&&!nearCross(x,y)&&!around(x,y,'D')&&!around(x,y,'v')
  for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
   const ax=dy?1:0,ay=dx?1:0 // the direction along the kerb
   for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
    if(!ok(x,y,dx,dy)||ok(x-ax,y-ay,dx,dy))continue // only at the start of a run
    let n=0;while(n<8&&ok(x+ax*n,y+ay*n,dx,dy))n++
    if(n<4||r()>.4)continue
    const len=Math.min(n,4+Math.floor(r()*3)),bx=x+ax*Math.floor((n-len)/2),by=y+ay*Math.floor((n-len)/2)
    // the pavement moves back a tile, one tile further at each end so it joins up
    for(let i=-1;i<=len;i++){const px=bx+ax*i-dx,py=by+ay*i-dy;if(m[py]?.[px]===',')m[py][px]='+'}
    for(let i=0;i<len;i++)m[by+ay*i][bx+ax*i]='b'
   }
  }
 }
 stops.sort((a,b)=>dist(a.near,home)-dist(b.near,home))
 stops.forEach((s,i)=>city.ents.push({id:i?'bus-'+i:'bus',kind:'travel',x:s.x,y:s.y,name:'Bus stop',road:s.road}))
 // the house for sale: within a bike ride of Lantern, it becomes home when bought
 const lb=buildings.find(b=>b.id==='lantern').door
 const sale=buildings.filter(b=>b.kind==='house').sort((a,b)=>Math.abs(Math.hypot(a.door.x-lb.x,a.door.y-lb.y)-40)-Math.abs(Math.hypot(b.door.x-lb.x,b.door.y-lb.y)-40))[0]
 if(!sale)throw Error('retry: no houses')
 sale.id=sale.door.block.id='myhouse';sale.name=sale.door.block.label='For sale';sale.mine=true
 {const ay=sale.door.y+sale.door.dy,x=sale.door.x+(sale.garage.x<sale.door.x?2:-2);city.decor.push({kind:'forsale',x,y:ay})}
 // --- 3. interiors ---
 const zones=[],units=[],work=[],visit=[],machines=[],places=[]
 const plan=floor=>{zones.push(floor);return floor}
 for(const b of buildings){
  if(b.story)continue
  if(b.kind==='flats')flats(b)
  else if(b.kind==='house')house(b)
  else room(b)
 }
 function flats(b){
  const n=b.floors||3,mine=b.id==='flat-home',name=mine?'Lantern Flats':b.name
  if(mine)b.name=name,b.addr=street(b.door.x,b.door.y)
  for(let f=0;f<n||mine&&f<2;f++){
   const id=f?b.id+'-'+(f+1):b.id,cols=b.door&&!mine&&r()<.4?1:2
   // [#][unit×cols][#][stair][#][unit×cols][#], each unit 4 wide with a wall between
   const segs=[];for(let c=0;c<cols;c++)segs.push('u');segs.push('s');for(let c=0;c<cols;c++)segs.push('u')
   const Wd=3+10*cols,rows=Array.from({length:11},()=>Array(Wd).fill('#'))
   const locks=[],place=[],rooms=[],top=f===Math.max(n,mine?2:0)-1
   let x=1,ui=0;const doorsTop=[],doorsBot=[]
   for(const sg of segs){
    if(sg==='s'){
     for(let y=1;y<=9;y++)rows[y][x]='.'
     rows[0][x]=top?'#':'U';rows[10][x]=f?'S':'D'
     x+=2;continue
    }
    for(const half of ['top','bot']){
     const yy=half==='top'?[1,2,3]:[8,9],dy=half==='top'?4:7,dx=x+(half==='top'?1:2)
     const unit={id:id+'-'+(++ui),zone:id,building:b.id,num:(f+1)*100+ui}
     if(mine&&f===1&&half==='top'&&ui===1){rows[dy][dx]='H';b.homeFloor=id;continue}
     for(const y of yy)for(let i=0;i<4;i++)rows[y][x+i]='.'
     const py=half==='top'?1:9
     rows[py][x]='B';rows[py][x+3]=pick(r,['s','k','T','p'])
     rows[dy][dx]='L';(half==='top'?doorsTop:doorsBot).push({unit,dx})
     unit.spot={x:x+1,y:half==='top'?2:8};unit.door={x:dx,y:dy}
     rooms.push({x,y:yy[0],w:4,h:yy.length,unit:unit.id})
     units.push(unit)
    }
    x+=5
   }
   for(const y of [5,6])for(let i=1;i<Wd-1;i++)rows[y][i]='.'
   // corridor plants at the ends
   rows[5][1]='p'
   for(const {unit} of [...doorsTop,...doorsBot])locks.push({need:'unit:'+unit.id,label:'Flat '+unit.num+' (residents only)',card:'Physical security'})
   plan({id,name:name+(n>1||mine?' · floor '+(f+1):''),kind:'flats',plan:rows.map(r=>r.join('')),locks,place,rooms,stairs:f?(f===1?b.id:b.id+'-'+f):null,up:top?null:b.id+'-'+(f+2),building:b.id})
  }
  places.push({id:b.id,kind:'flats',name,addr:b.addr,door:b.door})
 }
 // A house: bedroom, study corner, living room with a TV, and a garage. Residents hold the key.
 function house(b){
  const rows=HOUSE.map(r=>[...r]),place=[],mine=!!b.mine
  if(mine||r()<.5)rows[3][12]='x'
  if(mine){
   place.push({x:1,y:2,ent:{id:'house-bed',kind:'bed',name:'Bed'}},{x:5,y:2,ent:{id:'house-desk',kind:'study',name:'Study desk'}},{x:8,y:2,ent:{id:'house-laptop',kind:'shop',shop:'laptop',name:'Online shop'}},
    {x:13,y:6,ent:{id:'house-shelf',kind:'inspect',name:'Bookshelf',note:'Your study shelf. The Security+ guide has more sticky notes than pages.',look:'books'}})
  }
  place.push({x:9,y:6,ent:{id:b.id+'-tv',kind:'tv',name:'TV'}})
  plan({id:b.id,name:mine?'Your house':b.name,kind:'house',plan:rows.map(r=>r.join('')),place,building:b.id,addr:b.addr})
  const unit={id:b.id+'-h',zone:b.id,building:b.id,num:0,kind:'house',spot:{x:2,y:2},door:null}
  if(!mine){units.push(unit);city.locks.push({x:b.door.x,y:b.door.y,need:'unit:'+unit.id,label:b.name+' (private, residents only)',card:'Physical security'})}
  places.push({id:b.id,kind:'house',name:mine?'Your house':b.name,addr:b.addr,door:b.door,mine})
 }
 function room(b){
  const k=b.kind,Wd=k==='warehouse'?20:16,Hh=k==='warehouse'?10:9,rows=Array.from({length:Hh},(_,y)=>Array.from({length:Wd},(_,x)=>!x||!y||x===Wd-1||y===Hh-1?'#':'.'))
  rows[Hh-1][Math.floor(Wd/2)]='D'
  const place=[],put=(x,y,v)=>place.push({x,y,...v}),staff=(x,y)=>work.push({zone:b.id,x,y,building:b.id,kind:k}),guest=(x,y)=>visit.push({zone:b.id,x,y,kind:k,building:b.id})
  const row=(y,x0,x1,ch,step=1)=>{for(let x=x0;x<=x1;x+=step)rows[y][x]=ch}
  if(k==='cafe'){row(2,2,6,'q');staff(4,1);put(4,3,{ent:{id:b.id+'-till',kind:'shop',shop:'cafe',name:'Counter'}});for(const [tx,ty] of [[10,3],[13,3],[10,6],[13,6]]){rows[ty][tx]='T';guest(tx-1,ty)}rows[1][14]='p';rows[1][8]='V';put(8,2,{ent:{id:b.id+'-tv',kind:'tv',name:'TV'}})}
  else if(k==='netcafe'){row(1,2,13,'P',2);for(let i=0;i<6;i++){put(2+i*2,2,{ent:{id:b.id+'-pc'+(i+1),kind:'machine',name:'Terminal '+(i+1),look:'pc'}});guest(2+i*2,3)}row(5,3,6,'q');staff(4,6);rows[6][13]='s'}
  else if(k==='grocery'){row(3,2,6,'Y');row(3,9,13,'Y');row(5,2,6,'Y');row(5,9,13,'Y');row(7,11,13,'q');staff(12,6);guest(4,4);guest(11,4);guest(4,6)}
  else if(k==='library'){row(1,1,14,'b');row(4,3,5,'T');row(4,10,12,'T');put(4,5,{ent:{id:b.id+'-desk',kind:'study',name:'Study carrel'}});put(11,5,{ent:{id:b.id+'-desk2',kind:'study',name:'Study carrel'}});put(7,2,{ent:{id:b.id+'-secplus',kind:'study',name:'Security+ shelf',look:'books'}});row(6,12,14,'q');staff(13,5);guest(4,3);guest(11,3)}
  else if(k==='police'){row(3,2,7,'q');rows[1][2]='k';rows[1][5]='k';row(1,11,14,'K');put(4,2,{npc:'detective'});staff(6,2);staff(12,5);rows[6][13]='W';guest(12,6)}
  else if(k==='dealer'){rows[2][3]='C';rows[2][8]='C';rows[5][3]='C';rows[1][13]='k';put(13,2,{ent:{id:'dealer',kind:'shop',shop:'dealer',name:'Sales desk'}});staff(12,2);guest(6,4)}
  else if(k==='office'){for(const y of [2,4,6])for(const x of [2,5,11,13]){rows[y][x]='k';staff(x,y+1)}rows[1][14]='p'}
  else if(k==='school'){
   const plan=['####################','#n......#.P.P.P.P..#','#.k.k.k.#..........#','#.......d.P.P.P.P..#','#.k.k.k.#..........#','####d########d######','#p..............N.p#','#....T......T......#','#b.................#','#########D##########']
   rows.length=0;rows.push(...plan.map(r=>[...r]))
   staff(4,1);staff(17,8);for(const x of [2,4,6])for(const y of [3,5-0])if(rows[y]?.[x]==='.')guest(x,y);for(const x of [10,12,14,16]){guest(x,2);guest(x,4)}
   put(16,7,{ent:{id:b.id+'-board',kind:'inspect',name:'Notice board',card:'Situational awareness',note:'Assembly next week: “Think before you click.” The school runs a phishing drill each term and posts how many staff reported it.'}})
   put(11,2,{ent:{id:b.id+'-lab',kind:'inspect',name:'Computer lab rules',card:'Policy: acceptable use policy (AUP)',note:'Every pupil signs the acceptable use policy before they get a login. No USB sticks, no installing games.'}})
  }
  else if(k==='gym'){
   const plan=['################','#M.M.M.M..J.JVp#','#..............#','#M.M.M.M..J.J..#','#..............#','#K.K.K....qq...#','#..............#','#..............#','#######D########']
   rows.length=0;rows.push(...plan.map(r=>[...r]))
   for(const x of [1,3,5,7])guest(x,2);for(const x of [10,12])guest(x,4);staff(10,6)
   put(13,2,{ent:{id:b.id+'-tv',kind:'tv',name:'TV'}})
   put(1,6,{ent:{id:b.id+'-lockers',kind:'inspect',name:'Lockers',card:'Physical security',note:'Combination padlocks on every locker. Phones and wallets stay in here, out of reach of shoulder surfers.',look:'locker'}})
  }
  else if(k==='community'){
   const plan=['################','#N...V....bbb.p#','#..............#','#.T..T..T..T...#','#..............#','#.T..T..T..T...#','#..........qq..#','#s.............#','#######D########']
   rows.length=0;rows.push(...plan.map(r=>[...r]))
   for(const x of [3,6,9,12]){guest(x,3);guest(x,5)};staff(12,7)
   put(1,2,{ent:{id:b.id+'-board',kind:'inspect',name:'Notice board',card:'Social engineering',note:'Scam clinic every Thursday. “Nobody from the bank will ask for a code. Hang up and call the number on your card.”'}})
   put(5,2,{ent:{id:b.id+'-tv',kind:'tv',name:'TV'}})
   put(11,2,{ent:{id:b.id+'-books',kind:'study',name:'Security+ shelf',look:'books'}})
  }
  else if(k==='arena'){
   const w=26,plan=['#'.repeat(w),'#'+'W'.repeat(24)+'#','#'+'.'.repeat(24)+'#',...Array(5).fill('#..'+','.repeat(20)+'..#'),'#'+'.'.repeat(24)+'#','#'+'W'.repeat(10)+'....'+'W'.repeat(10)+'#','#'+'.'.repeat(7)+'qq'+'.'.repeat(6)+'qq'+'.'.repeat(7)+'#','#'+'.'.repeat(24)+'#','#'.repeat(12)+'D'+'#'.repeat(13)]
   rows.length=0;rows.push(...plan.map(r=>[...r]))
   for(let x=2;x<24;x+=2)guest(x,2);for(let x=3;x<24;x+=3)guest(x,8);for(const [x,y] of [[6,4],[10,5],[15,4],[19,6],[12,6]])guest(x,y)
   staff(8,11);staff(17,11);staff(12,11)
   put(14,11,{ent:{id:b.id+'-gate',kind:'inspect',name:'Ticket gate',card:'Access badge',note:'Turnstiles read the ticket barcode and let one person through per scan. Stewards watch for anyone climbing over.',look:'reader'}})
   put(10,11,{ent:{id:b.id+'-camera',kind:'inspect',name:'Entrance camera',card:'Video surveillance',note:'Beside the entrance, watching everyone who comes through the ticket gate. Recorded for thirty days.',look:'camera',aim:[14,11]}})
  }
  else if(k==='warehouse'){for(const y of [2,5])row(y,2,8,'r');for(const y of [2,5])row(y,12,17,'x');rows[7][3]='x';rows[7][16]='x';staff(10,3);staff(10,6);for(let i=0;i<3;i++)put(13+i*2,3,{mark:'rig'+i})}
  const fl=plan({id:b.id,name:b.name,kind:k,plan:rows.map(r=>r.join('')),place,building:b.id,addr:b.addr})
  if(k==='office'&&b.floors>1){
   const r2=rows.map(x=>[...x]);r2[Hh-1][Math.floor(Wd/2)]='#';r2[Hh-1][2]='S';rows[0][2]='U';fl.plan=rows.map(r=>r.join(''));fl.up=b.id+'-2'
   for(let y=1;y<Hh-1;y++)for(let x=1;x<Wd-1;x++)r2[y][x]=y===1&&x===14?'p':'.'
   for(const y of [2,5])for(const x of [4,8,12])r2[y][x]='T'
   plan({id:b.id+'-2',name:b.name+' · floor 2',kind:k,plan:r2.map(r=>r.join('')),place:[],stairs:b.id,building:b.id})
  }
  places.push({id:b.id,kind:k,name:b.name,addr:b.addr,door:b.door})
 }
 for(const [id] of Object.entries(sites))if(id!=='home')places.push({id,kind:'story',client:id==='lantern'||id==='testing'?null:id,name:id==='lantern'?'Lantern Security':FLOORS.find(f=>f.id===id).name,addr:street(sites[id].x,sites[id].y+sites[id].h),door:buildings.find(b=>b.id===id).door})
 // --- 4. campaign origins: real places, real machines ---
 const byKind=k=>shuffle(r,places.filter(p=>p.kind===k))
 const origins=[],people=[]
 const flr=id=>zones.find(z=>z.id===id)
 const nets=byKind('netcafe'),wares=byKind('warehouse'),offices=byKind('office').filter(p=>!flr(p.id).up)
 const pcAt=(p,i)=>flr(p.id).place.filter(q=>q.ent?.kind==='machine')[i]
 function rigs(p,camp,lock){
  const z=flr(p.id),ids=[]
  if(!z.place.some(q=>q.mark))for(const x of [4,7,9])z.place.push({x,y:3,mark:'rig'})
  const spots=z.place.filter(q=>q.mark)
  spots.forEach((q,i)=>{delete q.mark;q.ent={id:'src-'+camp+'-'+(i+1),kind:'machine',name:['Relay box','Server rack','Laptop'][i%3],look:'pc',camp};ids.push(q.ent.id)})
  if(lock){city.locks.push({x:p.door.x,y:p.door.y,need:lock,label:p.name+' (private, locked)',card:'Physical security'})}
  return ids
 }
 // zer0cool_17: a terminal at an internet cafe
 {const p=nets[0],pc=pcAt(p,4);pc.ent.camp='zer0cool';origins.push({id:'zer0cool',zone:p.id,place:p.name,addr:p.addr,machines:[pc.ent.id],text:`${pc.ent.name} at ${p.name}, ${p.addr}`})
  people.push({actor:'zer0cool',name:'Tyler Marsh',alias:'zer0cool_17',role:'Student',at:{zone:p.id,x:pc.x,y:pc.y+1},hours:[22,2]})}
 // Open Valve: the other internet cafe
 {const p=nets[1]||nets[0],pc=pcAt(p,1);pc.ent.camp='openvalve';origins.push({id:'openvalve',zone:p.id,place:p.name,addr:p.addr,machines:[pc.ent.id],text:`${pc.ent.name} at ${p.name}, ${p.addr}`})
  people.push({actor:'openvalve',name:'Juno Price',role:'Activist',at:{zone:p.id,x:pc.x,y:pc.y+1},hours:[22,3]},{actor:'openvalve',name:'Rafe Okafor',role:'Activist',at:{zone:p.id,x:pc.x+2,y:pc.y+1},hours:[23,3]})}
 // Glasshouse: a locked warehouse with their kit
 {const p=wares[0],ids=rigs(p,'glasshouse','warrant:glasshouse');origins.push({id:'glasshouse',zone:p.id,place:p.name,addr:p.addr,machines:ids,lock:'warrant:glasshouse',text:`a rack of machines in ${p.name}, ${p.addr}`})
  people.push({actor:'glasshouse',name:'Marek Vance',role:'Crew',at:{zone:p.id,x:10,y:4},hours:[22,5]},{actor:'glasshouse',name:'Sasha Dunn',role:'Crew',at:{zone:p.id,x:12,y:6},hours:[23,4]})}
 // Tidewater: a relay suite in a rented office, nobody home most nights
 {const p=offices[0]||wares[1],ids=rigs(p,'tidewater','warrant:tidewater');origins.push({id:'tidewater',zone:p.id,place:p.name,addr:p.addr,machines:ids,lock:'warrant:tidewater',text:`relay hardware in ${p.name}, ${p.addr}`})
  people.push({actor:'tidewater',name:'L. Harrow',role:'Operator',at:{zone:p.id,x:3,y:5},hours:[2,4]})}
 // Ridgeway drift: nobody, just their own server room
 {const z=build(FLOORS.find(f=>f.id==='ridgeway')),spot=findFloor(z.map,(x,y)=>x>=16&&y>=1&&y<=3)
  origins.push({id:'drift',zone:'ridgeway',place:'Ridgeway County Records',addr:places.find(p=>p.id==='ridgeway').addr,machines:['src-drift-1'],inside:{x:spot.x,y:spot.y,ent:{id:'src-drift-1',kind:'machine',name:'Records file server',look:'pc',camp:'drift'}},text:'the records file server in Ridgeway’s own server room'})}
 // --- 5. citizens ---
 const cits=[],avail=shuffle(r,units.filter(u=>u.building!=='flat-home')),homeUnits=units.filter(u=>u.building==='flat-home')
 const parkSpot=pk=>{for(let y=pk.y+1;y<pk.y+pk.h-1;y++)for(let x=pk.x+1;x<pk.x+pk.w-1;x++)if(m[y][x]==='.')return {zone:'city',x,y,kind:'park'}}
 const jobs=shuffle(r,work),fun=[...visit.filter(v=>v.kind!=='school'),...(city.parks||[]).map(parkSpot).filter(Boolean)],desks=shuffle(r,visit.filter(v=>v.kind==='school'))
 const look=()=>'p:'+pick(r,SKIN)+','+pick(r,HAIR)+','+pick(r,COAT)
 const SHIFT={office:[9,17],cafe:pick(r,[[6,14],[14,22]]),netcafe:[16,24],grocery:[8,16],library:[9,18],police:[6,14],dealer:[9,17],warehouse:[7,15],school:[8,16],community:[10,18],arena:[16,24]}
 const ROLE={office:['analyst','clerk','designer','manager','accountant'],cafe:['barista'],netcafe:['attendant'],grocery:['cashier','stocker'],library:['librarian'],police:['officer','desk sergeant'],dealer:['salesperson'],warehouse:['loader','forklift driver'],school:['teacher','teaching assistant'],gym:['trainer'],community:['coordinator'],arena:['steward','vendor']}
 // when people go out: the arena has evening games, the gym is busy before and after work
 const OUT={arena:()=>[19,22],gym:s=>s!=null&&s<=9?[6,8]:[17,19]}
 // Habits: how fast each need grows for this person, when they sleep, which
 // days they work, and their usual places to eat, meet people and exercise.
 const spotsOf=k=>visit.filter(v=>v.kind===k)
 const parkTiles=(city.parks||[]).map(pk=>{const t=[];for(let y=pk.y+1;y<pk.y+pk.h-1;y++)for(let x=pk.x+1;x<pk.x+pk.w-1;x++)if(m[y][x]==='.')t.push({zone:'city',x,y,kind:'park'});return t}).filter(t=>t.length)
 const parkAny=()=>{const t=parkTiles.length&&pick(r,parkTiles);return t?pick(r,t):null}
 const WEEKDAY=new Set(['office','school','library','dealer','warehouse','grocery','police-day'])
 function habits(kind){
  const bed=21+Math.floor(r()*4),wake=(bed+7+Math.floor(r()*2))%24
  let days=0b0011111
  if(kind&&!WEEKDAY.has(kind)){const k=Math.floor(r()*7);days=0b1111111&~(1<<k)&~(1<<((k+1)%7))}
  const eat=r()<.6?pick(r,[...spotsOf('cafe'),...spotsOf('grocery')].concat([null]))||null:null
  const meet=pick(r,[...spotsOf('community'),...spotsOf('library'),...spotsOf('netcafe'),...spotsOf('cafe'),parkAny(),parkAny()].filter(Boolean))||null
  const move=r()<.45&&spotsOf('gym').length?pick(r,spotsOf('gym')):parkAny()
  const at=v=>v&&{zone:v.zone,x:v.x,y:v.y,kind:v.kind}
  return {prefs:{food:+(.7+r()*.7).toFixed(2),sleep:+(.75+r()*.5).toFixed(2),community:+(.5+r()*1.1).toFixed(2),exercise:+(.35+r()*1.2).toFixed(2)},bed,wake,days,fav:{food:at(eat),community:at(meet),exercise:at(move)}}
 }
 let ci=0
 const nameOf2=()=>pick(r,FIRST)+' '+pick(r,LAST)
 // neighbours in your own building first, so the flats feel lived in; houses hold families
 const homes=[...homeUnits,...avail]
 const N=Math.min(150,homes.length*1.4|0)
 for(let n=0;n<N;n++){
  const unit=homes[n%homes.length],job=jobs.length&&r()<.74?jobs.pop():null
  const shift=job?(job.kind==='police'?pick(r,[[6,14],[14,22],[22,6]]):job.kind==='cafe'||job.kind==='gym'?pick(r,[[6,14],[14,22]]):SHIFT[job.kind]):null
  const slots=[],student=!job&&desks.length&&r()<.45
  if(job)slots.push({from:shift[0],to:shift[1]%24,at:{zone:job.zone,x:job.x,y:job.y}})
  if(student){const d=desks.pop();slots.push({from:8,to:15,at:{zone:d.zone,x:d.x,y:d.y}})}
  if(fun.length&&r()<.75){
   const f=pick(r,fun),free=shift?(shift[1]<=20?shift[1]:null):student?15:11+Math.floor(r()*6)
   const span=OUT[f.kind]?.(shift?.[0])||(free!=null&&free<22?[free,Math.min(22,free+1+Math.floor(r()*3))]:null)
   if(span&&!slots.some(sl=>span[0]<sl.to&&span[1]>sl.from))slots.push({from:span[0],to:span[1],at:{zone:f.zone,x:f.x,y:f.y}})
  }
  if(!job&&!student&&fun.length){const f=pick(r,fun.filter(v=>!OUT[v.kind])||fun);if(f)slots.push({from:9,to:11,at:{zone:f.zone,x:f.x,y:f.y}})}
  const car=!!job&&(unit.kind==='house'?r()<.7:r()<.15)
  cits.push({id:'c'+(++ci),name:nameOf2(),look:look(),role:job?pick(r,ROLE[job.kind]):student?'student':pick(r,['retired','between jobs','nurse on leave','freelancer']),work:job?.building||null,home:{zone:unit.zone,x:unit.spot.x,y:unit.spot.y},unit:unit.id,slots,speed:.6+r()*.25,bike:!car&&r()<.3,car,carColor:Math.floor(r()*6),
   ...habits(job?job.kind:student?'school':null)})
 }
 // campaign actors live somewhere too
 for(const p of people){
  const unit=avail[(ci*7)%avail.length]
  const c={id:'c'+(++ci),name:p.name,alias:p.alias,look:look(),role:p.role,home:{zone:unit.zone,x:unit.spot.x,y:unit.spot.y},unit:unit.id,actor:p.actor,
   slots:[{from:p.hours[0],to:p.hours[1],at:p.at,when:'camp:'+p.actor}],speed:.8,...habits(null),bed:4,wake:12}
  if(p.actor==='zer0cool'&&fun.length){const f=fun.find(v=>v.kind==='library'||v.kind==='netcafe')||fun[0];c.slots.push({from:15,to:19,at:{zone:f.zone,x:f.x,y:f.y}})}
  cits.push(c)
  origins.find(o=>o.id===p.actor).people=(origins.find(o=>o.id===p.actor).people||[]).concat(c.id)
 }
 // Dale Pruitt hacks from home on a personal laptop; the warrant opens his door
 {const unit=avail[(ci*11+3)%avail.length],z=flr(unit.zone)
  z.place.push({x:unit.spot.x+1,y:unit.spot.y,ent:{id:'src-pruitt-1',kind:'machine',name:'Personal laptop',look:'pc',camp:'pruitt'}})
  const c={id:'c'+(++ci),name:'Dale Pruitt',look:look(),role:'Teller at Copperline',home:{zone:unit.zone,x:unit.spot.x,y:unit.spot.y},unit:unit.id,actor:'pruitt',slots:[{from:9,to:17,at:{zone:'copperline',...copperSpot()}}],speed:.8,...habits('office')}
  cits.push(c)
  const lock='unit:'+unit.id
  const bld=places.find(p=>p.id===unit.building),at=unit.kind==='house'?bld.name:'Flat '+unit.num+', '+flr(unit.zone).name
  origins.push({id:'pruitt',zone:unit.zone,place:at,addr:bld.addr,machines:['src-pruitt-1'],people:[c.id],lock,warrantKey:lock,text:`a personal laptop in ${unit.kind==='house'?'the '+bld.name+' on '+bld.addr:'flat '+unit.num+', '+bld.name}`})}
 function copperSpot(){const z=build(FLOORS.find(f=>f.id==='copperline'));return findFloor(z.map,(x,y)=>y===7&&x>=10)}
 for(const o of origins)o.warrantKey??=o.lock||null
 // --- roof hatches: where a Lantern Mesh node can go (content/mesh.js) ---
 // a free floor tile against the back wall of each public building and the
 // ground floor of each block of flats
 for(const z of zones){
  if(!['flats','cafe','grocery','netcafe','gym','library','community','office','school','arena','police','warehouse','dealer'].includes(z.kind)||z.stairs)continue
  const rows=z.plan,taken=new Set([...z.place.map(q=>q.x+','+q.y),...work.filter(q=>q.zone===z.id).map(q=>q.x+','+q.y),...visit.filter(q=>q.zone===z.id).map(q=>q.x+','+q.y)])
  const inRoom=(x,y)=>(z.rooms||[]).some(q=>x>=q.x&&x<q.x+q.w&&y>=q.y&&y<q.y+q.h)
  let spot=null
  for(let y=1;y<rows.length-1&&!spot;y++)for(let x=rows[0].length-2;x>=1;x--){
   if(rows[y][x]!=='.'||rows[y-1][x]!=='#'||taken.has(x+','+y)||inRoom(x,y))continue
   if(rows[y+1]?.[x]==='#'||'DSU'.includes(rows[y][x-1])||'DSU'.includes(rows[y][x+1]))continue
   spot={x,y};break
  }
  if(spot)z.place.push({x:spot.x,y:spot.y,ent:{id:z.id+'-roof',kind:'mesh',name:'Roof hatch',look:'hatch',place:z.building||z.id}})
 }
 // --- assemble zones (story floors keep their plans) ---
 const out=[]
 const story=FLOORS.map(f=>({...f}))
 const drift=origins.find(o=>o.id==='drift')
 const all=[...story,...zones]
 const built=Object.fromEntries(all.map(f=>[f.id,build(f)]))
 const cityZone={id:'city',name:'Lantern City',map:m.map(r=>r.join('')),outdoor:true,portals:[],props:city.props,blocks:city.blocks,locks:city.locks,solid:'#wG',ents:city.ents,parks:city.parks||[],river:city.river,yards:city.yards||[],stalls:city.stalls||[],decor:city.decor,lots:city.lots||[],cross,desire}
 out.push(cityZone)
 const doorOf=id=>buildings.find(b=>b.id===id)?.door
 const homeFloor=buildings.find(b=>b.id==='flat-home').homeFloor
 const linkOf=(f,c)=>({D:f.out==='flat'?homeFloor:'city',H:'home',E:f.exit,S:f.stairs,U:f.up})[c]
 // arrival in `to` = beside the door there that leads back to `from`
 const arrival=(from,to)=>{const o=built[to];if(!o)throw Error('missing zone '+to+' from '+from);for(const c of ['D','H','E','S','U'])for(const d of o.doors[c])if(linkOf(o.f,c)===from)return o.arrive(d);throw Error('no way back from '+to+' to '+from)}
 for(const {f,map,props,locks,marks,doors,arrive} of Object.values(built)){
  const portals=[]
  for(const c of ['D','H','E','S','U'])for(const d of doors[c]){
   const to=linkOf(f,c);if(!to)throw Error(f.id+' '+c+' without target')
   if(to==='city'){
    const door=doorOf(f.building||f.id);if(!door)throw Error('no city door for '+f.id)
    const a=arrive(d);portals.push({x:d.x,y:d.y,to:'city',tx:door.x,ty:door.y+door.dy});cityZone.portals.push({x:door.x,y:door.y,to:f.id,tx:a.x,ty:a.y})
   }else{const a=arrival(f.id,to);portals.push({x:d.x,y:d.y,to,tx:a.x,ty:a.y})}
  }
  const ents=[...Object.entries(f.at||{}).filter(([,v])=>v.ent).map(([k,v])=>({...v.ent,x:marks[k].x,y:marks[k].y})),...(f.place||[]).filter(p=>p.ent).map(p=>({...p.ent,x:p.x,y:p.y}))]
  if(f.id===drift.zone)ents.push({...drift.inside.ent,x:drift.inside.x,y:drift.inside.y})
  out.push({id:f.id,name:f.name,kind:f.kind,client:f.client,outdoor:!!f.outdoor,backWall:f.backWall,map,props,locks,portals,ents,solid:'#',building:f.building||f.id,addr:f.addr,rooms:f.rooms})
 }
 // the detective is a fixed person at the police desk
 const pol=zones.find(z=>z.kind==='police'),dp=pol.place.find(p=>p.npc==='detective')
 const npc=[{id:'detective',name:'Det. Ines Alvarez',role:'Cyber crimes, Lantern City Police',zone:pol.id,x:dp.x,y:dp.y,idle:['Bring me a traced source and I can get you through a locked door. Legally.']}]
 return {zone:out,unit:units.map(u=>({id:u.id,zone:u.zone,building:u.building,num:u.num,spot:u.spot,door:u.door})),cit:cits,place:places.map(({door,...p})=>({...p,city:{x:door.x,y:door.y+door.dy}})),origin:origins.map(({inside,...o})=>o),npc,stops:stops.length}
}
function findFloor(map,fn){for(let y=0;y<map.length;y++)for(let x=0;x<map[0].length;x++)if(map[y][x]==='.'&&fn(x,y))return {x,y};throw Error('no floor')}
