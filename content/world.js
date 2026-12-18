// Placeholder open world (Codex owns the final maps and art). Mechanics only
// need: zones with tile rows ('#' solid, 'D' door), portals, and use-entities.
// Replace any zone by re-adding its id in a later pack; ids are the contract.

export const BUILDINGS=[
 // id, name, kind of place, client id (if a client site)
 ['home','Your apartment','home'],
 ['lantern','Lantern Security','office'],
 ['harbor','Harbor Street Clinic','site','harbor'],
 ['copperline','Copperline Credit Union','site','copperline'],
 ['brightwater','Brightwater Municipal Water','site','brightwater'],
 ['paperkite','Paperkite','site','paperkite'],
 ['ridgeway','Ridgeway County Records','site','ridgeway'],
 ['testing','Testing center','exam']
]
const W=48,H=30,BW=8,BH=5
const slot=i=>({x:3+(i%4)*11,y:4+Math.floor(i/4)*13})
const ROOM_W=14,ROOM_H=9,DOOR={x:7,y:8}

function cityMap(){
 const g=Array.from({length:H},(_,y)=>Array.from({length:W},(_,x)=>x===0||y===0||x===W-1||y===H-1?'#':'.'))
 BUILDINGS.forEach((_,i)=>{const {x,y}=slot(i);for(let j=0;j<BH;j++)for(let k=0;k<BW;k++)g[y+j][x+k]='#';g[y+BH-1][x+4]='D'})
 return g.map(r=>r.join(''))
}
function roomMap(){
 return Array.from({length:ROOM_H},(_,y)=>Array.from({length:ROOM_W},(_,x)=>x===DOOR.x&&y===DOOR.y?'D':x===0||y===0||x===ROOM_W-1||y===ROOM_H-1?'#':'.').join(''))
}
// Use-entities per place. kind: console | study | shop | bed | travel
const STATIONS={
 home:[['bed','bed',3,2,'Bed'],['study','home-desk',10,2,'Study desk'],['shop','laptop',11,5,'Online shop']],
 office:[['console','console',7,2,'SOC console'],['study','office-desk',3,4,'Study desk'],['shop','controls',11,3,'Procurement']],
 site:[],exam:[]
}

export function zones(){
 const city={id:'city',name:'Lantern City',map:cityMap(),outdoor:true,portals:[],ents:[{id:'bus',kind:'travel',x:24,y:16,name:'Bus stop'}]}
 const out=[city]
 BUILDINGS.forEach(([id,name,kind,client],i)=>{
  const {x,y}=slot(i),door={x:x+4,y:y+BH-1}
  city.portals.push({x:door.x,y:door.y,to:id,tx:DOOR.x,ty:DOOR.y-2})
  out.push({id,name,kind,client,map:roomMap(),portals:[{x:DOOR.x,y:DOOR.y,to:'city',tx:door.x,ty:door.y+1}],
   ents:(STATIONS[kind]||[]).map(([k,sid,ex,ey,n])=>({id:sid,kind:k,x:ex,y:ey,name:n}))})
 })
 return out
}

// NPCs. `ref` for talk is the npc id; quests address NPCs by id.
export const npcs=[
 {id:'priya',name:'Priya Raman',role:'Shift lead',zone:'lantern',x:9,y:3},
 {id:'walt',name:'Walt Brennan',role:'Facilities',zone:'lantern',x:4,y:6},
 {id:'rosa',name:'Rosa Delgado',role:'Practice manager',zone:'harbor',x:7,y:3,client:'harbor'},
 {id:'femi',name:'Femi Adeyemi',role:'Operations lead',zone:'copperline',x:7,y:3,client:'copperline'},
 {id:'hank',name:'Hank Sorensen',role:'Plant supervisor',zone:'brightwater',x:7,y:3,client:'brightwater'},
 {id:'mei',name:'Mei Tanaka',role:'CTO',zone:'paperkite',x:7,y:3,client:'paperkite'},
 {id:'gloria',name:'Gloria Banks',role:'County clerk',zone:'ridgeway',x:7,y:3,client:'ridgeway'},
 {id:'proctor',name:'Proctor',role:'Testing center',zone:'testing',x:7,y:3}
]
