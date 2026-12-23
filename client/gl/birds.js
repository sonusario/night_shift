// Birds as boids (Reynolds): each bird steers by separation, alignment and
// cohesion within its flock, plus a wandering goal, a height band and a look-ahead
// over the zone's height field so it banks round or climbs over buildings instead
// of flying through them. Client-only and unsaved. Pure (no GL): Node tests run it.
// Now and then the flock lands: on park grass, along a roof edge or outside a café
// (perches from the caller, each {x,z,y}), pecks about for a while, and takes off
// again when its time is up or the player comes close.
const OFFSETS=[[0,0],[.45,0],[-.45,0],[0,.45],[0,-.45]]
const FLOCK=9,STEP=1/30,MIN=2.2,MAX=3.6,LOOK=[.35,.7,1.1,1.6],CLEAR=.9
export function heightField(mesh){
 const {w,h}=mesh,f=new Float32Array(w*h)
 for(const b of mesh.boxes){
  if(b.y1<1.2)continue
  for(let z=Math.max(0,Math.floor(b.z0));z<Math.min(h,Math.ceil(b.z1));z++)for(let x=Math.max(0,Math.floor(b.x0));x<Math.min(w,Math.ceil(b.x1));x++)f[z*w+x]=Math.max(f[z*w+x],b.y1)
 }
 return f
}
export function createFlock(mesh,seed=1,perches=[]){
 const field=heightField(mesh),{w,h}=mesh
 let s=seed>>>0||1
 const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296}
 // height under a point, with a margin round every building
 const at=(x,z)=>{let m=0;for(const [dx,dz] of OFFSETS){const i=Math.floor(x+dx),j=Math.floor(z+dz);if(i>=0&&j>=0&&i<w&&j<h)m=Math.max(m,field[j*w+i])}return m}
 const clearGround=(x,z)=>{
  if(x<0||z<0||x>=w||z>=h||at(x,z)>0)return false
  const tile=mesh.tiles?.[(Math.floor(z)*w+Math.floor(x))*4]
  return tile==null||[4,5,7,18].includes(tile)
 }
 const birds=[],goal={x:1,z:0}
 let t=0,acc=0,mode='fly',until=12+rnd()*15,perch=null
 function spawn(focus){
  // arrive from just off screen and cross it
  const a=rnd()*Math.PI*2,r=26
  const cx=focus.x-Math.cos(a)*r,cz=focus.z-Math.sin(a)*r
  goal.x=Math.cos(a);goal.z=Math.sin(a)
  birds.length=0
  for(let i=0;i<FLOCK;i++){
   const x=cx+(rnd()-.5)*3,z=cz+(rnd()-.5)*3
   birds.push({x,z,y:Math.max(3.4,at(x,z)+CLEAR+.6)+rnd(),vx:goal.x*2.8,vz:goal.z*2.8,vy:0,i})
  }
 }
 // pick somewhere to land near the flock, ahead of it if possible
 function land(player){
  const cx=birds.reduce((a,b)=>a+b.x,0)/birds.length,cz=birds.reduce((a,b)=>a+b.z,0)/birds.length
  // never right beside the player, who would only scare them off again
  const near=perches.filter(p=>Math.hypot(p.x-cx,p.z-cz)<14&&!(player&&Math.hypot(p.x-player.x,p.z-player.z)<5))
  if(!near.length)return false
  perch=near[Math.floor(rnd()*near.length)]
  // Resolve each bird independently. A parapet may have a mast on one
  // tile, and a patch of lawn can border a pond or a path.
  for(const b of birds){
   const offset=(b.i/(FLOCK-1)-.5)*(perch.len||0)*.9
   if(perch.roof){
    const x=perch.x+(perch.along==='z'?0:offset),z=perch.z+(perch.along==='z'?offset:0)
    const y=field[Math.floor(z)*w+Math.floor(x)]
    if(!(y>1))return false
    b.spot={x,z,y:y+.02}
   }else{
    let spot=null
    for(let n=0;n<12&&!spot;n++){
     const x=perch.x+(rnd()-.5)*2.4,z=perch.z+(rnd()-.5)*2.4
     if(clearGround(x,z))spot={x,z,y:.02}
    }
    if(!spot)return false
    b.spot=spot
   }
   b.down=false
  }
  return true
 }
 function takeOff(){mode='fly';until=18+rnd()*25;perch=null;for(const b of birds){b.down=false;b.spot=null;b.vy=2.2;b.vx=goal.x*2.8+(rnd()-.5);b.vz=goal.z*2.8+(rnd()-.5)}}
 function tick(dt,player){
  t+=dt
  if(mode==='fly'&&perches.length&&(until-=dt)<=0){if(land(player)){mode='land';until=10+rnd()*14}else until=6}
  if(mode==='land'){
   until-=dt
   const scared=player&&birds.some(b=>Math.hypot(b.x-player.x,b.z-player.z)<2.6)
   if(until<=0||scared)return takeOff()
   for(const b of birds){
    const sp=b.spot
    if(b.down){ // perched: a hop and a peck now and then
     b.vx=b.vz=b.vy=0
     if(!perch.roof&&rnd()<dt*.6){const x=b.x+(rnd()-.5)*.25,z=b.z+(rnd()-.5)*.25;if(clearGround(x,z)){b.x=x;b.z=z}}
     b.y=sp.y+(rnd()<dt*2?.05:0);continue}
    const dx=sp.x-b.x,dz=sp.z-b.z,dy=sp.y-b.y,d=Math.hypot(dx,dz)
    if(d<.15&&Math.abs(dy)<.2){b.down=true;b.x=sp.x;b.z=sp.z;b.y=sp.y;continue}
    // glide in: slow down near the spot, descend once over it (but never into a roof)
    const want=Math.min(MAX,1+d*1.2)
    b.vx+=(dx/(d||1)*want-b.vx)*Math.min(1,dt*3);b.vz+=(dz/(d||1)*want-b.vz)*Math.min(1,dt*3)
    const floor=at(b.x,b.z)+.25,target=d>2?Math.max(sp.y+1.2,floor+CLEAR*.6):Math.max(sp.y,d>.6?floor:sp.y)
    b.vy=(target-b.y)*2
    b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt
    if(d>1&&b.y<floor)b.y=floor
   }
   return
  }
  // the goal wanders slowly
  const turn=Math.sin(t*.13+seed)*.25*dt,c=Math.cos(turn),sn=Math.sin(turn)
  ;[goal.x,goal.z]=[goal.x*c-goal.z*sn,goal.x*sn+goal.z*c]
  for(const b of birds){
   let sx=0,sz=0,sy=0,ax=0,az=0,cx=0,cz=0,cy=0,n=0
   for(const o of birds){
    if(o===b)continue
    const dx=o.x-b.x,dz=o.z-b.z,dy=o.y-b.y,d=Math.hypot(dx,dz,dy)
    if(d<.7&&d>1e-6){sx-=dx/d/d;sz-=dz/d/d;sy-=dy/d/d}
    if(d<3.5){ax+=o.vx;az+=o.vz;cx+=o.x;cz+=o.z;cy+=o.y;n++}
   }
   let fx=sx*1.6,fz=sz*1.6,fy=sy*1.2
   if(n){fx+=(ax/n-b.vx)*.9+(cx/n-b.x)*.5;fz+=(az/n-b.vz)*.9+(cz/n-b.z)*.5;fy+=(cy/n-b.y)*.4}
   fx+=(goal.x*3-b.vx)*.6;fz+=(goal.z*3-b.vz)*.6
   // look ahead: a building in the way means bank away from the higher side and climb
   const sp=Math.hypot(b.vx,b.vz)||1,ux=b.vx/sp,uz=b.vz/sp
   let block=0
   for(const k of LOOK){const hgt=at(b.x+b.vx*k,b.z+b.vz*k);if(hgt+CLEAR>b.y){block=Math.max(block,(hgt+CLEAR-b.y+.5)/k)}}
   if(block){
    const left=at(b.x-uz*2+ux,b.z+ux*2+uz),right=at(b.x+uz*2+ux,b.z-ux*2+uz),side=left<right?1:-1
    fx+=-uz*side*block*3;fz+=ux*side*block*3;fy+=block*2.2
   }
   // keep a band above the ground, never below a roof
   const ground=at(b.x,b.z),lo=Math.max(3,ground+CLEAR),hi=lo+2.6
   if(b.y<lo)fy+=(lo-b.y)*4;else if(b.y>hi)fy-=(b.y-hi)*1.5
   fy-=b.vy*1.5
   // startle away from the player
   if(player){const dx=b.x-player.x,dz=b.z-player.z,d=Math.hypot(dx,dz);if(d<2.5&&d>1e-6){fx+=dx/d*3;fz+=dz/d*3;fy+=2}}
   b.vx+=fx*dt;b.vz+=fz*dt;b.vy+=fy*dt
   const v=Math.hypot(b.vx,b.vz),k=v>MAX?MAX/v:v<MIN?MIN/Math.max(v,1e-6):1
   b.vx*=k;b.vz*=k;b.vy=Math.max(-1.5,Math.min(2.5,b.vy))
   b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt
   // never inside a building: a last resort that look-ahead makes rare
   const floor=at(b.x,b.z)+.25
   if(b.y<floor){b.y=floor;b.vy=Math.max(b.vy,0)}
  }
 }
 return {birds,field,at,
  step(dt,focus,player=null){
   if(!birds.length||Math.hypot(birds[0].x-focus.x,birds[0].z-focus.z)>40){spawn(focus);mode='fly';until=12+rnd()*15}
   acc+=Math.min(.25,Math.max(0,dt))
   while(acc>=STEP){tick(STEP,player);acc-=STEP}
   return birds.map(b=>({x:b.x,y:b.y,z:b.z,dx:b.down?Math.cos(b.i*2.1+Math.floor(t*.7+b.i)):b.vx,dz:b.down?Math.sin(b.i*2.1+Math.floor(t*.7+b.i)):b.vz,wing:b.down?.0:.04+Math.sin(t*13+b.i*1.7)*.08,down:!!b.down}))
  },
  get landed(){return mode==='land'&&birds.some(b=>b.down)},
  get centre(){return birds.length?{x:birds.reduce((a,b)=>a+b.x,0)/birds.length,z:birds.reduce((a,b)=>a+b.z,0)/birds.length}:null}
 }
}
