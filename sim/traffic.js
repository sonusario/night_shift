// Buses on the road: a few buses loop the stops in order, stopping briefly at
// each. They are scenery that matches the bus service (sim/travel.js), so they
// are not saved; positions restart at the stops on load. Entities 'veh:<id>'
// with veh:'bus' and dir [dx,dy] for the front end.
// Policy: rules busSpeed (tiles per game minute), dayMinPerSec, buses, busDwell.
// Shared by buses and citizen drivers. Crossing a threshold fires once per stop.
export function honk(g,o,was,now){
 for(const t of [.7,3.5])if(was<t&&now>=t)g.emit('honk',{z:o.pos.z,x:o.pos.x,y:o.pos.y,bus:!!o.veh,long:t>1})
}
export function traffic(g,W){
 const R=id=>g.reg.rule(id)
 const stops=()=>g.reg.get('zone','city')?.ents.filter(e=>e.kind==='travel'&&e.road)||[]
 // a driver held up by the player sounds the horn: a short toot, and a longer one if
 // you still don't move
 function spawn(){
  for(const id in g.s.e)if(id.startsWith('veh:'))delete g.s.e[id]
  const list=stops();if(list.length<2)return
  const n=Math.min(R('buses')??3,Math.ceil(list.length/3))
  for(let i=0;i<n;i++){const k=Math.floor(i*list.length/n),r=list[k].road;g.s.e['veh:bus'+(i+1)]={pos:{z:'city',x:r.x+.5,y:r.y+.5},veh:'bus',next:(k+1)%list.length,wait:R('busDwell')??3,dir:[1,0],route:i+1}}
 }
 g.system('traffic',dt=>{
  if(g.stack.length)return
  const list=stops(),speed=R('busSpeed')*R('dayMinPerSec')
  const P=g.ent('player')?.pos
  for(const [,b] of g.q('veh','pos')){
   if(b.wait>0){b.wait-=dt;continue}
   // stop for the player standing in front of the bus (and creep on after a long wait)
   if(P?.z===b.pos.z){const rx=P.x-b.pos.x,ry=P.y-b.pos.y,ahead=rx*b.dir[0]+ry*b.dir[1],side=Math.abs(rx*b.dir[1]-ry*b.dir[0])
    if(Math.hypot(rx,ry)<2.4&&ahead>-.3&&side<1.2){const was=b.hold||0;b.hold=was+dt;honk(g,b,was,b.hold);if(b.hold<8)continue}else b.hold=0}
   if(!b.path){
    const r=list[b.next]?.road;if(!r){b.next=0;continue}
    b.path=W.path('city',b.pos.x,b.pos.y,r.x+.5,r.y+.5,true,false,'car')
    if(!b.path?.length){b.path=null;b.next=(b.next+1)%list.length;b.wait=.5;continue}
   }
   let left=speed*dt
   while(left>0&&b.path.length){
    const [x,y]=b.path[0],dx=x-b.pos.x,dy=y-b.pos.y,d=Math.hypot(dx,dy)
    if(d>.01)b.dir=[dx/d,dy/d]
    if(d<=left){b.pos.x=x;b.pos.y=y;b.path.shift();left-=d}else{b.pos.x+=dx/d*left;b.pos.y+=dy/d*left;left=0}
   }
   if(!b.path.length){b.path=null;b.stop=list[b.next].id;b.next=(b.next+1)%list.length;b.wait=R('busDwell')??3}
  }
 })
 return {spawn}
}
