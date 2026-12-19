// Pixel art in local 16-unit tiles, with the origin at the top left of the footprint.
const ink='#101729',snow='#f8f0ce',mint='#66f6ca',gold='#ffd170',red='#fa776f',sky='#76cbff'
const paint={
 home:['FLATS','#a9524d',gold],lantern:['LANTERN','#24547a',mint],harbor:['+ CLINIC','#38838b',snow],
 copperline:['CREDIT','#805045',gold],brightwater:['WATER','#2a6086',sky],paperkite:['KITE','#794a85','#ffc5e4'],
 ridgeway:['RECORDS','#76574b',snow],testing:['EXAMS','#455d91',sky]
}
const cast={
 dana:['#83462f','#211f2e','#456292'],nurse:['#a96844','#493136','#7dd0e7'],teller:['#e1a271','#7d442e','#9860ae'],
 player:['#bd734a','#27233a','#27bfa9'],priya:['#a35640','#301e39','#db5b48'],walt:['#dfa278','#9fadb3','#ca8b33'],
 rosa:['#c97952','#4d2634','#55c8be'],femi:['#824536','#19182a','#618acb'],hank:['#df9967','#995235','#f39736'],
 mei:['#e4a077','#2b233c','#c771c8'],gloria:['#915340','#b2acb0','#8b80e0'],proctor:['#efb27a','#884c32','#7298aa']
}
// Ordered (Bayer 4×4) dithering: a pattern of art pixels that blends two colours
// without alpha mush. Patterns follow the current transform, so inside a tile they
// are one art pixel per dot. Falls back to translucent fills where patterns don't exist.
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],patterns=new Map()
function dither(c,color,level){
 if(typeof document==='undefined'||!c.createPattern)return null
 const key=color+'|'+level;if(patterns.has(key))return patterns.get(key)
 const cv=document.createElement('canvas');cv.width=cv.height=4;const x=cv.getContext('2d');x.fillStyle=color
 for(let i=0;i<16;i++)if(BAYER[i]<level)x.fillRect(i%4,i>>2,1,1)
 const p=c.createPattern(cv,'repeat');patterns.set(key,p);return p
}
export function dfill(c,x,y,w,h,color,level){
 const p=dither(c,color,level);c.fillStyle=p||color+Math.min(255,Math.round(level/16*255)).toString(16).padStart(2,'0');c.fillRect(x,y,w,h)
}
// Seasonal decoration follows the real calendar: holiday lights and snow in
// December to early January, pumpkins late October, blossom in spring.
export function seasonOf(d=new Date()){
 const m=d.getMonth()+1,day=d.getDate()
 return m===12||(m===1&&day<=6)?'winter':m===10&&day>=15?'halloween':m>=3&&m<=5?'spring':null
}
const CARS=['#ee785f','#4f8fc0','#e8d070','#6fb58a','#c9cdd6','#8b5fb0']
export function portrait(c,id,x,y,k,dir=0,walk=0,role=''){
 const [skin,hair,coat]=typeof id==='string'&&id.startsWith('p:')?id.slice(2).split(','):cast[id]||cast.player
 c.save();c.translate(x,y);c.scale(k,k)
 const r=(x,y,w,h,a)=>{c.fillStyle=a;c.fillRect(x,y,w,h)}
 r(-6,-2,12,2,'#0b13287a')
 for(const side of [-1,1]){
  const j=side<0?-4:1,b=walk===side?-2:0
  r(j,-6,3,6+b,ink);r(j,-2+b,3,1,'#516389')
 }
 c.translate(0,walk?-1:0)
 r(-5,-12,10,8,ink);r(-4,-11,8,6,coat);r(-3,-6,6,1,'#15283e70')
 r(-1,-10,2,3,snow);r(1,-9,2,2,gold)
 for(const i of [-6,4]){r(i,-10,2,4,coat);r(i,-7,2,2,skin)}
 r(-5,-19,10,8,ink);r(-4,-20,8,10,ink);r(-4,-18,8,7,skin)
 r(-4,-19,8,3,hair);r(-5,-18,2,5,hair);r(3,-18,2,4,hair)
 r(-3,-19,5,1,'#ffffff30')
 if(dir===2)r(-4,-17,8,6,hair)
 else{
  for(const i of [-2,1])r(i+dir,-15,1,2,ink)
  r(-1+dir,-12,2,1,'#823c39')
 }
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
 }else if(/librarian|analyst|accountant|student/i.test(role)&&dir!==2){
  r(-4,-16,8,1,ink)
  for(const i of [-4,0]){r(i,-15,4,2,ink);r(i+1,-15,2,1,sky)}
 }else if(/salesperson|manager|clerk|teller/i.test(role)){
  r(-3,-11,6,2,snow);r(-1,-10,2,5,red)
 }
 if(id==='player'){r(-5,-17,1,4,mint);r(4,-17,1,4,mint);r(-4,-20,8,1,mint);if(dir===2)r(-3,-11,6,5,'#374967')}
 if(id==='gloria'||id==='proctor')r(-4,-15,8,1,'#d4f4ff')
 c.restore()
}
export function scene(c,v,W,H,t,moving,dir,target){
 const z=v.zone,p=v.player.pos,out=z.outdoor,cols=z.map[0].length,rows=z.map.length,season=v.season||null
 // outdoors zooms out: the city is big and you want to see the next street
 const tile=out?Math.max(22,Math.min(36,Math.round(Math.min(W/16,H/12)))):Math.max(26,Math.min(68,Math.round(Math.min(W/10,H/8,W>800?H/12:60))))
 const k=tile/16,view=H-114
 function camera(size,n,at){return Math.round(size>=n*tile?(size-n*tile)/2:Math.max(size-n*tile,Math.min(0,size/2-at*tile)))}
 const ox=camera(W,cols,p.x),oy=56+camera(view,rows,p.y)
 const dark=v.clock%1440>=1140||v.clock%1440<390
 const interiors={house:['#7a5a48',gold],school:['#6a5a3a',snow],gym:['#4a3a4f',gold],community:['#3f5f55',snow],arena:['#2f3f63',gold],flats:['#835867',gold],cafe:['#854639',gold],library:['#604477',snow],dealer:['#476581',red],grocery:['#38614f',mint],netcafe:['#2b3960',mint],police:['#213e6b',sky],office:['#324b66',sky],warehouse:['#615849',gold]}
 const [,wall,accent]=interiors[z.kind]?['',...interiors[z.kind]]:paint[z.id]||paint[z.id.split('-')[0]]||['CITY','#384770',mint]
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 const box=(x,y,w,h,col)=>{rect(x,y,w,h,ink);rect(x+1,y+1,w-2,h-2,col);rect(x+1,y+1,w-2,1,'#ffffff35')}
 function local(x,y,fn,width=10,height=9){
  const u=ox+x*tile,l=oy+y*tile
  if(u>W+tile||l>H+tile||u< -width*tile||l< -height*tile)return
  c.save();c.translate(Math.round(u),Math.round(l));c.scale(k,k);fn();c.restore()
 }
 const glow=(x,y,r,color)=>{
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent')
  rect(x-r,y-r,r*2,r*2,g)
 }
 // Collision marks furniture and masonry alike. Draw floor under furniture.
 const bases=new Set(z.props.map(o=>o.y*cols+o.x)),grounds=new Map(z.props.filter(o=>o.ground).map(o=>[o.y*cols+o.x,o.ground]))
 const masonry=(x,y)=>z.map[y]?.[x]==='#'&&!bases.has(y*cols+x)
 function partition(x,y){
  const above=masonry(x,y-1),below=masonry(x,y+1)
  rect(0,0,16.1,16.1,'#111c30')
  if(!above)rect(0,0,16,2,'#91a3b8')
  if(!below){
   rect(0,6,16.1,8,wall);rect(0,6,16.1,1,'#ffffff4a');rect(0,12,16.1,2,'#11192b66')
  }
  if(!masonry(x-1,y))rect(0,0,2,16,'#405575')
  if(!masonry(x+1,y))rect(14,0,2,16,ink)
  if(above&&below){
   rect(0,5,16,2,'#31425b');rect(0,9,16,1,'#475972')
   if(x%4===1){box(3,3,10,10,'#2f405b');for(let j=5;j<=10;j+=2)rect(5,j,6,1,ink)}
  }
 }
 function passage(x,y,a){
  const gate=z.locks?.find(l=>l.x===x&&l.y===y),open=!gate||v.access(gate.need)
  const color=open?mint:red
  rect(0,0,16.1,16.1,'#34435d')
  if(a==='S'||a==='U'){
   // steps, lighter toward the top for up, and a chevron that says which way
   const up=a==='U'||z.id==='lantern'
   for(let j=0;j<5;j++){rect(1,1+j*3,14,2,up?['#c6d6ea','#b2c4dc','#9fb3cd','#8ca2be','#7b91ae'][j]:['#7b91ae','#8ca2be','#9fb3cd','#b2c4dc','#c6d6ea'][j]);rect(1,3+j*3,14,1,ink)}
   rect(0,0,1,16,ink);rect(15,0,1,16,ink)
   box(2,2,12,12,ink)
   rect(7,5,2,7,gold)
   for(let i=0;i<4;i++)for(const x of [7-i,7+i])rect(x,up?3+i:11-i,2,2,gold)
   for(const x of [0,15])rect(x,1,1,14,up?mint:gold)
  }else{
   for(const i of [0,13]){rect(i,0,3,16,ink);rect(i+1,1,1,13,'#8fa5c4')}
   if(!open){
    box(2,0,12,16,'#623445');rect(3,2,10,2,red)
    box(6,5,5,6,snow);rect(7,6,3,3,ink);rect(5,8,7,5,gold);rect(8,9,1,3,ink)
   }else if(a==='H'){
    box(4,3,8,7,'#3a2a30');rect(5,6,6,4,gold);for(let i=0;i<3;i++)rect(5+i,5-i,6-2*i,1,gold);rect(7,8,2,2,ink)
   }else if(a!=='d'){
    const up=a==='E'&&!out
    for(let j=0;j<3;j++)rect(4+j,up?8-2*j:5+2*j,8-2*j,2,color)
   }
  }
  if(gate){box(12,3,4,9,ink);rect(13,4,2,4,color);glow(14,5,6,color+'50')}
 }
 function tileArt(x,y,a){
  if(bases.has(y*cols+x))a=grounds.get(y*cols+x)||(out?',':'.')
  if('ESLdUH'.includes(a)||(!out&&a==='D'))return passage(x,y,a)
  const n=(x*39+y*17+x*y)%11
  if(out){
   if(a==='w'){
    rect(0,0,16.1,16.1,'#25577b');rect((n+Math.floor(t*2))%10,4+n%8,6,1,'#4794ae')
    if(z.map[y][x-1]!=='w'&&z.map[y][x-1]!=='_')rect(0,0,2,16,'#142d4a')
    if(z.map[y][x+1]!=='w'&&z.map[y][x+1]!=='_')rect(14,0,2,16,'#142d4a')
   }else if(a==='_'){
    const edge=z.map[y-1]?.[x]==='w'?0:z.map[y+1]?.[x]==='w'?14:-1
    rect(0,0,16.1,16.1,'#6b5a4c');for(let i=0;i<16;i+=4)rect(i,0,1,16,'#5a4a3f')
    if(edge>=0)rect(0,edge,16,2,'#c9b48f')
   }else if(a==='='){
    rect(0,0,16.1,16.1,'#374361')
    const h=z.map[y-1]?.[x]==='='&&z.map[y+1]?.[x]==='=',v=z.map[y]?.[x-1]==='='&&z.map[y]?.[x+1]==='='
    if(v&&!h&&z.map[y-1]?.[x]!=='='&&x%2)rect(2,15,12,1,gold)
    else if(h&&!v&&z.map[y]?.[x-1]!=='='&&y%2)rect(15,2,1,12,gold)
   }else if(a==='+'){
    rect(0,0,16.1,16.1,'#72809a');rect(0,0,15,15,'#8696a7');rect(1,1,14,1,'#98a9b7')
   }else if(a===':'){
    rect(0,0,16.1,16.1,'#3e475f');rect(n,7,2,1,'#48526b')
    if(x%2===0&&z.map[y-1]?.[x]===':'&&z.map[y+1]?.[x]===':')rect(0,3,1,10,'#c9d2df')
   }else if(a==='v'){
    rect(0,0,16.1,16.1,'#8d909a');rect(0,0,16,1,'#a3a6ae');rect(0,8,16,1,'#7b7e88')
   }else if(a==='.'){
    rect(0,0,16.1,16.1,'#6f8a5a');rect(n,6,3,1,'#8aa86a');if(n===4)rect(9,10,2,2,season==='spring'?'#f5a3c7':'#e7c36a')
   }else{
    rect(0,0,16.1,16.1,a==='#'?'#1d4148':'#397069')
    rect(n,4,2,2,'#569174');rect(n+3,3,1,2,'#569174');if(n===2)rect(8,9,2,2,season==='spring'?'#f5a3c7':gold)
   }
   // soft dithered edges where grass meets a hard surface; snow in winter
   if(a===','||a==='.'){
    const hard=c2=>'+=v:_'.includes(c2||'#')
    if(hard(z.map[y-1]?.[x]))dfill(c,0,0,16,3,'#8696a7',6)
    if(hard(z.map[y+1]?.[x]))dfill(c,0,13,16,3,'#8696a7',6)
    if(hard(z.map[y]?.[x-1]))dfill(c,0,0,3,16,'#8696a7',6)
    if(hard(z.map[y]?.[x+1]))dfill(c,13,0,3,16,'#8696a7',6)
    if(season==='winter'){dfill(c,0,0,16,16,'#eef4ff',9);if(n%3===0)rect(n,n%5+4,2,1,'#ffffff')}
   }else if(a==='w'){
    for(const [dx,dy,rx,ry,rw,rh] of [[0,-1,0,0,16,3],[0,1,0,13,16,3]])if('w_'.indexOf(z.map[y+dy]?.[x+dx]??'w')<0)dfill(c,rx,ry,rw,rh,'#9fd3e0',5)
   }
   return
  }
  if(!y){
   rect(0,0,16.1,16.1,wall);rect(0,14,16,2,ink)
   if(x%3===1){
    box(0,1,16,12,dark?'#233760':'#709bc7')
    for(let i=1;i<14;i+=3){rect(i,6+i%4,3,5-i%4,'#354b73');rect(i+1,9,1,1,gold)}
    rect(7,1,1,10,ink);rect(0,12,16,1,accent)
   }else if(x%3===2){rect(3,4,10,1,accent);glow(8,4,12,accent+'3b')}
  }else if(a==='#')partition(x,y)
  else if(a===','){
   // a sports court: boards with painted lines
   rect(0,0,16.1,16.1,'#b9844f');for(let j=0;j<16;j+=4)rect(0,j,16,1,'#a57340')
   if(z.map[y-1]?.[x]!==',')rect(0,0,16,1,snow);if(z.map[y+1]?.[x]!==',')rect(0,15,16,1,snow)
   if(z.map[y][x-1]!==',')rect(0,0,1,16,snow);if(z.map[y][x+1]!==',')rect(15,0,1,16,snow)
   if(x===Math.floor(cols/2))rect(7,0,2,16,snow)
  }
  else{
   const wood=['flats','library','cafe','house','community'].includes(z.kind)||z.id==='home'||z.id==='ridgeway'
   rect(0,0,16.1,16.1,wood?'#6c4546':'#3b4864')
   if(wood)for(let j=0;j<16;j+=4){rect(0,j,16,3,n%2?'#a06b52':'#99604e');rect((j+n)%16,j,1,3,'#774343')}
   else{rect(0,0,15,15,n%2?'#52617a':'#4e5c75');rect(1,1,14,1,'#ffffff12')}
   if(y===1)rect(0,0,16,5,'#10162f44')
  }
 }
 function building(b){
  const [title,color,light]=b.paint||paint[b.id]||['','#4a5670',snow]
  dfill(c,-4,4,120,98,'#071328',6);box(0,-4,112,100,color)
  dfill(c,2,-2,108,8,'#ffffff',3)
  box(2,-4,108,27,'#303d5a');rect(5,0,102,2,light)
  for(const j of [6,70,85]){box(j,6,13,10,'#647797');rect(j+2,9,9,2,ink)}
  for(const a of [5,27,67,89]){
   box(a,28,18,18,'#2e5078');box(a,68,18,22,dark?'#e7ac67':'#4c9cb1')
   rect(a+8,29,2,16,ink);rect(a+8,69,2,20,ink);rect(a+2,31,5,1,sky)
  }
  // Silhouettes and street-level shop fronts stay inside the collision footprint.
  if(b.kind==='flats'){
   for(const x of [4,66]){
    box(x,39,42,8,'#364160')
    for(let i=2;i<42;i+=5)rect(x+i,40,1,6,'#a9b1bc')
    box(x+7,36,11,5,'#b65c49');rect(x+9,33,6,4,'#66ba86')
   }
  }else if(b.kind==='warehouse'){
   for(let i=3;i<110;i+=7)rect(i,24,2,24,'#443e38')
   for(const x of [4,68]){
    box(x,66,40,28,'#566078')
    for(let y=69;y<93;y+=4)rect(x+1,y,38,1,ink)
    for(let i=2;i<40;i+=8)rect(x+i,67,4,2,gold)
   }
  }else if(b.kind==='library'){
   for(const x of [4,32,73,99]){rect(x,68,8,26,snow);rect(x-2,68,12,3,gold);rect(x-2,90,12,4,gold)}
   for(let j=0;j<6;j++)rect(8+j*8,44-j*3,96-j*16,3,snow)
  }else if(b.kind==='police'){
   box(35,7,42,9,ink);rect(37,9,18,5,red);rect(57,9,18,5,sky)
   rect(48,27,16,12,gold);rect(51,39,10,3,gold);rect(54,42,4,2,gold);rect(51,30,10,5,color)
  }else if(b.kind==='office'||b.kind==='netcafe'){
   for(let x=4;x<108;x+=13){box(x,25,13,22,dark?'#224264':'#4187a2');rect(x+2,27,2,17,sky)}
   if(b.kind==='netcafe')for(const x of [7,70]){
    box(x,70,33,19,ink);rect(x+4,74,6,2,mint);rect(x+8,77,5,2,mint);rect(x+4,80,6,2,mint);rect(x+14,81,9,2,mint)
   }
  }else if(b.kind==='dealer'){
   for(const x of [3,68]){
    box(x,67,41,26,'#5993ac');rect(x+3,69,35,3,sky)
    c.save();c.translate(x+12,77);prop('car');c.restore()
   }
  }else if(b.kind==='school'){
   // Brick clock tower, lit panes, pencil-yellow entry columns.
   box(38,-9,36,56,'#9a5141')
   for(let i=0;i<8;i++)rect(33+3*i,-9-i*2,46-6*i,2,i%2?'#374664':'#48577a')
   box(41,-3,30,3,snow);box(46,4,20,20,ink);rect(48,6,16,16,snow)
   rect(55,8,2,7,ink);rect(55,13,6,2,ink)
   for(const x of [44,53,62])box(x,29,6,15,dark?gold:sky)
   for(const x of [6,36,69,101]){box(x,67,6,27,'#edba6d');rect(x-2,90,10,4,snow)}
  }else if(b.kind==='gym'){
   box(26,24,60,23,'#20253d');rect(36,34,40,3,snow)
   for(const x of [33,73]){box(x,28,7,15,red);rect(x+2,30,1,10,'#ffcda2')}
   for(const x of [5,70]){
    box(x,68,37,24,'#27213e')
    for(let i=0;i<4;i++)rect(x+4+i*8,86-i*4,5,4+i*4,i===3?red:gold)
   }
  }else if(b.kind==='community'){
   rect(92,-21,2,24,snow);rect(94,-21,16,10,mint);rect(94,-17,16,2,snow)
   for(const x of [6,72]){
    box(x,68,34,23,'#a66e45')
    for(let i=0;i<3;i++){rect(x+3+i*10,71+i%2*3,8,13,[snow,gold,mint][i]);rect(x+5+i*10,76+i%2*3,4,1,ink)}
   }
   for(const [x,y,col] of [[42,31,gold],[62,31,sky],[52,26,mint]]){
    box(x,y,8,8,col);rect(x-1,y+8,10,6,col)
   }
  }else if(b.kind==='arena'){
   // Open bowl with tiered seats, marked pitch and a bank of floodlights.
   box(1,-3,110,51,'#364667')
   for(let i=0;i<4;i++){
    const x=6+i*5,l=i*3
    box(x,l,112-2*x,46-2*l,i%2?'#677ea6':'#4c648b')
    for(let u=x+3;u<107-x;u+=6)for(const h of [l+1,43-l])rect(u,h,3,1,u%4?gold:red)
   }
   box(30,11,52,24,'#247661')
   for(const x of [32,55,79])rect(x,13,1,20,snow)
   for(const l of [13,32])rect(32,l,48,1,snow)
   for(const x of [8,104]){
    rect(x-1,-12,2,26,ink);box(x-7,-16,14,9,'#667792')
    for(const u of [-5,-1,3])for(const h of [-14,-11])rect(x+u,h,3,2,snow)
    if(dark)glow(x,-11,26,'#fff3b066')
   }
   for(const x of [5,71])for(let i=0;i<3;i++){box(x+i*12,68,10,25,ink);rect(x+i*12+2,71,6,4,gold)}
  }else if(b.kind==='cafe'||b.kind==='grocery'){
   for(let i=0;i<14;i++)rect(i*8,65,8,9+i%2*2,i%2?snow:b.kind==='cafe'?red:'#59ae70')
   if(b.kind==='cafe'){
    rect(47,30,15,12,snow);box(61,31,7,8,snow);rect(44,43,23,2,gold)
    for(const x of [49,54,59])rect(x,24,2,4,snow)
   }else for(const x of [6,71])for(let i=0;i<5;i++){rect(x+7*i,83,6,6,[red,gold,mint][i%3]);rect(x+7*i+3,81,2,3,'#538641')}
  }
  // Even-width buildings have a door half a tile right of centre.
  const shift=b.w%2?0:56/b.w
  c.save();c.translate(shift,0)
  box(45,66,22,30,'#16324a');rect(48,69,16,26,light);rect(49,72,14,23,'#203449');rect(59,82,2,2,gold)
  c.restore()
  box(-1,48,114,17,ink);rect(1,63,110,2,light)
  c.textAlign='center';c.font='bold 10px monospace';c.fillStyle=light;c.fillText(b.label||title,56,59,104)
  glow(56+shift,92,18,light+'55')
  if(season==='winter'){rect(0,-6,112,4,'#eef4ff');for(let i=2;i<110;i+=6)rect(i,-3+(i%12?0:1),2,2,[red,gold,mint,sky][(i/6+Math.floor(t*2))%4|0]);box(48+shift,62,16,7,'#2f8d5a');rect(55+shift,62,2,3,red)}
  if(season==='halloween')for(const x of [36,72])box(x+shift,86,10,9,'#f08a2c'),rect(x+4+shift,84,2,3,'#3f7a3a')
 }
 // A house in tile units: roof, front wall with the door, an attached garage.
 function house(b){
  const w=b.w*16,h=b.h*16,up=b.face==='up',roof=b.roof||'#a9524d',wall='#d8c7a6',dx=b.door.x*16,gx=b.garage.x*16
  dfill(c,-3,6,w+6,h,'#071328',6)
  const base=gx===0?48:0,bw=w-48,front=up?0:h-31,tiles=up?32:-6
  // Separate roof spans make the garage and the residential entrance legible
  // on both sides of the street. The door stays at its actual portal.
  box(0,tiles,w,54,roof)
  for(let i=0;i<10;i++){
   rect(1,tiles+3+i*5,w-2,1,'#00000038')
   for(let u=3+i%2*6;u<w-1;u+=12)rect(u,tiles+4+i*5,1,4,'#00000022')
  }
  dfill(c,1,tiles+1,w-2,22,ink,4);rect(1,tiles+22,w-2,3,'#ffffff48')
  box(gx,tiles,48,54,'#485069')
  for(let i=3;i<48;i+=5)rect(gx+i,tiles+2,1,49,'#ffffff30')
  box(base+4,tiles-5,10,15,'#994e3a');box(base+3,tiles-6,12,5,'#c6a789')
  if(bw>=48){box(base+bw-22,tiles+26,16,16,ink);rect(base+bw-20,tiles+28,12,12,'#45779c');rect(base+bw-19,tiles+29,10,2,sky)}
  box(0,front,w,32,wall);box(gx,front,48,32,'#a69f97')
  box(gx+4,front+5,40,26,'#c0cdd6')
  for(let i=13;i<30;i+=4)rect(gx+5,front+i,38,1,'#8290a6')
  for(let i=8;i<42;i+=9)box(gx+i,front+7,6,5,'#374664')
  for(const x of [dx-14,dx+18])if(x>=base+1&&x+12<base+bw){
   box(x,front+10,12,13,dark?gold:'#4c9cb1');rect(x+5,front+11,2,11,ink);rect(x,front+16,12,1,ink)
  }
  box(dx+1,front+5,14,26,'#734737');rect(dx+4,front+8,8,7,dark?gold:sky)
  rect(dx+11,front+19,2,2,gold);box(dx-1,front+2,18,5,roof)
  rect(dx+1,up?0:h-2,14,2,b.id===v.home?.place?mint:gold)
  if(dark)glow(dx+8,front+12,20,'#ffd17055')
  if(season==='winter'){rect(0,tiles-2,w,3,'#eef4ff');for(let i=2;i<w-2;i+=6)rect(i,tiles+1+(i%12?0:1),2,2,[red,gold,mint,sky][(i/6+Math.floor(t*2))%4|0]);if(!up)box(dx+4,h-30,8,6,'#2f8d5a')}
  if(season==='halloween'&&!up)box(dx+18<w-10?dx+18:dx-12,h-9,9,8,'#f08a2c')
 }
 function vehicle(kind,d,color){
  const col=CARS[(color??0)%CARS.length],vert=Math.abs(d[1])>Math.abs(d[0])
  const bus=kind==='bus',body=bus?'#e3a23b':col,glass=dark?'#446079':'#649abe'
  c.save()
  // Draw once facing right or down. Mirror the lamps and glass together.
  if(vert){
   if(d[1]<0){c.translate(0,16);c.scale(1,-1)}
   const top=bus?-16:-5,end=16-top
   rect(2,top+3,15,end-top,'#0a132864');box(1,top,14,end-top,body)
   box(3,end-10,10,6,glass);rect(4,end-9,8,1,sky)
   box(3,top+3,10,5,'#293958')
   for(const x of [2,11]){
    rect(x,top+1,3,2,red);rect(x,end-3,3,2,snow)
    if(bus)for(let i=top+9;i<end-11;i+=5)rect(x,i,2,4,ink)
   }
   if(bus){box(5,-4,6,10,'#b3c3d4');box(5,9,6,8,'#b3c3d4')}
   else rect(4,top+9,8,1,'#ffffff66')
  }else{
   if(d[0]<0){c.translate(16,0);c.scale(-1,1)}
   const x=bus?-17:-5,w=16-2*x,h=bus?-5:0
   rect(x+1,10,w,5,'#08132a88');box(x,h,w,13-h,body)
   if(bus){
    rect(x+1,-4,w-2,2,snow);rect(x+1,6,w-2,2,'#20646c')
    for(let i=-15;i<21;i+=6)box(i,-2,6,7,dark?'#ffce85':glass)
    box(20,-2,6,14,ink);rect(22,0,2,10,glass)
    box(26,-2,6,8,glass)
   }else{
    box(-1,-5,17,10,body);rect(1,-3,13,6,glass);rect(7,-3,2,6,ink)
    rect(2,-2,4,1,sky);rect(-3,5,21,1,'#ffffff55');rect(8,7,3,1,ink)
   }
   for(const u of [x+3,x+w-10]){box(u,9,7,7,'#526078');rect(u+2,11,3,3,snow)}
   rect(x+1,6,2,3,red);rect(x+w-4,6,3,3,snow)
  }
  if(dark)glow(vert?8:bus?33:21,vert?(bus?32:21):7,10,'#fff0b250')
  c.restore()
 }
 function bike(parked=false){
  for(const x of [-2,11]){
   box(x,8,8,8,'#8099aa');rect(x+2,10,4,4,ink);rect(x+3,11,2,2,snow)
  }
  rect(2,11,8,2,red);rect(5,7,9,2,red);rect(12,5,2,7,gold);rect(11,4,5,1,ink)
  rect(7,11,3,2,!parked&&Math.floor(t*8)%2?gold:ink)
 }
 function prop(a,live){
  dfill(c,0,10,16,5,'#0e192c',7)
  if(a==='pc'){
   box(0,-6,16,14,'#344260');rect(2,-4,12,9,live?'#114e56':'#15293f')
   for(let i=0;i<3;i++)rect(3,-3+i*2,live?(i*5+Math.floor(t*4))%7+3:8-i*2,1,live?mint:'#527090')
   rect(12,6,2,1,live?gold:sky);rect(6,8,4,3,ink);box(1,10,11,4,'#b1c3cd');rect(13,11,2,3,snow)
   if(live)glow(8,0,17,'#66f6ca69')
   return
  }
  if(a==='shelf'){
   box(0,-11,16,25,'#47475c')
   for(let j=-9;j<10;j+=7){
    rect(1,j,14,5,ink);rect(1,j+5,14,1,snow)
    for(let i=0;i<3;i++){
     const x=2+i*4
     rect(x,j+i%2,3,5-i%2,[red,gold,mint,sky][(i+j+12)%4]);rect(x,j+2,2,1,snow)
    }
    rect(10,j+5,4,1,gold)
   }
   return
  }
  if(a==='treadmill'){box(0,-2,16,15,'#3b4256');rect(2,4,12,7,ink);for(let i=2;i<14;i+=3)rect(i,5+Math.floor(t*6+i)%2,2,1,'#6c7690');box(11,-9,4,9,'#56607a');rect(12,-8,2,2,live?mint:'#6fd0b8');return}
  if(a==='weights'){rect(1,6,14,2,'#9aa4b5');for(const x of [0,12])box(x,2,4,10,'#2c3142');box(5,-4,6,6,'#5a6275');rect(6,-3,4,1,'#9aa4b5');return}
  if(a==='tv'){
   box(0,-10,16,13,'#1b2233');const sh=v.tv,hue=sh?[mint,gold,red,sky,'#ffc5e4'][(sh.id.length*7+sh.id.charCodeAt(3))%5]:'#3c4a66'
   rect(1,-9,14,10,sh?(sh.kind==='ad'?'#18324a':'#141a2c'):'#0e1420')
   if(sh?.kind==='ad'){rect(2,-8,12,3,hue);rect(3,-4,Math.floor(t*3)%9+2,1,snow);rect(3,-2,8,1,'#9fb3cd')}
   else if(sh){for(let i=0;i<4;i++)rect(2+i*3,-3-((i*5+Math.floor(t*2))%4),2,4+((i*5+Math.floor(t*2))%4),'#2c3a58');rect(9+Math.floor(t*2)%3,-6,2,4,hue);rect(2,-8,4,1,red)}
   rect(6,3,4,2,ink);glow(8,-4,14,(sh?hue:'#3c4a66')+'30');return
  }
  if(a==='board'){box(0,-9,16,14,'#8a5a3c');rect(1,-8,14,12,'#d8c39a');for(const [x,y,col] of [[2,-7,snow],[8,-6,'#f5e07a'],[3,-1,'#a7d4f5'],[9,0,'#f7b2a8']])rect(x,y,5,4,col);rect(4,-6,1,1,red);return}
  if(a==='cell'){for(let i=0;i<16;i+=4)rect(i,-9,2,23,'#94a6b6');rect(0,-9,16,3,ink);rect(0,8,16,2,ink);return}
  if(a==='bench'){rect(1,4,14,3,'#8a5a3c');rect(1,8,14,2,'#6d4630');rect(2,10,2,4,ink);rect(12,10,2,4,ink);return}
  if(a==='lamp'||a==='stop'){
   rect(7,-11,3,24,ink);box(3,-15,11,11,a==='stop'?sky:gold)
   if(a==='lamp')glow(8,-10,20,'#ffe3927f')
   else{rect(5,-12,7,4,ink);rect(6,-11,5,1,snow)}
  }else if((a==='plant'||a==='tree')&&season==='winter'&&(a==='plant'||live)){
   box(5,6,6,7,a==='tree'?'#79463b':'#b9503f')
   for(let j=0;j<4;j++)rect(8-2-j*2,-12+j*5,4+j*4,6,['#2f8d5a','#287a4f','#22693f','#1d5a37'][j])
   rect(7,-15,2,3,gold)
   for(let i=0;i<7;i++)rect(3+(i*5)%10,-9+i*3,1,1,[red,gold,sky,mint][(i+Math.floor(t*2))%4])
  }else if(a==='plant'||a==='tree'){
   box(4,3,8,10,a==='tree'?'#79463b':'#d06e4e')
   const d=a==='tree'?10:5
   for(const [x,y,l] of [[0,1,'#123640'],[-3,-2,'#176358'],[3,-4,'#278369'],[0,-8,'#4abb78']]){
    rect(8+x-d,7+y-d*2,2*d,d+4,l);rect(6+x-d,9+y-d*2,3,2,'#abfe9966')
   }
   if(a==='tree'&&season==='winter'){rect(-1,-12,18,3,'#eef4ff');dfill(c,-2,-9,20,6,'#eef4ff',6)}
   if(a==='tree'&&season==='spring')for(let i=0;i<6;i++)rect(1+(i*7)%14,-11+i*3,2,2,'#f5a3c7')
  }else if(a==='car'){box(-5,0,26,13,'#ee785f');box(0,-4,16,9,'#427ca1');rect(7,-3,2,7,ink);rect(2,-2,4,1,sky);rect(-3,6,22,1,'#ffb080')
   for(const x of [-3,13]){box(x,9,6,6,'#9aa6ba');rect(x+2,11,2,2,ink)}
   rect(17,4,3,3,snow);rect(-4,4,2,3,red)}
  else if(a==='bed'||a==='med'){box(0,-8,16,22,snow);rect(3,-6,10,5,'#a2bcd2');rect(1,1,14,10,a==='bed'?red:mint);rect(2,2,12,1,snow)}
  else if(a==='rack'||a==='books'){
   box(0,-11,16,25,a==='rack'?'#26314a':'#955c41')
   for(let j=-8;j<10;j+=6){
    rect(2,j,12,5,ink)
    for(let i=3;i<14;i+=3)rect(i,j+1,2,a==='rack'?1:4,a==='rack'?((i+j+Math.floor(t))%4?mint:red):[sky,gold,red,mint][i/3-1])
   }
   // the Security+ guide stands out: taller, red with a gold band
   if(a==='books'){rect(10,-9,4,7,'#c8323c');rect(10,-6,4,1,gold);rect(11,-8,2,1,snow)}
  }else if(a==='tank'||a==='vault'){
   box(0,-8,16,22,'#8bafbf');box(2,-4,12,12,'#25476b');rect(4,1,8,2,a==='tank'?sky:gold);if(a==='vault')rect(7,-2,2,8,gold)
  }else if(a==='sofa'){box(0,-2,16,16,'#9b4855');rect(1,5,14,5,'#e67e6b')}
  else if(a==='fence'){
   for(let i=0;i<16;i++)for(let j=-5;j<12;j++)if((i+j)%6===0||(i-j)%6===0)rect(i,j,1,1,'#91b6bd')
   for(const j of [-6,11])rect(0,j,16,2,'#345165')
   box(0,-9,4,24,'#94aaba');rect(1,-8,2,2,gold)
  }else if(a==='bollard'){
   box(3,10,10,5,'#4b5363');box(5,-1,6,14,gold)
   for(const j of [2,7])rect(6,j,4,2,ink)
  }else if(a==='locker'){
   for(const i of [0,8]){
    box(i,-10,8,24,'#526b8c');rect(i+4,1,2,3,gold)
    for(let j=0;j<3;j++)rect(i+2,-7+2*j,4,1,ink)
   }
  }else if(a==='generator'||a==='ups'){
   box(0,-5,16,19,a==='ups'?'#344768':'#859054')
   box(2,-3,12,6,ink);rect(3,-2,7,3,mint);rect(12,-1,1,1,gold)
   for(let i=0;i<3;i++)rect(3,5+i*2,10,1,ink)
   if(a==='generator')box(10,-9,4,5,'#45516b')
  }else if(a==='counter'){
   rect(0,0,16,14,ink);rect(0,2,16,5,'#a8bdd1');rect(1,8,14,5,'#485f79');rect(0,1,16,1,snow)
  }else if(a==='camera'){
   box(6,9,6,5,'#354968');rect(8,-7,2,18,'#7691a9');rect(4,-6,6,2,ink)
   box(1,-13,14,8,snow);box(1,-11,7,7,'#38507a');rect(3,-9,2,2,sky);rect(11,-10,2,2,red)
  }else if(a==='reader'){
   rect(7,1,2,12,ink);box(3,-6,10,13,'#344766');rect(5,-4,6,2,sky)
   rect(5,0,6,4,ink);rect(6,1,4,1,snow)
  }else if(a==='sensor'){
   box(3,6,10,8,'#627994');box(4,0,8,9,snow);rect(6,2,4,3,red)
   for(let i=0;i<3;i++)rect(5-i*2,10+i*2,6+i*4,1,'#ffad8288')
  }else if(a==='clipboard'){
   box(1,3,14,11,'#915e42');box(3,-4,10,15,snow);rect(6,-5,4,3,'#9fb2ce')
   for(let i=0;i<3;i++)rect(5,1+i*2,6,1,'#48557a')
   rect(6,8,5,1,red)
  }
  else if(a==='coffee'){box(3,-6,10,18,'#3a3f52');rect(5,-3,6,3,red);rect(6,4,4,4,snow)}
  else{
   box(0,2,16,12,'#835440');rect(1,3,14,6,'#d29563')
   if(a==='table'){rect(3,3,6,5,snow);rect(10,2,3,4,mint)}
   else if(a==='box'){box(1,-6,14,13,'#dc924e');rect(7,-5,3,10,gold)}
   else{
    const light=a==='desk'?sky:mint
    box(0,-8,16,12,'#133047');rect(3,-5,10,1,light);rect(3,-3,6,1,light);rect(3,5,10,2,'#b1baca');glow(8,-2,12,light+'3b')
   }
  }
 }
 const x0=Math.max(0,Math.floor(-ox/tile)-1),x1=Math.min(cols-1,Math.ceil((W-ox)/tile)+1),y0=Math.max(0,Math.floor(-oy/tile)-1),y1=Math.min(rows-1,Math.ceil((H-oy)/tile)+1)
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)local(x,y,()=>tileArt(x,y,z.map[y][x]))
 const seen=(x,y,m=10)=>x>=x0-m&&x<=x1+m&&y>=y0-m&&y<=y1+m
 const xy=pos=>[Math.round(ox+pos.x*tile),Math.round(oy+pos.y*tile)]
 for(const [x,y] of v.player.path||[]){const [u,l]=xy({x,y});rect(u-2,l-2,5,5,gold)}
 const layers=[]
 for(const b of z.blocks||[])if(seen(b.x+b.w/2,b.y+b.h/2,12))layers.push([b.y+(b.h||6),()=>local(b.x,b.y,()=>{if(b.kind==='house')return house(b);c.scale((b.w||7)/7,(b.h||6)/6.25);building(b)},b.w+1,b.h+1)])
 for(const a of z.props||[])if(seen(a.x,a.y,2))layers.push([a.y+.85,()=>local(a.x,a.y,()=>a.kind==='car'?vehicle('car',[1,0],a.color):prop(a.kind,a.kind==='tree'&&season==='winter'&&(a.x*3+a.y)%4===0))])
 // ground decor (not solid): bike racks and the sign on the house for sale
 for(const d of z.decor||[])if(seen(d.x,d.y,2))layers.push([d.y+.2,()=>local(d.x,d.y,()=>{
  if(d.kind==='bikerack'){for(const x of [2,7,12])rect(x,4,2,9,'#9aa4b5'),rect(x-1,4,4,1,'#c9d2df');rect(1,11,14,1,'#6c7690')}
  else if(d.kind==='forsale'){rect(7,-2,2,15,'#6b3f2c');box(1,-10,14,9,v.owned?.includes('house')?mint:snow);rect(3,-7,10,1,v.owned?.includes('house')?ink:red);rect(3,-5,7,1,ink)}
 })])
 // your parked vehicles, with a gold marker so you can find them
 for(const pv of v.parked||[])if(seen(pv.x,pv.y,2))layers.push([pv.y+.6,()=>local(pv.x,pv.y,()=>{if(pv.mode==='car')vehicle('car',[1,0],2);else bike(true);rect(6,-14,4,4,gold);rect(7,-10,2,3,gold)})])
 const DEVICES=new Set(['camera','reader','sensor','lamp','clipboard','coffee','fence','bollard','ups','generator','locker','pc'])
 for(const e of v.ents)if(e.use&&!e.npc&&DEVICES.has(e.look))layers.push([e.pos.y-.15,()=>local(e.pos.x-.5,e.pos.y-.5,()=>prop(e.look,e.active))])
 for(const e of v.ents)if(e.use?.kind==='travel')layers.push([e.pos.y,()=>local(e.pos.x-.5,e.pos.y-.5,()=>prop('stop'))])
 const riding=out&&v.ride
 const heading=dir===2?[0,-1]:dir===0?[0,1]:[dir,0]
 for(const e of v.ents){
  if(e.veh){layers.push([e.pos.y+.3,()=>local(e.pos.x-.5,e.pos.y-.5,()=>vehicle('bus',e.dir||[1,0]))]);continue}
  if(e.parked){layers.push([e.pos.y+.3,()=>local(e.pos.x-.5,e.pos.y-.5,()=>vehicle('car',[1,0],e.carColor))]);continue}
  if(e.cit&&e.driving){const d=e.path?.length?[e.path[0][0]-e.pos.x,e.path[0][1]-e.pos.y]:[1,0];layers.push([e.pos.y+.3,()=>local(e.pos.x-.5,e.pos.y-.5,()=>vehicle('car',d,e.carColor))]);continue}
 }
 for(const e of v.ents)if((!e.use&&!e.veh&&!e.parked||e.npc||e.cit||e.temp)&&!e.driving){
  const [x,y]=xy(e.pos),me=e.id==='player',walking=me?moving:!!(e.path&&e.path.length)
  layers.push([e.pos.y,()=>{
   if(me&&riding==='car'){local(e.pos.x-.5,e.pos.y-.5,()=>vehicle('car',heading,2));return}
   const cycle=me?riding==='bike':e.bike&&walking&&out
   const facing=me?dir:e.path?.length?Math.sign(e.path[0][0]-e.pos.x):0
   portrait(c,e.npc||e.look,x,y+tile*(cycle?.12:.33),k,facing,walking?(Math.floor(t*9)%2?1:-1):0,e.role)
   if(cycle)local(e.pos.x-.5,e.pos.y-.5,bike)
  }])
 }
 layers.sort((a,b)=>a[0]-b[0]).forEach(a=>a[1]())
 if(dark){
  // night: a light wash plus a dithered layer, then pools of lamplight on top
  rect(0,0,W,H,out?'#0712364a':'#0712361e');c.save();c.scale(k,k);dfill(c,0,0,W/k+4,H/k+4,'#050b24',out?5:2);c.restore()
  if(out)for(const a of z.props)if(a.kind==='lamp'&&seen(a.x,a.y,3)){const [u,l]=xy({x:a.x+.5,y:a.y});glow(u,l,tile*2.4,'#ffe3924d')}
 }
 if(v.rain){
  rect(0,0,W,H,'#16375330')
  for(let i=0;i<W*H/3400;i++){
   const x=(i*157+W-t*68%W)%W,y=(i*73+t*315)%H
   rect(x,y,1,4,'#cdecff88');rect(x-1,y+4,1,3,'#cdecff55')
  }
 }
 const hits=[],labels=[]
 for(const pv of v.parked||[]){
  const [x,y]=xy({x:pv.x+.5,y:pv.y+.5})
  hits.push({x:x-20,y:y-28,w:40,h:46,mode:pv.mode})
 }
 for(const portal of z.portals){
  if(out&&z.id==='city')continue
  const [x,y]=xy({x:portal.x+.5,y:portal.y+.5})
  const ch=z.map[portal.y]?.[portal.x],floor=n=>{const m=/floor (\d+)/.exec(n||'');return m?'Floor '+m[1]:'Ground'}
  const name=({'lantern-2':'↑ SOC',lantern:'↓ Lobby','brightwater-yard':'↑ Yard',brightwater:'↓ Plant'})[portal.to]
   ||(ch==='H'?'⌂ Home':ch==='U'?'↑ '+floor(v.zoneName?.(portal.to)):ch==='S'?'↓ '+floor(v.zoneName?.(portal.to)):portal.to==='city'?'Exit':null)
  if(!name||x<0||x>W||y<52||y>H-62)continue
  c.font='bold 12px monospace';const w=Math.max(62,c.measureText(name).width+14),l=Math.max(55,Math.min(y-10,H-82))
  const u=x+tile/2+w<W?x+tile/2:x-tile/2-w
  rect(u,l,w,20,ink);c.fillStyle=gold;c.font='bold 12px monospace';c.textAlign='center';c.fillText(name,u+w/2,l+14,w-10)
  labels.push({x:u,y:l,w,h:20})
  hits.push({x:u,y:l,w,h:20,portal})
 }

 // where you live: a label over the building, or an arrow at the screen edge pointing to it
 const home=out&&(z.blocks||[]).find(b=>b.id===v.home?.place)
 if(home){
  const [hx,hy]=xy({x:home.x+home.w/2,y:home.y-.2}),mx=Math.max(54,Math.min(W-54,hx)),my=Math.max(88,Math.min(H-146,hy))
  const off=mx!==hx||my!==hy
  c.font='bold 12px monospace';c.textAlign='center'
  const tw=c.measureText('⌂ Home').width+16
  rect(mx-tw/2,my-22,tw,20,gold);c.fillStyle=ink;c.fillText('⌂ Home',mx,my-8)
  if(off){const a=Math.atan2(hy-my,hx-mx),ex=mx+Math.cos(a)*(tw/2+8),ey=my-12+Math.sin(a)*16;for(let i=0;i<5;i++){
   const u=ex-i*Math.cos(a),l=ey-i*Math.sin(a)
   for(let j=-i;j<=i;j++)rect(Math.round(u-j*Math.sin(a)),Math.round(l+j*Math.cos(a)),2,2,gold)
  }}
  else rect(mx-2,my-2,4,5,gold)
  hits.unshift({x:mx-tw/2,y:my-30,w:tw,h:38,home:true})
  labels.push({x:mx-tw/2,y:my-22,w:tw,h:20})
 }
 for(const e of v.ents)if(e.use){
  if(e.cit&&e.id!==v.nearest)continue
  const [x,y]=xy(e.pos),main=e.id===target
  const name=e.npc||e.cit||e.temp?e.name.split(' ')[0]:e.use.kind==='tv'&&v.tv?'TV · '+v.tv.show:e.name
  const Y=y-tile*(e.npc?1.18:e.use.kind==='inspect'||e.use.kind==='visitor'?1.36:1.98)
  c.font='bold 12px monospace';c.textAlign='center'
  const w=Math.min(W-8,c.measureText(name).width+14)
  if(x>=0&&x<=W&&y>52&&Y<H-62){
   const u=Math.min(W-w-3,Math.max(3,x-w/2))
   let l=Math.max(54,Y-14)
   while(labels.some(b=>u<b.x+b.w&&u+w>b.x&&l<b.y+b.h&&l+20>b.y))l+=22
   if(l<y-10){
    const entry={x:u,y:l,w,h:20,id:e.id}
    labels.push(entry);hits.unshift(entry)
    rect(u,l,w,20,main?gold:ink);rect(x-2,l+20,4,3,main?gold:mint)
    c.fillStyle=main?ink:mint;c.fillText(name,u+w/2,l+14,w-10)
   }
  }
  hits.push({x:x-tile/2,y:y-tile*(e.npc?1:1.55),w:tile,h:tile*(e.npc?1.5:2),id:e.id})
 }
 return {ox,oy,tile,hits}
}
