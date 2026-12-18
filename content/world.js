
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
// Props occupy their base tile. A station's floor square is immediately in front.
const rooms={
 home:'plant 1 2,bed 3 2,lamp 4 2,books 6 2,desk 10 2,plant 12 2,sofa 3 6,sofa 4 6,table 4 8,laptop 11 6,books 12 6,plant 10 9',
 lantern:'rack 1 2,rack 2 2,screen 6 2,console 7 2,screen 8 2,plant 12 2,desk 3 4,box 11 4,desk 3 7,desk 5 7,desk 9 7,desk 11 7,plant 1 9',
 harbor:'plant 1 2,med 3 3,med 4 3,books 10 2,med 11 3,table 6 5,desk 7 5,sofa 2 8,sofa 3 8,plant 11 8',
 copperline:'vault 2 3,vault 3 3,plant 11 2,desk 4 5,table 5 5,desk 8 5,table 9 5,sofa 11 8,plant 2 9',
 brightwater:'tank 2 3,tank 3 3,console 9 2,rack 10 2,rack 11 2,tank 2 7,tank 3 7,box 9 6,box 10 6,lamp 12 9',
 paperkite:'plant 1 2,screen 5 2,screen 6 2,screen 7 2,screen 8 2,sofa 3 5,sofa 4 5,desk 9 5,desk 11 5,table 4 7,plant 11 9',
 ridgeway:'books 2 3,books 3 3,books 4 3,books 9 3,books 10 3,books 11 3,desk 6 5,table 7 5,books 2 8,books 3 8,books 10 8,books 11 8',
 testing:'books 2 2,desk 6 2,plant 11 2,desk 2 5,desk 5 5,desk 9 5,desk 12 5,desk 2 8,desk 5 8,desk 9 8,desk 12 8'
}
const stations={
 home:[['bed','bed',3,3,'Bed'],['study','home-desk',10,3,'Study desk'],['shop','laptop',11,7,'Online shop']],
 lantern:[['console','console',7,3,'SOC console'],['study','office-desk',3,5,'Study desk'],['shop','controls',11,5,'Procurement']]
}
function layout(w,h){
 return Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>!x||!y||x===w-1||y===h-1?'#':'.'))
}
function furnish(zone,items){
 zone.props=items.split(',').map(row=>{
  const [kind,x,y]=row.split(' ')
  zone.map[y][x]='#'
  return {kind,x:+x,y:+y}
 })
 zone.map=zone.map.map(r=>r.join(''))
}
export function zones(){
 const city={id:'city',name:'Lantern City',map:layout(43,28),outdoor:true,portals:[],ents:[{id:'bus',kind:'travel',x:19,y:11,name:'Bus stop'}],blocks:[]}
 const out=[city]
 for(let y=1;y<27;y++)for(let x=1;x<42;x++){
  const river=x>=20&&x<=22
  city.map[y][x]=river&&!(y>=10&&y<=15||y>=23&&y<=25)?'#':y===13||y===14?'=':river?'~':y===10||y===11||y>=23?'+':','
 }
 BUILDINGS.forEach(([id,name,kind,client],i)=>{
  const x=[2,12,24,34][i%4],y=i<4?4:17
  city.blocks.push({x,y,id})
  for(let j=0;j<6;j++)city.map[y+j].fill('#',x,x+7)
  city.map[y+5][x+3]='D'
  city.portals.push({x:x+3,y:y+5,to:id,tx:7,ty:9})
  const room={id,name,kind,client,map:layout(15,12),portals:[{x:7,y:11,to:'city',tx:x+3,ty:y+6}],
   ents:(stations[id]||[]).map(([kind,id,x,y,name])=>({kind,id,x,y,name}))}
  room.map[11][7]='D'
  furnish(room,rooms[id])
  out.push(room)
 })
 furnish(city,'tree 1 8,tree 10 8,tree 11 9,tree 32 8,tree 41 9,tree 1 22,tree 10 21,tree 11 22,tree 32 22,tree 41 22,lamp 3 11,lamp 17 11,lamp 25 11,lamp 38 11,lamp 8 24,lamp 18 24,lamp 28 24,lamp 40 24,stop 19 10,car 7 12,car 29 15,car 14 16,tree 26 2,tree 10 3,tree 9 25,tree 31 25')
 return out
}
