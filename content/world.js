// Lantern City. Buildings are floor plans: one string per row.
//   #  wall          .  floor        d  open doorway     L  locked door (see `locks`, in reading order)
//   D  front door to the city        E  door to the floor's `exit` zone   S  stairs to `stairs` zone
//   props (solid): k desk  r rack  b books  p plant  m exam bed  v vault  t tank  s sofa  T table
//     c console  n screen  x boxes  l lamp  B bed  a laptop  F fence  o bollard  K lockers
//     g generator  u UPS  q counter
//   0-9  a person or station from `at` (the tile stays floor)
// Physical security follows SY0-701 1.2: badges and readers, a guard, an access control vestibule,
// cameras, fencing, bollards, lighting and sensors. Some arrive only after a quest shows the need
// (`requires`). Ids of zones, NPCs and stations are the contract with quests and saves.

export const BUILDINGS=[
 // id, name, kind, client, city footprint [x,y,w,h]
 ['home','Your apartment','home',null,[2,5,6,5]],
 ['lantern','Lantern Security','office',null,[10,2,9,8]],
 ['harbor','Harbor Street Clinic','site','harbor',[24,3,8,7]],
 ['copperline','Copperline Credit Union','site','copperline',[34,4,7,6]],
 ['brightwater','Brightwater Municipal Water','site','brightwater',[1,16,9,7]],
 ['paperkite','Paperkite','site','paperkite',[11,17,8,6]],
 ['ridgeway','Ridgeway County Records','site','ridgeway',[24,16,8,7]],
 ['testing','Testing center','exam',null,[34,17,6,5]]
]

const badge={lantern:{need:'badge:lantern',label:'Lantern staff badge',card:'Access badge'},
 soc:{need:'badge:soc',label:'SOC vestibule',card:'Access control vestibule'},
 server:{need:'badge:server',label:'Server room (Lantern technicians)',card:'Access badge'}}
const visitor=c=>({need:'visit:'+c,label:'Staff only: sign the visitor log at reception',card:'Security guard'})
const look=(id,name,card,note,extra={})=>({ent:{id,kind:'inspect',name,card,note,look:'camera',...extra}})
const reception=(c,id)=>({ent:{id,kind:'visitor',name:'Visitor log',client:c,look:'clipboard'}})

export const FLOORS=[
 {id:'home',name:'Your apartment',kind:'home',plan:[
  '##############',
  '#B.l#b..k.p..#',
  '#0..#...1....#',
  '#...#........#',
  '##d####d######',
  '#............#',
  '#.ss..T...a..#',
  '#..........2.#',
  '#p...........#',
  '######D#######'],
  at:{0:{ent:{id:'bed',kind:'bed',name:'Bed'}},1:{ent:{id:'home-desk',kind:'study',name:'Study desk'}},2:{ent:{id:'laptop',kind:'shop',name:'Online shop'}}}},

 // Ground floor: lobby with a guard, a badge gate to the staff side, Walt's office and the break room.
 {id:'lantern',name:'Lantern Security · lobby',kind:'office',stairs:'lantern-2',plan:[
  '######################',
  '#x.k.g#...S...#.T.s.p#',
  '#..1..#.......#.....8#',
  '#u....d.......d......#',
  '##########L###########',
  '#p.......5..........p#',
  '#.....qq.......7.....#',
  '#.....20.............#',
  '#....................#',
  '#ss..9........6....ss#',
  '#....................#',
  '##########D###########'],
  locks:[badge.lantern],
  at:{0:{npc:'dana'},1:{npc:'walt'},2:{npc:'priya'},
   5:look('lobby-reader','Badge reader','Access badge','A reader on the staff gate. Your badge proves you belong here, and the gate logs every swipe.',{look:'reader'}),
   6:look('lobby-camera','Lobby camera','Video surveillance','A camera covering the doors and the gate, added after the lobby audit.',{requires:{quests:['S02']}}),
   7:look('lobby-lights','Entrance lighting','Lighting','Bright, even light at the entrance deters loiterers and gives the camera a usable picture.',{look:'lamp',requires:{quests:['S02']}}),
   8:{ent:{id:'break-coffee',kind:'inspect',name:'Coffee machine',note:'Somebody taped NOT A PRINTER to it.',look:'coffee'}},
   9:look('lobby-guard-post','Guard post','Security guard','Dana checks badges and signs in visitors. A person can judge what a reader can’t.',{look:'clipboard'})}},

 // Upstairs: the SOC behind an access control vestibule, the server room, procurement and a study corner.
 {id:'lantern-2',name:'Lantern Security · SOC floor',kind:'office',stairs:'lantern',plan:[
  '######################',
  '#rrr.ug#nnncnnn#b.k.p#',
  '#......L...0...#..1..#',
  '#..3...#.....9.#.....#',
  '#rrr...#kk.kk..#....2#',
  '##########L#####d#####',
  '##########4#####.#####',
  '##########L#####.#####',
  '#..S......5..........#',
  '#p.......x........T..#',
  '######################'],
  locks:[badge.server,badge.soc,badge.soc],
  at:{0:{ent:{id:'console',kind:'console',name:'SOC console'}},1:{ent:{id:'office-desk',kind:'study',name:'Study desk'}},2:{ent:{id:'controls',kind:'shop',name:'Procurement'}},
   3:look('server-sensor','Floor sensor','Sensors: pressure','Pressure mats inside the server room door raise an alarm if anyone stands there after hours.',{look:'sensor'}),
   4:look('soc-vestibule','Access control vestibule','Access control vestibule','Two doors, one at a time. One badge holder per cycle, so nobody tailgates into the SOC.',{look:'reader'}),
   5:look('stair-camera','Stairwell camera','Video surveillance','Covers the vestibule approach. Installed after the lobby audit.',{requires:{quests:['S02']}}),
   9:{npc:'priya-soc-spot'}}},

 {id:'harbor',name:'Harbor Street Clinic',kind:'site',client:'harbor',plan:[
  '########################',
  '#m.m.#m.m.#bbbb.#rr.u.p#',
  '#....#....#..1..#......#',
  '#....d....d.....L....4.#',
  '####L###################',
  '#.....................p#',
  '#.......0..............#',
  '#ss....qqq.....T.......#',
  '#ss......5.....T...ss..#',
  '#..........3...........#',
  '###########D############'],
  locks:[{need:'badge:server',label:'IT closet (Lantern technicians)',card:'Access badge'},visitor('harbor')],
  at:{0:reception('harbor','harbor-log'),1:{npc:'rosa'},3:look('harbor-camera','Waiting room camera','Video surveillance','Covers the waiting room and the door to the wards.'),
   4:look('harbor-ups','UPS','Power: uninterruptible power supply (UPS)','Keeps the EHR server up long enough to shut down cleanly when the power drops.',{look:'ups'}),5:{npc:'nurse'}}},

 {id:'copperline',name:'Copperline Credit Union',kind:'site',client:'copperline',plan:[
  '####################',
  '#vvv.#k..1.#rr.u..p#',
  '#..2.L.....#...3...#',
  '#....#.....L.......#',
  '######L#############',
  '#p.......0........p#',
  '#.qqqqqq...........#',
  '#.......5.......ss.#',
  '#.....6............#',
  '#########D##########'],
  locks:[{need:'vault:dual',label:'Vault (dual control)',card:'Security guard'},{need:'badge:server',label:'Server closet',card:'Access badge'},visitor('copperline')],
  at:{0:reception('copperline','copper-log'),1:{npc:'femi'},2:look('vault-sensor','Vault sensor','Sensors: microwave','A microwave motion sensor fills the vault. It sees movement behind shelving that infrared would miss.',{look:'sensor'}),
   3:look('copper-gen','Generator','Power: generators','Starts within seconds of an outage and runs the branch for days on fuel.',{look:'generator'}),5:look('teller-camera','Teller camera','Video surveillance','Every teller window is on camera. Footage settles disputes about cash.'),6:{npc:'teller'}}},

 {id:'brightwater',name:'Brightwater Municipal Water',kind:'site',client:'brightwater',exit:'brightwater-yard',exitLock:visitor('brightwater'),plan:[
  '########################',
  '#tt.tt.#ccc.1..#rr.u.g.#',
  '#......#.......L.......#',
  '#tt.tt.d.......#...4...#',
  '#......#.......#########',
  '###L####L###########E###',
  '#p....................p#',
  '#.......qqq............#',
  '#.........0....5.......#',
  '#ss....................#',
  '###########D############'],
  locks:[{need:'badge:server',label:'SCADA server room',card:'Access badge'},visitor('brightwater'),visitor('brightwater')],
  at:{0:reception('brightwater','bright-log'),1:{npc:'hank'},4:look('scada-ups','SCADA UPS','Power: uninterruptible power supply (UPS)','Rides the PLCs through a brownout so the pumps never notice.',{look:'ups'}),
   5:look('bright-guard','Front desk','Security guard','A guard checks every contractor against the work schedule.',{look:'clipboard'})}},

 // The pump station yard (S10 "Fences and Floodlights"): fence and bollards from the start; lighting
 // and motion sensors arrive once the floor-plan review is done.
 {id:'brightwater-yard',name:'Pump station yard',kind:'site',client:'brightwater',outdoor:true,exit:'brightwater',plan:[
  'FFFFFFFFFFEFFFFFFFFFF',
  'F...................F',
  'F..tt.......1....tt.F',
  'F..tt............tt.F',
  'F...................F',
  'F..2....3.....4.....F',
  'F...................F',
  'F.o.o.o.o.o.o.o.o.o.F',
  'F.........5.........F',
  'FFFFFFFFFFFFFFFFFFFFF'],
  at:{1:look('yard-fence','Perimeter fence','Fencing','Three metres of mesh with an anti-climb top. It deters, delays and channels everyone to the gate.',{look:'fence'}),
   2:look('yard-lights','Floodlights','Lighting','Motion-triggered floodlights over the pumps.',{look:'lamp',requires:{quests:['S10']}}),
   3:look('yard-ir','Infrared sensor','Sensors: infrared','Passive infrared heads see body heat crossing the yard at night.',{look:'sensor',requires:{quests:['S10']}}),
   4:look('yard-sonic','Ultrasonic sensor','Sensors: ultrasonic','Ultrasonic sensors cover the pump house corners where the infrared has blind spots.',{look:'sensor',requires:{quests:['S10']}}),
   5:look('yard-bollards','Bollards','Bollards','Steel posts stop a vehicle reaching the pumps while people walk between them.',{look:'bollard'})}},

 {id:'paperkite',name:'Paperkite',kind:'site',client:'paperkite',plan:[
  '####################',
  '#nnnn.nnnn.#k..1..p#',
  '#..........d.......#',
  '#kk.kk.kk..#..T.T..#',
  '#..........#.......#',
  '#####L######L#######',
  '#p.......0........p#',
  '#.....qq...........#',
  '#ss............5...#',
  '#########D##########'],
  locks:[visitor('paperkite'),visitor('paperkite')],
  at:{0:reception('paperkite','kite-log'),1:{npc:'mei'},5:look('kite-badge','Badge reader','Access badge','Paperkite badges live on staff phones. The reader also takes a visitor pass for the day.',{look:'reader'})}},

 {id:'ridgeway',name:'Ridgeway County Records',kind:'site',client:'ridgeway',plan:[
  '######################',
  '#bbb.bbb.#k..1.#rr.u.#',
  '#........#.....L..3..#',
  '#bbb.bbb.d.....#.....#',
  '#........#.....#######',
  '####L#####LL##########',
  '#p..................p#',
  '#.......qqq..........#',
  '#.........0.....5....#',
  '#ss..................#',
  '##########D###########'],
  locks:[{need:'badge:server',label:'Election server room',card:'Access badge'},visitor('ridgeway'),visitor('ridgeway'),visitor('ridgeway')],
  at:{0:reception('ridgeway','ridge-log'),1:{npc:'gloria'},3:look('election-sensor','Door sensor','Sensors: pressure','A pressure mat and a camera on the election server room. Every entry needs two people.',{look:'sensor'}),
   5:look('ridge-camera','Records hall camera','Video surveillance','Watches the public counter and the stacks.')}},

 {id:'testing',name:'Testing center',kind:'exam',plan:[
  '################',
  '#k.k.k.#K.K.K..#',
  '#......#.......#',
  '#k.k.k.L...1...#',
  '#......#.......#',
  '#k.k.k.#...5...#',
  '########d#######',
  '#p............p#',
  '#......4.......#',
  '#######D########'],
  locks:[{need:'exam:seated',label:'Exam room (the proctor walks you in)',card:'Security guard'}],
  at:{1:{npc:'proctor'},4:look('test-camera','Exam room camera','Video surveillance','Every seat is recorded for the exam provider.'),5:look('test-lockers','Lockers','Physical security','Phones, bags and watches go in a locker before the exam.',{look:'locker'})}}
]

// People. Positions come from the plans (marker → zone, x, y); `moves` relocate them by flag.
export const PEOPLE={
 priya:{name:'Priya Raman',role:'Shift lead',moves:[{flags:['badge:lantern'],at:'priya-soc-spot'}]},
 walt:{name:'Walt Brennan',role:'Facilities'},
 dana:{name:'Dana Okoro',role:'Security guard',idle:['Badge on the outside of your coat, please. Helps me and the camera.']},
 rosa:{name:'Rosa Delgado',role:'Practice manager',client:'harbor'},
 nurse:{name:'Ward nurse',role:'Harbor Street Clinic',look:'rosa',idle:['Sign the visitor log first, then I can buzz you through.']},
 femi:{name:'Femi Adeyemi',role:'Operations lead',client:'copperline'},
 teller:{name:'Teller',role:'Copperline Credit Union',look:'femi',idle:['If you’re here for Femi, sign in at the desk and I’ll get the door.']},
 hank:{name:'Hank Sorensen',role:'Plant supervisor',client:'brightwater'},
 mei:{name:'Mei Tanaka',role:'CTO',client:'paperkite'},
 gloria:{name:'Gloria Banks',role:'County clerk',client:'ridgeway'},
 proctor:{name:'Proctor',role:'Testing center'}
}

// ---- generator: plans → zones, NPCs, city -----------------------------------------------
const PROPS={k:'desk',r:'rack',b:'books',p:'plant',m:'med',v:'vault',t:'tank',s:'sofa',T:'table',c:'console',n:'screen',x:'box',l:'lamp',B:'bed',a:'laptop',F:'fence',o:'bollard',K:'locker',g:'generator',u:'ups',q:'counter'}
function build(f){
 const rows=f.plan.map(r=>[...r]),w=rows[0].length,props=[],locks=[],marks={},doors={D:[],E:[],S:[]}
 let li=0
 rows.forEach((r,y)=>{if(r.length!==w)throw Error(`${f.id} row ${y} is ${r.length} wide, expected ${w}`)
  r.forEach((ch,x)=>{
   if(PROPS[ch]){props.push({kind:PROPS[ch],x,y});r[x]='#'}
   else if(ch==='L')locks.push({x,y,...f.locks[li++]})
   else if(doors[ch]){doors[ch].push({x,y});if(ch==='E'&&f.exitLock)locks.push({x,y,...f.exitLock})}
   else if(/[0-9]/.test(ch)){marks[ch]={x,y};r[x]='.'}
  })})
 if(li!==(f.locks||[]).length)throw Error(`${f.id}: ${li} L tiles, ${(f.locks||[]).length} locks`)
 const map=rows.map(r=>r.join(''))
 // arrival: the first open neighbour of a door that is not itself a door
 const arrive=({x,y})=>{for(const [dx,dy] of [[0,-1],[0,1],[1,0],[-1,0]]){const c=map[y+dy]?.[x+dx];if(c&&!'#DESL'.includes(c))return {x:x+dx,y:y+dy}}throw Error(f.id+' door without floor')}
 return {f,map,props,locks,marks,doors,arrive}
}

export function zones(){
 const built=Object.fromEntries(FLOORS.map(f=>[f.id,build(f)]))
 const city=cityZone(),out=[city]
 for(const {f,map,props,locks,marks,doors,arrive} of Object.values(built)){
  const portals=[]
  for(const d of doors.D){const [x,y,w,h]=BUILDINGS.find(b=>b[0]===f.id)[4],door={x:x+Math.floor(w/2),y:y+h-1},a=arrive(d);portals.push({x:d.x,y:d.y,to:'city',tx:door.x,ty:door.y+1});city.portals.push({x:door.x,y:door.y,to:f.id,tx:a.x,ty:a.y})}
  for(const d of doors.E){const o=built[f.exit],a=o.arrive(o.doors.E[0]);portals.push({x:d.x,y:d.y,to:f.exit,tx:a.x,ty:a.y})}
  for(const d of doors.S){const o=built[f.stairs],a=o.arrive(o.doors.S[0]);portals.push({x:d.x,y:d.y,to:f.stairs,tx:a.x,ty:a.y})}
  const ents=Object.entries(f.at||{}).filter(([,v])=>v.ent).map(([k,v])=>({...v.ent,x:marks[k].x,y:marks[k].y}))
  out.push({id:f.id,name:f.name,kind:f.kind,client:f.client,outdoor:!!f.outdoor,map,props,locks,portals,ents,solid:'#'})
 }
 return out
}
export function npcs(){
 const where={}
 for(const f of FLOORS){const {marks}=build(f);for(const [k,v] of Object.entries(f.at||{}))if(v.npc)where[v.npc]={zone:f.id,x:marks[k].x,y:marks[k].y}}
 return Object.entries(PEOPLE).map(([id,p])=>({id,...p,...where[id],moves:p.moves?.map(m=>({flags:m.flags,...where[m.at]}))}))
}

// The city: river at x 20–22 with two bridges, a road at y 13–14, pavements; buildings by footprint.
function cityZone(){
 const W=43,H=28,m=Array.from({length:H},(_,y)=>Array.from({length:W},(_,x)=>!x||!y||x===W-1||y===H-1?'#':','))
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
  const river=x>=20&&x<=22
  m[y][x]=river&&!(y>=10&&y<=15||y>=23&&y<=25)?'#':y===13||y===14?'=':river?'~':y===10||y===11||y>=23?'+':','
 }
 const blocks=[]
 for(const [id,,,,[x,y,w,h]] of BUILDINGS){blocks.push({id,x,y,w,h});for(let j=0;j<h;j++)for(let i=0;i<w;i++)m[y+j][x+i]='#';m[y+h-1][x+Math.floor(w/2)]='D'}
 const props=[]
 for(const s of 'tree 1 3,tree 9 3,tree 33 2,tree 41 9,tree 1 24,tree 10 24,tree 41 23,tree 32 24,lamp 3 11,lamp 17 11,lamp 25 11,lamp 38 11,lamp 8 24,lamp 18 24,lamp 28 24,lamp 40 24,stop 19 12,car 7 12,car 29 15,car 14 15,tree 26 1,tree 19 1,tree 12 25,tree 31 25'.split(',')){
  const [kind,x,y]=s.split(' ');if(m[y][x]==='#'||m[y][x]==='D')throw Error('city prop on a building: '+s);m[y][x]='#';props.push({kind,x:+x,y:+y})
 }
 return {id:'city',name:'Lantern City',map:m.map(r=>r.join('')),outdoor:true,portals:[],props,blocks,solid:'#',ents:[{id:'bus',kind:'travel',x:19,y:11,name:'Bus stop'}]}
}
