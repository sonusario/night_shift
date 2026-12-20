// Cutaway: walls and buildings never hide the player. One rule, written twice:
// in JS (tests, picking) and in GLSL (the vertex shader). Keep them identical;
// tests/gl.mjs checks the JS rule and tools/shots.mjs probes the GPU result.
//
// Every static box carries its footprint fp=[x0,z0,x1,z1], its height H and a
// mode bit set:
//   RAY   cut when the line of sight from the player to the camera passes it
//   DOLL  (interiors) cut when there is floor right behind it, away from the
//         camera, so near walls drop to a stub and far walls stand like a dollhouse
//   DETAIL  vanishes entirely when its box is cut (trim, signs, window frames)
//   OVER  cut while the player stands under or beside it (lintels over doorways)
// Cut boxes drop to STUB height and show a dark cap.
export const RAY=1,DOLL=2,DETAIL=4,OVER=8
export const STUB=.3,EYE=.95,SIDE=1.1,AHEAD=.15,LANES=[-1,-.5,0,.5,1]
// walkable(x, z) answers for the tile containing that point (false outside the map)
export function cutBox(fp,H,mode,player,fh,r,walkable){
 if(H<=STUB+.01)return false
 if(mode&OVER&&player.x>fp[0]-.6&&player.x<fp[2]+.6&&player.z>fp[1]-.6&&player.z<fp[3]+.6)return true
 if(mode&RAY){
  // five parallel sight lines across the player's width, each rising at 45°
  const d0=-fh[0],d1=-fh[1]
  for(const k of LANES){
   const ox=player.x+r[0]*k*SIDE,oz=player.z+r[1]*k*SIDE
   let t0=-1e9,t1=1e9,miss=false
   for(const [o,d,lo,hi] of [[ox,d0,fp[0],fp[2]],[oz,d1,fp[1],fp[3]]]){
    if(Math.abs(d)<1e-6){if(o<lo||o>hi)miss=true;continue}
    let a=(lo-o)/d,b=(hi-o)/d;if(a>b)[a,b]=[b,a]
    t0=Math.max(t0,a);t1=Math.min(t1,b)
   }
   // a line that starts inside the box is beside the player, not in front
   if(!miss&&t0<=t1&&t0>=-.02&&t1>AHEAD&&EYE+t0<H)return true
  }
 }
 if(mode&DOLL&&walkable){
  const cx=(fp[0]+fp[2])/2,cz=(fp[1]+fp[3])/2
  for(const k of [.9,1.9])if(walkable(cx+fh[0]*k,cz+fh[1]*k))return true
  // on a diagonal heading the wall also hides the floor straight behind each axis
  if(Math.abs(fh[0])>.3&&Math.abs(fh[1])>.3&&(walkable(cx+Math.sign(fh[0])*.9,cz)||walkable(cx,cz+Math.sign(fh[1])*.9)))return true
 }
 return false
}
// GLSL twin of cutBox. Needs: uniform vec2 u_player,u_fh,u_rh; uniform float u_indoor;
// uniform highp usampler2D u_tiles (R = flags, bit 7 solid); uniform ivec2 u_size.
export const CUT_GLSL=`
const float STUB=${STUB.toFixed(3)},EYE=${EYE.toFixed(3)},SIDE=${SIDE.toFixed(3)},AHEAD=${AHEAD.toFixed(3)};
bool walkable(vec2 p){
 ivec2 t=ivec2(floor(p));
 if(t.x<0||t.y<0||t.x>=u_size.x||t.y>=u_size.y)return false;
 return (texelFetch(u_tiles,t,0).r&128u)==0u;
}
bool cutBox(vec4 fp,float H,float mode){
 if(H<=STUB+.01)return false;
 int m=int(mode+.5);
 if((m&${OVER})!=0&&u_player.x>fp.x-.6&&u_player.x<fp.z+.6&&u_player.y>fp.y-.6&&u_player.y<fp.w+.6)return true;
 if((m&${RAY})!=0){
  vec2 d=-u_fh;
  for(int i=0;i<5;i++){
   vec2 o=u_player+u_rh*(float(i-2)*.5*SIDE);
   float t0=-1e9,t1=1e9;bool miss=false;
   for(int j=0;j<2;j++){
    float oo=j==0?o.x:o.y,dd=j==0?d.x:d.y,lo=j==0?fp.x:fp.y,hi=j==0?fp.z:fp.w;
    if(abs(dd)<1e-6){if(oo<lo||oo>hi)miss=true;continue;}
    float a=(lo-oo)/dd,b=(hi-oo)/dd;
    t0=max(t0,min(a,b));t1=min(t1,max(a,b));
   }
   if(!miss&&t0<=t1&&t0>=-.02&&t1>AHEAD&&EYE+t0<H)return true;
  }
 }
 if((m&${DOLL})!=0&&u_indoor>.5){
  vec2 c=(fp.xy+fp.zw)*.5;
  if(walkable(c+u_fh*.9)||walkable(c+u_fh*1.9))return true;
  if(abs(u_fh.x)>.3&&abs(u_fh.y)>.3&&(walkable(c+vec2(sign(u_fh.x)*.9,0.))||walkable(c+vec2(0.,sign(u_fh.y)*.9))))return true;
 }
 return false;
}`
