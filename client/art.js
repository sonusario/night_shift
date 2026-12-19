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
 const z=v.zone,p=v.player.pos,out=z.outdoor,cols=z.map[0].length,rows=z.map.length
 // outdoors zooms out: the city is big and you want to see the next street
 const tile=out?Math.max(22,Math.min(36,Math.round(Math.min(W/16,H/12)))):Math.max(26,Math.min(68,Math.round(Math.min(W/10,H/8,W>800?H/12:60))))
 const k=tile/16,view=H-114
 function camera(size,n,at){return Math.round(size>=n*tile?(size-n*tile)/2:Math.max(size-n*tile,Math.min(0,size/2-at*tile)))}
 const ox=camera(W,cols,p.x),oy=56+camera(view,rows,p.y)
 const dark=v.clock%1440>=1140||v.clock%1440<390
 const interiors={flats:['#835867',gold],cafe:['#854639',gold],library:['#604477',snow],dealer:['#476581',red],grocery:['#38614f',mint],netcafe:['#2b3960',mint],police:['#213e6b',sky],office:['#324b66',sky],warehouse:['#615849',gold]}
 const [,wall,accent]=interiors[z.kind]?['',...interiors[z.kind]]:paint[z.id]||paint[z.id.split('-')[0]]||['CITY','#384770',mint]
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 const box=(x,y,w,h,col)=>{rect(x,y,w,h,ink);rect(x+1,y+1,w-2,h-2,col);rect(x+1,y+1,w-2,1,'#ffffff35')}
 function local(x,y,fn){
  const u=ox+x*tile,l=oy+y*tile
  if(u>W+tile||l>H+tile||u< -10*tile||l< -9*tile)return
  c.save();c.translate(Math.round(u),Math.round(l));c.scale(k,k);fn();c.restore()
 }
 const glow=(x,y,r,color)=>{
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent')
  rect(x-r,y-r,r*2,r*2,g)
 }
 // Collision marks furniture and masonry alike. Draw floor under furniture.
 const bases=new Set(z.props.map(o=>o.y*cols+o.x))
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
  if(a==='S'){
   for(let j=0;j<5;j++){rect(1,1+j*3,14,2,'#91a6c4');rect(1,3+j*3,14,1,ink)}
  }else{
   for(const i of [0,13]){rect(i,0,3,16,ink);rect(i+1,1,1,13,'#8fa5c4')}
   if(!open){
    box(2,0,12,16,'#623445');rect(3,2,10,2,red)
    box(6,5,5,6,snow);rect(7,6,3,3,ink);rect(5,8,7,5,gold);rect(8,9,1,3,ink)
   }else if(a!=='d'){
    const up=(a==='S'&&z.id==='lantern')||(a==='E'&&!out)
    for(let j=0;j<3;j++)rect(4+j,up?8-2*j:5+2*j,8-2*j,2,color)
   }
  }
  if(gate){box(12,3,4,9,ink);rect(13,4,2,4,color);glow(14,5,6,color+'50')}
 }
 function tileArt(x,y,a){
  if(bases.has(y*cols+x))a='.'
  if('ESLd'.includes(a)||(!out&&a==='D'))return passage(x,y,a)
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
   }else if(a==='.'){
    rect(0,0,16.1,16.1,'#6f8a5a');rect(n,6,3,1,'#8aa86a');if(n===4)rect(9,10,2,2,'#e7c36a')
   }else{
    rect(0,0,16.1,16.1,a==='#'?'#1d4148':'#397069')
    rect(n,4,2,2,'#569174');rect(n+3,3,1,2,'#569174');if(n===2)rect(8,9,2,2,gold)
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
  else{
   const wood=['flats','library','cafe'].includes(z.kind)||z.id==='home'||z.id==='ridgeway'
   rect(0,0,16.1,16.1,wood?'#6c4546':'#3b4864')
   if(wood)for(let j=0;j<16;j+=4){rect(0,j,16,3,n%2?'#a06b52':'#99604e');rect((j+n)%16,j,1,3,'#774343')}
   else{rect(0,0,15,15,n%2?'#52617a':'#4e5c75');rect(1,1,14,1,'#ffffff12')}
   if(y===1)rect(0,0,16,5,'#10162f44')
  }
 }
 function building(b){
  const [title,color,light]=b.paint||paint[b.id]||['','#4a5670',snow]
  rect(-2,2,116,96,'#07132855');box(0,-4,112,100,color)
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
 }
 function bike(){
  for(const x of [-2,11]){
   box(x,8,8,8,'#8099aa');rect(x+2,10,4,4,ink);rect(x+3,11,2,2,snow)
  }
  rect(2,11,8,2,red);rect(5,7,9,2,red);rect(12,5,2,7,gold);rect(11,4,5,1,ink)
  rect(7,11,3,2,Math.floor(t*8)%2?gold:ink)
 }
 function prop(a,live){
  rect(0,10,16,5,'#0e192c66')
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
  if(a==='cell'){for(let i=0;i<16;i+=4)rect(i,-9,2,23,'#94a6b6');rect(0,-9,16,3,ink);rect(0,8,16,2,ink);return}
  if(a==='bench'){rect(1,4,14,3,'#8a5a3c');rect(1,8,14,2,'#6d4630');rect(2,10,2,4,ink);rect(12,10,2,4,ink);return}
  if(a==='lamp'||a==='stop'){
   rect(7,-11,3,24,ink);box(3,-15,11,11,a==='stop'?sky:gold)
   if(a==='lamp')glow(8,-10,20,'#ffe3927f')
   else{rect(5,-12,7,4,ink);rect(6,-11,5,1,snow)}
  }else if(a==='plant'||a==='tree'){
   box(4,3,8,10,a==='tree'?'#79463b':'#d06e4e')
   const d=a==='tree'?10:5
   for(const [x,y,l] of [[0,1,'#123640'],[-3,-2,'#176358'],[3,-4,'#278369'],[0,-8,'#4abb78']]){
    rect(8+x-d,7+y-d*2,2*d,d+4,l);rect(6+x-d,9+y-d*2,3,2,'#abfe9966')
   }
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
 for(const b of z.blocks||[])if(seen(b.x+b.w/2,b.y+b.h/2,12))layers.push([b.y+(b.h||6),()=>local(b.x,b.y,()=>{c.scale((b.w||7)/7,(b.h||6)/6.25);building(b)})])
 for(const a of z.props||[])if(seen(a.x,a.y,2))layers.push([a.y+.85,()=>local(a.x,a.y,()=>prop(a.kind))])
 const DEVICES=new Set(['camera','reader','sensor','lamp','clipboard','coffee','fence','bollard','ups','generator','locker','pc'])
 for(const e of v.ents)if(e.use&&!e.npc&&DEVICES.has(e.look))layers.push([e.pos.y-.15,()=>local(e.pos.x-.5,e.pos.y-.5,()=>prop(e.look,e.active))])
 for(const e of v.ents)if(e.use?.kind==='travel')layers.push([e.pos.y,()=>local(e.pos.x-.5,e.pos.y-.5,()=>prop('stop'))])
 const riding=out&&v.ride
 for(const e of v.ents)if(!e.use||e.npc||e.cit||e.temp){
  const [x,y]=xy(e.pos),me=!e.use,walking=me?moving:!!(e.path&&e.path.length)
  layers.push([e.pos.y,()=>{
   if(me&&riding==='car'){local(e.pos.x-.5,e.pos.y-.4,()=>prop('car'));return}
   const cycle=me?riding==='bike':e.bike&&walking&&out
   const facing=me?dir:e.path?.length?Math.sign(e.path[0][0]-e.pos.x):0
   portrait(c,e.npc||e.look,x,y+tile*(cycle?.12:.33),k,facing,walking?(Math.floor(t*9)%2?1:-1):0,e.role)
   if(cycle)local(e.pos.x-.5,e.pos.y-.5,bike)
  }])
 }
 layers.sort((a,b)=>a[0]-b[0]).forEach(a=>a[1]())
 if(dark)rect(0,0,W,H,out?'#07123670':'#07123632')
 if(v.rain){
  rect(0,0,W,H,'#16375330')
  for(let i=0;i<W*H/3400;i++){
   const x=(i*157+W-t*68%W)%W,y=(i*73+t*315)%H
   rect(x,y,1,4,'#cdecff88');rect(x-1,y+4,1,3,'#cdecff55')
  }
 }
 const hits=[],labels=[]
 for(const portal of z.portals){
  if(out&&z.id==='city')continue
  const [x,y]=xy({x:portal.x+.5,y:portal.y+.5})
  const name=({'lantern-2':'↑ SOC',lantern:'↓ Lobby',city:'Exit','brightwater-yard':'↑ Yard',brightwater:'↓ Plant'})[portal.to]
  if(!name||x<0||x>W||y<52||y>H-62)continue
  const w=62,l=Math.max(55,Math.min(y-10,H-82))
  const u=x+tile/2+w<W?x+tile/2:x-tile/2-w
  rect(u,l,w,20,ink);c.fillStyle=gold;c.font='bold 12px monospace';c.textAlign='center';c.fillText(name,u+w/2,l+14)
  labels.push({x:u,y:l,w,h:20})
  hits.push({x:u,y:l,w,h:20,portal})
 }

 for(const e of v.ents)if(e.use){
  if(e.cit&&e.id!==v.nearest)continue
  const [x,y]=xy(e.pos),main=e.id===target
  const name=e.npc||e.cit||e.temp?e.name.split(' ')[0]:e.name
  const Y=y-tile*(e.npc?1.18:e.use.kind==='inspect'||e.use.kind==='visitor'?1.36:1.98)
  c.font='bold 12px monospace';c.textAlign='center'
  const w=c.measureText(name).width+14
  if(x>=0&&x<=W&&y>52&&Y<H-62){
   const u=Math.min(W-w-3,Math.max(3,x-w/2))
   let l=Math.max(54,Y-14)
   while(labels.some(b=>u<b.x+b.w&&u+w>b.x&&l<b.y+b.h&&l+20>b.y))l+=22
   if(l<y-10){
    const entry={x:u,y:l,w,h:20,id:e.id}
    labels.push(entry);hits.unshift(entry)
    rect(u,l,w,20,main?gold:ink);rect(x-2,l+20,4,3,main?gold:mint)
    c.fillStyle=main?ink:mint;c.fillText(name,u+w/2,l+14)
   }
  }
  hits.push({x:x-tile/2,y:y-tile*(e.npc?1:1.55),w:tile,h:tile*(e.npc?1.5:2),id:e.id})
 }
 return {ox,oy,tile,hits}
}
