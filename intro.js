// Opening scene for a first launch: arrival, title, the five clients, and
// meeting Priya on the floor. Click or press Space for the next shot,
// Escape or the button to skip. Reduced motion drops camera moves and rain.
import {sprite} from './world.js'

const W=432,H=288,BAR=26
const shots=[0,7000,11500,19000,27000,28000]
const captions=[
 [600,'22:00. A converted warehouse on the harbor.'],
 [4000,'Your first night on the job.'],
 [7200,''],
 [11800,'Harbor Street Clinic.'],[13000,'Copperline Credit Union.'],[14200,'Brightwater Municipal Water.'],[15400,'Paperkite.'],[16600,'Ridgeway County Records.'],
 [17800,'When they close for the night, Lantern keeps watch.'],
 [19200,''],
 [21600,'Priya: “You must be the new analyst. I’m Priya. I run nights.”'],
 [24300,'Priya: “Walt will badge you in at the front desk. Then the floor is yours.”'],
 [27000,'']
]
let g
function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.floor(x),Math.floor(y),w,h)}
function glow(x,y,r,c){const s=g.createRadialGradient(x,y,0,x,y,r);s.addColorStop(0,c);s.addColorStop(1,'transparent');g.fillStyle=s;g.fillRect(x-r,y-r,2*r,2*r)}
let seed=7
const rand=n=>{seed=seed*16807%2147483647;return Math.floor(seed/2147483647*n)}
const ease=p=>p<0?0:p>1?1:1-(1-p)*(1-p)

// Shot A backdrop, wider than the screen so the camera can pan.
function street(){
 const c=document.createElement('canvas');c.width=560;c.height=H;g=c.getContext('2d');seed=7
 const sky=g.createLinearGradient(0,0,0,200);['#05081a','#0d1230','#2a2350','#46305c'].forEach((x,i)=>sky.addColorStop(i/3,x));box(0,0,560,200,sky)
 for(let i=0;i<120;i++)box(rand(560),rand(120),1,1,'#cbd6ff')
 glow(470,52,30,'#e8edff33');g.fillStyle='#eef2ff';g.beginPath();g.arc(470,52,10,0,7);g.fill()
 for(let k=0;k<2;k++)for(let x=-4;x<560;){const w=14+rand(30),y=110+k*22+rand(30),col=['#211d42','#151834'][k];box(x,y,w,200-y,col)
  for(let u=3;u<w-2;u+=5)for(let v=y+3;v<196;v+=6)if(!rand(3))box(x+u,v,2,3,['#ffcf8a','#9fb0ff','#ffe2b0'][rand(3)]);x+=w+rand(5)}
 // Lantern's warehouse.
 box(250,96,230,110,'#3a2430');for(let y=98;y<206;y+=5)for(let x=250+(y%10?0:6);x<480;x+=12)box(x,y,11,4,'#5a3038')
 box(244,90,242,8,'#24151f')
 for(let x=262;x<470;x+=42){box(x,116,30,40,'#1a1420');box(x+2,118,26,36,'#ffd58a');box(x+14,118,2,36,'#1a1420');box(x+2,135,26,2,'#1a1420');glow(x+15,136,30,'#ffc66a33')}
 box(330,166,40,40,'#1a1420');box(333,169,34,37,'#ffe2a8');box(349,169,2,37,'#1a1420')
 box(300,60,100,26,'#151a2c');box(302,62,96,22,'#0c101f')
 g.font='bold 13px monospace';g.fillStyle='#ffca68';g.fillText('LANTERN',322,78)
 box(310,66,7,3,'#ffca68');box(309,69,9,10,'#ffca68');box(311,71,5,6,'#fff4c8');glow(313,73,20,'#ffca6866')
 // Street and lamps.
 box(0,206,560,82,'#1c2133');box(0,206,560,3,'#3a4058');for(let x=0;x<560;x+=40)box(x,246,20,2,'#cab17d')
 for(let x of [80,230,520]){box(x,140,3,66,'#151a2c');box(x-4,138,14,4,'#151a2c');box(x-2,141,10,2,'#ffe49e');glow(x+2,150,40,'#ffb75144')}
 return c
}
function bus(x,y,open){
 box(x,y,118,44,'#0b1021');box(x+2,y+2,114,38,'#2f6f8f');box(x+2,y+30,114,10,'#21506a')
 for(let k=0;k<5;k++){box(x+8+k*20,y+8,16,14,'#ffe9b8');box(x+8+k*20,y+8,16,2,'#fff8e0')}
 box(x+104,y+8,10,22,open?'#ffe9b8':'#1a3448');box(x+112,y+30,6,4,'#fff4c8');glow(x+124,y+32,20,'#fff4c855')
 for(const w of [x+18,x+90]){g.fillStyle='#0b1021';g.beginPath();g.arc(w,y+44,8,0,7);g.fill();g.fillStyle='#5a6070';g.beginPath();g.arc(w,y+44,3,0,7);g.fill()}
}
// Shot C panel for one client.
function client(i,x,y,on,t){
 box(x,y,80,120,'#0b1021');box(x+2,y+2,76,116,on?'#141a36':'#07091a')
 if(!on)return
 const k=x+40
 if(i===0){box(x+12,y+58,56,52,'#d8dde4');box(x+16,y+64,48,6,'#7fc4e8');for(let r=0;r<3;r++)for(let c=0;c<4;c++)box(x+18+c*12,y+76+r*10,7,6,'#ffe2a8');box(k-6,y+40,12,12,'#e2525a');box(k-2,y+40,4,12,'#fff');box(k-6,y+44,12,4,'#fff')}
 if(i===1){box(x+10,y+60,60,50,'#4a4f66');box(x+8,y+54,64,6,'#6a7088');g.fillStyle='#6a7088';g.beginPath();g.moveTo(x+8,y+54);g.lineTo(k,y+38);g.lineTo(x+72,y+54);g.fill();for(let c=0;c<4;c++)box(x+16+c*14,y+64,5,40,'#8a90a8');g.fillStyle='#b87333';g.beginPath();g.arc(k,y+48,4,0,7);g.fill()}
 if(i===2){box(x+2,y+96,76,22,'#0b1229');for(const c of [x+8,x+42]){box(c,y+84,30,12,'#20304f');box(c+1,y+82,28,3,'#6ca9c8')}box(x+60,y+30,2,66,'#26304d');if(Math.floor(t/600)%2){box(x+59,y+28,4,4,'#ff5a63');glow(x+61,y+30,8,'#ff5a6366')}}
 if(i===3){box(x+18,y+20,30,90,'#1b2a4a');for(let r=0;r<12;r++)for(let c=0;c<4;c++)if((r*4+c+Math.floor(t/400))%7)box(x+21+c*7,y+24+r*7,4,4,'#9fd0ff');g.fillStyle='#ffcb68';g.beginPath();g.moveTo(x+58,y+30);g.lineTo(x+66,y+38);g.lineTo(x+58,y+46);g.lineTo(x+50,y+38);g.fill();box(x+57,y+46,1,20,'#c9d0e2')}
 if(i===4){box(x+12,y+64,56,46,'#3a3d5a');for(let c=0;c<5;c++)box(x+16+c*10,y+70,5,40,'#5a5e7e');g.fillStyle='#3a3d5a';g.beginPath();g.arc(k,y+60,16,Math.PI,0);g.fill();box(k-4,y+48,8,8,'#f4e3a8')}
 box(x+2,y+108,76,10,'#0b1021')
}
function soc(t,enter){
 box(0,0,W,H,'#0b0f1e')
 for(let y=150;y<H;y+=15)for(let x=0;x<W;x+=24){box(x,y,24,15,'#1e2236');box(x+1,y+1,23,14,'#282c45')}
 // SIEM wall.
 box(40,34,352,104,'#05070f')
 for(let r=0;r<2;r++)for(let c=0;c<4;c++){const sx=46+c*86,sy=40+r*48;box(sx,sy,80,42,'#0f2235')
  for(let l=0;l<6;l++){const w=10+((l*7+c*5+r*3+Math.floor(t/300))%50);box(sx+4,sy+4+l*6,w,2,(l+c+r)%5?'#5ad8d0':'#ffcb68')}
  if(r===0&&c===2&&Math.floor(t/450)%2){box(sx,sy,80,2,'#ff5a63');box(sx,sy+40,80,2,'#ff5a63');box(sx+60,sy+6,14,8,'#ff5a63')}}
 glow(216,90,180,'#47fff522')
 box(60,170,140,20,'#3a3a59');box(60,170,140,6,'#966057');box(232,170,140,20,'#3a3a59');box(232,170,140,6,'#966057')
 for(const px of [80,130,252,320]){box(px,156,24,16,'#0b1021');box(px+2,158,20,11,'#174564');glow(px+12,164,20,'#47fff533')}
 const walkP=ease((t-19400)/2200),px=enter?Math.round(-20+210*walkP):190
 sprite(g,250,246,2,false,0,(t%4000)<120)
 sprite(g,px,250,0,enter&&walkP<1,Math.floor(t/25))
}

export function playIntro({reduced=false,cue=()=>{},ui}={}){
 return new Promise(resolve=>{
  const shell=document.createElement('div');shell.id='intro';shell.setAttribute('role','dialog');shell.setAttribute('aria-label','Opening scene')
  // Everything, captions and Skip included, is drawn in the canvas. The live
  // region only mirrors the caption for screen readers.
  shell.innerHTML='<canvas width="864" height="576"></canvas><p class="caption sr" aria-live="polite"></p>'
  document.body.append(shell)
  const canvas=shell.querySelector('canvas'),ctx=canvas.getContext('2d'),caption=shell.querySelector('.caption');ctx.scale(2,2);ctx.imageSmoothingEnabled=false
  const back=street();let start=performance.now(),offset=0,last='',raf,ended=false,titled=false,socLayer
  const drops=Array.from({length:70},(_,i)=>[(i*53)%W,(i*97)%H])
  function end(){if(ended)return;ended=true;if(ui)ui.introCommand=null;cancelAnimationFrame(raf);document.removeEventListener('keydown',key);shell.classList.add('out');setTimeout(()=>{shell.remove();resolve()},reduced?0:450)}
  function next(){const t=performance.now()-start+offset,n=shots.find(s=>s>t+50);if(n==null||n>=shots[4])return end();offset+=n-t}
  if(ui)ui.introCommand=k=>{if(k==='Back'||k==='Pause')end();if(k==='Enter'||k==='Use')next()}
  function key(e){if(e.repeat)return;if(e.key==='Escape'){e.preventDefault();end()}else if(e.key===' '||e.key==='Enter'){e.preventDefault();next()}}
  document.addEventListener('keydown',key)
  canvas.onclick=e=>{const r=canvas.getBoundingClientRect(),u=(e.clientX-r.left)/r.width*W,v=(e.clientY-r.top)/r.height*H;if(u>W-70&&v<BAR)end();else next()}
  function frame(now){
   raf=requestAnimationFrame(frame)
   const t=now-start+offset
   if(t>=shots[5])return end()
   g=ctx
   if(t<shots[1]){
    const pan=reduced?120:Math.round(120*ease(t/6500))
    g.drawImage(back,-pan,0)
    const arrive=reduced?1:ease((t-500)/3000)
    bus(Math.round(-140+300*arrive)-pan,196,t>4000)
    if(t>4300){const p=reduced?1:ease((t-4300)/2500);sprite(g,Math.round(275+75*p)-pan,240-Math.round(30*p),0,p<1,Math.floor(t/25))}
    if(!reduced)for(const d of drops){const y=(d[1]+t/3)%H,x=(d[0]-t/30)%W;box((x+W)%W,y,1,5,'#8fa6d855')}
   }else if(t<shots[2]){
    box(0,0,W,H,'#03040a')
    if(t>7600&&!titled){titled=true;cue()}
    const a=reduced?1:Math.min(1,(t-7600)/900)
    g.globalAlpha=Math.max(0,a);glow(216,110,60+Math.sin(t/300)*4,'#ffca6855')
    box(209,92,14,5,'#ffca68');box(206,97,20,22,'#ffca68');box(210,101,12,14,'#fff4c8');box(213,119,6,4,'#ffca68')
    g.globalAlpha=Math.max(0,reduced?1:Math.min(1,(t-8200)/800));g.font='bold 30px monospace';g.textAlign='center';g.fillStyle='#eef3ff';g.fillText('Night Shift',216,160)
    g.globalAlpha=Math.max(0,reduced?1:Math.min(1,(t-9200)/800));g.font='11px monospace';g.fillStyle='#a3afc3';g.fillText('Lantern Security · overnight monitoring',216,182);g.textAlign='left';g.globalAlpha=1
   }else if(t<shots[3]){
    box(0,0,W,H,'#03040a')
    for(let i=0;i<5;i++)client(i,16+i*82,84,t>11800+i*1200||reduced,t)
   }else{
    // Push in on the two of them once the player reaches Priya.
    const buf=socLayer||(socLayer=Object.assign(document.createElement('canvas'),{width:W,height:H}))
    g=buf.getContext('2d');soc(t,!reduced);g=ctx
    const z=reduced?1.35:1+.35*ease((t-21300)/2400),sw=W/z,sh=H/z
    const sx=Math.max(0,Math.min(W-sw,220-sw/2)),sy=H-sh-BAR*(1-1/z)
    g.imageSmoothingEnabled=false;g.drawImage(buf,sx,sy,sw,sh,0,0,W,H)
   }
   // Letterbox bars and a short fade at each cut.
   box(0,0,W,BAR,'#000');box(0,H-BAR,W,BAR,'#000')
   if(!reduced)for(const s of shots.slice(1,5)){const d=Math.abs(t-s);if(d<350){g.globalAlpha=1-d/350;box(0,0,W,H,'#000');g.globalAlpha=1}}
   if(t>shots[4]){g.globalAlpha=Math.min(1,(t-shots[4])/900);box(0,0,W,H,'#000');g.globalAlpha=1}
   const line=[...captions].reverse().find(([at])=>t>=at)?.[1]||''
   if(line!==last){last=line;caption.textContent=line}
   g.textBaseline='middle';g.textAlign='center';g.font='10px system-ui,sans-serif';g.fillStyle='#dfe6f5';g.fillText(line,W/2,H-BAR/2,W-20)
   g.textAlign='right';g.font='8px system-ui,sans-serif';g.fillStyle='#a3afc3';g.fillText(ui?.hint('Enter  next    Esc  skip','A  next    B  skip','Skip ›')||'Skip ›',W-10,BAR/2);g.textAlign='left';g.textBaseline='alphabetic'
  }
  raf=requestAnimationFrame(frame)
 })
}
