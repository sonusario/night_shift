// 2D pixel portraits for dialogs, the phone and the journal (the world itself is
// 3D: client/gl/). Art units are 16 per tile, baked 2× with Scale2x.
const ink='#101729',snow='#f8f0ce',mint='#66f6ca',gold='#ffd170',red='#fa776f',sky='#76cbff'
const cast={
 dana:['#83462f','#211f2e','#456292'],nurse:['#a96844','#493136','#7dd0e7'],teller:['#e1a271','#7d442e','#9860ae'],
 player:['#bd734a','#27233a','#27bfa9'],priya:['#a35640','#301e39','#db5b48'],walt:['#dfa278','#9fadb3','#ca8b33'],
 rosa:['#c97952','#4d2634','#55c8be'],femi:['#824536','#19182a','#618acb'],hank:['#df9967','#995235','#f39736'],
 mei:['#e4a077','#2b233c','#c771c8'],gloria:['#915340','#b2acb0','#8b80e0'],proctor:['#efb27a','#884c32','#7298aa']
}
// Ordered (Bayer 4×4) dithering: a pattern that blends two colours without alpha
// mush. One dot is half an art pixel (one "fine" pixel), and the scene only uses
// tile sizes where a fine pixel is a whole number of device pixels, so dots never
// beat against the screen grid (that beat was the full-screen moiré).
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],patterns=new Map()
function dither(c,color,level){
 if(typeof document==='undefined'||!c.createPattern)return null
 const key=color+'|'+level;if(patterns.has(key))return patterns.get(key)
 const cv=document.createElement('canvas');cv.width=cv.height=4;const x=cv.getContext('2d');x.fillStyle=color
 for(let i=0;i<16;i++)if(BAYER[i]<level)x.fillRect(i%4,i>>2,1,1)
 const p=c.createPattern(cv,'repeat');p.setTransform?.(new DOMMatrix().scale(.5));patterns.set(key,p);return p
}
// While a sprite is being baked, dithers, glows and text are recorded instead of
// drawn: dithers go on after the 2× upscale (so they stay fine), glows and text
// are drawn live over the cached image.
let rec=null
const D0=(...a)=>dfill(...a)
export function dfill(c,x,y,w,h,color,level){
 if(rec&&c===rec.ctx){rec.ops.push({m:c.getTransform(),x,y,w,h,color,level,under:bare(c,x,y,w,h)});return}
 const p=dither(c,color,level);c.fillStyle=p||color+Math.min(255,Math.round(level/16*255)).toString(16).padStart(2,'0');c.fillRect(x,y,w,h)
}
// Nothing drawn under this area yet? Then the dither is a shadow and goes behind.
function bare(c,x,y,w,h){
 const m=c.getTransform(),a=m.transformPoint({x,y}),b=m.transformPoint({x:x+w,y:y+h})
 const l=Math.max(0,Math.floor(Math.min(a.x,b.x))),t=Math.max(0,Math.floor(Math.min(a.y,b.y)))
 const r=Math.min(c.canvas.width,Math.ceil(Math.max(a.x,b.x))),d=Math.min(c.canvas.height,Math.ceil(Math.max(a.y,b.y)))
 if(r<=l||d<=t)return true
 const px=c.getImageData(l,t,r-l,d-t).data
 for(let i=3;i<px.length;i+=4)if(px[i])return false
 return true
}
// Scale2x (EPX): doubles the pixel count and rounds stair-step diagonals, so
// every sprite gains the same 2× density as the fine dithers.
function scale2x(src,dst,w,h){
 const W=w*2
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const P=src[y*w+x],A=y?src[(y-1)*w+x]:P,D=y<h-1?src[(y+1)*w+x]:P,C=x?src[y*w+x-1]:P,B=x<w-1?src[y*w+x+1]:P
  const o=y*2*W+x*2
  dst[o]=C===A&&C!==D&&A!==B?A:P
  dst[o+1]=A===B&&A!==C&&B!==D?B:P
  dst[o+W]=D===C&&D!==B&&C!==A?C:P
  dst[o+W+1]=B===D&&B!==A&&D!==C?D:P
 }
}
// Bound retained RGBA pixels as well as canvas count. An arena bitmap costs
// much more than a portrait. Keep recently drawn sprites resident during travel.
export function spriteCache(limit=16*1024*1024){
 const entries=new Map()
 let bytes=0
 function drop(key){
  const {img}=entries.get(key)
  bytes-=img.width*img.height*4
  entries.delete(key)
  img.width=img.height=0
 }
 return {
  get bytes(){return bytes},
  get(key){
   const sprite=entries.get(key)
   if(sprite){entries.delete(key);entries.set(key,sprite)}
   return sprite
  },
  set(key,sprite){
   const size=sprite.img.width*sprite.img.height*4
   if(entries.has(key))drop(key)
   if(size>limit)return
   while(bytes+size>limit||entries.size>=900)drop(entries.keys().next().value)
   entries.set(key,sprite);bytes+=size
  }
 }
}
const sprites=spriteCache()
// Draws `draw` (art units, origin at 0,0) from a cache baked at 2× density.
// Returns the live glows/text to draw on top. Without a DOM it draws directly.
// rot (radians) turns the art about (px,py) RotSprite-style: upscale 8× with
// Scale2x, then sample nearest, so turned pixels stay crisp.
function sprite(c,key,bx,by,bw,bh,draw,rot=0,px=0,py=0){
 if(typeof document==='undefined'||!c.drawImage||!c.getTransform){draw(c);return []}
 let s=sprites.get(key)
 if(!s){
  const lo=document.createElement('canvas');lo.width=bw;lo.height=bh
  const x=lo.getContext('2d',{willReadFrequently:true});x.translate(-bx,-by)
  const prev=rec;rec={ctx:x,ops:[],live:[]};let r
  try{draw(x)}finally{r=rec;rec=prev}
  const hi=document.createElement('canvas')
  let src=new Uint32Array(x.getImageData(0,0,bw,bh).data.buffer),w=bw,ht=bh
  for(let i=0;i<(rot?3:1);i++){const d=new Uint32Array(w*ht*4);scale2x(src,d,w,ht);src=d;w*=2;ht*=2}
  let place=[bx,by,bw,bh]
  if(rot){
   // sample the 8× art into a 2× square around the pivot
   const side=Math.ceil(Math.hypot(bw,bh)),S=side*2,out=new Uint32Array(S*S),cs=Math.cos(rot),sn=Math.sin(rot)
   const cx=(px-bx)*8,cy=(py-by)*8
   for(let oy=0;oy<S;oy++)for(let ox=0;ox<S;ox++){
    const u=(ox+.5-S/2)*4,l=(oy+.5-S/2)*4,sx=Math.floor(cx+u*cs+l*sn),sy=Math.floor(cy-u*sn+l*cs)
    if(sx>=0&&sy>=0&&sx<w&&sy<ht)out[oy*S+ox]=src[sy*w+sx]
   }
   src=out;w=ht=S;place=[px-side/2,py-side/2,side,side]
  }
  hi.width=w;hi.height=ht;const h=hi.getContext('2d'),dst=h.createImageData(w,ht);new Uint32Array(dst.data.buffer).set(src);h.putImageData(dst,0,0)
  if(!rot)for(const o of r.ops){
   h.setTransform(new DOMMatrix().scale(2).multiply(o.m));h.globalCompositeOperation=o.under?'destination-over':'source-atop'
   dfill(h,o.x,o.y,o.w,o.h,o.color,o.level)
  }
  const back=rot?new DOMMatrix().translate(px,py).rotate(rot*180/Math.PI).translate(-px,-py).translate(bx,by):new DOMMatrix().translate(bx,by)
  s={img:hi,place,live:r.live.map(l=>({...l,m:back.multiply(l.m)}))}
  sprites.set(key,s)
 }
 const smooth=c.imageSmoothingEnabled;c.imageSmoothingEnabled=false
 c.drawImage(s.img,...s.place);c.imageSmoothingEnabled=smooth
 return s.live
}
// Seasonal decoration follows the real calendar: holiday lights and snow in
// December to early January, pumpkins late October, blossom in spring.
export function seasonOf(d=new Date()){
 const m=d.getMonth()+1,day=d.getDate()
 return m===12||(m===1&&day<=6)?'winter':m===10&&day>=15?'halloween':m>=3&&m<=5?'spring':null
}
export function portrait(c,id,x,y,k,dir=2,walk=0,role=''){
 c.save();c.translate(x,y);c.scale(k,k)
 sprite(c,'p|'+id+'|'+dir+'|'+walk+'|'+role,-9,-24,18,26,cc=>person(cc,id,dir,walk,role))
 c.restore()
}
// Per-direction sprite slots. Every oriented kind has eight slots, one per facing
// (0 east, then clockwise: 2 south, 4 west, 6 north). An empty slot uses the
// generated drawing for that direction; fill one to give that direction its own
// art, e.g. ORIENT.bike[3]=(c,o)=>{...}. Slots draw in local art units (16 per tile)
// with the same origin as the generated art, and are baked into the 2× cache.
export const ORIENT={person:Array(8).fill(null),bike:Array(8).fill(null),car:Array(8).fill(null),bus:Array(8).fill(null)}
// Facing is one of eight directions: 0 east, then clockwise (2 south, 4 west, 6 north).
// Five views are drawn (front, front three-quarter, profile, back three-quarter,
// back) and the west-leaning ones are mirrors of the east-leaning ones.
const VIEW=['side','fdiag','front','fdiag','side','bdiag','back','bdiag']
function person(c,id,dir,walk,role){
 const [skin,hair,coat]=typeof id==='string'&&id.startsWith('p:')?id.slice(2).split(','):cast[id]||cast.player
 const f=((dir%8)+8)%8,view=VIEW[f],back=view==='back'||view==='bdiag'
 if(ORIENT.person[f])return ORIENT.person[f](c,{id,walk,role,skin,hair,coat})
 c.save()
 const r=(x,y,w,h,a)=>{c.fillStyle=a;c.fillRect(x,y,w,h)}
 r(-6,-2,12,2,'#0b13287a')
 if(f>2&&f<6)c.scale(-1,1)
 if(view==='side'){
  // profile: legs in stride, one arm swinging
  for(const side of [-1,1]){
   const j=side<0?-3:0,b=walk===side?-2:0,o=walk?side*walk:0
   r(j+o,-6,3,6+b,ink);r(j+o,-2+b,3,1,'#516389')
  }
 }else for(const side of [-1,1]){
  const j=side<0?-4:1,b=walk===side?-2:0
  r(j,-6,3,6+b,ink);r(j,-2+b,3,1,'#516389')
 }
 c.translate(0,walk?-1:0)
 if(view==='side'){
  r(-4,-12,9,8,ink);r(-3,-11,7,6,coat);r(-2,-6,5,1,'#15283e70')
  r(walk-1,-10,1,4,'#0b132866');r(walk,-10,2,4,coat);r(walk,-7,2,2,skin)
 }else{
  r(-5,-12,10,8,ink);r(-4,-11,8,6,coat);r(-3,-6,6,1,'#15283e70')
  if(!back){const o=view==='fdiag'?1:0;r(-1+o,-10,2,3,snow);r(1+o,-9,2,2,gold)}
  for(const i of view==='fdiag'||view==='bdiag'?[-5,4]:[-6,4]){r(i,-10,2,4,coat);r(i,-7,2,2,skin)}
 }
 r(-5,-19,10,8,ink);r(-4,-20,8,10,ink);r(-4,-18,8,7,skin)
 r(-4,-19,8,3,hair)
 if(view==='back')r(-4,-17,8,6,hair),r(-5,-18,2,5,hair),r(3,-18,2,4,hair)
 else if(view==='bdiag'){r(-5,-18,9,7,hair);r(3,-16,1,3,skin);r(4,-15,1,2,ink)}
 else if(view==='side'){
  r(-5,-18,5,6,hair);r(-1,-17,1,2,skin);r(-1,-18,2,1,hair)
  r(2,-15,1,2,ink);r(5,-15,1,2,ink);r(4,-15,1,2,skin);r(2,-12,2,1,'#823c39')
 }else{
  const o=view==='fdiag'?1:0
  r(-5,-18,2+o,5,hair);r(3+o,-18,2-o,4,hair)
  for(const i of [-2,1])r(i+o,-15,1,2,ink)
  r(-1+o,-12,2,1,'#823c39')
 }
 r(-3,-19,5,1,'#ffffff30')
 const dirOld=back?2:view==='front'?0:1
 if(['priya','mei','rosa'].includes(id)){r(-5,-15,2,6,hair);r(3,-15,2,5,hair);r(3,-20,3,4,hair)}
 if(id==='walt'||id==='hank'){r(-5,-19,10,3,gold);r(-3,-21,6,3,gold);r(-6,-17,12,1,'#e58837')}
 if(id==='dana'){r(-6,-20,11,3,'#304775');r(-4,-18,10,1,ink);r(-1,-20,2,2,gold);r(-4,-9,2,2,gold)}
 if(id==='nurse'){r(-4,-20,8,3,snow);r(-1,-21,1,3,red);r(-2,-20,3,1,red)}
 if(id==='teller'){r(-3,-11,6,2,snow);r(0,-10,1,4,ink)}
 if(/loader|forklift|stocker/.test(role)){
  r(-5,-20,10,3,gold);r(-6,-18,12,1,ink);r(-4,-11,8,6,'#eb8037')
  for(const i of [-3,2])r(i,-11,1,6,snow)
  r(-4,-8,8,1,gold)
 }else if(/officer|sergeant/.test(role)||id==='detective'){
  r(-5,-21,10,3,'#244679');r(-5,-18,10,1,ink);r(-1,-20,2,2,gold)
  r(-4,-11,8,6,'#294575');r(-3,-10,2,2,gold);r(-4,-6,8,1,ink)
 }else if(/barista|cashier|attendant/.test(role)){
  r(-3,-10,6,6,'#26564d');r(-2,-7,4,2,mint);r(-5,-19,10,1,red);r(-1,-18,7,1,red)
 }else if(/librarian|analyst|accountant|student/i.test(role)&&dirOld!==2){
  if(view==='side'){r(-1,-16,6,1,ink);r(1,-15,4,2,ink);r(2,-15,2,1,sky)}
  else{r(-4,-16,8,1,ink);for(const i of [-4,0]){r(i,-15,4,2,ink);r(i+1,-15,2,1,sky)}}
 }else if(/salesperson|manager|clerk|teller/i.test(role)){
  r(-3,-11,6,2,snow);r(-1,-10,2,5,red)
 }
 if(id==='player'){r(-5,-17,1,4,mint);r(4,-17,1,4,mint);r(-4,-20,8,1,mint);if(dirOld===2)r(-3,-11,6,5,'#374967')}
 if(id==='gloria'||id==='proctor')r(-4,-15,8,1,'#d4f4ff')
 c.restore()
}
