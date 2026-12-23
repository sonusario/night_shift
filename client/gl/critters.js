// Park animals: ducks paddling on the ponds, squirrels and rabbits hopping about the
// grass. Each keeps to its own park (water tiles for ducks, open park tiles for the
// rest) and moves away from the player. Client-only and unsaved; pure, so Node tests
// can run it.
export function createCritters(z,seed=1){
 let s=seed>>>0||1
 const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296}
 const at=(x,y)=>z.map[Math.floor(y)]?.[Math.floor(x)]
 const list=[]
 for(const pk of z.parks||[]){
  const inside=(x,y)=>x>=pk.x+1&&y>=pk.y+1&&x<pk.x+pk.w-1&&y<pk.y+pk.h-1
  const okFor=kind=>kind==='duck'?(x,y)=>at(x,y)==='w'&&inside(x,y):(x,y)=>at(x,y)==='.'&&inside(x,y)
  const free=ok=>{for(let i=0;i<60;i++){const x=pk.x+1+rnd()*(pk.w-2),y=pk.y+1+rnd()*(pk.h-2);if(ok(x,y))return {x,y}}return null}
  const kinds=[...(pk.pond?['duck','duck','duck']:[]),rnd()<.6?'squirrel':'rabbit',rnd()<.5?'squirrel':'rabbit']
  for(const kind of kinds){const ok=okFor(kind),p=free(ok);if(p)list.push({kind,ok,x:p.x,y:p.y,yaw:rnd()*6.28,goal:null,wait:rnd()*3,hop:0,park:pk})}
 }
 const SPEED={duck:.35,squirrel:1.6,rabbit:1.3}
 function step(dt,player){
  for(const c of list){
   c.hop=Math.max(0,c.hop-dt*3)
   // the player close by: pick a spot away from them
   const away=player&&Math.hypot(c.x-player.x,c.y-player.z)<2.2
   if(away&&(!c.goal||!c.fleeing)){const a=Math.atan2(c.y-player.z,c.x-player.x);for(let i=0;i<8;i++){const r=1.5+rnd()*2,b=a+(rnd()-.5)*1.4,gx=c.x+Math.cos(b)*r,gy=c.y+Math.sin(b)*r;if(c.ok(gx,gy)){c.goal={x:gx,y:gy};c.fleeing=true;break}}}
   if(!c.goal){if((c.wait-=dt)>0)continue
    for(let i=0;i<10&&!c.goal;i++){const r=c.kind==='duck'?1+rnd()*2.5:.6+rnd()*2,b=rnd()*6.28,gx=c.x+Math.cos(b)*r,gy=c.y+Math.sin(b)*r;if(c.ok(gx,gy))c.goal={x:gx,y:gy}}
    c.wait=c.kind==='duck'?1+rnd()*3:1.5+rnd()*5;if(!c.goal)continue}
   const dx=c.goal.x-c.x,dy=c.goal.y-c.y,d=Math.hypot(dx,dy),v=SPEED[c.kind]*(c.fleeing?2:1)*dt
   if(d<=v){c.x=c.goal.x;c.y=c.goal.y;c.goal=null;c.fleeing=false;continue}
   const nx=c.x+dx/d*v,ny=c.y+dy/d*v
   if(!c.ok(nx,ny)){c.goal=null;c.fleeing=false;continue}
   c.x=nx;c.y=ny;c.yaw=Math.atan2(dy,dx)
   if(c.kind!=='duck'&&c.hop<=0)c.hop=1
  }
  return list.map(c=>({kind:c.kind,x:c.x,z:c.y,yaw:c.yaw,lift:c.kind==='duck'?0:Math.sin(c.hop*Math.PI)*.12}))
 }
 return {list,step}
}
