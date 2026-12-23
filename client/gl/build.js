// Zone → static 3D geometry. Pure: no GL, so Node tests check every zone.
//
// Output:
//  verts  Float32Array, 16 floats per vertex (see LAYOUT), plain triangles
//  groups [null, {fp,H,mode,room,boxes}] things that fade together (see fade.js);
//         each vertex carries its group id (0 = never fades)
//  solids [null, {...}] boxes that never fade but still hide the player
//  cells  Map 'cx,cz' (8-tile cells) → group ids (solids negative) near that cell
//  boxes  [{fp,H,mode,y0,y1,x0,z0,x1,z1,room,kind}] every solid box (tests, picking)
//  tiles  Uint8Array w*h*4: R flags (bit 7 solid, bits 5-6 road marks, bits 0-4
//         ground kind), G B A ground colour. Uploaded as an RGBA8UI texture.
//  lights [{x,y,z,rgb,r}] static light sources (street lamps, doors)
//  labels [{x,y,z,text,color,block}] building signs for the 2D overlay
//
// Walls are 1×1 boxes per tile so the cutaway can decide per tile. Buildings
// are a few big boxes; their windows are drawn by the facade material.
import {SEATS,seatFacing,seatCentre} from '../../sim/seats.js'
import {PROPS,MAT,car,CARS} from './models.js'
import {RAY,DOLL,DETAIL,OVER} from './cut.js'

export const LAYOUT={stride:16,pos:0,color:3,fp:7,meta:11,group:15} // meta: H, mode, mat, room
export const WALL=2.2,DOOR=1.7
export const K={void:0,tile:1,wood:2,court:3,grass:4,park:5,road:6,pave:7,lot:8,drive:9,water:10,bridge:11,mat:12,up:13,down:14,lock:15,home:16,cross:17,worn:18,bay:19}
const rgb=h=>{const n=parseInt(h.slice(1,7),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
const hex=h=>{const n=parseInt(h.slice(1,7),16);return [n>>16&255,n>>8&255,n&255]}
const shade=(h,k)=>{const [r,g,b]=hex(h);return '#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v*k))).toString(16).padStart(2,'0')).join('')}
const mint='#66f6ca',gold='#ffd170',snow='#f8f0ce',red='#fa776f',sky='#76cbff',ink='#101729'

// Interior palettes: [wall, accent, floor kind]
const INTERIOR={house:['#7a5a48',gold,K.wood],school:['#6a5a3a',snow,K.tile],gym:['#4a3a4f',gold,K.tile],community:['#3f5f55',snow,K.wood],arena:['#2f3f63',gold,K.tile],
 flats:['#835867',gold,K.wood],home:['#a9524d',gold,K.wood],cafe:['#854639',gold,K.wood],library:['#604477',snow,K.wood],dealer:['#476581',red,K.tile],grocery:['#38614f',mint,K.tile],
 netcafe:['#2b3960',mint,K.tile],police:['#213e6b',sky,K.tile],office:['#324b66',sky,K.tile],warehouse:['#615849',gold,K.tile],site:['#384770',mint,K.tile],exam:['#455d91',sky,K.tile]}
const STORY={lantern:['#24547a',mint],harbor:['#38838b',snow],copperline:['#805045',gold],brightwater:['#2a6086',sky],paperkite:['#794a85','#ffc5e4'],ridgeway:['#76574b',snow],testing:['#455d91',sky]}
export function palette(z){
 const base=STORY[z.id]||STORY[z.id.split('-')[0]]
 const [wall,accent,floor]=INTERIOR[z.kind]||INTERIOR.office
 return {wall:base?.[0]||wall,accent:base?.[1]||accent,floor:z.id==='ridgeway'?K.wood:floor}
}
// Building heights per kind (tiles). Story buildings by id.
const HEIGHT={flats:6.6,office:7.4,warehouse:3.4,library:4.2,police:4.4,school:4.6,gym:3.8,community:3.6,arena:2.8,cafe:3,grocery:3.2,dealer:3.2,netcafe:3.4,story:5,house:2.2}
const STORY_H={lantern:6.2,harbor:4.4,copperline:4.8,brightwater:4.6,paperkite:5.4,ridgeway:5,testing:3.8}
export const heightOf=b=>b.kind==='story'?STORY_H[b.id]||5:b.id==='flat-home'?6.6:HEIGHT[b.kind]||4
const GROUND={'=':K.road,'_':K.bridge,'+':K.pave,',':K.grass,'.':K.park,':':K.lot,'v':K.drive,'w':K.water,'D':K.mat,'G':K.drive,'b':K.bay,'k':K.wood,'r':K.drive,'y':K.lot}

// Floors stack by id: 'b12' is floor 1, 'b12-3' floor 3, 'lantern-2' is above 'lantern'.
export const levelOf=id=>{const m=/-(\d+)$/.exec(id||'');return m?+m[1]:1}
// a stair tile goes up when the floor it leads to is higher than this one
export function stairGoesUp(z,x,y){const p=(z.portals||[]).find(q=>q.x===x&&q.y===y);return p?levelOf(p.to)>levelOf(z.id):z.map[y][x]==='U'}
export function buildZone(z,{season=null,snowy=false,soldHouse=false,homePlace=null}={}){
 const rows=z.map,w=rows[0].length,h=rows.length,out=!!z.outdoor,pal=out?null:palette(z)
 const solid=new Set(z.solid??'#'),at=(x,y)=>rows[y]?.[x]
 const propAt=new Map((z.props||[]).map(p=>[p.y*w+p.x,p]))
 const inBlock=new Uint8Array(w*h)
 for(const b of z.blocks||[])for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++)if(x>=0&&y>=0&&x<w&&y<h)inBlock[y*w+x]=1
 const masonry=(x,y)=>solid.has(at(x,y))&&!propAt.has(y*w+x)
 const roomOf=(x,y)=>{const i=(z.rooms||[]).findIndex(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h);return i}
 const V=[],boxes=[],lights=[],labels=[]
 // fade groups: boxes that share a footprint (or name a group) fade together
 const groups=[null],solids=[null],groupId=new Map()
 function group(o){
  if(!(o.mode&(RAY|OVER)))return 0
  const key=o.g||o.fp.join(',')
  let id=groupId.get(key)
  if(!id){id=groups.length;groupId.set(key,id);groups.push({fp:o.fp,H:o.H,mode:o.mode,room:o.room??-1,boxes:[]})}
  else{const q=groups[id];q.H=Math.max(q.H,o.H);q.mode|=o.mode&DOLL}
  return id
 }
 // ---- emit ---------------------------------------------------------------------
 // a quad from 4 corners (counter-clockwise seen from outside) with shared attributes
 function quad(a,b,c,d,col,attr){for(const p of [a,b,c,a,c,d])V.push(p[0],p[1],p[2],col[0],col[1],col[2],attr.e,attr.fp[0],attr.fp[1],attr.fp[2],attr.fp[3],attr.H,attr.mode,attr.mat,attr.room,attr.grp)}
 function tri(a,b,c,col,attr){for(const p of [a,b,c])V.push(p[0],p[1],p[2],col[0],col[1],col[2],attr.e,attr.fp[0],attr.fp[1],attr.fp[2],attr.fp[3],attr.H,attr.mode,attr.mat,attr.room,attr.grp)}
 // a box given its 8 corners via a transform of the unit box
 function cube(x0,y0,z0,x1,y1,z1,color,o={},T=null){
  const col=typeof color==='string'?rgb(color):color
  const P=(x,y,zz)=>T?T(x,y,zz):[x,y,zz]
  const c=[P(x0,y0,z0),P(x1,y0,z0),P(x1,y0,z1),P(x0,y0,z1),P(x0,y1,z0),P(x1,y1,z0),P(x1,y1,z1),P(x0,y1,z1)]
  let fx0=Infinity,fz0=Infinity,fx1=-Infinity,fz1=-Infinity
  for(const p of c){fx0=Math.min(fx0,p[0]);fx1=Math.max(fx1,p[0]);fz0=Math.min(fz0,p[2]);fz1=Math.max(fz1,p[2])}
  const top=Math.max(...c.map(p=>p[1]))
  // a detail taller than its building (mast, tower, floodlight) is judged by its own top
  const attr={e:o.e||0,fp:o.fp||[fx0,fz0,fx1,fz1],H:o.mode&DETAIL?Math.max(o.H??top,top):o.H??top,mode:o.mode||0,mat:o.mat||0,room:o.room??-1}
  attr.grp=group({...attr,g:o.g})
  quad(c[4],c[7],c[6],c[5],col,attr)                         // top
  quad(c[3],c[2],c[6],c[7],col,attr)                         // +z (south)
  quad(c[1],c[0],c[4],c[5],col,attr)                         // -z (north)
  quad(c[2],c[1],c[5],c[6],col,attr)                         // +x (east)
  quad(c[0],c[3],c[7],c[4],col,attr)                         // -x (west)
  if(y0>.001||o.bottom)quad(c[0],c[1],c[2],c[3],col,attr)    // bottom
  const y0b=Math.min(...c.map(p=>p[1]))
  if(!o.ghost){
   boxes.push({x0:fx0,z0:fz0,x1:fx1,z1:fz1,y0:y0b,y1:top,fp:attr.fp,H:attr.H,mode:attr.mode,room:attr.room,kind:o.kind||'box',detail:!!(o.mode&DETAIL),grp:attr.grp})
   const b6=[fx0,y0b,fz0,fx1,top,fz1]
   if(attr.grp)groups[attr.grp].boxes.push(b6)
   else if(top>.45&&o.kind!=='decor')solids.push({fp:attr.fp,H:top,mode:attr.mode,room:attr.room,boxes:[b6]})
  }
 }
 // a model (list of parts) placed at (x, z) tile origin, optionally turned
 function model(parts,x,zz,o={}){
  const yaw=o.yaw||0,cx=o.cx??.5,cz=o.cz??.5,cs=Math.cos(yaw),sn=Math.sin(yaw),k=o.scale||1
  const T=yaw||k!==1?(px,py,pz)=>{const u=(px-cx)*k,v=(pz-cz)*k;return [x+cx+u*cs-v*sn,py*k,zz+cz+u*sn+v*cs]}:(px,py,pz)=>[x+px,py,zz+pz]
  const H=Math.max(...parts.map(p=>p[4]))*k
  for(const p of parts){
   const po=p[7]||{}
   cube(p[0],p[1],p[2],p[3],p[4],p[5],p[6],{e:po.e,mat:po.mat,room:o.room,mode:o.mode?o.mode|(p===parts[0]?0:DETAIL):0,fp:o.mode?[x,zz,x+1,zz+1]:undefined,H:o.mode?H:undefined,kind:o.kind},T)
   if(po.light){const c=T((p[0]+p[3])/2,(p[1]+p[4])/2,(p[2]+p[5])/2);lights.push({x:c[0],y:c[1],z:c[2],rgb:po.light.slice(0,3),r:po.light[3]})}
  }
 }
 // ---- ground ------------------------------------------------------------------
 const tiles=new Uint8Array(w*h*4)
 // winter = the holiday decorations; snowy = snow lying on roofs and trees (the weather).
 // Snow on the ground is the renderer's u_snow, so it can come and go smoothly.
 const winter=season==='winter'
 const GCOL={[K.tile]:'#4e5c75',[K.wood]:'#8a5a4a',[K.court]:'#b9844f',[K.grass]:'#3f7a68',[K.park]:'#6f8a5a',[K.road]:'#343e58',[K.pave]:'#7d8ba0',
  [K.cross]:'#343e58',[K.bay]:'#3a4560',[K.worn]:'#3f7a68',[K.lot]:'#3b445b',[K.drive]:'#8d909a',[K.water]:'#245678',[K.bridge]:'#6b5a4c',[K.mat]:'#2c3a52',[K.up]:'#9fb3cd',[K.down]:'#5d6f8c',[K.lock]:'#34435d',[K.home]:'#4a3434',[K.void]:'#0c1323'}
 // Flood each interior up to its doors. Keep named apartment rooms distinct
 // even when a doorway is an ordinary open tile.
 const rooms=new Int32Array(w*h).fill(-1)
 const tones=['#475a74','#546979','#554f70','#416163','#635565']
 if(!out){
  let id=0
  const floor=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&!masonry(x,y)&&!'DESUHLd'.includes(at(x,y))
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   if(!floor(x,y)||rooms[y*w+x]>=0)continue
   const queue=[[x,y]]
   rooms[y*w+x]=id
   for(const [a,b] of queue)for(const [i,j] of [[a+1,b],[a-1,b],[a,b+1],[a,b-1]]){
    if(!floor(i,j)||rooms[j*w+i]>=0)continue
    rooms[j*w+i]=id;queue.push([i,j])
   }
   id++
  }
 }
 const road=c=>c==='='
 // zebra crossings ([x,y,along]: along 1 = people cross along x) and worn corner paths
 const stallAt=new Map((z.stalls||[]).map(q=>[q.y*w+q.x,q]))
 const crossAt=new Map((z.cross||[]).map(([x,y,a])=>[y*w+x,a])),worn=new Set((z.desire||[]).map(([x,y])=>y*w+x))
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let ch=at(x,y),kind,flags=0
  const prop=propAt.get(y*w+x)
  if(prop)ch=prop.ground||(out?',':'.')
  if(out){
   kind=GROUND[ch]??(inBlock[y*w+x]?K.pave:K.grass)
   if(crossAt.has(y*w+x)){kind=K.cross;if(crossAt.get(y*w+x))flags|=32}
   else if(worn.has(y*w+x))kind=K.worn
   // car-park stalls: 32 = nose north (row before the aisle above), 64 = nose south
   if(kind===K.lot&&stallAt.has(y*w+x))flags|=stallAt.get(y*w+x).yaw<0?32:64
  }else kind=ch==='S'||ch==='U'?(stairGoesUp(z,x,y)?K.up:K.down):ch==='H'?K.home:ch==='L'?K.lock:'DE'.includes(ch)?K.mat:ch===','?K.court:pal.floor
  if(out&&kind===K.road){
   // centre line: the edge between the two lanes of a two-tile road
   const hz=road(at(x-1,y))||road(at(x+1,y)),vt=road(at(x,y-1))||road(at(x,y+1))
   if(vt&&!road(at(x-1,y))&&road(at(x+1,y))&&y%2)flags|=64
   if(hz&&!road(at(x,y-1))&&road(at(x,y+1))&&x%2)flags|=32
  }
  const blocked=solid.has(rows[y][x])||!!prop
  if(blocked)flags|=128
  const room=roomOf(x,y),index=room<0?rooms[y*w+x]:room+1
  const tint=kind===K.tile&&index>=0?tones[index%tones.length]:kind===K.wood&&index>=0?shade(GCOL[kind],.9+.08*(index%4)):GCOL[kind]
  const c=hex(tint||GCOL[K.void]),i=(y*w+x)*4
  tiles[i]=flags|kind;tiles[i+1]=c[0];tiles[i+2]=c[1];tiles[i+3]=c[2]
  // water keeps its distance to the bank (in tenths of a tile) in the first colour channel
  if(kind===K.water){let d=4;for(let j=-4;j<=4;j++)for(let k=-4;k<=4;k++){const q=at(x+k,y+j);if(q!=null&&q!=='w')d=Math.min(d,Math.hypot(Math.max(0,Math.abs(k)-.5),Math.max(0,Math.abs(j)-.5)))}tiles[i+1]=Math.round(d*40)}
 }
 // ---- interiors: walls, door frames, stairs -----------------------------------
 if(!out){
  const wallCol=pal.wall
  const stairUp=(x,y)=>stairGoesUp(z,x,y)
  // the direction from the walkable side of a stair tile into the stairwell
  const stairAway=(x,y)=>{
   for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){const c=at(x+dx,y+dy);if(c!==undefined&&!solid.has(c)&&!'DESUHL'.includes(c))return [-dx,-dy]}
   return [0,-1]
  }
  // Stairs. Up: five steps climbing away from the floor you walk in from, between
  // two cheek walls. Down: a stairwell sunk below the floor (the ground shader
  // leaves the tile open), five steps dropping away, walls round the well and a
  // lit nosing on the top step.
  function stair(x,y,up){
   const [ax,ay]=stairAway(x,y),n=5,len=1/n
   // u along the flight (0 at the floor side), v across it: tile-local box → world box
   const box=(u0,u1,v0,v1,y0,y1,col,o={})=>{
    const xs=ax?(ax>0?[x+u0,x+u1]:[x+1-u1,x+1-u0]):[x+v0,x+v1],zs=ay?(ay>0?[y+u0,y+u1]:[y+1-u1,y+1-u0]):[y+v0,y+v1]
    cube(xs[0],y0,zs[0],xs[1],y1,zs[1],col,{ghost:true,fp:[x,y,x+1,y+1],...o})
   }
   if(up){
    for(let i=0;i<n;i++){
     const top=.12*(i+1)
     // lighter as they climb, a lit nosing on every edge
     box(i*len,1,.08,.92,0,top,shade('#8fa6c4',.8+.07*i))
     box(i*len,i*len+.035,.08,.92,top,top+.018,mint,{e:.5})
    }
    for(const [v0,v1] of [[0,.08],[.92,1]])box(0,1,v0,v1,0,.68,shade(wallCol,.8),{mode:DOLL|DETAIL,H:.68})
   }else{
    for(let i=0;i<n;i++){
     const top=-.13*(i+1)
     // darker as they drop into the well, a pale nosing on every edge
     box(i*len,(i+1)*len,.08,.92,-.95,top,shade('#8396bb',1-.17*i))
     box(i*len,i*len+.035,.08,.92,top,top+.012,i?'#c9b27a':gold,{e:i?.15:.6})
    }
    for(const [v0,v1] of [[0,.08],[.92,1]])box(0,1,v0,v1,-.95,0,shade(wallCol,.55))
    box(.96,1,.08,.92,-.95,0,shade(wallCol,.45))
    // the top edge you step off, and a low rail along each side
    box(0,.05,.08,.92,-.012,0,gold,{e:.7})
    for(const [v0,v1] of [[0,.05],[.95,1]]){box(.08,.9,v0,v1,.5,.55,pal.accent,{mode:DOLL|DETAIL,H:.55});for(const u of [.08,.85])box(u,u+.05,v0,v1,0,.5,pal.accent,{mode:DOLL|DETAIL,H:.55})}
   }
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const ch=at(x,y),room=roomOf(x,y)
   if(masonry(x,y)){
    // the inside of a thick mass of masonry is filled in at stub height: only
    // walls that face a floor stand up, so solid cores never wall off the view
    let faces=false
    for(let j=-1;j<=1&&!faces;j++)for(let i=-1;i<=1;i++)if(at(x+i,y+j)!==undefined&&!solid.has(at(x+i,y+j))){faces=true;break}
    if(!faces){cube(x,0,y,x+1,.32,y+1,shade(wallCol,.42),{kind:'core'});continue}
    const outer=x===0||y===0||x===w-1||y===h-1
    cube(x,0,y,x+1,WALL,y+1,outer?wallCol:shade(wallCol,1.12),{mode:RAY|DOLL,mat:outer?MAT.window:MAT.wall,kind:'wall'})
    continue
   }
   const portal='DESUHLd'.includes(ch)
   if(portal){
    // a lintel over every opening in a wall line (vanishes with its wall)
    const inWall=masonry(x-1,y)||masonry(x+1,y)||masonry(x,y-1)||masonry(x,y+1)
    if(inWall)cube(x,DOOR,y,x+1,WALL,y+1,shade(wallCol,.9),{mode:RAY|DOLL|DETAIL|OVER,fp:[x,y,x+1,y+1],H:WALL,kind:'lintel'})
    const frame={mode:RAY|DOLL|DETAIL|OVER,fp:[x,y,x+1,y+1],H:WALL,ghost:true}
    if('DEH'.includes(ch)){
     const along=masonry(x-1,y)||masonry(x+1,y)
     for(const d of [.01,.91])cube(x+(along?d:.4),0,y+(along?.4:d),x+(along?d+.08:.6),DOOR,y+(along?.6:d+.08),pal.accent,frame)
     cube(x+.04,.01,y+.04,x+.96,.04,y+.96,'#1f354c',{ghost:true})
     cube(x+.26,.04,y+.45,x+.74,.06,y+.55,mint,{e:.8,ghost:true})
    }
    if(ch==='U'||ch==='S')stair(x,y,stairUp(x,y))
    if(ch==='H')cube(x+.05,DOOR-.08,y+.3,x+.95,DOOR,y+.7,gold,{e:.8,mode:RAY|DOLL|DETAIL,fp:[x,y,x+1,y+1],H:WALL,ghost:true})
   }
  }
  // the front-wall lamp above each exit, so doors read from across the room
  for(const p of z.portals||[]){const ch=at(p.x,p.y);if('DE'.includes(ch))lights.push({x:p.x+.5,y:1.9,z:p.y+.5,rgb:[.5,1,.85],r:2.2})}
 }
 // An outdoor service entrance is cut into the plant wall. Keep the
 // interactive portal clear and let each wall section fade independently.
 const back=z.backWall&&z.portals.find(d=>d.y===h-1)
 if(back){
  // The higher industrial parapet fills the diagonal gap over the player's
  // shoulder. Fade the door and its jambs as one unit from either side.
  const {x,y}=back,height=WALL+.4,entrance='service-door'
  for(let i=0;i<w;i++)if(i!==x){
   const o={fp:[i,y,i+1,y+1],H:height,mode:RAY,kind:'plant-wall',g:Math.abs(i-x)===1?entrance:undefined}
   cube(i,0,y+.28,i+1,height,y+.94,'#326174',{...o,mat:MAT.wall})
   cube(i,height-.15,y+.21,i+1,height,y+.95,'#99c1bf',o)
   cube(i,.06,y+.24,i+1,.33,y+.28,'#21354b',o)
  }
  const o={fp:[x,y,x+1,y+1],H:height,mode:RAY|OVER,kind:'plant-door',g:entrance}
  cube(x,DOOR,y+.25,x+1,height,y+.94,'#326174',o)
  for(const a of [x,x+.91])cube(a,0,y+.22,a+.09,DOOR,y+.91,'#f1c26b',o)
  cube(x+.1,0,y+.84,x+.9,DOOR,y+.93,'#172839',o)
  cube(x+.19,.85,y+.81,x+.81,1.46,y+.84,sky,{...o,mat:MAT.glass,e:.45})
  cube(x+.12,1.82,y+.15,x+.88,1.95,y+.25,mint,{...o,e:1})
  lights.push({x:x+.5,y:1.85,z:y-.18,r:2.4,rgb:[.4,1,.82]})
 }
 // ---- props ---------------------------------------------------------------------
 // seats face the way sim/seats.js says (back to a wall, rows facing the room or
 // park); bench models face north, sofas south
 const isSolid=c=>c==null||solid.has(c)
 const seatYaw=p=>{
  if(!SEATS.has(p.kind))return 0
  const f=seatFacing(z.map,isSolid,z.props||[],p,seatCentre(z,isSolid,p))
  return p.kind==='bench'?Math.atan2(f.dx,-f.dy):Math.atan2(-f.dx,f.dy)
 }
 // fences run along x; a run going north–south turns a quarter, a corner gets both
 const fenceAt=new Set((z.props||[]).filter(p=>p.kind==='parkfence'||p.kind==='fence'||p.kind==='meshfence').map(p=>p.kind+p.x+','+p.y))
 const fenceTurns=p=>{
  if(p.kind!=='parkfence'&&p.kind!=='fence'&&p.kind!=='meshfence')return null
  const f=(x,y)=>fenceAt.has(p.kind+x+','+y),ex=f(p.x-1,p.y)||f(p.x+1,p.y),ey=f(p.x,p.y-1)||f(p.x,p.y+1)
  return ey&&ex?[0,Math.PI/2]:ey?[Math.PI/2]:null
 }
 for(const p of z.props||[]){
  if(back&&p.y===back.y&&p.kind==='fence')continue
  const room=roomOf(p.x,p.y)
  if(!out&&['console','screen'].includes(p.kind))lights.push({x:p.x+.5,y:1.1,z:p.y+.85,rgb:p.kind==='console'?[.15,1,.8]:[.2,.63,1],r:2.1,room})
  if(p.kind==='car'){model(car(p.color),p.x+.5,p.y+.5+(p.oy||0),{yaw:p.yaw??Math.PI/2,cx:0,cz:0,scale:.95,room,kind:'car'});continue}
  const parts=PROPS[!out&&p.kind==='lamp'?'floorlamp':p.kind]||PROPS.crate
  const tall=Math.max(...parts.map(q=>q[4]))>1
  // seats put their back to the wall beside them, so people sit facing the room
  const sy=seatYaw(p);if(sy){model(parts,p.x,p.y,{room,kind:p.kind,yaw:sy});continue}
  const ft=fenceTurns(p);if(ft){for(const yaw of ft)model(parts,p.x,p.y,{room,kind:p.kind,yaw,mode:tall?RAY:0});continue}
  model(snowy&&p.kind==='tree'?[...parts,[.1,2,.1,.9,2.12,.9,'#f4f8ff'],[.2,1.45,.2,.8,1.5,.8,'#f4f8ff']]:season==='spring'&&p.kind==='tree'?[...parts,[.32,2.35,.32,.68,2.45,.68,'#f5a3c7']]:parts,p.x,p.y,{room,mode:tall?RAY:0,kind:p.kind})
 }
 for(const d of z.decor||[]){
  const kind=d.kind==='forsale'&&soldHouse?'sold':d.kind
  if(PROPS[kind])model(PROPS[kind],d.x,d.y,{kind:'decor'})
 }
 // ---- city: lone walls, buildings, houses -------------------------------------------
 if(out){
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(solid.has(at(x,y))&&at(x,y)!=='w'&&!inBlock[y*w+x]&&!propAt.has(y*w+x))
   cube(x,0,y,x+1,.9,y+1,'#2d3a4f',{mode:0,kind:'hedge'})
  // The river: a stone embankment along every bank, and railings on the bridges,
  // so the water reads as lying below the street rather than as a wall.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const ch=at(x,y);if(ch==='w'||ch==null)continue
   if(ch==='r'){
    // The slipway slopes west to the river. Mark its walkable lip.
    for(let i=0;i<4;i++)cube(x+i*.25,0,y,x+(i+1)*.25,.012*(i+1),y+1,i===0?gold:'#75848f',{kind:'ramp'})
   }
   if(ch==='k'&&at(x+1,y)==='w')for(const d of [.04,.84]){
    cube(x+.84,0,y+d,x+.96,.24,y+d+.12,ink,{kind:'mooring'})
    cube(x+.82,.24,y+d,x+.98,.28,y+d+.12,gold,{kind:'mooring'})
   }
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    if(ch==='k'||ch==='r'||at(x+dx,y+dy)!=='w')continue
    const bridge=ch==='_',t=bridge?.08:.14,x0=dx>0?x+1-t:dx<0?x:x,x1=dx>0?x+1:dx<0?x+t:x+1,z0=dy>0?y+1-t:dy<0?y:y,z1=dy>0?y+1:dy<0?y+t:y+1
    if(bridge){
     cube(x0,0,z0,x1,.42,z1,'#8a7563',{kind:'rail',mode:0})                    // the bridge's parapet rail
     cube(x0+(dx?0:.05),.42,z0+(dy?0:.05),x1-(dx?0:.05),.48,z1-(dy?0:.05),'#c7b39a',{kind:'rail',mode:0})
    }else cube(x0,0,z0,x1,.12,z1,'#6f7b8e',{kind:'kerb',mode:0})            // embankment edge
   }
  }
  for(const b of z.blocks||[])if(b.kind==='house')house(b);else building(b)
 }
 // Front-facing trim shares its parent's cutaway, including the overhang.
 function trim(x,z,up,fp,H){
  return (a,b,c,d,depth,colour,e=0,offset=0)=>{
   const face=z+(up?-offset:offset)
   cube(x+a,b,up?face-depth:face,x+c,d,up?face:face+depth,colour,{mode:RAY|DETAIL|(depth+offset>.3?OVER:0),fp:depth+offset>.3?[x+a,z-.86,x+c,z+.86]:fp,H,e,kind:'trim',g:fp.join(',')})
  }
 }
 function holiday(panel,width){
  if(!winter)return
  for(let i=0;i<7;i++){
   const x=width*(i+1)/8,y=1.63+.014*(i-3)**2
   panel(x-.055,y,x+.055,y+.115,.1,[gold,red,mint,sky][i%4],1,.14)
  }
 }
 function building(b){
  const H=heightOf(b),[,col,light]=b.paint||['','#4a5670',snow],up=b.face==='up'
  const x0=b.x,z0=b.y,x1=b.x+b.w,z1=b.y+b.h,dx=b.x+b.door.x,fr=up?z0:z1-1
  const fp=[x0,z0,x1,z1],o={mode:RAY,fp,H,kind:'building'}
  if(b.kind==='arena')return arena(b)
  // body behind the front row, the front row split round the door recess
  cube(x0,0,up?z0+1:z0,x1,H,up?z1:z1-1,col,{...o,mat:MAT.facade})
  if(dx>x0)cube(x0,0,fr,dx,H,fr+1,col,{...o,mat:MAT.facade})
  if(dx+1<x1)cube(dx+1,0,fr,x1,H,fr+1,col,{...o,mat:MAT.facade})
  cube(dx,DOOR,fr,dx+1,H,fr+1,col,{...o,mat:MAT.facade})
  if(z.yards?.some(q=>q.building===b.id)){
   const rear=trim(x0,z0,true,fp,H),mid=b.w/2
   rear(mid-.55,0,mid+.55,1.8,.05,ink)
   rear(mid-.38,.85,mid+.38,1.46,.08,sky,.45)
   rear(mid-.5,1.85,mid+.5,2,.18,mint,1)
  }
  // the door at the back of its recess, a warm lamp over it
  const back=up?fr+.75:fr+.25,front=up?fr:fr+1
  cube(dx+.1,0,Math.min(back,back+(up?.08:-.08)),dx+.9,DOOR-.05,Math.max(back,back+(up?.08:-.08)),'#16324a',{mode:RAY|DETAIL,fp,H})
  cube(dx+.2,.1,Math.min(back,back+(up?.1:-.1)),dx+.8,DOOR-.2,Math.max(back,back+(up?.1:-.1)),light,{e:.6,mat:MAT.glass,mode:RAY|DETAIL,fp,H})
  lights.push({x:dx+.5,y:DOOR+.2,z:front+(up?-.3:.3),rgb:rgb(light),r:2.6})
  const panel=trim(x0,front,up,fp,H),door=dx-x0
  const cloth={cafe:'#df5d4d',grocery:'#359471',netcafe:'#8664cb',dealer:'#4985b7',library:'#ad7850'}
  if(cloth[b.kind]){
   const n=7
   for(let i=0;i<n;i++){
    const a=.24+i*(b.w-.48)/n
    panel(a,1.67,a+(b.w-.48)/n,1.79,.58,i%2?snow:cloth[b.kind])
   }
  }else{
   panel(door-.25,1.67,door+1.25,1.78,.54,light,.35)
   for(const a of [door-.14,door+1.04])panel(a,0,a+.1,1.64,.1,shade(col,.6))
  }
  // Projecting sign with a luminous face, visible along the street.
  const sign=door>b.w/2?door-.6:door+1.45
  panel(sign,2,sign+.12,2.48,.86,ink)
  panel(sign-.02,2.08,sign+.14,2.4,.55,light,.85,.2)
  holiday(panel,b.w)
  // sign band (neon at night), parapet and roof plant
  const sz=up?[z0-.06,z0]:[z1,z1+.06]
  cube(x0+.3,1.8,sz[0],x1-.3,2.3,sz[1],ink,{mode:RAY|DETAIL,fp,H})
  cube(x0+.4,1.86,up?sz[0]-.02:sz[1],x1-.4,1.92,up?sz[0]:sz[1]+.02,light,{e:1,mode:RAY|DETAIL,fp,H})
  labels.push({x:(x0+x1)/2,y:2.05,z:up?z0-.1:z1+.1,text:b.label||b.paint?.[0]||'',color:light,block:b.id})
  const pc=shade(col,.7)
  cube(x0,H,z0,x1,H+.18,z0+.12,pc,{mode:RAY|DETAIL,fp,H});cube(x0,H,z1-.12,x1,H+.18,z1,pc,{mode:RAY|DETAIL,fp,H})
  cube(x0,H,z0,x0+.12,H+.18,z1,pc,{mode:RAY|DETAIL,fp,H});cube(x1-.12,H,z0,x1,H+.18,z1,pc,{mode:RAY|DETAIL,fp,H})
  const ax=x0+1+((b.x*7+b.y*3)%Math.max(1,b.w-3)),seed=(b.x*13+b.y*7)%5
  cube(ax,H,z0+1,ax+1.2,H+.6,z0+1.8,'#8794a8',{mode:RAY|DETAIL,fp,H,mat:MAT.metal})
  // roof access, and on taller blocks a mast with a red beacon
  cube(x1-2,H,z1-2.2,x1-.8,H+1,z1-1,shade(col,.8),{mode:RAY|DETAIL,fp,H})
  if(H>4.5){const mx=x0+1.2+seed*.3;cube(mx,H,z1-1.4,mx+.12,H+2.2,z1-1.28,'#8794a8',{mode:RAY|DETAIL,fp,H});cube(mx-.04,H+2.2,z1-1.44,mx+.16,H+2.36,z1-1.24,red,{e:1,mode:RAY|DETAIL,fp,H})}
  if(b.kind==='warehouse'||b.kind==='school')for(let x=x0+1.5;x<x1-1.5;x+=2.2)cube(x,H,(z0+z1)/2-.6,x+1.2,H+.25,(z0+z1)/2+.6,'#9fc3d8',{mode:RAY|DETAIL,fp,H,mat:MAT.glass})
  if(snowy)cube(x0+.12,H,z0+.12,x1-.12,H+.06,z1-.12,'#eef4ff',{mode:RAY|DETAIL,fp,H})
  else cube(x0+.12,H,z0+.12,x1-.12,H+.02,z1-.12,shade(col,.55),{mode:RAY|DETAIL,fp,H,mat:MAT.roof})
  // a few landmarks per kind
  const mx=(x0+x1)/2
  if(b.kind==='school'){cube(mx-1.2,H,(z0+z1)/2-1.2,mx+1.2,H+3,(z0+z1)/2+1.2,'#9a5141',{...o,mode:RAY|DETAIL});cube(mx-.6,H+1.8,up?(z0+z1)/2-1.24:(z0+z1)/2+1.2,mx+.6,H+2.6,up?(z0+z1)/2-1.2:(z0+z1)/2+1.24,snow,{e:.4,mode:RAY|DETAIL,fp,H})}
  if(b.kind==='police'){cube(mx-.8,H,z0+1,mx,H+.25,z0+1.4,red,{e:1,mode:RAY|DETAIL,fp,H});cube(mx,H,z0+1,mx+.8,H+.25,z0+1.4,sky,{e:1,mode:RAY|DETAIL,fp,H})}
  if(b.kind==='community'){cube(x1-.6,H,z0+.4,x1-.5,H+2.4,z0+.5,snow,{mode:RAY|DETAIL,fp,H});cube(x1-.5,H+1.7,z0+.42,x1+.5,H+2.3,z0+.48,mint,{mode:RAY|DETAIL,fp,H})}
  if(b.kind==='library')for(let x=x0+.6;x<x1-.4;x+=1.6)if(Math.abs(x+.15-dx-.5)>.8)cube(x,0,up?z0-.06:z1-.3,x+.3,DOOR+.4,up?z0+.3:z1+.06,snow,{mode:RAY|DETAIL,fp,H})
  if(b.kind==='warehouse')for(const x of [x0+1,x1-3])if(x+2<=x1&&Math.abs(x+1-dx)>1.5)cube(x,0,up?z0-.02:z1-.02,x+2,1.6,up?z0+.02:z1+.02,'#566078',{mode:RAY|DETAIL,fp,H,mat:MAT.metal})
  if(b.kind==='dealer'||b.kind==='cafe'||b.kind==='grocery'||b.kind==='netcafe')for(const [a,c] of [[x0+.3,dx-.2],[dx+1.2,x1-.3]])if(c-a>.6)cube(a,.3,up?z0-.03:z1-.03,c,1.45,up?z0+.03:z1+.03,b.kind==='netcafe'?'#1f3a55':'#e7ac67',{e:.5,mat:MAT.glass,mode:RAY|DETAIL,fp,H})
  if(season==='winter')cube(dx-.1,DOOR,up?z0-.12:z1,dx+1.1,DOOR+.15,up?z0:z1+.12,'#2f8d5a',{mode:RAY|DETAIL,fp,H})
 }
 function arena(b){
  const x0=b.x,z0=b.y,x1=b.x+b.w,z1=b.y+b.h,H=heightOf(b),fp=[x0,z0,x1,z1],o={mode:RAY,fp,H,kind:'building'}
  const dx=b.x+b.door.x,up=b.face==='up',n=Math.max(1,Math.min(3,Math.floor((Math.min(b.w,b.h)-2)/1.8)))
  // tiered seats as rings round a pitch; the bowl is open to the sky, with a gap at the door
  const span=(a,c,y,za,zb,col)=>{if(dx>a)cube(a,0,za,Math.min(dx,c),y,zb,col,o);if(dx+1<c)cube(Math.max(a,dx+1),0,za,c,y,zb,col,o)}
  for(let i=0;i<n;i++){
   const k=i*.9,y=H-i*.7,c=i%2?'#677ea6':'#4c648b'
   if(up)span(x0+k,x1-k,y,z0+k,z0+k+.9,c);else cube(x0+k,0,z0+k,x1-k,y,z0+k+.9,c,o)
   if(!up)span(x0+k,x1-k,y,z1-k-.9,z1-k,c);else cube(x0+k,0,z1-k-.9,x1-k,y,z1-k,c,o)
   cube(x0+k,0,z0+k+.9,x0+k+.9,y,z1-k-.9,c,o);cube(x1-k-.9,0,z0+k+.9,x1-k,y,z1-k-.9,c,o)
  }
  const k=n*.9
  cube(x0+k,0,z0+k,x1-k,.2,z1-k,'#247661',{kind:'pitch',ghost:true})
  cube(x0+k,.2,(z0+z1)/2-.03,x1-k,.22,(z0+z1)/2+.03,snow,{ghost:true})
  for(const [x,zz] of [[x0+.3,z0+.3],[x1-.6,z0+.3],[x0+.3,z1-.6],[x1-.6,z1-.6]]){
   cube(x,0,zz,x+.3,H+2.4,zz+.3,'#2a3346',{mode:RAY|DETAIL,fp,H})
   cube(x-.3,H+2.2,zz-.3,x+.6,H+2.7,zz+.6,'#667792',{e:.2,mode:RAY|DETAIL,fp,H})
   lights.push({x:x+.15,y:H+2,z:zz+.15,rgb:[1,.95,.75],r:7})
  }
  labels.push({x:(x0+x1)/2,y:H+.6,z:up?z0:z1,text:b.label||'ARENA',color:gold,block:b.id})
  lights.push({x:dx+.5,y:DOOR,z:up?z0-.3:z1+.3,rgb:rgb(gold),r:2.6})
 }
 function house(b){
  const x0=b.x,z0=b.y,x1=b.x+b.w,z1=b.y+b.h,up=b.face==='up',H=2.2,R=1.3
  const fp=[x0,z0,x1,z1],o={mode:RAY,fp,H:H+R,kind:'building'},wall='#d8c7a6',roof=b.roof||'#a9524d'
  const dx=b.x+b.door.x,gx=b.x+b.garage.x,fr=up?z0:z1-1
  // walls with a door recess on the front row
  cube(x0,0,up?z0+1:z0,x1,H,up?z1:z1-1,wall,o)
  if(dx>x0)cube(x0,0,fr,dx,H,fr+1,wall,o)
  if(dx+1<x1)cube(dx+1,0,fr,x1,H,fr+1,wall,o)
  cube(dx,DOOR,fr,dx+1,H,fr+1,wall,o)
  const back=up?fr+.75:fr+.25
  cube(dx+.12,0,Math.min(back,back+(up?.08:-.08)),dx+.88,DOOR-.05,Math.max(back,back+(up?.08:-.08)),'#734737',{mode:RAY|DETAIL,fp,H:H+R})
  // garage door across three tiles of the front, slats picked out
  const gz=up?z0-.02:z1-.02
  cube(gx+.1,0,gz,gx+2.9,1.6,gz+.04,'#c0cdd6',{mode:RAY|DETAIL,fp,H:H+R,mat:MAT.metal})
  // windows either side of the door
  for(const x of [dx-1.6,dx+1.6])if(x>x0+.2&&x+.8<x1-.2&&(x+.8<gx||x>gx+3))cube(x,.8,up?z0-.03:z1-.01,x+.8,1.5,up?z0+.01:z1+.03,'#4c9cb1',{mat:MAT.window,e:.0,mode:RAY|DETAIL,fp,H:H+R})
  // gable roof along x, eaves overhanging a little
  const rc=rgb(roof),dk=rgb(shade(roof,.78)),a={e:0,fp,H:H+R,mode:RAY,mat:MAT.roof,room:-1};a.grp=group(a)
  const e=.25,zm=(z0+z1)/2
  quad([x0-e,H,z1+e],[x1+e,H,z1+e],[x1+e,H+R,zm],[x0-e,H+R,zm],rc,a)
  quad([x1+e,H,z0-e],[x0-e,H,z0-e],[x0-e,H+R,zm],[x1+e,H+R,zm],dk,a)
  tri([x0,H,z0],[x0,H,z1],[x0,H+R,zm],rgb(wall),a);tri([x1,H,z1],[x1,H,z0],[x1,H+R,zm],rgb(wall),a)
  if(snowy){const s=rgb('#eef4ff');quad([x0-e,H+R*.55,zm+(z1-zm+e)*.45],[x1+e,H+R*.55,zm+(z1-zm+e)*.45],[x1+e,H+R+.02,zm],[x0-e,H+R+.02,zm],s,a)}
  boxes.push({x0,z0,x1,z1,y0:H,y1:H+R,fp,H:H+R,mode:RAY,room:-1,kind:'roof',grp:a.grp});groups[a.grp].boxes.push([x0,H,z0,x1,H+R*.6,z1])
  const cx=x0+(gx===x0?4:1)
  cube(cx,H+.3,zm-.9,cx+.6,H+R+.5,zm-.3,'#994e3a',{mode:RAY|DETAIL,fp,H:H+R})
  // the door lamp, mint on the house you own
  const mine=b.id===homePlace
  lights.push({x:dx+.5,y:DOOR+.1,z:up?z0-.3:z1+.3,rgb:mine?[.4,1,.8]:[1,.82,.45],r:2.4})
  cube(dx+.15,DOOR+.02,up?z0-.06:z1,dx+.85,DOOR+.1,up?z0:z1+.06,mine?mint:gold,{e:1,mode:RAY|DETAIL,fp,H:H+R})
  if(winter){
   const panel=trim(x0,up?z0:z1,up,fp,H+R),x=dx-x0+.5
   holiday(panel,b.w)
   for(const a of [-.21,.11])panel(x+a,1.04,x+a+.1,1.38,.09,'#20704b')
   for(const y of [1,1.34])panel(x-.14,y,x+.14,y+.1,.09,'#359460')
   panel(x-.09,1.29,x+.09,1.42,.14,red,.4)
  }
  if(season==='halloween')model([[.3,0,.3,.7,.32,.7,'#f08a2c'],[.46,.32,.46,.54,.4,.54,'#3f7a3a']],dx+1,up?z0-1:z1)
  labels.push({x:(x0+x1)/2,y:H+R+.3,z:zm,text:mine?'Home':'',color:mint,block:b.id})
 }
 const {verts,chunks}=packGeometry(V,out)
 // index groups and solids by 8-tile cell for the per-frame occlusion query
 const cells=new Map();let top=0
 const index=(list,sign)=>list.forEach((q,i)=>{
  if(!q||!q.boxes.length)return
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(const b of q.boxes){x0=Math.min(x0,b[0]);z0=Math.min(z0,b[2]);x1=Math.max(x1,b[3]);z1=Math.max(z1,b[5]);top=Math.max(top,b[4])}
  for(let cz=Math.floor(z0/8);cz<=Math.floor(z1/8);cz++)for(let cx=Math.floor(x0/8);cx<=Math.floor(x1/8);cx++){
   const k=cx+','+cz;let a=cells.get(k);if(!a)cells.set(k,a=[]);a.push(sign*i)
  }
 })
 index(groups,1);index(solids,-1)
 return {id:z.id,w,h,outdoor:out,verts,chunks,count:V.length/LAYOUT.stride,boxes,tiles,lights,labels,wall:out?null:WALL,palette:pal,groups,solids,cells,top}
}
// Tile-walkability probe matching the shader's walkable(): used by JS cutaway.
export function walkableFn(mesh){
 const {w,h,tiles}=mesh
 return (x,z)=>{const tx=Math.floor(x),tz=Math.floor(z);return tx>=0&&tz>=0&&tx<w&&tz<h&&!(tiles[(tz*w+tx)*4]&128)}
}
export {CARS}

// Group outdoor triangles once on upload. Bounds include every corner (even
// across cell borders) and the ground plane where a cut wall can drop.
function packGeometry(data,out){
 const stride=LAYOUT.stride
 if(!out)return {verts:new Float32Array(data),chunks:null}
 const cells=new Map()
 for(let i=0;i<data.length;i+=3*stride){
  const key=Math.floor(data[i]/16)+','+Math.floor(data[i+2]/16)
  if(!cells.has(key))cells.set(key,{x0:Infinity,z0:Infinity,x1:-Infinity,z1:-Infinity,height:0,indices:[]})
  const cell=cells.get(key)
  cell.indices.push(i)
  for(let j=i;j<i+3*stride;j+=stride){
   cell.x0=Math.min(cell.x0,data[j]);cell.x1=Math.max(cell.x1,data[j])
   cell.z0=Math.min(cell.z0,data[j+2]);cell.z1=Math.max(cell.z1,data[j+2])
   cell.height=Math.max(cell.height,data[j+1])
  }
 }
 const verts=new Float32Array(data.length),chunks=[]
 let n=0
 for(const {indices,...bounds} of cells.values()){
  chunks.push({...bounds,start:n/stride,count:indices.length*3})
  for(const i of indices)for(let j=i;j<i+3*stride;j++)verts[n++]=data[j]
 }
 return {verts,chunks}
}
