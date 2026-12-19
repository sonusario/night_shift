// Pixel art in local 16-unit tiles, with the origin at the top left of the footprint.
const ink='#101729',snow='#f8f0ce',mint='#66f6ca',gold='#ffd170',red='#fa776f',sky='#76cbff'
const paint={
 home:['FLATS','#a9524d',gold],lantern:['LANTERN','#24547a',mint],harbor:['+ CLINIC','#38838b',snow],
 copperline:['CREDIT','#805045',gold],brightwater:['WATER','#2a6086',sky],paperkite:['KITE','#794a85','#ffc5e4'],
 ridgeway:['RECORDS','#76574b',snow],testing:['EXAMS','#455d91',sky]
}
const cast={
 player:['#bd734a','#27233a','#27bfa9'],priya:['#a35640','#301e39','#db5b48'],walt:['#dfa278','#9fadb3','#ca8b33'],
 rosa:['#c97952','#4d2634','#55c8be'],femi:['#824536','#19182a','#618acb'],hank:['#df9967','#995235','#f39736'],
 mei:['#e4a077','#2b233c','#c771c8'],gloria:['#915340','#b2acb0','#8b80e0'],proctor:['#efb27a','#884c32','#7298aa']
}
export function portrait(c,id,x,y,k,dir=0,walk=0){
 const [skin,hair,coat]=cast[id]||cast.player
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
 if(id==='player'){r(-5,-17,1,4,mint);r(4,-17,1,4,mint);r(-4,-20,8,1,mint);if(dir===2)r(-3,-11,6,5,'#374967')}
 if(id==='gloria'||id==='proctor')r(-4,-15,8,1,'#d4f4ff')
 c.restore()
}
export function scene(c,v,W,H,t,moving,dir,target){
 const z=v.zone,p=v.player.pos,out=z.outdoor,cols=z.map[0].length,rows=z.map.length
 const tile=Math.max(26,Math.min(68,Math.round(Math.min(W/10,H/8,W>800?H/12:60))))
 const k=tile/16,view=H-114
 function camera(size,n,at){return Math.round(size>=n*tile?(size-n*tile)/2:Math.max(size-n*tile,Math.min(0,size/2-at*tile)))}
 const ox=camera(W,cols,p.x),oy=56+camera(view,rows,p.y)
 const dark=v.clock%1440>=1140||v.clock%1440<390
 const [label,wall,accent]=paint[z.id]||['CITY','#384770',mint]
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 const box=(x,y,w,h,col)=>{rect(x,y,w,h,ink);rect(x+1,y+1,w-2,h-2,col);rect(x+1,y+1,w-2,1,'#ffffff35')}
 function local(x,y,fn){
  const u=ox+x*tile,l=oy+y*tile
  if(u>W+tile||l>H+tile||u< -8*tile||l< -7*tile)return
  c.save();c.translate(Math.round(u),Math.round(l));c.scale(k,k);fn();c.restore()
 }
 const glow=(x,y,r,color)=>{
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent')
  rect(x-r,y-r,r*2,r*2,g)
 }
 function tileArt(x,y,a){
  const n=(x*39+y*17+x*y)%11
  if(out){
   if(a==='#'&&x>=20&&x<=22){
    rect(0,0,16.1,16.1,'#25577b');rect((n+Math.floor(t*2))%10,4+n,6,1,'#4794ae')
    if(x!==21)rect(x===20?0:14,0,2,16,'#142d4a')
   }else if(a==='='){
    rect(0,0,16.1,16.1,'#374361');if(x===5||x===27)for(let i=0;i<16;i+=4)rect(1,i,14,2,'#a3b0b0')
    else if(y===13&&x%2)rect(2,15,12,1,gold)
   }else if(a==='+'||a==='~'){
    rect(0,0,16.1,16.1,'#72809a');rect(0,0,15,15,'#8696a7');rect(1,1,14,1,'#98a9b7')
    if(a==='~'&&(y===10||y===25))rect(0,1,16,2,ink)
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
  }else if(a==='D'||a==='E'){
   rect(0,0,16,16,'#253e50');for(let j=0;j<3;j++)rect(3+j*2,3+j*2,10-j*4,2,mint)
  }else if(a==='S'){
   rect(0,0,16.1,16.1,'#2b3550');for(let j=0;j<5;j++){rect(1,1+j*3,14,2,'#8a97b4');rect(1,3+j*3,14,1,ink)}
  }else if(a==='L'){
   // badge door: red until the player may pass, then green
   const l=z.locks?.find(l=>l.x===x&&l.y===y),open=l&&v.access?.(l.need)
   rect(0,0,16.1,16.1,'#1d2b40');rect(2,1,12,14,open?'#2f6d5b':'#6b2f3a');rect(3,2,10,1,'#ffffff30')
   rect(12,6,3,5,ink);rect(13,7,1,1,open?mint:red)
  }else if(a==='d'){
   rect(0,0,16.1,16.1,'#3b4864');rect(0,0,2,16,'#1b2438');rect(14,0,2,16,'#1b2438')
  }else if(a==='#'&&x&&y&&x!==cols-1&&y!==rows-1){
   rect(0,0,16.1,16.1,ink);rect(1,0,14,12,wall);rect(1,12,14,3,'#0c1322');rect(2,1,12,2,'#ffffff22')
  }else if(!x||x===cols-1||y===rows-1){
   rect(0,0,16.1,16.1,ink);rect(1,1,14,14,wall);rect(2,2,12,2,'#ffffff2a')
  }else{
   const wood=z.id==='home'||z.id==='ridgeway'
   rect(0,0,16.1,16.1,wood?'#6c4546':'#3b4864')
   if(wood)for(let j=0;j<16;j+=4){rect(0,j,16,3,n%2?'#a06b52':'#99604e');rect((j+n)%16,j,1,3,'#774343')}
   else{rect(0,0,15,15,n%2?'#52617a':'#4e5c75');rect(1,1,14,1,'#ffffff12')}
   if(y===1)rect(0,0,16,5,'#10162f44')
  }
 }
 function building(b){
  const [title,color,light]=paint[b.id]
  rect(-2,2,116,96,'#07132855');box(0,-4,112,100,color)
  box(2,-4,108,27,'#303d5a');rect(5,0,102,2,light)
  for(const j of [6,70,85]){box(j,6,13,10,'#647797');rect(j+2,9,9,2,ink)}
  for(const a of [5,27,67,89]){
   box(a,28,18,18,'#2e5078');box(a,68,18,22,dark?'#e7ac67':'#4c9cb1')
   rect(a+8,29,2,16,ink);rect(a+8,69,2,20,ink);rect(a+2,31,5,1,sky)
  }
  box(45,66,22,30,'#16324a');rect(48,69,16,26,light);rect(49,72,14,23,'#203449');rect(59,82,2,2,gold)
  box(-1,48,114,17,ink);rect(1,63,110,2,light)
  c.textAlign='center';c.font='bold 10px monospace';c.fillStyle=light;c.fillText(title,56,59)
  glow(56,92,18,light+'55')
 }
 function prop(a){
  rect(0,10,16,5,'#0e192c66')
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
  }else if(a==='car'){box(-5,0,26,13,'#ee785f');box(0,-4,16,9,'#427ca1');rect(-3,11,5,4,ink);rect(13,11,5,4,ink)}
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
  else if(a==='fence'){rect(0,-6,16,1,'#c3ccd6');for(let i=0;i<16;i+=3)rect(i,-8,1,22,'#9aa6b3');for(let j=-4;j<14;j+=3)rect(0,j,16,1,'#6f7b8a')}
  else if(a==='bollard'){box(5,0,6,14,gold);rect(5,3,6,2,ink)}
  else if(a==='locker'){box(0,-10,16,24,'#5b6f8f');rect(7,-9,1,22,ink);rect(4,-2,2,1,snow);rect(10,-2,2,1,snow)}
  else if(a==='generator'||a==='ups'){box(0,-4,16,18,a==='ups'?'#2e3a52':'#4d6b3a');rect(3,0,10,2,a==='ups'?mint:gold);rect(3,5,4,4,ink);if(a==='ups')rect(10,6,2,2,(Math.floor(t*2)%2)?mint:ink)}
  else if(a==='counter'){box(0,0,16,14,'#5c6f8f');rect(0,0,16,3,'#a9b7c9')}
  else if(a==='camera'){rect(7,-14,2,8,ink);box(2,-18,12,6,snow);rect(3,-16,3,2,ink);rect(12,-17,1,1,(Math.floor(t*1.5)%2)?red:ink)}
  else if(a==='reader'){box(5,-6,7,11,'#24314a');rect(6,-4,5,3,'#59708f');rect(8,2,2,2,mint)}
  else if(a==='sensor'){box(4,-14,8,5,snow);rect(6,-12,4,2,'#ff917466')}
  else if(a==='clipboard'){box(3,2,10,11,'#c28c4f');rect(5,4,6,7,snow);rect(6,5,4,1,ink);rect(6,7,4,1,ink)}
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
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)local(x,y,()=>tileArt(x,y,z.map[y][x]))
 const xy=pos=>[Math.round(ox+pos.x*tile),Math.round(oy+pos.y*tile)]
 for(const [x,y] of v.player.path||[]){const [u,l]=xy({x,y});rect(u-2,l-2,5,5,gold)}
 const layers=[]
 for(const b of z.blocks||[])layers.push([b.y+(b.h||6),()=>local(b.x,b.y,()=>{c.scale((b.w||7)/7,(b.h||6)/6.25);building(b)})])
 for(const a of z.props||[])layers.push([a.y+.85,()=>local(a.x,a.y,()=>prop(a.kind))])
 const DEVICES=new Set(['camera','reader','sensor','lamp','clipboard','coffee','fence','bollard','ups','generator','locker'])
 for(const e of v.ents)if(e.use&&!e.npc&&DEVICES.has(e.look))layers.push([e.pos.y-.15,()=>local(e.pos.x-.5,e.pos.y-.5,()=>prop(e.look))])
 for(const e of v.ents)if(!e.use||e.npc){
  const [x,y]=xy(e.pos)
  layers.push([e.pos.y,()=>portrait(c,e.look,x,y+tile*.33,k,e.use?0:dir,!e.use&&moving?(Math.floor(t*9)%2?1:-1):0)])
 }
 layers.sort((a,b)=>a[0]-b[0]).forEach(a=>a[1]())
 if(dark)rect(0,0,W,H,out?'#07123670':'#07123632')
 const hits=[]
 for(const e of v.ents)if(e.use){
  const [x,y]=xy(e.pos),main=e.id===target
  const name=e.npc?e.name.split(' ')[0]:e.name
  const Y=y-tile*(e.npc?1.32:2.12)
  c.font='bold 12px monospace';c.textAlign='center'
  const w=c.measureText(name).width+14
  if(x>=0&&x<=W&&Y>=65){
   const u=Math.min(W-w-3,Math.max(3,x-w/2))
   rect(u,Y-14,w,20,main?gold:ink);rect(x-2,Y+6,4,4,main?gold:mint)
   c.fillStyle=main?ink:mint;c.fillText(name,u+w/2,Y)
   hits.push({x:u,y:Y-14,w,h:20,id:e.id})
  }
  hits.push({x:x-tile/2,y:y-tile*(e.npc?1:1.55),w:tile,h:tile*(e.npc?1.5:2),id:e.id})
 }
 return {ox,oy,tile,hits}
}
