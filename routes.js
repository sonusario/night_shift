import {stops,modeFor,journey,arrived} from './travel.js'
import {theme} from './ui.js'

// Small overhead sprites. All five routes use the same lane rules.
const sprites={
 Walk:['..##..','..##..','...#..','.####.','#..#.#','..##..','.#..#.','.#..#.'],
 Car:['.####.','######','#....#','######','######','#....#','.####.'],
 Bus:['.####.','######','#....#','######','#.##.#','#.##.#','#.##.#','######'],
 Train:['..##..','.####.','##..##','######','.####.','......','.####.','#.##.#','.####.'],
 Plane:['....#....','...###...','...###...','.#######.','#########','....#....','...###...','..#####..']
}
const colors={Walk:'#89e3ac',Bus:'#f5bf68',Car:'#84caff',Train:'#cea5ff',Plane:'#92ebed'}
function line(ui,x,y,u,v,color,width=2){
 const c=ui.ctx
 c.save();c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y+ui.oy);c.lineTo(u,v+ui.oy);c.stroke();c.restore()
}
function board(ui,x,y,w,trip,step,lane){
 const {mode,lanes}=trip,color=colors[mode],cx=i=>x+(i+.5)*w/3,cy=i=>y+130-i*35
 ui.rect(x,y,w,150,'#0a1220')
 for(let i=0;i<3;i++){
  const prev=i?lanes[i-1]:[1]
  for(const a of prev)for(const b of lanes[i])if(Math.abs(a-b)<=1)
   line(ui,cx(a),cy(i),cx(b),cy(i+1),i<step?color:'#47627d',4)
 }
 for(let i=0;i<3;i++){
  for(let j=0;j<3;j++){
   const open=lanes[i].includes(j)
   ui.rect(cx(j)-13,cy(i+1)-10,26,20,open?'#21455a':'#351f31',4)
   ui.text(open?String(j+1):'×',cx(j)-13,cy(i+1)-9,26,{size:13,align:'center',weight:700,color:open?color:theme.red})
  }
 }
 const sprite=sprites[mode]
 sprite.forEach((row,r)=>[...row].forEach((p,c)=>{
  if(p==='#')ui.rect(cx(lane)+(c-row.length/2)*3,cy(step)+(r-sprite.length/2)*3,3,3,color,0)
 }))
 return y+158
}
export function routePlanner({ui,P,open,close,profile,save,cue,assess,visit},mission){
 const stop=stops.find(p=>p.id==='branch')
 if(mission)return depart(stop)
 open('Travel map',(x,y,w)=>{
  y=P.small('From Lantern · Select a stop for a round trip.',x,y,w)
  const cx=x+w/2,cy=y+98
  ui.rect(x,y,w,202,'#0a1220')
  for(const p of stops)line(ui,cx,cy,x+p.x*w,y+p.y*200,colors[modeFor(p.km)])
  ui.text('Lantern',cx-30,cy-10,60,{size:13,align:'center',color:theme.text,weight:700})
  stops.forEach((p,i)=>{
   const px=x+p.x*w,py=y+p.y*200,ink=colors[modeFor(p.km)]
   ui.rect(px-13,py-13,26,26,ink,13)
   ui.text(String(i+1),px-13,py-10,26,{align:'center',size:14,color:theme.ink,weight:700})
   if(ui.hit('pin'+i,px-21,py-21,42,42,{focusable:false,label:p.name}))depart(p)
  })
  y+=212
  stops.forEach((p,i)=>{
   const fast=profile.trips?.some(r=>r.id===p.id)
   const [go,end]=P.btn('stop'+i,(i+1)+' · '+p.name,x,y,w,{key:String(i+1),sub:modeFor(p.km)+' · '+p.km+' km'+(fast?' · Fast travel available':'')})
   y=end;if(go)depart(p)
  })
  return y
 })
 function depart(p){
  const trip=journey(p,profile.night,profile.trips,!!mission)
  if(mission?.visited)trip.hazard=null
  let phase='plan',step=0,lane=1,error='',choice=null
  const change=next=>{phase=next;ui.focus=null;ui.resetScroll(panel.id)}
  function arrive(){
   profile.trips=arrived(profile.trips,p,profile.night)
   save();close()
   if(mission){mission.visited=true;visit(p)}
   else{close();visit(p)}
  }
  function approach(){if(trip.hazard)change('hazard');else arrive()}
  const panel=open(p.name+' · '+trip.mode,(x,y,w)=>{
   y=P.small('Lantern → '+p.name+' · '+p.km+' km'+(mission?' · Shift paused':''),x,y,w,colors[trip.mode])
   if(phase==='plan'){
    y=P.h(mission?'Meet Walt in the parking lot':p.task||'Client field practice',x,y,w)
    if(trip.fast){
     const [fast,end]=P.btn('fast','Fast travel',x,y,w,{kind:'primary',key:'f',sub:'Skip navigation. Safety stops still apply.'})
     y=end;if(fast){approach();return y}
    }
    const [go,end]=P.btn('depart','Start route',x,y,w,{kind:trip.fast?'':'primary',key:'Enter'})
    if(go)change('route')
    return end
   }
   if(phase==='route'){
    y=board(ui,x,y,w,trip,step,lane)
    y=P.small('Read upward. Follow the connected stops to the top. × means closed.',x,y,w)
    const bw=(w-12)/3
    for(let i=0;i<3;i++){
     if(ui.button('lane'+i,x+i*(bw+6),y,bw,44,String(i+1),{align:'center',key:String(i+1),description:'Lane '+(i+1)})){
      if(!trip.lanes[step].includes(i)||Math.abs(lane-i)>1||step<2&&!trip.lanes[step+1].some(j=>Math.abs(j-i)<=1)){
       error='Dead end. Follow a line that continues upward.';cue('held')
      }else{
       error='';lane=i;step++;cue('turn')
       if(step===3){approach();return y+52}
      }
     }
    }
    y+=52
    const options=trip.lanes[step].filter(i=>Math.abs(lane-i)<=1)
    y=P.small('Section '+(step+1)+' of 3 · Open '+options.map(i=>i+1).join(' or '),x,y,w)
    return error?P.small(error,x,y,w,theme.amber):y
   }
   const h=trip.hazard
   y=P.h('On the way',x,y,w)
   y=P.p(h.prompt,x,y,w)
   if(choice===null){
    h.choices.forEach((label,i)=>{
     const [pick,end]=P.btn('safe'+i,(i+1)+'. '+label,x,y,w,{key:String(i+1)})
     y=end
     if(pick){choice=i;panel.closable=false;change('feedback')}
    })
    return y
   }
   const ok=choice===h.right
   y=P.small((ok?'Safe choice':'Watch out')+' · '+h.title,x,y,w,ok?theme.mint:theme.amber)
   y=P.p(h.why,x,y,w)
   const [go,end]=P.btn('arrive','Continue to '+p.name,x,y,w,{kind:'primary',key:'Enter'})
   if(go){assess(h.card,ok);arrive()}
   return end
  })
 }
}
