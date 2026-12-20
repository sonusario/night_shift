// Cutaway and see-through. Two rules:
//
//  DOLL (interiors): a wall with floor right behind it, away from the camera,
//    drops to a stub so near walls never hide a room (a dollhouse). Stateless, so
//    it is written twice: in JS (tests, picking) and in GLSL (the vertex shader).
//  RAY / OVER: anything else between the camera and the player turns see-through,
//    and only once it hides the player completely. That needs memory (it fades in
//    and out over time), so it lives on the CPU in fade.js; the GPU only reads
//    each group's alpha from a texture.
//
// Every static box carries its footprint fp=[x0,z0,x1,z1], its height H and a
// mode bit set:
//   RAY     may turn see-through when it hides the player
//   DOLL    (interiors) drops to a stub when there is floor behind it
//   DETAIL  vanishes entirely when its box is dollhouse-cut (trim, frames)
//   OVER    hangs over a walkway (lintels, awnings): may turn see-through too
// Dollhouse-cut boxes drop to STUB height and show a dark cap.
export const RAY=1,DOLL=2,DETAIL=4,OVER=8
export const STUB=.3
// walkable(x, z) answers for the tile containing that point (false outside the map)
export function cutBox(fp,H,mode,player,fh,r,walkable){
 if(H<=STUB+.01||!(mode&DOLL)||!walkable)return false
 const cx=(fp[0]+fp[2])/2,cz=(fp[1]+fp[3])/2
 for(const k of [.9,1.9])if(walkable(cx+fh[0]*k,cz+fh[1]*k))return true
 // on a diagonal heading the wall also hides the floor straight behind each axis
 if(Math.abs(fh[0])>.3&&Math.abs(fh[1])>.3&&(walkable(cx+Math.sign(fh[0])*.9,cz)||walkable(cx,cz+Math.sign(fh[1])*.9)))return true
 return false
}
// GLSL twin of cutBox. Needs: uniform vec2 u_fh; uniform float u_indoor;
// uniform highp usampler2D u_tiles (R = flags, bit 7 solid); uniform ivec2 u_size.
export const CUT_GLSL=`
const float STUB=${STUB.toFixed(3)};
bool walkable(vec2 p){
 ivec2 t=ivec2(floor(p));
 if(t.x<0||t.y<0||t.x>=u_size.x||t.y>=u_size.y)return false;
 return (texelFetch(u_tiles,t,0).r&128u)==0u;
}
bool cutBox(vec4 fp,float H,float mode){
 if(H<=STUB+.01)return false;
 int m=int(mode+.5);
 if((m&${DOLL})!=0&&u_indoor>.5){
  vec2 c=(fp.xy+fp.zw)*.5;
  if(walkable(c+u_fh*.9)||walkable(c+u_fh*1.9))return true;
  if(abs(u_fh.x)>.3&&abs(u_fh.y)>.3&&(walkable(c+vec2(sign(u_fh.x)*.9,0.))||walkable(c+vec2(0.,sign(u_fh.y)*.9))))return true;
 }
 return false;
}`
