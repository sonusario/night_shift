// The river club: an eight rows up and down the river at practice times (weekday
// mornings and evenings, weekend mornings) while the coach watches from the south
// jetty. Where the boat is comes from the clock, so the entities ('ev:river:…') are
// not saved. Swim races are community events (events.js, venue 'river').
export function river(g,W){
 const s=g.s
 // practice sessions in minutes of the day
 const SESSIONS={week:[[390,480],[1050,1140]],weekend:[[480,570]]}
 const LAUNCH=6 // minutes at the jetty getting the boat on the water
 const session=()=>{const t=s.clock.min%1440;return (g.calendar().weekend?SESSIONS.weekend:SESSIONS.week).find(([a,b])=>t>=a&&t<b)||null}
 // heavy snow keeps them off the water
 const out=()=>{const w=g.weather?.now();return !!session()&&!(w?.kind==='snow'&&w.precip>.5)}
 function step(){
  const rv=W.zone('city').def.river;if(!rv)return
  if(!out()){for(const id in s.e)if(s.e[id].river)delete s.e[id];return}
  const minPerSec=g.reg.rule('dayMinPerSec')||2,t=(s.clock.min%1440)-session()[0]
  const dock=rv.docks[1],cx=(rv.x0+rv.x1+1)/2+.6,yS=dock.y-1.5,yN=rv.y0+6,L=yS-yN
  // up the river and back at about three tiles a second, turning at each end
  const d=Math.max(0,(t-LAUNCH)/minPerSec*3),u=d%(2*L),north=u<L,y=north?yS-u:yN+(u-L)
  const o=s.e['ev:river:eight']||(s.e['ev:river:eight']={river:true,name:'Riverside Rowing Club',role:'Rowing eight',look:'shell',pos:{z:'city',x:cx,y}})
  o.pos.x=cx;o.pos.y=y;o.yaw=north?-Math.PI/2:Math.PI/2;o.rowing=t>=LAUNCH;o.shell={seats:8,color:'#e8eef6'}
  if(!s.e['ev:river:coach'])s.e['ev:river:coach']={river:true,temp:'river',name:'Coach Imani Reyes',role:'Rowing coach',look:'p:#5e3424,#211f2e,#ffd170',
   pos:{z:'city',x:dock.x-1.5,y:dock.y+.5},act:{pose:'watch'},use:{kind:'river',ref:'coach'}}
 }
 g.system('river',()=>{if(!g.stack.length)step()})
 const hm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
 function use(ref,ui){
  const ses=session()
  ui.dialog({who:'river',name:'Coach Imani Reyes',role:'Riverside Rowing Club',look:'p:#5e3424,#211f2e,#ffd170',lines:[
   ses?`Practice until ${hm(ses[1])}. Watch the bridges if you take a boat out, we come through fast.`:'We row weekday mornings and evenings, and weekend mornings.',
   'The little boats at the jetties are free. Bring them back to a jetty when you’re done.']})
 }
 return {session,use}
}
