// Night Shift pixel stage, rendered at a fixed game resolution.
// Sky and floor stay in the background. Furniture shares the same
// back-to-front draw order as people, using the base of each object.
import {route,walkable,steer,follow,stationsFor,stationAt,stationDistance,parkedCars,desks,plants,chairs,operatorSeat,lampPosts} from './navigation.js'
const layer=(w=432,h=288)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const stage=layer()
let g=stage.getContext('2d')
// Cast sprites. 0 is the player; 1–5 are Lantern staff; 6–10 are client
// hosts; 11+ are background staff.
export const roles={'Walt Brennan':1,'Priya Raman':2,'Inés Vargas':3,'Marcus Hale':4,'Jules Okafor':5,'Rosa Delgado':6,'Femi Adeyemi':7,'Hank Sorensen':8,'Mei Tanaka':9,'Gloria Banks':10,'Theo Lindqvist':11}
export const hosts=['','Rosa Delgado','Femi Adeyemi','Hank Sorensen','Mei Tanaka','Gloria Banks']
const seatedBy=[11,16,13,14,15,16],walkerBy=[1,12,17,17,18,17]
let seed=23
function rand(n){seed=seed*16807%2147483647;return Math.floor(seed/2147483647*n)}
function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.floor(x),Math.floor(y),w,h)}
function glow(x,y,r,c){let grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,c);grad.addColorStop(1,'transparent');box(x-r,y-r,2*r,2*r,grad)}
const ink='#0b1021',light='#81fff1',gold='#ffcb68',white='#ecf7ff'
function line(x,y,w,c){box(x,y,w,1,c)}
const hash=(a,b=0)=>{let h=(a*374761393+b*668265263)|0;h=(h^(h>>>13))*1274126177|0;return ((h^(h>>>16))>>>0)/4294967296}

function desk(x,y,w,top='#966057'){
 box(x-3,y+6,w+6,24,'#090e2066')
 box(x,y,w,26,ink);box(x+2,y+2,w-4,22,'#393a59');box(x+4,y+14,w-8,10,'#292b46')
 box(x+1,y+1,w-2,12,top);box(x+1,y+1,w-2,2,'#ffffff30');box(x+1,y+12,w-2,2,'#ffffff40')
 for(let i=5;i<w-8;i+=11)line(x+i,y+5+rand(6),6,'#00000030')
 for(let i=6;i<w-6;i+=15)box(x+i,y+16,2,8,'#52506a')
}
let screens=[],props=[]
// Cache each prop once, including its randomized details. Animated monitor
// pixels belong to the same layer as the desk that carries them.
function prop(depth,x,y,w,h,paint){
 const image=layer(w,h),old=g,first=screens.length
 g=image.getContext('2d');g.translate(-x,-y)
 paint()
 g=old
 const end=screens.length
 props.push([depth,t=>{
  g.drawImage(image,x,y)
  for(let i=first;i<end;i++)screen(screens[i],i,t)
 }])
}
function pc(x,y,alt=false){
 const c=alt?'#e592ff':light
 box(x+8,y-5,5,6,ink);box(x+5,y,11,2,ink);box(x,y-17,21,15,ink);box(x+2,y-15,17,10,'#174564')
 box(x+2,y+4,17,4,'#202138');for(let i=0;i<7;i++)box(x+3+i*2,y+5,1,2,'#91a6c3')
 glow(x+10,y-8,23,alt?'#b754ff48':'#47fff544')
 screens.push([x,y,c])
}
function screen([x,y,c],i,t){
 const tick=Math.floor(t/420+i*1.7)
 box(x+2,y-15,17,10,'#174564');line(x+2,y-15,17,c)
 for(let k=0;k<4;k++)line(x+3,y-13+2*k,3+Math.floor(hash(tick+k,i)*11),(k+tick)%4===1?gold:c)
 if(Math.floor(t/530)%2)box(x+15,y-7,2,1,white)
}
function pot(x,y){
 box(x-10,y-2,21,5,'#121629');box(x-6,y-11,13,13,ink);box(x-5,y-9,11,10,'#b06253');box(x-4,y-8,4,8,'#f7ad73');box(x-7,y-12,15,4,'#ec9365')
 for(let i=0;i<13;i++){let dx=rand(22)-11,dy=rand(15)+7
 for(let j=0;j<7;j++)box(x+dx*j/6-2,y-12-dy*j/6,4,5,['#0c4851','#107366','#21a17b','#58c890'][i%4])
 line(x+dx-1,y-12-dy,3,'#93e597')}
}
function lamp(x,y){
 box(x-5,y-1,11,2,ink);box(x-1,y-18,2,18,ink)
 for(let i=0;i<8;i++)box(x-4-(i>>1),y-22+i,9+2*(i>>1),1,i<6?'#ff9d48':'#fff4ac')
 glow(x,y-12,36,'#ffb23888')
}
// skin, top, hair, trousers
const looks=[
 ['#f4b17d','#36d5c6','#38243f'],['#c68057','#6886d9','#b0b9c9'],['#b66d49','#e18b4c','#241b35'],['#f1ae82','#987ff3','#7e393d'],['#92573c','#77859c','#777385'],['#ab6b46','#cf5a80','#231934'],
 ['#d99a6c','#5fb3a5','#3a2230'],['#7a4a33','#e9eef7','#17121c'],['#e8b089','#d8e84a','#c9ccd6'],['#f0c095','#3b3f52','#15131c'],['#c98c62','#8a5a9e','#e4e1ea'],
 ['#f3c39b','#5d7a4a','#8a5a33'],['#b8794f','#7fc4e8','#2a1d24'],['#e7a97c','#2f4f7f','#5b3a2a'],['#9b6342','#556b7f','#2a2230'],['#d6a27a','#c25a4a','#3a2a1c'],['#a56b48','#9a8a6a','#6b6370'],
 ['#c4885f','#25324f','#1b1622'],['#8d5a3e','#4fa36b','#2b1c18'],['#e0a57a','#e2b83c','#4a3226']
]
function person(x,y,n,walking=false,blink=false,phase=0){
 let [skin,shirt,hair]=looks[n]||looks[0]
 let stride=walking?Math.round(Math.sin(phase*.5)*2):0
 box(x-9,y-2,19,4,'#070b1aa0');box(x-6,y-11,13,9,ink)
 for(let i of [-1,1]){box(x+i*4-3,y-5+stride*i,6,6,ink);line(x+i*4-2,y-1+stride*i,4,'#9aa6c9')}
 box(x-8,y-17,17,11,ink);box(x-7,y-16,15,7,shirt);box(x-5,y-12,11,6,shirt)
 box(x-1,y-15,3,9,n===7?'#b8323e':n===12?'#5aa3c8':'#253453');box(x+3,y-12,3,4,white)
 for(let i of [-8,6])box(x+i,y-10,3,4,skin)
 box(x-8,y-29,17,14,ink);box(x-6,y-31,13,3,ink)
 box(x-6,y-25,13,10,skin);box(x-7,y-28,15,5,hair);box(x-5,y-30,11,3,hair)
 box(x-7,y-25,3,5,hair);box(x+6,y-25,2,5,hair);box(x-4,y-24,4,2,hair)
 line(x-4,y-29,8,n===1?white:'#815477')
 for(let i of [-3,3])blink?box(x+i,y-20,2,1,ink):box(x+i,y-21,2,3,ink)
 if(n===1){box(x-8,y-30,17,5,'#364883');box(x-6,y-32,13,3,'#485991');box(x-1,y-30,3,3,gold);box(x-6,y-17,13,4,hair);line(x-2,y-17,5,ink)}
 if(n===2||n===6){box(x-10,y-26,4,13,hair);box(x+7,y-26,4,13,hair);line(x-5,y-22,12,ink)}
 if(n===8||n===14){box(x-8,y-32,17,6,ink);box(x-7,y-31,15,4,n===8?'#f2f2f2':'#ffcb3c');box(x-9,y-28,19,2,ink)}
 if(n===8||n===19){line(x-7,y-14,15,'#c0c8d0');line(x-7,y-11,15,'#c0c8d0')}
 if(n===10){line(x-5,y-21,5,'#e8e8ff');line(x+1,y-21,5,'#e8e8ff')}
 if(n===15){box(x-8,y-27,2,6,'#202020');box(x+7,y-27,2,6,'#202020');line(x-7,y-31,15,'#202020')}
 if(n===9){box(x-1,y-13,3,3,'#ffcb68')}
 if(n===17){box(x-7,y-31,15,3,'#1b2540');box(x+3,y-14,2,2,gold)}
}
// Seen from behind, at a desk chair.
function seated(x,y,n,t){
 let [skin,shirt,hair]=looks[n]
 const lean=Math.floor(t/3700)%5===4?1:0,look=Math.floor(t/2900)%7===3?1:0
 box(x-8,y-26+lean,17,12,ink);box(x-7,y-25+lean,15,10,shirt)
 const type=Math.floor(t/180)%2
 box(x-9,y-22+lean+type,3,3,skin);box(x+7,y-22+lean+(1-type),3,3,skin)
 box(x-6,y-37+lean,13,12,ink);box(x-5,y-36+lean,11,10,hair);box(x-6+look*11,y-31+lean,1,3,skin)
 if(n===14){box(x-6,y-39+lean,13,5,ink);box(x-5,y-38+lean,11,3,'#ffcb3c')}
 if(n===15){line(x-5,y-37+lean,11,'#202020');box(x-7,y-32+lean,2,4,'#202020');box(x+6,y-32+lean,2,4,'#202020')}
 chair(x,y)
}
function chair(x,y){box(x-7,y-15,15,16,ink);box(x-9,y-14,19,9,ink);box(x-7,y-13,15,8,'#414c75');line(x-6,y-13,13,'#7387b7');box(x-2,y-1,5,5,ink);box(x-7,y+3,15,2,ink)}
function rack(x,y){
 box(x,y,25,61,ink);box(x+1,y+1,23,58,'#39446b');line(x+1,y+1,23,'#91aac6')
 for(let j=0;j<7;j++){box(x+3,y+4+j*8,19,6,'#10172c');line(x+5,y+6+j*8,9,'#465e81')}
}

// Sky and the view through the windows, one per site.
const sky=layer(),room=layer()
let lit=[],beacons=[],road=null,water=null,site=0,guide='Priya Raman',outdoor=false
function paintSky(){
 g=sky.getContext('2d');g.clearRect(0,0,432,288);seed=585+site;lit=[];beacons=[];road=null;water=null
 const grad=g.createLinearGradient(0,0,0,110)
 const low=[['#2e2552','#4a2e5a'],['#1c2a4d','#28406a'],['#2a2850','#4a3a5c'],['#101a33','#1b2a45'],['#2e2552','#55306a'],['#1e2446','#33355a']][site]
 ;['#05081a','#0c1230',low[0],low[1]].forEach((c,i)=>grad.addColorStop(i/3,c))
 box(0,0,432,110,grad)
 for(let i=0;i<(site===3?170:90);i++)box(rand(432),rand(60),1,1,rand(4)?'#c9d4ff':'#fff1d8')
 glow(330,26,26,'#e8edff33')
 for(let y=-8;y<=8;y++){let a=Math.round(Math.sqrt(72-y*y));line(330-a,26+y,2*a,'#eef2ff')}
 box(326,22,4,3,'#d7ddf2');box(333,28,3,3,'#d7ddf2')
 const win=(x,y,c)=>{box(x,y,2,3,c);lit.push([x,y])}
 const city=(rows,top,tall,density)=>{for(let k=0;k<rows;k++)for(let x=-5;x<432;){
  let w=10+rand(27),y=top+k*16+rand(26)-rand(tall),c=['#2c2550','#1d1f40','#121733'][k]
  box(x,y,w,110-y,c);box(x+4,y-5,w-10,6,c)
  if(rand(3)===0){box(x+6,y-16,1,14,c);beacons.push([x+6,y-17])}
  for(let u=3;u<w-2;u+=5)for(let v=y+3;v<96;v+=6)if(rand(density)===0)win(x+u,v,['#ffcf8a','#9fb0ff','#ffe2b0','#f08f80'][rand(4)])
  x+=w+rand(6)}}
 if(site===0){city(3,49,24,2);road=92}
 if(site===4){city(3,30,40,2);for(let x of [60,250]){box(x,8,2,80,'#141a36');line(x-20,8,46,'#141a36');beacons.push([x+25,8])}road=92}
 if(site===1){ // harbor: low buildings, then water with a pier
  city(2,62,10,3)
  water=86;box(0,86,432,24,'#0d1b3a')
  for(let x=0;x<432;x+=9)line(x+rand(5),88+rand(8),3+rand(4),'#1f3966')
  box(380,52,6,34,'#c9d0e2');box(378,48,10,5,'#2a3050');beacons.push([382,46])
  box(0,84,160,3,'#252a48');for(let x=8;x<160;x+=22)box(x,84,2,10,'#252a48')
 }
 if(site===2){ // suburban strip: shop fronts, street lights
  for(let x=0;x<432;x+=72){let h=18+rand(10);box(x+4,92-h,64,h,'#1b1f3d');box(x+8,92-h+5,56,7,['#3a2c55','#283a58','#4a2f3e'][rand(3)])
   for(let u=x+10;u<x+62;u+=8)win(u,84,'#ffd79a')}
  for(let x=30;x<432;x+=90){box(x,60,2,32,'#2a2f4f');line(x-3,60,8,'#2a2f4f');glow(x+3,62,10,'#ffcf7a55');box(x+2,61,3,2,'#ffe3a8')}
  road=95
 }
 if(site===3){ // treatment plant on dark hills
  g.fillStyle='#0b1229';g.beginPath();g.moveTo(0,80);for(let x=0;x<=432;x+=24)g.lineTo(x,68+Math.round(9*Math.sin(x/53)+5*Math.sin(x/17)));g.lineTo(432,110);g.lineTo(0,110);g.fill()
  for(let x of [40,110,180]){box(x,80,52,12,'#20304f');box(x+2,78,48,3,'#3c5574');line(x+4,79,44,'#6ca9c8')}
  box(260,64,34,28,'#1b2747');box(262,60,30,5,'#2b3a5e');win(268,72,'#ffd27a');win(280,72,'#ffd27a')
  box(392,20,2,72,'#26304d');for(let y=24;y<92;y+=8){line(390,y,6,'#26304d')}beacons.push([392,18])
  for(let x=0;x<432;x+=28)box(x,90,1,6,'#2e3a5a');line(0,91,432,'#2e3a5a')
 }
 if(site===5){ // small town square with the courthouse
  city(1,70,8,4)
  box(150,52,110,44,'#20233f');for(let x=156;x<256;x+=12)box(x,62,4,34,'#2f3355');box(146,48,118,5,'#2a2d4b')
  g.fillStyle='#2a2d4b';g.beginPath();g.arc(205,46,18,Math.PI,0);g.fill();box(203,24,4,6,'#2a2d4b')
  box(199,36,12,10,'#f4e3a8');box(204,38,1,5,ink);box(204,42,4,1,ink)
  for(let x of [20,90,300,370]){box(x,74,3,20,'#1d1a2e');g.fillStyle='#163024';g.beginPath();g.arc(x+1,70,10,0,7);g.fill()}
  road=95
 }
}
function skyLife(t){
 for(const [x,y] of lit)if(hash(Math.floor(t/2400),x*31+y)<.05)box(x,y,2,3,'#1a1d3a')
 for(const [x,y] of beacons)if(quiet||Math.floor((t+x*13)/900)%2)box(x-1,y-1,3,3,'#ff5a63'),glow(x,y,6,'#ff5a6366')
 for(let i=0;i<3;i++){let x=((t/90*(.6+i*.25)+i*170)%560)-90;g.globalAlpha=.32;box(x,10+i*13,60+i*18,5,'#2d3366');box(x+12,7+i*13,34,3,'#2d3366');g.globalAlpha=1}
 if(road)for(let i=0;i<4;i++){
  const dir=i%2?1:-1,x=dir>0?((t/22+i*150)%520)-40:472-((t/26+i*130)%520)
  box(x,road,3,1,dir>0?'#fff4c8':'#ff5a5a');box(x+7*dir,road,3,1,dir>0?'#fff4c8':'#ff5a5a')
  if(dir>0)glow(x+12,road,7,'#fff4c844')}
 if(water)for(let i=0;i<7;i++){const x=(i*61+Math.floor(t/600)*7)%432;line(x,water+3+(i*5)%16,4,'#4b6aa8')}
 if(water)for(let k=0;k<5;k++)line(325+Math.round(Math.sin(t/500+k)*2),water+2+k*3,10-k,'#9fb4e0')
}

// The room. The layout is shared so the tested walking routes hold, but each
// client furnishes it differently.
const floors=[['#343754','#383956','#24283e','#474467'],['#3a4a56','#3e4e5a','#2b3843','#566a76'],['#3a3148','#3e354c','#2a2436','#54476a'],['#3a3d44','#3e4148','#2a2d33','#585d66'],['#4a3d36','#4e413a','#33291f','#6a5848'],['#33384f','#363b53','#252a3d','#4b5170']]
const rooms=['SOC floor','Front office','Branch back office','Control room','Office','Records office']
export const roomName=i=>rooms[i]
function paintRoom(){
 g=room.getContext('2d');g.clearRect(0,0,432,288);seed=585+site;screens=[];props=[]
 const accent=[light,'#81edaa',gold,'#5cc6ff','#e498ff','#ffc696'][site],[f1,f2,grout,edge]=floors[site]
 if(outdoor){exterior();return}
 for(let i=0;i<432;i+=72){box(i,0,5,110,ink);box(i+5,0,2,110,'#424064');box(i+8,0,2,100,'#ffffff11')}
 box(0,0,432,7,ink);box(0,96,432,28,ink);box(0,98,432,4,'#5a5178');box(0,102,432,16,'#292943');line(0,117,432,'#605679')
 for(let y=123;y<294;y+=15)for(let x=0;x<432;x+=24){box(x,y,24,15,grout);box(x+1,y+1,23,14,rand(3)?f1:f2);line(x+1,y+1,23,edge)}
 for(let x of [0,420]){box(x,0,12,288,ink);box(x+2,0,7,288,'#363555');box(x+4,116,3,145,accent)}
 for(let x of [43,184,388]){box(x,0,2,29,ink);box(x-13,27,28,5,ink);box(x-11,31,24,3,'#ffdd99');glow(x,35,32,'#ffc75c55')}
 tall();floorPiece();board()
 const top=['#966057','#d8dde4','#7b5b46','#6d747d','#b98a5c','#6e4a3c'][site]
 function furnish([x,y,w],details){
  prop(y+26,x-36,y-48,w+72,80,()=>{desk(x,y,w,top);details()})
 }
 furnish(desks.consoles,()=>{pc(152,140);pc(176,140,true);pc(224,140);pc(248,140);lamp(278,142)})
 furnish(desks.reception,()=>{pc(79,156);lamp(46,157);front()})
 furnish(desks.station,()=>{pc(341,209);pc(365,209,true);lamp(396,211)})
 furnish(desks.reviews,()=>{pc(39,235,true);pc(63,235);lamp(97,236);reviewDesk()})
 prop(162,299,122,34,40,cabinet)
 if(site===2)prop(213,25,201,94,13,barrier)
 for(const [x,y] of chairs)props.push([y+5,()=>chair(x,y)])
 for(const [x,y] of plants)prop(y+2,x-16,y-38,32,42,()=>pot(x,y))
 for(let x of [145,260]){box(x,271,28,10,ink);box(x+1,272,26,3,accent);glow(x+14,269,19,'#5dfff644')}
 box(0,282,432,6,ink);box(187,274,57,14,'#1a2138');for(let y=276;y<288;y+=4)line(188,y,55,'#515e7c')
}
// The tall piece by the window: racks at Lantern, something else elsewhere.
function tall(){
 if(site===0){rack(351,76);rack(378,76);return}
 if(site===1){box(350,70,54,67,ink);box(352,72,50,63,'#dfe6ec');for(let r=0;r<3;r++){box(355,76+r*19,44,16,'#a9c3d0');for(let k=0;k<4;k++)box(357+k*11,82+r*19,8,9,['#f2f2f2','#7fc4e8','#f0b3b3','#bfe3c0'][(k+r)%4])}line(376,72,1,'#8fa3b3');box(376,72,1,63,'#8fa3b3');box(334,96,8,14,'#e9eef3');box(336,99,4,3,'#7fc4e8');return}
 if(site===2){box(348,70,58,67,ink);box(350,72,54,63,'#5f6b7d');g.fillStyle='#8996a8';g.beginPath();g.arc(377,103,24,0,7);g.fill();g.fillStyle='#4b5566';g.beginPath();g.arc(377,103,18,0,7);g.fill()
  g.strokeStyle='#c7d0dc';g.lineWidth=2;for(let a=0;a<3;a++){g.beginPath();g.moveTo(377+Math.cos(a*2.1)*13,103+Math.sin(a*2.1)*13);g.lineTo(377-Math.cos(a*2.1)*13,103-Math.sin(a*2.1)*13);g.stroke()}box(374,100,6,6,'#c7d0dc');return}
 if(site===3){box(348,72,58,65,ink);box(350,74,54,61,'#7b8794');line(350,74,54,'#b3bcc6');box(354,78,46,18,'#1a2333');box(377,74,1,61,'#4e5763');for(let k=0;k<4;k++){box(356+k*11,104,6,6,'#2b3442')};box(354,118,46,12,'#e9e2c8');return}
 if(site===4){box(352,70,30,67,ink);box(354,72,26,63,'#d6dee6');box(356,75,22,56,'#9fe8ff22');for(let r=0;r<4;r++){line(356,88+r*12,22,'#9fb0bb');for(let k=0;k<4;k++)box(358+k*5,82+r*12,3,6,['#ffb347','#7be0a0','#ff7a8a','#fff17a'][(k+r)%4])}
  g.strokeStyle='#cfd8e0';g.lineWidth=2;for(let c of [[392,126],[408,126]]){g.beginPath();g.arc(c[0],c[1],7,0,7);g.stroke()}line(392,120,16,'#e05a4a');box(398,114,2,8,'#e05a4a');return}
 if(site===5){for(let x of [348,378]){box(x,70,28,67,ink);box(x+1,71,26,65,'#5a4635');for(let r=0;r<4;r++){line(x+1,86+r*16,26,'#3a2a20');for(let k=0;k<3;k++){box(x+3+k*8,76+r*16,7,10,['#c9a77a','#b89566','#d8b88a'][(k+r)%3]);line(x+4+k*8,79+r*16,5,'#f2ead8')}}}}
}
// The reception desk where the host stands.
function front(){
 if(site===0){box(58,155,13,7,white);line(59,157,9,'#7284bb')}
 if(site===1){box(40,134,22,12,ink);box(41,135,20,10,'#e9eef3');box(48,137,6,6,'#e2525a');box(50,136,2,8,'#e2525a');box(48,138,6,2,'#e2525a');box(88,154,8,8,white)}
 if(site===3){for(let x of [40,52])box(x,138,10,5,'#ffcb3c'),line(x-1,142,12,ink);box(90,153,10,8,'#c9d0d8')}
 if(site===4){box(56,148,6,10,'#e8e8e8');box(57,145,4,3,'#6b4a2c');box(88,152,10,6,'#ffcb68')}
 if(site===5){box(86,146,14,13,ink);box(87,147,12,11,'#8d6a4a');for(let k=0;k<3;k++)box(88+k*4,145,3,9,['#f2ead8','#9fc3e8','#f4c27a'][k])}
}
function barrier(){
 for(let x of [27,48,69,90,111]){box(x,201,4,12,'#f6c287');box(x-2,211,8,2,ink);if(x!==111)box(x+4,203,17,2,'#bb5e58')}
}
function floorPiece(){
 if(site===0||site===4){const c=site?['#3b2c4a','#6a4a7a','#4a3458']:['#161d36','#385066','#23374e']
  box(127,185,178,72,c[0]);box(129,187,174,68,c[1]);box(131,189,170,64,c[2])
  for(let x=134;x<300;x+=4)box(x,190,1,62,site?'#553d66':'#294056')
  for(let y of [193,247])line(136,y,160,site?'#9a76b0':'#588597');return}
 if(site===3){for(let x=128;x<304;x+=8){box(x,186,4,3,'#e0b83a');box(x+4,186,4,3,'#1a1a1a');box(x,254,4,3,'#e0b83a');box(x+4,254,4,3,'#1a1a1a')}return}
 if(site===2){box(160,196,112,52,'#3a2f4f');box(164,200,104,44,'#5a2f3e');g.fillStyle='#b87333';g.beginPath();g.arc(216,222,12,0,7);g.fill();g.fillStyle='#5a2f3e';g.beginPath();g.arc(216,222,8,0,7);g.fill();return}
 if(site===5){box(150,192,132,60,'#2a3a32');box(153,195,126,54,'#3e5446');g.strokeStyle='#c9b27a';g.lineWidth=1;g.beginPath();g.arc(216,222,16,0,7);g.stroke();return}
}
function board(){
 box(158,66,109,44,'#5f7387')
 if(site===0){
  box(160,68,105,39,'#e2f1e8')
  for(let i=0;i<5;i++){line(166,74+6*i,10,'#465b75');box(180,73+6*i,[21,31,16,27,34][i],3,i%2?'#278a98':'#496caa')}
  box(220,71,1,33,'#afc6c6')
  for(let i=0;i<4;i++){let a=225+i%2*17,b=73+15*(i>>1);box(a,b,13,11,['#ffcb6a','#6ad6bc','#f09d90','#ffcb6a'][i]);box(a+5,b-1,3,2,'#405269');line(a+2,b+4,8,'#686e73');line(a+2,b+7,5,'#686e73')}
  box(188,107,51,3,'#849cae');box(194,106,10,2,'#345bbe');box(215,106,9,2,'#db5653')
 }
 if(site===1){ // patient flow board
  box(160,68,105,39,'#eef3f6');box(162,70,8,8,'#e2525a');box(165,70,2,8,white);box(162,73,8,2,white)
  for(let r=0;r<5;r++){line(174,72+r*7,86,'#c3cfd8');box(176,74+r*7,14,3,'#465b75');box(196,74+r*7,10+rand(20),3,['#7fc4e8','#bfe3c0','#ffcb6a','#f0b3b3'][rand(4)])}
 }
 if(site===2){ // two branch displays and a ticker
  box(160,68,105,39,ink);for(let s of [162,214]){box(s,70,49,28,'#0f2540');for(let k=0;k<4;k++){box(s+4,74+k*6,12,3,'#7fb1e0');box(s+30,74+k*6,14,3,'#ffd27a')}}
 }
 if(site===3){ // SCADA mimic panel
  box(160,68,105,39,'#14202b')
  for(let x of [170,206,240]){box(x,76,16,22,'#33506a');box(x+1,77,14,20,'#1d3446')}
  line(186,90,20,'#5aa0c8');line(222,86,18,'#5aa0c8');line(164,94,6,'#5aa0c8');line(256,92,6,'#5aa0c8')
 }
 if(site===4){ // kanban columns with notes
  box(160,68,105,39,'#c9a87a');for(let c=0;c<3;c++){line(163+c*34,71,30,'#5a4632');for(let k=0;k<1+((c*2+1)%3)+1;k++)box(165+c*34+(k%2)*13,74+(k>>1)*11,11,9,['#fff17a','#ff9ec0','#9fe8c0','#9fd0ff'][(k+c)%4])}
 }
 if(site===5){ // corkboard notices and the county seal
  box(160,68,105,39,'#a87a4e');for(let k=0;k<6;k++){let a=166+k*14+(k>2?18:0),b=72+(k%2)*14;box(a,b,11,14,'#f2ead8');for(let l=0;l<3;l++)line(a+2,b+3+l*3,7,'#8a7a6a');box(a+5,b,2,2,'#c0392b')}
  g.fillStyle='#f2e2a8';g.beginPath();g.arc(214,88,9,0,7);g.fill();g.fillStyle='#2f5a3e';g.beginPath();g.arc(214,88,6,0,7);g.fill()
 }
}
function cabinet(){
 box(299,139,34,23,ink);box(301,142,30,18,'#5b6486')
 line(302,150,28,ink);box(312,144,9,2,white);box(312,153,9,2,white)
 box(303,122,13,17,'#d48443');box(305,124,22,15,white)
 box(302,128,27,12,gold);box(305,131,13,5,'#ffefc4');line(307,133,9,ink)
}
function reviewDesk(){
 if(site===0){for(let i=0;i<3;i++){box(76+3*i,214+4*i,18,12,ink);box(77+3*i,215+4*i,16,10,[light,gold,white][i])}line(85,226,11,'#33547a');line(85,229,7,'#33547a');return}
 for(let i=0;i<3;i++)box(78+i,220-i*3,18,4,['#e8e8e8','#d8dde4','#f2f2f2'][i])
 box(74,226,8,6,'#3a3f55');box(75,224,6,2,'#c9d0d8')
}
// Moving parts of the room.
function roomLife(t){
 if(outdoor){
  for(const x of [123,350]){const a=t/260+x;box(x+Math.cos(a)*7,86+Math.sin(a*1.3)*5,1,1,'#fff4c8')}
  if(!quiet&&hash(Math.floor(t/140))>.93)box(400,76,20,90,'#00000044')
  return
 }
 if(site===0)for(let i=0;i<7;i++)box(355+27*(i%2),81+8*((i+Math.floor(t/650))%7),2,2,gold)
 if(site===1){box(96,103,26,10,ink);box(97,104,24,8,'#102030');const n=String(41+Math.floor(t/9000)%50).padStart(3,'0');for(let k=0;k<3;k++)digit(101+k*7,105,+n[k],'#ff6a5a')}
 if(site===2){box(162,99,101,6,'#0a1324');const shift=Math.floor(t/60)%120;for(let k=0;k<8;k++)box(262-((shift+k*16)%101),101,9,2,k%3?'#7fe3a8':'#ffd27a')}
 if(site===3){
  for(let k=0;k<6;k++){const p=Math.floor(t/120+k*5)%40;box(186+p%20,90,1,1,'#bff3ff');box(222+(p+7)%18,86,1,1,'#bff3ff')}
  for(const [i,x] of [170,206,240].entries()){const lvl=10+Math.round(5*Math.sin(t/2000+i));box(x+1,77,14,20,'#1d3446');box(x+1,97-lvl,14,lvl,'#3a8fc0')}
  for(let k=0;k<4;k++)box(357+k*11,105,4,4,(Math.floor(t/700)+k)%4?['#4fd07a','#4fd07a','#ffcb3c','#4fd07a'][k]:'#2b3442')
  const p=Math.floor(t/90)%46;box(354,120,46,9,'#e9e2c8');for(let x=0;x<46;x++)box(354+x,124+Math.round(2*Math.sin((x+p)/4)),1,1,'#c0392b')
 }
 if(site===4){const ok=Math.floor(t/6000)%4!==3;box(237,99,28,8,ink);box(238,100,26,6,ok?'#1f6b45':'#7a2a2a');box(240,102,ok?20:9,2,ok?'#7be0a0':'#ff8a8a')}
 if(!quiet&&site===5&&hash(Math.floor(t/180))>.95)box(375,27,26,9,'#00000066')
}
const glyphs=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111']
function digit(x,y,d,c){for(let i=0;i<15;i++)if(glyphs[d][i]==='1')box(x+(i%3)*2,y+Math.floor(i/3),2,1,c)}

// The two exteriors share a drive aisle and bays, with scenery specific
// to the assignment. There are no indoor workstations in either yard.
function exterior(){
 const parking=outdoor==='Parking lot'
 box(0,100,432,188,'#242b43')
 for(let k=0;k<1700;k++)line(rand(432),100+rand(188),rand(4)+1,rand(2)?'#2d354d':'#1d243a')
 if(parking)branchFront()
 else loadingBay()
 // Pavement markings and reflected light along the driving lane.
 for(let x=0;x<432;x+=32)box(x,206,16,2,'#aa9469')
 for(const x of [103,264]){
   box(x,185,29,4,'#79829a')
   for(let i=0;i<8;i++)box(x+22+i,179+i,3,16-i*2,'#79829a')
 }
 for(let x=16;x<432;x+=78)box(x,221,2,67,'#949cb3')
 for(const x of [55,133,211,289,367]){
   box(x-19,278,38,5,ink);box(x-18,277,36,3,'#dcb45c')
   for(const dx of [-13,10])box(x+dx,277,4,3,'#474057')
 }
 parkedCars.forEach((x,i)=>prop(275,x-30,220,60,58,()=>car(x,i)))
 props.push([275,t=>{
   if(Math.floor(t/500)%2){for(const x of [187,231]){box(x,252,4,5,'#ffb43c');glow(x+2,254,8,'#ffb43c66')}}
   for(let k=0;k<3;k++){const p=(t/1400+k/3)%1;g.globalAlpha=.35*(1-p);box(232+p*10,270-p*18,4+p*6,3+p*4,'#9aa3b8');g.globalAlpha=1}
 }])
 for(const x of lampPosts)prop(158,x-55,45,110,164,()=>{
   const warm=x<210
   box(x-4,151,11,7,ink);box(x,76,3,78,ink);box(x+2,78,1,71,'#68728e')
   box(x-9,73,21,7,ink);line(x-8,73,19,'#7c8ab1')
   box(x-7,78,17,3,warm?'#ffe49e':'#baefff')
   glow(x,81,36,warm?'#ffa04088':'#58bfff88')
   glow(x,153,55,warm?'#ffb75138':'#5accff38')
 })
 if(parking)prop(153,280,120,60,48,foundDrive)
}
function car(x,i){
 const [paint,edge]=[['#317b77','#6cb6ad'],['#aa4648','#fa8470'],['#37476b','#7890bc']][i]
 // Rear view, with an extended roof on the van.
 const roof=i===0?221:226
 box(x-30,250,60,27,'#0b112496')
 for(const side of [-1,1]){
   box(x+side*20-4,252,8,23,ink)
   box(x+side*26-3,239,6,5,ink);line(x+side*26-3,239,6,edge)
 }
 box(x-25,roof+5,50,266-roof,ink);box(x-21,roof,42,7,ink)
 box(x-23,roof+5,46,261-roof,paint);box(x-19,roof+2,38,6,paint)
 line(x-19,roof+2,38,edge)
 box(x-20,roof+6,40,247-roof,'#0f172c')
 box(x-18,roof+7,36,243-roof,'#1b2c46')
 for(let j=0;j<6;j++)line(x-8-j,roof+7+j,5,'#2f425e')
 box(x-5,roof+5,10,2,'#ff897b')
 box(x-26,248,52,21,ink);box(x-24,249,48,16,paint)
 line(x-23,249,46,edge)
 for(const dx of [-24,13]){
   box(x+dx,252,11,6,'#612338');box(x+dx,252,11,3,'#f05460')
   line(x+dx,252,11,'#ffaca0')
 }
 box(x-8,256,16,7,ink);box(x-7,257,14,5,'#ced6da');line(x-5,259,10,'#626985')
 box(x-24,265,48,3,'#3e465a');line(x-22,265,44,'#72798d')
}
function branchFront(){
 // Credit union entrance, inset glass doors, copper fascia and street number.
 box(0,101,432,33,'#343c54')
 for(let x=0;x<432;x+=24)box(x,104,1,29,'#272d47')
 box(0,133,432,4,'#151c30');line(0,133,432,'#828da3')
 for(let i=0;i<6;i++)box(188,139+i*6,47,3,'#9da4b8')
 box(137,54,149,75,ink);box(140,56,143,71,'#70494c')
 for(let y=59;y<125;y+=5)line(140,y,143,'#4e3744')
 box(133,51,157,6,ink);line(134,51,155,'#b57460')
 box(145,58,133,19,'#1c283c')
 // Pixel lettering stays crisp when the canvas scales down.
 const letters={C:[7,4,4,4,7],O:[7,5,5,5,7],P:[7,5,7,4,4],E:[7,4,7,4,7],
   R:[6,5,6,5,5],L:[4,4,4,4,7],I:[7,2,2,2,7],N:[5,7,7,5,5]}
 ;[...'COPPERLINE'].forEach((c,i)=>letters[c].forEach((row,j)=>{
   for(let k=0;k<3;k++)if(row&(4>>k))box(176+i*9+k*2,63+j*2,2,2,'#ffcd88')
 }))
 for(let i=0;i<3;i++)box(155+i*5,67-i*3,3,6+i*3,'#fd975a')
 box(131,78,161,6,ink);box(133,78,157,3,'#d77b51')
 for(const x of [146,189,232]){
   box(x,85,39,41,ink);box(x+2,87,35,37,'#203559')
   box(x+3,88,33,4,'#496783');box(x+3,93,33,12,'#314d70')
   for(let j=0;j<10;j++)line(x+15-j,94+j,4,'#476987')
   box(x+18,86,3,40,ink)
   if(x===189){box(x+15,105,2,8,gold);box(x+22,105,2,8,gold)}
   else{box(x+4,113,31,2,'#607695');box(x+4,116,31,8,'#182339')}
   box(x+9,83,21,2,'#ffdf98');glow(x+19,87,22,'#ffb75552')
 }
 box(186,126,46,4,'#7a8197')
 // Blue parking sign and hedges.
 for(const x of [6,57,300,365]){
   box(x,113,46,12,'#0d2b35')
   for(let i=0;i<20;i++)box(x+rand(42),109+rand(9),5,5,['#1a4246','#246058','#31816c'][rand(3)])
   box(x-1,124,48,4,'#60637a')
 }
 prop(154,372,66,29,88,()=>{
  box(385,82,3,72,ink);box(372,66,29,35,white);box(374,68,25,31,'#2866af')
  box(380,73,4,21,white);box(384,73,8,4,white);box(390,76,4,8,white);box(384,83,8,4,white)
 })
}
function foundDrive(){
 // Walt has marked the find with a cone. Keep the connector visible on mobile.
 const x=316,y=144
 glow(x,y,22,'#f4c45155')
 box(x-13,y-4,26,12,ink);box(x-12,y-3,24,9,'#aab9c7')
 box(x-6,y-5,19,12,'#59341c');box(x-5,y-4,17,10,gold)
 line(x-4,y-3,15,'#fff5bd');box(x+6,y-1,4,4,ink)
 for(const dy of [-2,2])box(x-10,y+dy,2,2,'#37425d')
 box(283,149,17,4,'#121626')
 for(let i=0;i<15;i++)box(290-(i>>2),134+i,3+2*(i>>2),1,i>=6&&i<=9?white:'#ff8542')
}
function loadingBay(){
 for(let x=0;x<432;x+=22){box(x,81,3,42,'#111627');box(x,80,3,2,'#8191ad')}
 for(let y of [86,94,102,110,118])line(0,y,432,'#71758c')
 for(let x=4;x<432;x+=5)box(x,87,1,31,'#4b5067')
 for(let x of [47,92,147,260,385])props.push([148,()=>{box(x,127,6,18,'#ffb747');box(x,132,6,4,ink);box(x-2,145,10,3,ink)}])
 // Dock shutters and hazard stripes.
 box(162,61,105,76,ink);box(166,65,97,67,'#59647b')
 for(let y=71;y<=130;y+=6)line(166,y,97,'#303b53')
 for(let x=164;x<264;x+=12)box(x,132,6,4,gold)
 line(175,64,78,white)
 prop(160,296,118,40,42,pallet)
}
function pallet(){
 box(296,152,40,6,'#7a5a3a');for(let x=298;x<334;x+=8)box(x,157,4,3,'#5a3e26')
 for(let [x,y,w,h] of [[298,136,16,16],[314,136,18,16],[302,122,22,14]]){box(x,y,w,h,'#3a2a1a');box(x+1,y+1,w-2,h-2,'#c89a62');line(x+1,y+h/2,w-2,'#a77c48')}
 box(306,119,16,19,'#985535');box(308,121,12,15,white)
 box(311,118,6,4,'#8292ac')
 for(let r=0;r<3;r++)line(310,125+r*3,8,'#65829a')
}

// Actors and motion.
const player={x:212,y:208,path:[],phase:0},walker={x:300,y:200,path:[],phase:0,until:0}
const speed=160
let done,steering,glide=null,ramp=0,quiet=false,focus=0,highlight=-1,lastFrame=null
const spots=[[212,208],[212,184],[312,176],[364,256],[64,272],[140,200],[300,200],[260,264],[120,264]]
let stations=[],labelText=[],onStation=()=>{}
const shortcuts=['Talk','Records','LanternOS','Mastery','Reviews']
// The game owns input and draws station labels; it registers what a
// station does when the player arrives.
export function setStationHandler(fn){onStation=fn}
export function stop(){player.path.length=0;steering=null;glide=null;done=null}
export function reset(){
 stop();lastFrame=null
 Object.assign(player,{x:212,y:208,phase:0})
 Object.assign(walker,{x:300,y:200,path:[],phase:0,until:performance.now()+2500})
}

let painted=false
export function setWorld(id,point,reduced,who,ext,action){
 if(id!==site||!painted||outdoor!==ext||guide!==who){
   site=id;outdoor=ext;guide=who;reset();paintSky();paintRoom();painted=true
   stations=stationsFor(outdoor)
   highlight=-1
 }
 focus=point;quiet=reduced
 labelText=stations.map((_,i)=>{
   const idle=outdoor?(outdoor==='Parking lot'?'USB drive':'Clipboard'):shortcuts[i]
   return i===point?action:i===0?who.split(' ')[0]:idle
 })
}
export function setLabels(list){labelText=list}
export function setReducedMotion(reduced){quiet=reduced}

export const position=()=>[player.x,player.y]
// Restore the suspended player after switching a temporary debug world.
export function restorePosition(x,y){stop();Object.assign(player,{x,y,phase:0})}
export function move(u,v,callback){
 stop()
 player.path=route(position(),[u,v],outdoor,site)
 const [a,b]=player.path.at(-1)??position()
 // A nearest-floor fallback must not activate an unreachable station.
 if(a===u&&b===v)done=callback
}
export function walk(i,cb=()=>onStation(i)){if(stations[i])move(...stations[i].stand,cb)}
export function closest(){
 if(!stations.length)return null
 const {x,y}=player
 return stations.map((s,i)=>[stationDistance(s,x,y),i]).sort((a,b)=>a[0]-b[0])[0][1]
}
// A held direction takes over from any automatic walk immediately. Each
// sample is consumed by one render, so releasing never queues extra steps.
export function step(dx,dy){
 stop()
 steering=[dx,dy]
}
// A flick keeps walking that way until something blocks the player.
export function flick(dx,dy){stop();if(dx||dy)glide=[dx,dy]}
function advance(dt,instantTravel){
 const dir=steering||glide
 if(!dir){ramp=0;return follow(player,instantTravel?Infinity:speed*dt)}
 // Ease in over a few frames so a tap of the pad nudges and a hold runs.
 ramp=Math.min(1,ramp+dt/.12)
 const want=speed*dt*(.35+.65*ramp)
 const [x,y]=steer(position(),dir,want,outdoor,site)
 const moved=Math.hypot(player.x-x,player.y-y)
 player.x=x;player.y=y;steering=null
 if(glide&&moved<want*.8)glide=null
 return moved
}
// Taps arrive in stage coordinates (0..432, 0..288).
export const stationAtPoint=(u,v)=>stationAt(stations,u,v)
export function tap(u,v,select=walk){
 const index=stationAtPoint(u,v)
 if(index>=0)select(index)
 else move(u,v)
 return index
}
export function hover(u,v){highlight=u==null?-1:stationAt(stations,u,v);return highlight}
export function interactNearest(){const i=closest();if(i!=null)walk(i)}
export const moving=()=>player.path.length>0||!!steering||!!glide
// Station labels for the game to draw: stage position, text, state.
export function hud(){
 const near=closest(),{x,y}=player
 return stations.map(({pin:[u,v]},i)=>({x:u,y:v,text:labelText[i]||'',objective:i===focus,
  near:highlight===i||(i===near&&stationDistance(stations[i],x,y)<16)}))
}

// Someone else on shift strolls between spots and pauses at each.
function stroll(now,dt){
 if(walker.path.length){
  walker.phase+=follow(walker,56*dt)/4
  if(!walker.path.length)walker.until=now+2500+hash(Math.floor(now/53))*4000
  return
 }
 if(now<walker.until)return
 const options=(outdoor?[[140,200],[252,192],[392,192],[40,208],[128,264],[276,268]]:spots).filter(([a,b])=>walkable(a,b,outdoor,site)&&Math.hypot(a-walker.x,b-walker.y)>30)
 const target=options[Math.floor(hash(Math.floor(now/97))*options.length)]
 walker.path=route([walker.x,walker.y],target,outdoor,site)
}

export function render(now,instantTravel=false){
 if(!painted)return stage
 // Cap the catch-up after a background tab or a paused game.
 const dt=lastFrame==null?0:Math.max(0,Math.min(.05,(now-lastFrame)/1000))
 lastFrame=now
 const moved=advance(dt,instantTravel)
 player.phase+=moved/4
 stroll(now,dt)
 const t=now,x=Math.round(player.x),y=Math.round(player.y)
 g=stage.getContext('2d')
 g.drawImage(sky,0,0)
 skyLife(t)
 g.drawImage(room,0,0)
 roomLife(t)
 if(player.path.length){
  const [u,v]=player.path.at(-1).map(Math.round)
  for(const sign of [-1,1]){
   line(u-3,v+3*sign,7,light)
   box(u+5*sign,v-1,1,3,light)
  }
 }
 const blinkAt=k=>(t+k*977)%4300<130
 const actors=props.slice()
 const host=roles[guide]??2
 actors.push([151,()=>person(67,151-Math.floor(t/1400)%2,host,false,blinkAt(1))])
 if(!outdoor)actors.push([operatorSeat[1]+5,()=>seated(...operatorSeat,seatedBy[site],t)])
 const who=outdoor?19:site===0&&host===1?2:walkerBy[site]
 actors.push([walker.y,()=>person(Math.round(walker.x),Math.round(walker.y),who,walker.path.length>0,blinkAt(2),walker.phase)])
 actors.push([player.y,()=>person(x,y,0,moved>0,blinkAt(3),player.phase)])
 actors.sort((a,b)=>a[0]-b[0]).forEach(([,draw])=>draw(t))
 // Keep the player easy to follow even behind a tall prop or another staffer.
 for(let i=0;i<4;i++)line(x-4+i,y-39+i,9-i*2,light)
 if(!player.path.length&&done){const cb=done;done=null;cb()}
 return stage
}

// Lets the intro draw cast members with the same sprites.
export function sprite(ctx,px,py,n,walking=false,phase=0,blink=false){const old=g;g=ctx;person(px,py,n,walking,blink,phase);g=old}
