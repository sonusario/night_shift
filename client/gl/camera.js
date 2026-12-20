// The CyberKnight camera: orthographic, pitched 45° down, yaw snapped to one of
// eight headings (0 north, then clockwise in 45° steps: 2 east, 4 south, 6 west).
// Heading h means the camera LOOKS toward that compass direction, so at heading 0
// screen-up is north, exactly like the 2D branches.
//
// World units are tiles: x = tile column, z = tile row (the sim's y), y is up.
// Everything here is pure math so Node tests can check projection, picking and
// camera-relative movement for every heading without a GPU.
export const PITCH=Math.PI/4,HEADINGS=8,STEP=Math.PI/4
const S=Math.sin(PITCH),C=Math.cos(PITCH)
export const yawOf=h=>((h%8)+8)%8*STEP
// camera basis for a yaw: fh = horizontal look direction, r = screen right on the
// ground, up = screen up in 3D, fwd = view direction (into the screen)
export function basis(yaw){
 const fh=[Math.sin(yaw),-Math.cos(yaw)],r=[Math.cos(yaw),Math.sin(yaw)]
 return {fh,r,up:[fh[0]*S,C,fh[1]*S],fwd:[fh[0]*C,-S,fh[1]*C]}
}
// Screen-space input (dx right, dy down) to a world walk vector (x, z).
export function walkVector(dx,dy,yaw){
 const {fh,r}=basis(yaw)
 return [dx*r[0]-dy*fh[0],dx*r[1]-dy*fh[1]]
}
// A world direction (x, z) to the 0..7 heading it points along (0 north, clockwise)
export const compass=(x,z)=>((Math.round(Math.atan2(x,-z)/STEP)%8)+8)%8
// The depth range is fixed: the deepest zone is ~190 tiles, buildings ~12 tall.
export const DEPTH=420
// rig({yaw, focus:{x,z}, ppt (screen px per tile), W, H, cx, cy})
// cx, cy: where the focus lands on screen (the HUD shifts it).
export function rig({yaw,focus,ppt,W,H,cx=W/2,cy=H/2}){
 const b=basis(yaw),{r,up,fwd}=b,T=[focus.x,0,focus.z]
 const project=(x,y,z)=>{
  const dx=x-T[0],dy=y-T[1],dz=z-T[2]
  return [cx+ppt*(dx*r[0]+dz*r[1]),cy-ppt*(dx*up[0]+dy*up[1]+dz*up[2]),dx*fwd[0]+dy*fwd[1]+dz*fwd[2]]
 }
 // ray through a screen point: origin on the focus plane, direction = fwd
 const ray=(sx,sy)=>{
  const u=(sx-cx)/ppt,v=(cy-sy)/ppt
  return {o:[T[0]+r[0]*u+up[0]*v,up[1]*v,T[2]+r[1]*u+up[2]*v],d:fwd}
 }
 // the ground point (height h) under a screen point
 const ground=(sx,sy,h=0)=>{const {o,d}=ray(sx,sy),t=(h-o[1])/d[1];return {x:o[0]+d[0]*t,z:o[2]+d[2]*t}}
 // column-major clip matrix for WebGL: x,y from project(), z = depth/DEPTH*2
 const ax=2/W,ay=2/H,k=2/DEPTH
 const m=[
  ax*ppt*r[0], ay*ppt*up[0], k*fwd[0], 0,
  0,           ay*ppt*up[1], k*fwd[1], 0,
  ax*ppt*r[1], ay*ppt*up[2], k*fwd[2], 0,
  0,0,0,1]
 // translation: apply to -T and add screen offset
 m[12]=-(m[0]*T[0]+m[4]*T[1]+m[8]*T[2])+ax*cx-1
 m[13]=-(m[1]*T[0]+m[5]*T[1]+m[9]*T[2])+1-ay*cy
 m[14]=-(m[2]*T[0]+m[6]*T[1]+m[10]*T[2])
 return {...b,yaw,T,ppt,W,H,cx,cy,project,ray,ground,matrix:new Float32Array(m)}
}
// Snap the focus so the world moves in whole render pixels (no shimmer when
// the image is upscaled with nearest sampling). scale = render px per screen px.
export function snapFocus(focus,yaw,ppt,scale=1){
 const {fh,r}=basis(yaw),q=ppt*scale
 const a=Math.round((focus.x*r[0]+focus.z*r[1])*q)/q
 const b=Math.round((focus.x*fh[0]+focus.z*fh[1])*S*q)/(q*S)
 return {x:r[0]*a+fh[0]*b,z:r[1]*a+fh[1]*b}
}
// Screen extent of a box of tiles (x0..x1, z0..z1, height 0..h) for a yaw, in
// tiles of screen width/height. Used to decide if an interior fits the view.
export function extent(x0,z0,x1,z1,h,yaw){
 const {r,up}=basis(yaw);let sx0=Infinity,sx1=-Infinity,sy0=Infinity,sy1=-Infinity
 for(const x of [x0,x1])for(const z of [z0,z1])for(const y of [0,h]){
  const u=x*r[0]+z*r[1],v=x*up[0]+y*up[1]+z*up[2]
  sx0=Math.min(sx0,u);sx1=Math.max(sx1,u);sy0=Math.min(sy0,v);sy1=Math.max(sy1,v)
 }
 return {w:sx1-sx0,h:sy1-sy0}
}
// Shortest signed turn from yaw a to b, and an eased approach used by the client.
export const turn=(a,b)=>{let d=(b-a)%(2*Math.PI);if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;return d}
export function approach(yaw,target,dt,rate=14){
 const d=turn(yaw,target)
 if(Math.abs(d)<1e-3)return target
 return yaw+d*(1-Math.exp(-rate*dt))
}

// Conservative orthographic projection of a world-space bounding box.
export function visibleChunk(cam,b){
 const dx=(b.x1-b.x0)/2,dz=(b.z1-b.z0)/2,dy=b.height/2
 const [x,y]=cam.project(b.x0+dx,dy,b.z0+dz)
 const w=cam.ppt*(Math.abs(cam.r[0])*dx+Math.abs(cam.r[1])*dz)+2
 const h=cam.ppt*(Math.abs(cam.up[0])*dx+cam.up[1]*dy+Math.abs(cam.up[2])*dz)+2
 return x>=-w&&x<=cam.W+w&&y>=-h&&y<=cam.H+h
}
