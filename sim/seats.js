// Seats: which way a bench, sofa or bed faces, shared by the sim (where people sit
// and which way they look) and the 3D build (which way the model turns), so a person
// always sits on the seat the way the seat is drawn.
//
// A seat in a row (the same kind on either side) faces across the row. It puts its
// back to a wall when it stands against one, and otherwise faces the middle of the
// room, so a free-standing row of arena benches looks at the court.
export const SEATS=new Set(['bench','sofa','bed'])
const DIRS=[[0,-1],[0,1],[1,0],[-1,0]] // north, south, east, west
// map: rows of tiles; solid(ch): is that a wall; props: the zone's props; p: the seat;
// centre {x,y}: the middle of the room or park it is in
export function seatFacing(map,solid,props,p,centre=null){
 const at=(x,y)=>map[y]?.[x],wall=(x,y)=>{const c=at(x,y);return c==null||solid(c)}
 const same=new Set(props.filter(q=>q.kind===p.kind).map(q=>q.x+','+q.y)),seat=(x,y)=>same.has(x+','+y)
 const rowX=seat(p.x-1,p.y)||seat(p.x+1,p.y),rowY=seat(p.x,p.y-1)||seat(p.x,p.y+1)
 let dirs=DIRS.filter(([dx,dy])=>rowX&&!rowY?dx===0:rowY&&!rowX?dy===0:true)
 const open=dirs.filter(([dx,dy])=>!wall(p.x+dx,p.y+dy));if(open.length)dirs=open
 const backed=dirs.filter(([dx,dy])=>wall(p.x-dx,p.y-dy))
 if(backed.length)dirs=backed
 // face the middle of the room (or of the park), if we know it; otherwise north
 const cx=centre?.x??p.x,cy=centre?.y??p.y-1
 const best=dirs.slice().sort((a,b)=>score(b)-score(a))[0]||DIRS[0]
 function score([dx,dy]){return dx*(cx-p.x)+dy*(cy-p.y)+(dy===-1?.01:0)}
 return {dx:best[0],dy:best[1]}
}
// the middle of a zone's open floor (indoors), or of the park a seat is in (outdoors)
export function seatCentre(z,solid,p){
 if(z.outdoor){const pk=(z.parks||[]).find(q=>p.x>=q.x&&p.x<q.x+q.w&&p.y>=q.y&&p.y<q.y+q.h);return pk?{x:pk.x+pk.w/2-.5,y:pk.y+pk.h/2-.5}:null}
 const room=z.rooms?.find(r=>p.x>=r.x&&p.x<r.x+r.w&&p.y>=r.y&&p.y<r.y+r.h)
 if(room)return {x:room.x+(room.w-1)/2,y:room.y+(room.h-1)/2}
 if(z._seatCentre)return z._seatCentre
 let cx=0,cy=0,n=0;z.map.forEach((r,y)=>{for(let x=0;x<r.length;x++)if(!solid(r[x])){cx+=x;cy+=y;n++}})
 return Object.defineProperty(z,'_seatCentre',{value:n?{x:cx/n,y:cy/n}:null,enumerable:false})._seatCentre
}
// the yaw a sitter faces (scene convention: atan2 of the facing direction)
export const sitYaw=f=>Math.atan2(f.dy,f.dx)
