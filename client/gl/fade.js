// See-through: whatever stands between the camera and the player fades to a ghost,
// but only once it hides the player completely, and it fades back once it no
// longer covers any part of them. Pure (no GL), so Node tests run it too.
//
// The player is sampled by nine sight lines (three across, three up). Each line
// leaves the body toward the camera, rising one tile per tile (the camera is
// pitched 45°). A group (a building, a wall tile, a tree, a device) blocks a line
// when one of its boxes crosses it.
//   · Every line blocked (by anything)  → the fewest groups that leave the player
//     not fully hidden fade (the biggest blockers first); a rack behind the
//     one that hides you stays solid.
//   · A group already fading keeps fading while it still blocks any line.
//   · Everything else returns to solid.
// Alpha moves at a fixed rate, so fades in and out are smooth, never a cut.
import {cutBox,DOLL,STUB} from './cut.js'

export const GHOST=.24,FADE=.32 // ghost alpha, seconds for a full fade
// [across the body, height]: the player is ~0.5 wide and 1.16 tall
export const BODY=[[-.18,.1],[0,.1],[.18,.1],[-.18,.6],[0,.6],[.18,.6],[-.18,1.08],[0,1.08],[.18,1.08]]
const ALL=(1<<BODY.length)-1
export const sightLines=(px,pz,r)=>BODY.map(([k,h])=>[px+r[0]*k,h,pz+r[1]*k])
// does the line from o toward the camera (horizontal -fh, rising 1:1) pass through box b?
export function crosses(b,o,fh){
 // a box the body point stands inside (a doorway, a device on the tile) is not in front of it
 if(o[0]>b[0]&&o[0]<b[3]&&o[2]>b[2]&&o[2]<b[5]&&o[1]>b[1]&&o[1]<b[4])return false
 const dx=-fh[0],dz=-fh[1]
 let t0=0,t1=1e9
 if(Math.abs(dx)<1e-6){if(o[0]<=b[0]||o[0]>=b[3])return false}
 else{let a=(b[0]-o[0])/dx,c=(b[3]-o[0])/dx;if(a>c)[a,c]=[c,a];t0=Math.max(t0,a);t1=Math.min(t1,c)}
 if(Math.abs(dz)<1e-6){if(o[2]<=b[2]||o[2]>=b[5])return false}
 else{let a=(b[2]-o[2])/dz,c=(b[5]-o[2])/dz;if(a>c)[a,c]=[c,a];t0=Math.max(t0,a);t1=Math.min(t1,c)}
 if(t0>=t1)return false
 return o[1]+t0<b[4]&&o[1]+t1>b[1]
}
const CELL=8
// Mask of sight lines each nearby occluder blocks. Static groups come from the
// mesh (mesh.groups, mesh.cells); extra holds dynamic ones (key → boxes).
// Returns {hits: Map(id → mask), all: mask of lines blocked by anything,
// fixed: mask of lines blocked by things that cannot fade}.
export function occlusion(mesh,player,cam,{walk=null,closed=0,extra=null}={}){
 const lines=sightLines(player.x,player.z,cam.r),hits=new Map()
 let all=0,fixed=0
 const reach=(mesh.top||8)+1
 const xa=Math.min(player.x,player.x-cam.fh[0]*reach)-1,xb=Math.max(player.x,player.x-cam.fh[0]*reach)+1
 const za=Math.min(player.z,player.z-cam.fh[1]*reach)-1,zb=Math.max(player.z,player.z-cam.fh[1]*reach)+1
 const seen=new Set()
 const test=(boxes)=>{let m=0;for(const b of boxes)for(let i=0;i<lines.length;i++)if(!(m>>i&1)&&crosses(b,lines[i],cam.fh))m|=1<<i;return m}
 for(let cz=Math.floor(za/CELL);cz<=Math.floor(zb/CELL);cz++)for(let cx=Math.floor(xa/CELL);cx<=Math.floor(xb/CELL);cx++){
  for(const id of mesh.cells?.get(cx+','+cz)||[]){
   if(seen.has(id))continue
   seen.add(id)
   const g=id>0?mesh.groups[id]:mesh.solids[-id]
   if(g.room>=0&&(closed>>g.room&1))continue
   if(g.mode&DOLL&&cutBox(g.fp,g.H,DOLL,player,cam.fh,cam.r,walk))continue
   const m=test(g.boxes)
   if(!m)continue
   all|=m
   if(id>0)hits.set(id,m);else fixed|=m
  }
 }
 if(extra)for(const [key,boxes] of extra){const m=test(boxes);if(m){all|=m;hits.set(key,m)}}
 return {hits,all,fixed,full:all===ALL}
}
const bits=m=>{let n=0;for(;m;m&=m-1)n++;return n}
// The groups to fade when the player is fully hidden: biggest blockers first,
// until what is left no longer hides every line.
export function needed(o){
 if(!o.full)return []
 const list=[...o.hits].sort((a,b)=>bits(b[1])-bits(a[1])),out=[]
 for(let i=0;i<list.length;i++){
  let rest=o.fixed;for(let j=i;j<list.length;j++)rest|=list[j][1]
  if(rest!==ALL)break
  out.push(list[i][0])
 }
 return out
}
// Per-zone fade state. alpha (Uint8Array, one byte per group, 255 = solid) is the
// texture the renderer samples; dyn(key, boxes) answers a dynamic object's alpha
// (devices, doors) and remembers its boxes for the next update.
export function createFader(mesh){
 const n=mesh.groups.length,width=1024,rows=Math.max(1,Math.ceil(n/width))
 const level=new Float32Array(n).fill(1),alpha=new Uint8Array(width*rows).fill(255)
 const dynLevel=new Map(),dynBoxes=new Map(),active=new Set()
 let dirty=true
 const f={alpha,width,rows,get dirty(){return dirty},clean(){dirty=false},
  level:id=>typeof id==='number'?level[id]:dynLevel.get(id)??1,
  ghosts:()=>active.size>0,
  dyn(key,boxes){dynBoxes.set(key,boxes);return dynLevel.get(key)??1},
  // dt in seconds; returns the occlusion result for tests
  update(player,cam,dt,opts={}){
   const o=occlusion(mesh,player,cam,{...opts,extra:dynBoxes})
   dynBoxes.clear()
   const step=Math.min(1,Math.max(0,dt)/FADE)*(1-GHOST)
   const want=new Map()
   for(const id of needed(o))want.set(id,GHOST)
   for(const [id] of o.hits){
    const cur=typeof id==='number'?level[id]:dynLevel.get(id)??1
    if(cur<1)want.set(id,GHOST)
   }
   for(const id of want.keys())active.add(id)
   for(const id of [...active]){
    const t=want.get(id)??1,cur=typeof id==='number'?level[id]:dynLevel.get(id)??1
    const next=cur<t?Math.min(t,cur+step):Math.max(t,cur-step)
    if(typeof id==='number'){level[id]=next;const a=Math.round(next*255);if(alpha[id]!==a){alpha[id]=a;dirty=true}}
    else dynLevel.set(id,next)
    if(next>=1&&t>=1){active.delete(id);if(typeof id!=='number')dynLevel.delete(id)}
   }
   return o
  },
  // jump to the settled state (zone change, tests)
  settle(player,cam,opts={}){for(let i=0;i<12;i++)f.update(player,cam,FADE,opts)}
 }
 return f
}
export {STUB}
