// WebGL2 renderer for the CyberKnight world. Draws into its own (unattached)
// canvas; the client copies that image onto the one visible game canvas, so the
// page still holds a single canvas and all UI stays 2D on top.
//
// Passes, all into an offscreen framebuffer (colour + depth texture):
//   ground   one quad per zone; tile kinds and colours come from a RGBA8UI texture
//   decals   shadows, the objective ring, path dots (blended, no depth write)
//   static   the zone's baked boxes (walls, buildings, props), dollhouse-cut indoors
//   inst     per-frame boxes: people, vehicles, locks, room covers (instanced)
//   ghosts   static groups and instances fading out of the way (fade.js), blended
//            over the solid scene without writing depth, so outlines stay put
// then post: depth outlines, vignette, into the canvas.
import {visibleChunk} from './camera.js'
import {LAYOUT} from './build.js'
import {CUT_GLSL} from './cut.js'

import {INST} from './scene.js'
const LIGHTS=16
const HEAD=`#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
`
const LIGHT_GLSL=`
uniform vec3 u_sunDir,u_sun,u_amb;uniform float u_glow;uniform int u_nl;
uniform vec4 u_lp[${LIGHTS}],u_lc[${LIGHTS}];
vec3 shade(vec3 base,vec3 n,vec3 p,float e){
 float d=max(dot(n,u_sunDir),0.),hemi=.62+.38*n.y;
 vec3 c=base*(u_amb*hemi+u_sun*d);
 for(int i=0;i<${LIGHTS};i++){
  if(i>=u_nl)break;
  vec3 L=u_lp[i].xyz-p;float dist=length(L),att=clamp(1.-dist/u_lp[i].w,0.,1.);
  att*=att;float nd=max(dot(n,L/max(dist,.001)),0.)*.65+.35;
  c+=base*u_lc[i].rgb*(att*nd*u_lc[i].a);
 }
 return mix(c,base*1.15+vec3(.04),clamp(e*u_glow,0.,1.));
}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
`
// ---------------------------------------------------------------------------------
const GROUND_VS=HEAD+`
uniform mat4 u_m;uniform ivec2 u_size;in vec2 a_p;out vec3 v_p;
void main(){vec2 p=a_p*vec2(u_size);v_p=vec3(p.x,0.,p.y);gl_Position=u_m*vec4(v_p,1.);}`
const GROUND_FS=HEAD+`
uniform usampler2D u_tiles;uniform ivec2 u_size;uniform float u_time,u_indoor,u_snow;
in vec3 v_p;out vec4 o;
${LIGHT_GLSL}
uvec4 tileAt(ivec2 t){if(t.x<0||t.y<0||t.x>=u_size.x||t.y>=u_size.y)return uvec4(128u,12u,19u,35u);return texelFetch(u_tiles,t,0);}
// water is solid for walking but casts no occlusion: it lies below the bank
bool solidAt(ivec2 t){uint r=tileAt(t).r;return (r&128u)!=0u&&(r&31u)!=10u;}
void main(){
 vec2 w=v_p.xz;ivec2 t=ivec2(floor(w));vec2 f=fract(w);
 uvec4 T=tileAt(t);uint kind=T.r&31u;vec3 c=vec3(T.gba)/255.;
 if(kind==14u)discard; // a stairwell going down: its steps are drawn below the floor
 float n=hash(vec2(t)),n2=hash(floor(w*8.)+vec2(t)*.37);
 // lying snow on grass, parks and worn paths: patchy as it comes and goes
 if(u_snow>0.&&(kind==4u||kind==5u||kind==18u)){float k=smoothstep(.0,.25,u_snow+(hash(floor(w*2.))-.5)*.35*(1.-u_snow));c=mix(c,vec3(.83,.87,.91),k);}
 if(kind==1u){c*=.94+.08*n;if(f.x<.04||f.y<.04)c*=.78;}                                  // tile floor
 else if(kind==2u){float r=floor(f.y*4.);c*=.9+.12*hash(vec2(r,float(t.y))+float(t.x));if(fract(f.y*4.)<.08)c*=.7;if(abs(f.x-hash(vec2(r,float(t.y))))<.02)c*=.75;} // planks
 else if(kind==3u){c*=.95+.05*n;if(fract(f.y*4.)<.06)c*=.85;
  if(!(tileAt(t+ivec2(0,-1)).r==T.r)&&f.y<.06||!(tileAt(t+ivec2(0,1)).r==T.r)&&f.y>.94||!(tileAt(t+ivec2(-1,0)).r==T.r)&&f.x<.06||!(tileAt(t+ivec2(1,0)).r==T.r)&&f.x>.94)c=vec3(.97,.94,.81);}
 else if(kind==4u||kind==5u){c*=.88+.2*n2;if(n2>.985&&u_snow<.15)c=mix(c,vec3(1.,.82,.42),.7);}           // grass, park
 else if(kind==6u){c*=.95+.06*n2;                                                           // road
  if((T.r&32u)!=0u&&f.y>.95&&fract(w.x*.5)<.6)c=vec3(1.,.82,.44);
  if((T.r&64u)!=0u&&f.x>.95&&fract(w.y*.5)<.6)c=vec3(1.,.82,.44);}
 else if(kind==7u){if(fract(f.x*2.)<.05||fract(f.y*2.)<.05)c*=.82;else c*=.96+.06*n;}       // pavement slabs
 else if(kind==8u){c*=.96+.05*n2;                                                           // car park
  // stalls: white side lines and a line down the middle of each back-to-back pair
  if((T.r&96u)!=0u&&(f.x<.035||f.x>.965||(T.r&32u)!=0u&&f.y>.965||(T.r&64u)!=0u&&f.y<.035))c=vec3(.79,.82,.87);}
 else if(kind==9u){c*=.97+.05*n2;if(fract(f.y*2.)<.04)c*=.88;}
 else if(kind==10u){                                                                       // water
  // distance to the nearest bank (any non-water tile within three tiles)
  // each water tile stores its centre's distance to the bank (build.js); blend the four nearest
  vec2 g=w-.5;ivec2 b0=ivec2(floor(g));vec2 gf=fract(g);
  float d00=float(tileAt(b0).g),d10=float(tileAt(b0+ivec2(1,0)).g),d01=float(tileAt(b0+ivec2(0,1)).g),d11=float(tileAt(b0+ivec2(1,1)).g);
  if((tileAt(b0).r&31u)!=10u)d00=0.;if((tileAt(b0+ivec2(1,0)).r&31u)!=10u)d10=0.;if((tileAt(b0+ivec2(0,1)).r&31u)!=10u)d01=0.;if((tileAt(b0+ivec2(1,1)).r&31u)!=10u)d11=0.;
  float bank=mix(mix(d00,d10,gf.x),mix(d01,d11,gf.x),gf.y)/40.;
  float deep=smoothstep(.1,2.6,bank);
  c=mix(vec3(.2,.5,.56),vec3(.06,.2,.36),deep);
  // slow current along the river, two layers of ripples and drifting glints
  float a=sin(w.x*2.3+sin(w.y*.9+u_time*.4)*1.3+u_time*.6)*sin(w.y*1.7-u_time*1.1);
  float b=sin((w.x+w.y)*4.1-u_time*1.9)*sin((w.x-w.y)*3.3+u_time*1.3);
  c*=.92+.1*a+.06*b;
  if(a*b>.5&&n2>.6)c=mix(c,vec3(.7,.88,.92),.4);
  // foam and a darker wet line right at the embankment
  if(bank<.12)c*=.7;else if(bank<.3)c=mix(c,vec3(.78,.9,.92),.35*(.5+.5*sin(u_time*2.+w.x*5.+w.y*5.)));
 }
 else if(kind==11u){if(fract(f.x*4.)<.1)c*=.78;}
 else if(kind==12u){float g=1.-smoothstep(.0,.5,abs(f.x-.5)*1.4+abs(f.y-.5)*.8);c=mix(c,vec3(.4,.96,.8),g*.55);}   // exits glow mint
 else if(kind==16u){float g=1.-smoothstep(.0,.5,abs(f.x-.5)+abs(f.y-.5)*.6);c=mix(c,vec3(1.,.82,.44),g*.6);}  // your door glows gold
 else if(kind==17u){c*=.95+.06*n2;float u=(T.r&32u)!=0u?f.x:f.y;if(fract(u*3.+.25)<.5)c=mix(c,vec3(.86,.88,.9),.82);}   // zebra crossing
 else if(kind==18u){vec3 dirt=c.r>.7?c*.8:vec3(.47,.42,.3);float b=1.-smoothstep(.34,.7,length(f-.5)+.12*n2);c=mix(c*(.88+.2*n2),dirt*(.9+.15*n2),b*.85);}    // worn path across the grass
 else if(kind==19u){c*=.96+.05*n2;                                                          // street parking bay
  // white separators between bays, a solid line along the traffic lane
  bool l=(tileAt(t+ivec2(-1,0)).r&31u)==19u,r=(tileAt(t+ivec2(1,0)).r&31u)==19u,u=(tileAt(t+ivec2(0,-1)).r&31u)==19u,d=(tileAt(t+ivec2(0,1)).r&31u)==19u;
  if(l&&f.x<.04||r&&f.x>.96||u&&f.y<.04||d&&f.y>.96)c=vec3(.84,.86,.9);
  if((tileAt(t+ivec2(-1,0)).r&31u)==6u&&f.x<.05||(tileAt(t+ivec2(1,0)).r&31u)==6u&&f.x>.95||(tileAt(t+ivec2(0,-1)).r&31u)==6u&&f.y<.05||(tileAt(t+ivec2(0,1)).r&31u)==6u&&f.y>.95)c=vec3(.84,.86,.9);}
 else if(kind==13u){float s=fract(f.y*4.);c*=.75+.25*(1.-f.y);if(s<.12)c*=.6;}
 // ambient occlusion where floor meets anything solid
 float ao=1.;
 for(int i=0;i<4;i++){
  ivec2 d=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1);
  if(solidAt(t+d)){float e=d.x>0?1.-f.x:d.x<0?f.x:d.y>0?1.-f.y:f.y;ao*=1.-.32*(1.-smoothstep(0.,.42,e));}
 }
 for(int i=0;i<4;i++){
  ivec2 d=ivec2(i%2==0?1:-1,i<2?1:-1);
  if(solidAt(t+d)&&!solidAt(t+ivec2(d.x,0))&&!solidAt(t+ivec2(0,d.y))){vec2 q=vec2(d.x>0?1.-f.x:f.x,d.y>0?1.-f.y:f.y);ao*=1.-.25*(1.-smoothstep(0.,.42,length(q)));}
 }
 if((T.r&128u)!=0u&&u_indoor>.5)ao*=.8;
 o=vec4(shade(c*ao,vec3(0,1,0),v_p,kind==12u||kind==16u?.35:0.),1.);
}`
// ---------------------------------------------------------------------------------
const STATIC_VS=HEAD+`
uniform mat4 u_m;uniform vec2 u_fh;uniform float u_indoor,u_pass;uniform uint u_closed;
uniform usampler2D u_tiles;uniform ivec2 u_size;uniform sampler2D u_fade;
in vec3 a_pos;in vec4 a_col;in vec4 a_fp;in vec4 a_meta;in float a_grp;
out vec3 v_p;out vec4 v_col;flat out float v_mat,v_cut,v_H,v_al;
${CUT_GLSL}
void main(){
 vec3 p=a_pos;v_cut=0.;
 int room=int(a_meta.w+.5);
 if(a_meta.w>-.5&&room<32&&((u_closed>>uint(room))&1u)!=0u){gl_Position=vec4(2.,2.,2.,1.);return;}
 float al=1.;int g=int(a_grp+.5);
 if(g>0)al=texelFetch(u_fade,ivec2(g&1023,g>>10),0).r;
 if(a_meta.y>.5&&cutBox(a_fp,a_meta.x,a_meta.y)){
  if((int(a_meta.y+.5)&4)!=0){gl_Position=vec4(2.,2.,2.,1.);return;}
  p.y=min(p.y,STUB);v_cut=1.;al=1.;
 }
 // solid pass draws what is solid, ghost pass what is fading
 if((u_pass<.5)!=(al>.996)){gl_Position=vec4(2.,2.,2.,1.);return;}
 v_p=p;v_col=a_col;v_mat=a_meta.z;v_H=a_meta.x;v_al=al;gl_Position=u_m*vec4(p,1.);
}`
const SURFACE_FS=HEAD+`
uniform usampler2D u_tiles;
uniform float u_time,u_dark;
in vec3 v_p;in vec4 v_col;flat in float v_mat,v_cut,v_H,v_al;out vec4 o;
${LIGHT_GLSL}
void main(){
 vec3 n=normalize(cross(dFdx(v_p),dFdy(v_p)));
 vec3 c=v_col.rgb;float e=v_col.a;int m=int(v_mat+.5);
 // Material 9 marks river instances. Clip at each bank of a bridge,
 // including partial oars and hulls as they cross the edge.
 if(m==9&&(texelFetch(u_tiles,ivec2(floor(v_p.xz)),0).r&31u)==11u)discard;
 bool side=abs(n.y)<.5;float u=abs(n.x)>.5?v_p.z:v_p.x;
 if(v_cut>.5&&n.y>.5){c*=.48;e=0.;}
 else if(m==1&&side){                                     // facade: floors of windows
  float y=v_p.y-2.4,fy=fract(y/1.1),fu=fract(u);
  if(y>0.&&v_p.y<v_H-.35&&fu>.2&&fu<.8&&fy>.22&&fy<.78){
   float lit=step(.42,hash(floor(vec2(u,y/1.1))+floor(v_p.x*.01)));
   c=mix(vec3(.3,.45,.6)+.1*hash(floor(vec2(u,y))),vec3(1.,.8,.48),lit*u_dark);e=lit*u_dark;
   if(fu<.26||fu>.74||fy<.28)c*=.7;
  }else if(v_p.y<.12)c*=.6;
 }else if((m==2||m==3)&&side){                            // interior wall: skirting, rail, windows on outer walls
  if(v_p.y<.14)c*=.55;else if(v_p.y>v_H-.12)c*=1.25;else if(abs(v_p.y-1.)<.03)c*=.85;
  if(m==3&&int(floor(u))%3==1){float fu=fract(u);if(fu>.12&&fu<.88&&v_p.y>.9&&v_p.y<1.75){c=mix(vec3(.45,.62,.8),vec3(.13,.2,.38),u_dark);if(abs(fu-.5)<.03||abs(v_p.y-1.32)<.03)c=vec3(.08,.1,.16);}}
 }else if(m==4){c=mix(c,vec3(.75,.88,.95),.25+.25*step(.8,fract((v_p.x+v_p.y+v_p.z)*1.7)));}
 else if(m==5){c*=.8+.2*step(.5,fract(v_p.y*30.))+.1*sin(u_time*3.+v_p.x*5.);}
 else if(m==6){c*=.9+.12*hash(floor(v_p.xz*3.));}
 else if(m==7){c*=.85+.25*hash(floor(v_p.xz*5.)+floor(v_p.y*5.));}
 else if(m==8&&side){if(fract(u*6.)<.12)c*=.82;}
 o=vec4(shade(c,n,v_p,e),v_al);
}`
const INST_VS=HEAD+`
uniform mat4 u_m;uniform float u_pass;in vec3 a_pos;in vec4 a_m0,a_m1,a_m2,a_m3,a_col;in vec2 a_al;
out vec3 v_p;out vec4 v_col;flat out float v_mat,v_cut,v_H,v_al;
void main(){
 if((u_pass<.5)!=(a_al.x>.996)){gl_Position=vec4(2.,2.,2.,1.);return;}
 mat4 M=mat4(a_m0,a_m1,a_m2,a_m3);vec4 w=M*vec4(a_pos,1.);v_p=w.xyz;v_col=a_col;v_mat=a_al.y*9.;v_cut=0.;v_H=9.;v_al=a_al.x;gl_Position=u_m*w;}`
const DECAL_VS=HEAD+`
uniform mat4 u_m;in vec2 a_pos;in vec4 a_d;in vec4 a_col;out vec2 v_uv;flat out vec4 v_c;flat out float v_shape;
void main(){v_uv=a_pos;v_c=a_col;v_shape=floor(a_d.w);vec3 p=vec3(a_d.x+a_pos.x*a_d.z,.012+fract(a_d.w)*.5,a_d.y+a_pos.y*a_d.z);gl_Position=u_m*vec4(p,1.);}`
const DECAL_FS=HEAD+`
in vec2 v_uv;flat in vec4 v_c;flat in float v_shape;out vec4 o;
void main(){float r=length(v_uv);float a;
 if(v_shape<.5)a=1.-smoothstep(.35,1.,r);                  // soft shadow
 else if(v_shape<1.5)a=smoothstep(.62,.72,r)*(1.-smoothstep(.86,.96,r)); // ring
 else a=1.-smoothstep(.7,1.,r);                            // dot
 if(a<.01)discard;o=vec4(v_c.rgb,v_c.a*a);}`
const POST_VS=HEAD+`out vec2 v_uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);v_uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`
const POST_FS=HEAD+`
uniform sampler2D u_color,u_depth;uniform vec2 u_px;uniform float u_thr,u_vig;uniform vec3 u_ink;
in vec2 v_uv;out vec4 o;
void main(){
 vec3 c=texture(u_color,v_uv).rgb;float d=texture(u_depth,v_uv).r;
 float e=0.;
 for(int i=0;i<4;i++){vec2 off=i==0?vec2(u_px.x,0):i==1?vec2(-u_px.x,0):i==2?vec2(0,u_px.y):vec2(0,-u_px.y);e=max(e,texture(u_depth,v_uv+off).r-d);}
 if(e>u_thr)c=mix(c,u_ink,.78);
 vec2 q=v_uv-.5;c*=1.-u_vig*dot(q,q)*1.6;
 o=vec4(c,1.);
}`
// ---------------------------------------------------------------------------------
export function createRenderer(canvas){
 const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:true,preserveDrawingBuffer:false,powerPreference:'high-performance'})
 if(!gl)return null
 let P,cube,quad,decalQuad,fb,instBuf,decalBuf,zones=new Map(),lost=false
 function program(vs,fs){
  const p=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)+'\n'+src.split('\n').map((l,i)=>(i+1)+': '+l).join('\n'))
   gl.attachShader(p,s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)
  for(let i=0;i<n;i++){const info=gl.getActiveUniform(p,i),name=info.name.replace(/\[0\]$/,'');u[name]=gl.getUniformLocation(p,info.name)}
  const a=k=>gl.getAttribLocation(p,k)
  return {p,u,a}
 }
 function init(){
  P={ground:program(GROUND_VS,GROUND_FS),stat:program(STATIC_VS,SURFACE_FS),inst:program(INST_VS,SURFACE_FS),decal:program(DECAL_VS,DECAL_FS),post:program(POST_VS,POST_FS)}
  // unit cube (0..1), 36 vertices
  const c=[],F=[[0,1,0,[0,1,1],[1,1,1],[1,1,0],[0,1,0]],[0,0,1,[0,0,1],[1,0,1],[1,1,1],[0,1,1]],[0,0,-1,[1,0,0],[0,0,0],[0,1,0],[1,1,0]],[1,0,0,[1,0,1],[1,0,0],[1,1,0],[1,1,1]],[-1,0,0,[0,0,0],[0,0,1],[0,1,1],[0,1,0]],[0,-1,0,[0,0,0],[1,0,0],[1,0,1],[0,0,1]]]
  for(const f of F){const [,,,a,b,cc,d]=f;for(const p of [a,b,cc,a,cc,d])c.push(...p)}
  cube=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,cube);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(c),gl.STATIC_DRAW)
  quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1]),gl.STATIC_DRAW)
  decalQuad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,decalQuad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW)
  instBuf=gl.createBuffer();decalBuf=gl.createBuffer();fb=null;zones=new Map()
 }
 init()
 canvas.addEventListener?.('webglcontextlost',e=>{e.preventDefault();lost=true})
 canvas.addEventListener?.('webglcontextrestored',()=>{lost=false;init()})
 function target(w,h){
  if(fb&&fb.w===w&&fb.h===h)return fb
  if(fb){gl.deleteFramebuffer(fb.f);gl.deleteTexture(fb.c);gl.deleteTexture(fb.d)}
  const f=gl.createFramebuffer(),c=gl.createTexture(),d=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,c);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  for(const t of [c,d]){gl.bindTexture(gl.TEXTURE_2D,t);if(t===d)gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,f)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,c,0)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0)
  return fb={f,c,d,w,h}
 }
 // Static data per zone, kept for the last four zones visited.
 function zoneData(mesh){
  let z=zones.get(mesh.key)
  if(z){zones.delete(mesh.key);zones.set(mesh.key,z);return z}
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,mesh.verts,gl.STATIC_DRAW)
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8UI,mesh.w,mesh.h,0,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,mesh.tiles)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  const fade=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,fade)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  z={buf,tex,fade,fadeRows:0,count:mesh.count,w:mesh.w,h:mesh.h}
  zones.set(mesh.key,z)
  while(zones.size>4){const [k,old]=zones.entries().next().value;gl.deleteBuffer(old.buf);gl.deleteTexture(old.tex);gl.deleteTexture(old.fade);zones.delete(k)}
  return z
 }
 function env(prog,f){
  const u=prog.u
  gl.uniformMatrix4fv(u.u_m,false,f.cam.matrix)
  if(u.u_sunDir)gl.uniform3fv(u.u_sunDir,f.env.sunDir)
  if(u.u_sun)gl.uniform3fv(u.u_sun,f.env.sun)
  if(u.u_amb)gl.uniform3fv(u.u_amb,f.env.amb)
  if(u.u_glow)gl.uniform1f(u.u_glow,f.env.glow)
  if(u.u_nl!=null){gl.uniform1i(u.u_nl,f.lights.length/8);if(f.lights.length){const lp=new Float32Array(LIGHTS*4),lc=new Float32Array(LIGHTS*4);for(let i=0;i<f.lights.length/8;i++){lp.set(f.lights.subarray(i*8,i*8+4),i*4);lc.set(f.lights.subarray(i*8+4,i*8+8),i*4)}gl.uniform4fv(u.u_lp,lp);gl.uniform4fv(u.u_lc,lc)}}
  if(u.u_time)gl.uniform1f(u.u_time,f.time)
  if(u.u_dark)gl.uniform1f(u.u_dark,f.env.dark)
  if(u.u_indoor)gl.uniform1f(u.u_indoor,f.indoor?1:0)
  if(u.u_snow)gl.uniform1f(u.u_snow,f.indoor?0:f.snow||0)
  if(u.u_size)gl.uniform2i(u.u_size,f.zone.w,f.zone.h)
  if(u.u_player)gl.uniform2f(u.u_player,f.player.x,f.player.z)
  if(u.u_fh)gl.uniform2fv(u.u_fh,f.cam.fh)
  if(u.u_closed)gl.uniform1ui(u.u_closed,f.closed>>>0)
  if(u.u_tiles){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,f.zone.tex);gl.uniform1i(u.u_tiles,0)}
  if(u.u_fade){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,f.zone.fade);gl.uniform1i(u.u_fade,1);gl.activeTexture(gl.TEXTURE0)}
 }
 function attrib(prog,name,size,stride,offset,divisor=0,type=gl.FLOAT){
  const loc=prog.a(name);if(loc<0)return
  gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,type,false,stride,offset);gl.vertexAttribDivisor(loc,divisor)
 }
 function reset(){for(let i=0;i<14;i++){gl.disableVertexAttribArray(i);gl.vertexAttribDivisor(i,0)}}
 // draw({mesh, cam, w, h, env, lights:Float32Array(8 per light), inst:{data,count}, decals:{data,count}, player, closed, time, indoor, clear,
//       fade: the zone's fader (alpha per group), ghosts: anything fading this frame})
 function draw(f){
  if(lost||gl.isContextLost())return false
  if(canvas.width!==f.w||canvas.height!==f.h){canvas.width=f.w;canvas.height=f.h}
  const t=target(f.w,f.h);f.zone=zoneData(f.mesh)
  // one byte of alpha per fade group, refreshed only when something changed
  const fd=f.fade
  if(fd&&(fd.dirty||f.zone.fadeRows!==fd.rows||f.zone.fader!==fd)){
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,f.zone.fade);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,fd.width,fd.rows,0,gl.RED,gl.UNSIGNED_BYTE,fd.alpha)
   gl.activeTexture(gl.TEXTURE0);f.zone.fadeRows=fd.rows;f.zone.fader=fd;fd.clean()
  }else if(!fd&&f.zone.fadeRows!==1){
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,f.zone.fade);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([255]))
   gl.activeTexture(gl.TEXTURE0);f.zone.fadeRows=1;f.zone.fader=null
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.viewport(0,0,f.w,f.h)
  gl.clearColor(...f.clear,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK)
  // ground
  reset();gl.useProgram(P.ground.p);env(P.ground,f)
  gl.bindBuffer(gl.ARRAY_BUFFER,quad);attrib(P.ground,'a_p',2,8,0)
  gl.disable(gl.CULL_FACE);gl.drawArrays(gl.TRIANGLES,0,6);gl.enable(gl.CULL_FACE)
  // decals
  if(f.decals.count){
   reset();gl.useProgram(P.decal.p);gl.uniformMatrix4fv(P.decal.u.u_m,false,f.cam.matrix)
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.disable(gl.CULL_FACE)
   gl.bindBuffer(gl.ARRAY_BUFFER,decalQuad);attrib(P.decal,'a_pos',2,8,0)
   gl.bindBuffer(gl.ARRAY_BUFFER,decalBuf);gl.bufferData(gl.ARRAY_BUFFER,f.decals.data.subarray(0,f.decals.count*8),gl.DYNAMIC_DRAW)
   attrib(P.decal,'a_d',4,32,0,1);attrib(P.decal,'a_col',4,32,16,1)
   gl.drawArraysInstanced(gl.TRIANGLES,0,6,f.decals.count)
   gl.disable(gl.BLEND);gl.depthMask(true);gl.enable(gl.CULL_FACE)
  }
  const statics=pass=>{
   reset();gl.useProgram(P.stat.p);env(P.stat,f);gl.uniform1f(P.stat.u.u_pass,pass)
   const S=LAYOUT.stride*4
   gl.bindBuffer(gl.ARRAY_BUFFER,f.zone.buf)
   attrib(P.stat,'a_pos',3,S,0);attrib(P.stat,'a_col',4,S,12);attrib(P.stat,'a_fp',4,S,28);attrib(P.stat,'a_meta',4,S,44);attrib(P.stat,'a_grp',1,S,60)
   if(f.mesh.chunks){
    for(const chunk of f.mesh.chunks)if(visibleChunk(f.cam,chunk))gl.drawArrays(gl.TRIANGLES,chunk.start,chunk.count)
   }else if(f.zone.count)gl.drawArrays(gl.TRIANGLES,0,f.zone.count)
  }
  const instances=pass=>{
   if(!f.inst.count)return
   reset();gl.useProgram(P.inst.p);env(P.inst,f);gl.uniform1f(P.inst.u.u_pass,pass)
   gl.bindBuffer(gl.ARRAY_BUFFER,cube);attrib(P.inst,'a_pos',3,12,0)
   gl.bindBuffer(gl.ARRAY_BUFFER,instBuf)
   if(pass===0)gl.bufferData(gl.ARRAY_BUFFER,f.inst.data.subarray(0,f.inst.count*INST),gl.DYNAMIC_DRAW)
   for(let i=0;i<4;i++)attrib(P.inst,'a_m'+i,4,INST*4,i*16,1)
   attrib(P.inst,'a_col',4,INST*4,64,1);attrib(P.inst,'a_al',2,INST*4,80,1)
   gl.drawArraysInstanced(gl.TRIANGLES,0,36,f.inst.count)
  }
  statics(0);instances(0)
  // ghosts: blended over the solid scene, depth tested but not written
  if(f.ghosts){
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)
   statics(1);instances(1)
   gl.disable(gl.BLEND);gl.depthMask(true)
  }
  // post into the canvas
  reset();gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,f.w,f.h);gl.disable(gl.DEPTH_TEST)
  gl.useProgram(P.post.p)
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t.c);gl.uniform1i(P.post.u.u_color,0)
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,t.d);gl.uniform1i(P.post.u.u_depth,1)
  gl.uniform2f(P.post.u.u_px,1/f.w,1/f.h);gl.uniform1f(P.post.u.u_thr,f.outline);gl.uniform1f(P.post.u.u_vig,f.env.vig);gl.uniform3fv(P.post.u.u_ink,[.06,.08,.14])
  gl.drawArrays(gl.TRIANGLES,0,3)
  gl.activeTexture(gl.TEXTURE0)
  return true
 }
 // read back one pixel of the last frame (tests probe that the player is visible)
 const read=(x,y)=>{const px=new Uint8Array(4);gl.readPixels(x,canvas.height-1-y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return [...px]}
 return {gl,draw,read,lost:()=>lost}
}
