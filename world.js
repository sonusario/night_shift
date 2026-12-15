// Night Shift pixel stage, rendered at a fixed game resolution.
const canvas=document.querySelector('#world'),g=canvas.getContext('2d')
let seed=23
function rand(n){seed=seed*16807%2147483647;return Math.floor(seed/2147483647*n)}
function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.floor(x),Math.floor(y),w,h)}
function glow(x,y,r,c){let grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,c);grad.addColorStop(1,'transparent');box(x-r,y-r,2*r,2*r,grad)}
const ink='#0b1021',light='#81fff1',gold='#ffcb68',white='#ecf7ff'
function line(x,y,w,c){box(x,y,w,1,c)}
function desk(x,y,w){
 box(x-3,y+6,w+6,24,'#090e2066')
 box(x,y,w,26,ink);box(x+2,y+2,w-4,22,'#393a59');box(x+4,y+14,w-8,10,'#292b46')
 box(x+1,y+1,w-2,12,'#966057');box(x+1,y+1,w-2,2,'#d48e6a');box(x+1,y+12,w-2,2,'#ffc184')
 for(let i=5;i<w-8;i+=11)line(x+i,y+5+rand(6),6,'#744659')
 for(let i=6;i<w-6;i+=15)box(x+i,y+16,2,8,'#52506a')
}
function pc(x,y,alt=false){
 const c=alt?'#e592ff':light
 box(x+8,y-5,5,6,ink);box(x+5,y,11,2,ink);box(x,y-17,21,15,ink);box(x+2,y-15,17,10,'#174564')
 line(x+2,y-15,17,c)
 for(let i=0;i<4;i++)line(x+3,y-13+2*i,3+rand(11),i===1?gold:c)
 box(x+2,y+4,17,4,'#202138');for(let i=0;i<7;i++)box(x+3+i*2,y+5,1,2,'#91a6c3')
 glow(x+10,y-8,23,alt?'#b754ff48':'#47fff544')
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
function person(x,y,n,walking=false){
 let skin=['#f4b17d','#c68057','#b66d49','#f1ae82'][n],shirt=['#36d5c6','#6886d9','#e18b4c','#987ff3'][n],hair=['#38243f','#b0b9c9','#241b35','#7e393d'][n]
 let stride=walking?Math.round(Math.sin(Date.now()/75)*2):0
 box(x-9,y-2,19,4,'#070b1aa0');box(x-6,y-11,13,9,ink)
 for(let i of [-1,1]){box(x+i*4-3,y-5+stride*i,6,6,ink);line(x+i*4-2,y-1+stride*i,4,'#9aa6c9')}
 box(x-8,y-17,17,11,ink);box(x-7,y-16,15,7,shirt);box(x-5,y-12,11,6,shirt)
 box(x-1,y-15,3,9,'#253453');box(x+3,y-12,3,4,white)
 for(let i of [-8,6])box(x+i,y-10,3,4,skin)
 box(x-8,y-29,17,14,ink);box(x-6,y-31,13,3,ink)
 box(x-6,y-25,13,10,skin);box(x-7,y-28,15,5,hair);box(x-5,y-30,11,3,hair)
 box(x-7,y-25,3,5,hair);box(x+6,y-25,2,5,hair);box(x-4,y-24,4,2,hair)
 line(x-4,y-29,8,n===1?white:'#815477')
 for(let i of [-3,3])box(x+i,y-21,2,3,ink)
 if(n===1){box(x-8,y-30,17,5,'#364883');box(x-6,y-32,13,3,'#485991');box(x-1,y-30,3,3,gold);box(x-6,y-17,13,4,hair);line(x-2,y-17,5,ink)}
 if(n===2){box(x-10,y-26,4,13,hair);box(x+7,y-26,4,13,hair);line(x-5,y-22,12,ink)}
}
function chair(x,y){box(x-7,y-15,15,16,ink);box(x-9,y-14,19,9,ink);box(x-7,y-13,15,8,'#414c75');line(x-6,y-13,13,'#7387b7');box(x-2,y-1,5,5,ink);box(x-7,y+3,15,2,ink)}
function rack(x,y){
 box(x,y,25,61,ink);box(x+1,y+1,23,58,'#39446b');line(x+1,y+1,23,'#91aac6')
 for(let j=0;j<7;j++){box(x+3,y+4+j*8,19,6,'#10172c');line(x+5,y+6+j*8,9,'#465e81')
 for(let i=0;i<2;i++)box(x+16+i*3,y+6+j*8,2,2,rand(5)?light:gold)}
}
let base,site=0,guide=1,outdoor=false
function paint(){
 seed=585+site;let accent=[light,'#81edaa',gold,'#5cc6ff','#e498ff','#ffc696'][site]
 let sky=g.createLinearGradient(0,0,0,102)
 ;['#111733','#37316d','#99508e','#ff9574'].forEach((c,i)=>sky.addColorStop(i/3,c))
 box(0,0,432,110,sky)
 for(let i=0;i<110;i++)box(rand(432),rand(64),1,1,'#ffead8')
 glow(309,34,34,'#ffe5ab44')
 for(let y=-11;y<=11;y++){let a=Math.round(Math.sqrt(124-y*y));line(309-a,34+y,2*a, '#fff0bc')}
 for(let k=0;k<3;k++)for(let x=-5;x<432;){
 let w=10+rand(27),y=49+k*16+rand(26)-rand(24),c=['#55396e','#302e5a','#191f40'][k]
 box(x,y,w,110-y,c);box(x+4,y-5,w-10,6,c)
 if(rand(3)===0){box(x+6,y-16,1,14,c);box(x+6,y-17,1,2,'#ff7279')}
 for(let u=3;u<w-2;u+=5)for(let v=y+3;v<101;v+=6)if(rand(3))box(x+u,v,2,3,['#ef9488','#8385cc','#ffc587','#55446f'][rand(4)])
 x+=w+rand(6)}
 if(outdoor){dock();base=g.getImageData(0,0,432,288);return}
 for(let i=0;i<432;i+=72){box(i,0,5,110,ink);box(i+5,0,2,110,'#424064');box(i+8,0,2,100,'#ffffff11')}
 box(0,0,432,7,ink);box(0,96,432,28,ink);box(0,98,432,4,'#5a5178');box(0,102,432,16,'#292943');line(0,117,432,'#605679')
 for(let y=123;y<294;y+=15)for(let x=0;x<432;x+=24){
 box(x,y,24,15,'#24283e');box(x+1,y+1,23,14,['#343754','#383956','#363653','#343451'][rand(4)]);line(x+1,y+1,23,'#474467')}
 for(let x of [0,420]){box(x,0,12,288,ink);box(x+2,0,7,288,'#363555');box(x+4,116,3,145,accent)}
 for(let x of [43,184,388]){box(x,0,2,29,ink);box(x-13,27,28,5,ink);box(x-11,31,24,3,'#ffdd99');glow(x,35,32,'#ffc75c55')}
 box(148,61,134,53,ink);box(150,63,130,49,'#4a557a');box(152,65,126,45,'#0b243c')
 for(let x=154;x<277;x+=5)box(x,67,1,41,'#123653')
 for(let y=68;y<109;y+=5)line(154,y,122,'#123653')
 for(let i=0;i<62;i++){let v=rand(4)+Math.round(4*Math.sin(i*.21)+3*Math.sin(i*.5));box(158+i,89+v,1,3,accent);box(158+i,99+rand(4),1,2,'#649ff2')}
 for(let i=0;i<12;i++){let h=rand(22)+2;box(226+i*4,104-h,3,h,'#337b96')}
 box(224,105,53,5,'#0b243c');for(let x=227;x<274;x+=6)line(x,72,4,rand(2)?gold:accent)
 line(158,71,21,accent);line(158,74,33,'#5281ab');glow(212,96,60,'#30faff24')
 rack(351,76);rack(378,76);pot(333,133);pot(26,135)
 desk(143,135,145);pc(152,140);pc(176,140,true);pc(224,140);pc(248,140);lamp(278,142)
 chair(179,166);person(234,166,2);chair(234,169)
 desk(35,151,76);pc(79,156);lamp(46,157);box(58,155,13,7,white);line(59,157,9,'#7284bb')
 pot(23,182)
 box(127,185,178,72,'#161d36');box(129,187,174,68,'#385066');box(131,189,170,64,'#23374e')
 for(let x=134;x<300;x+=4)box(x,190,1,62,'#294056')
 for(let y of [193,247])line(136,y,160,'#588597')
 desk(332,204,73);pc(341,209);pc(365,209,true);lamp(396,211);chair(365,236)
 pot(406,251);pot(318,228)
 desk(29,230,79);pc(39,235,true);pc(63,235);lamp(97,236);chair(61,262)
 for(let x of [19,121,303,396])pot(x,283)
 for(let x of [145,260]){box(x,271,28,10,ink);box(x+1,272,26,3,accent);glow(x+14,269,19,'#5dfff644')}
 box(0,282,432,6,ink);box(187,274,57,14,'#1a2138');for(let y=276;y<288;y+=4)line(188,y,55,'#515e7c')
 if(site===1){box(302,90,6,20,white);box(295,97,20,6,white)}
 if(site===2)for(let x of [27,48,69,90,111]){box(x,201,4,12,'#f6c287');box(x-2,211,8,2,ink);if(x!==111)box(x+4,203,17,2,'#bb5e58')}
 if(site===3)for(let x of [26,40,54,68,82,96]){box(x,69,12,48,ink);box(x+2,72,8,43,'#40709a');box(x+2,75+rand(25),8,13,'#6ce5f4');box(x,111,12,2,'#7693ac')}
 if(site===4)for(let x of [26,54,82]){box(x,81,26,22,ink);box(x+2,83,22,18,'#382e62');for(let i=0;i<5;i++)line(x+5,85+i*3,5+rand(11),i%2?light:'#ffa8fa')}
 if(site===5)for(let x of [23,48,73,98]){box(x,67,25,46,'#423145');for(let y of [70,84,98]){for(let j=0;j<5;j++)box(x+3+j*4,y,3,11,['#e59c64','#967795','#91cdc4'][rand(3)]);line(x,y+11,25,'#ad6f52')}}
 base=g.getImageData(0,0,432,288)
}
export const spots=[[89,186],[300,150],[361,252],[210,177],[64,268]]
let x=212,y=230,tx=x,ty=y,focus=0,done,quiet=false
export function move(u,v,cb){tx=Math.max(20,Math.min(411,u));ty=Math.max(148,Math.min(274,v))
 for(const [a,b,c,d] of [[21,120,119,183],[134,110,289,175],[322,195,415,244],[20,225,115,264]]){
 if(tx>a&&tx<c&&ty>b&&ty<d)ty=ty<(b+d)/2&&b>148?b:d}
 done=cb}
export function setWorld(id,point,reduced,who,ext){guide=who;if(id!==site||!base||outdoor!==ext){if(ext){y=ty=196}site=id;outdoor=ext;paint()}focus=point;quiet=reduced}
export function reset(){move(212,230);x=tx;y=ty}
export function walk(i,cb){move(...spots[i],cb)}
export function closest(){return spots.map(([a,b],i)=>[Math.hypot(x-a,y-b),i]).sort((a,b)=>a[0]-b[0])[0][1]}
canvas.onclick=e=>{
 const r=canvas.getBoundingClientRect(),a=(e.clientX-r.left)*432/r.width,b=(e.clientY-r.top)*288/r.height
 const i=[[67,149],[300,131],[365,214],[221,135],[62,234]].findIndex(([u,v],i)=>Math.abs(a-u)<36&&Math.abs(b-v)<(i===focus?62:28))
 if(i>=0)window.interact(i);else move(a,b)
}
export function step(a,b){move(tx+a*12,ty+b*12)}
function tick(){
 if(!base||document.hidden)return
 let d=Math.hypot(tx-x,ty-y)
 if(d<4||quiet){x=tx;y=ty;if(done){let f=done;done=null;f()}}
 else{x+=4*(tx-x)/d;y+=4*(ty-y)/d}
 g.putImageData(base,0,0)
 person(67,151,focus===0?guide:1);if(!outdoor)box(54,151,26,4,'#966057');person(300,148,3)
 person(Math.round(x),Math.round(y),0,d>4)
 let float=quiet?0:Math.round(Math.sin(Date.now()/300)*2)
 let [a,b]=[[67,102],[300,100],[365,175],[210,94],[62,197]][focus]
 b+=float;glow(a,b,21,'#ffcf5344')
 box(a-9,b-10,19,20,ink);box(a-7,b-12,15,24,ink);box(a-7,b-9,15,17,gold);box(a-5,b-10,11,20,gold)
 for(let i=0;i<5;i++)line(a-4+i,b+9+i,9-2*i,gold)
 box(a-1,b-7,3,9,ink);box(a-1,b+4,3,3,ink)
 for(let i=0;i<4;i++)line(x-4+i,y-41+i+float,9-i*2,light)
 if(!quiet&&!outdoor)for(let i=0;i<7;i++)box(355+27*(i%2),81+8*((i+Math.floor(Date.now()/650))%7),2,2,gold)
}
setInterval(tick,33)

// The loading dock uses the same five interaction anchors as the SOC.
function dock(){
 box(0,94,432,194,'#252b42')
 for(let k=0;k<1500;k++)line(rand(432),97+rand(190),rand(4),rand(2)?'#2e354b':'#1e2338')
 for(let x=0;x<432;x+=22){box(x,81,3,42,'#111627');box(x,80,3,2,'#8191ad')}
 for(let y of [86,94,102,110,118])line(0,y,432,'#71758c')
 for(let x=4;x<432;x+=5)box(x,87,1,31,'#4b5067')
 for(let x=2;x<432;x+=32)line(x,207,17,'#cab17d')
 for(let x=36;x<410;x+=66)box(x,224,2,55,'#7b8197')
 for(let x of [20,123,324,409]){
 box(x,77,3,86,ink);box(x-3,158,9,8,'#495374');box(x-8,76,19,6,ink);box(x-6,79,15,3,'#ffe49e')
 glow(x,84,36,'#ffa04088');glow(x,154,55,'#ffb75138')}
 for(let x of [47,92,147,260,385]){box(x,127,6,18,'#ffb747');box(x,132,6,4,ink);box(x-2,145,10,3,ink)}
 for(let x of [53,280,350]){box(x,150,39,17,'#121a2d');box(x+2,152,35,8,'#596781');line(x+2,152,35,'#8899b7')}
 for(let x of [128,202,272]){
 box(x-4,245,50,32,ink);box(x,227,42,44,ink);box(x+2,229,38,40,x===202?'#a7544d':'#48668c')
 box(x+5,238,32,13,'#142437');box(x+7,239,10,2,'#56788c')
 box(x+3,263,8,4,'#ffe7a6');box(x+31,263,8,4,'#ffe7a6');box(x+14,265,14,4,ink)}
 desk(175,137,69);pc(198,142);desk(330,204,70);pc(348,211);lamp(389,211)
 desk(41,230,60);pc(59,235);box(288,156,14,7,gold);line(291,158,7,ink)
}
