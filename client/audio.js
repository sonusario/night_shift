// Procedural audio: no files, all WebAudio. Three layers, each a pure reaction to game state:
//  1. ambience per place (city traffic/birds/crickets, office hum, server fans, clinic monitors,
//     bank murmur, pumps, clocks, wind), crossfaded on zone change and by time of day
//  2. music: a calm day pad, and at night a pulse whose intensity follows the open queue
//  3. effects from game events and the player's own input (steps, doors, badges, UI, typing, voices)
// Mechanics never call this; the client feeds it events and the view each frame.
let A,master,bus={},beds={},spots={},music,last={},noiseBuf
const now=()=>A.currentTime
export const defaults={amb:50,mus:50,sfx:75}
const levels={amb:.6,mus:.36,sfx:.78}
function fade(node,value,ramp=.06){
 if(node.target===value)return
 node.target=value
 node.gain.setTargetAtTime(value,now(),ramp)
}
export function mix(settings){
 if(!A)return
 fade(master,settings.mute?0:.76)
 for(const id of Object.keys(levels)){
  const percent=settings.mix?.[id]??defaults[id]
  fade(bus[id],levels[id]*percent/100)
 }
}
export function visibility(hidden){
 if(hidden&&A?.state==='running')A.suspend().catch(()=>{})
 if(!hidden&&A?.state==='suspended')A.resume().catch(()=>{})
}

export function unlock(){
 if(!window.AudioContext&&!window.webkitAudioContext)return
 if(!A){
  A=new (window.AudioContext||window.webkitAudioContext)()
  // Cap peaks when alerts and a result arrive on the same frame.
  const limiter=A.createDynamicsCompressor()
  limiter.threshold.value=-14;limiter.ratio.value=6;limiter.attack.value=.004;limiter.release.value=.18
  master=A.createGain();master.gain.value=0;master.connect(limiter);limiter.connect(A.destination)
  for(const k of ['amb','mus','sfx']){bus[k]=A.createGain();bus[k].connect(master)}
  for(const id of Object.keys(bus))bus[id].gain.value=0
  noiseBuf=A.createBuffer(1,A.sampleRate*6,A.sampleRate)
  const d=noiseBuf.getChannelData(0);let b=0
  for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b=(b+.02*w)/1.02;d[i]=b*3.5} // brown-ish
  // Crossfade the tail into the lead-in. Looping resumes just past that
  // lead-in so the seam follows the original waveform at full level.
  const overlap=Math.floor(A.sampleRate*.25)
  for(let i=0;i<overlap;i++){
   const a=i/(overlap-1)*Math.PI/2,j=d.length-overlap+i
   d[j]=d[j]*Math.cos(a)+d[i]*Math.sin(a)
  }
 }
 if(A.state==='suspended'||A.state==='interrupted')A.resume().catch(()=>{})
}


// ---- building blocks ---------------------------------------------------------------------
function noise(){const n=A.createBufferSource();n.buffer=noiseBuf;n.loop=true;n.loopStart=Math.floor(A.sampleRate*.25)/A.sampleRate;n.start(now(),.25+Math.random()*5);return n}
function filt(type,f,q=.7){const x=A.createBiquadFilter();x.type=type;x.frequency.value=f;x.Q.value=q;return x}
function gain(v=0){const g=A.createGain();g.gain.value=v;return g}
function tone(f,dur,{type='sine',vol=.15,at=0,to=bus.sfx,attack=.01,bend=0}={}){
 const t=now()+at,o=A.createOscillator(),g=gain()
 o.type=type;o.frequency.setValueAtTime(f,t);if(bend)o.frequency.exponentialRampToValueAtTime(Math.max(30,f*bend),t+dur)
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur)
 o.connect(g);g.connect(to);o.start(t);o.stop(t+dur+.05)
}
function burst(dur,{f=2000,type='bandpass',q=1,vol=.2,at=0,to=bus.sfx}={}){
 const t=now()+at,n=A.createBufferSource(),x=filt(type,f,q),g=gain()
 n.buffer=noiseBuf;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+dur)
 n.connect(x);x.connect(g);g.connect(to);n.start(t,Math.random());n.stop(t+dur+.05)
}
const chord=(fs,step=.08,o={})=>fs.forEach((f,i)=>tone(f,o.dur||.5,{...o,at:i*step}))

// ---- 1. ambience -------------------------------------------------------------------------
// A bed is a looping source chain with a level we fade. Sporadic details are scheduled in frame().
function bed(id,make){
 if(beds[id])return beds[id]
 const out=gain();out.connect(bus.amb);make(out);return beds[id]={out}
}
const BEDS={
 rain:o=>{const n=noise(),f=filt('bandpass',1750,.48);n.connect(f);f.connect(o)},
 traffic:o=>{const n=noise(),f=filt('lowpass',380);n.connect(f);f.connect(o)},
 // wind in gusts: the level swells and drops on two slow cycles, the pitch rises with each gust
 wind:o=>{const n=noise(),f=filt('bandpass',520,.45),l=A.createOscillator(),lg=gain(110),g2=gain(.43);l.frequency.value=.04;l.connect(lg);lg.connect(f.frequency);l.start()
  // slow, shallow swells that never pull the level near zero (deep, faster ones chopped it up)
  for(const [r,d] of [[.031,.085],[.067,.04]]){const q=A.createOscillator(),qg=gain(d);q.frequency.value=r;q.connect(qg);qg.connect(g2.gain);q.start()}
  n.connect(f);f.connect(g2);g2.connect(o)},
 hvac:o=>{const n=noise(),f=filt('lowpass',220),h=A.createOscillator(),hg=gain(.04);h.frequency.value=58;h.connect(hg);hg.connect(o);h.start();n.connect(f);f.connect(o)},
 fans:o=>{const n=noise(),f=filt('bandpass',900,1.2),f2=filt('lowpass',1250);n.connect(f2);f2.connect(o);n.connect(f);f.connect(o)},
 murmur:o=>{const n=noise(),f=filt('bandpass',420,2),l=A.createOscillator(),lg=gain(.4),g2=gain(.6);l.frequency.value=.7;l.connect(lg);lg.connect(g2.gain);l.start();n.connect(f);f.connect(g2);g2.connect(o)},
 pumps:o=>{const s=A.createOscillator(),f=filt('lowpass',160),l=A.createOscillator(),lg=gain(.25),g2=gain(.5);s.type='sawtooth';s.frequency.value=46;l.frequency.value=1.1;l.connect(lg);lg.connect(g2.gain);s.connect(f);f.connect(g2);g2.connect(o);s.start();l.start()},
 hush:o=>{const n=noise(),f=filt('lowpass',140);n.connect(f);f.connect(o)},
 // sources that belong to one thing in the room (see SOURCES)
 hum:o=>{for(const [f,v] of [[120,.05],[240,.02],[360,.008]]){const h=A.createOscillator(),g=gain(v);h.frequency.value=f;h.connect(g);g.connect(o);h.start()}},
 rumble:o=>{const s=A.createOscillator(),f=filt('lowpass',120),l=A.createOscillator(),lg=gain(.2),g2=gain(.55);s.type='sawtooth';s.frequency.value=31;l.frequency.value=4.3;l.connect(lg);lg.connect(g2.gain);s.connect(f);f.connect(g2);g2.connect(o);s.start();l.start();const n=noise(),nf=filt('lowpass',260);n.connect(nf);nf.connect(o)},
 tv:o=>{const n=noise(),f=filt('bandpass',780,1.6),l=A.createOscillator(),lg=gain(.45),g2=gain(.55),l2=A.createOscillator(),l2g=gain(300);l.frequency.value=3.1;l.connect(lg);lg.connect(g2.gain);l2.frequency.value=.9;l2.connect(l2g);l2g.connect(f.frequency);l.start();l2.start();n.connect(f);f.connect(g2);g2.connect(o)},
 // a crowd: many voices at once, the level rising and falling in slow swells
 crowd:o=>{const n=noise(),f=filt('bandpass',650,.7),f2=filt('lowpass',2200),g2=gain(.6)
  for(const [r,d] of [[.17,.25],[.41,.15],[.9,.08]]){const l=A.createOscillator(),lg=gain(d);l.frequency.value=r;l.connect(lg);lg.connect(g2.gain);l.start()}
  n.connect(f);f.connect(f2);f2.connect(g2);g2.connect(o)},
 // a busy treadmill belt, a street lamp's mains buzz, a river, a speaker playing a tune
 belt:o=>{const n=noise(),f=filt('bandpass',140,1.4),l=A.createOscillator(),lg=gain(.5),g2=gain(.5);l.frequency.value=2.3;l.connect(lg);lg.connect(g2.gain);l.start();n.connect(f);f.connect(g2);g2.connect(o)},
 buzz:o=>{const s=A.createOscillator(),f=filt('bandpass',240,3),g=gain(.05);s.type='sawtooth';s.frequency.value=120;s.connect(f);f.connect(g);g.connect(o);s.start()},
 water:o=>{const n=noise(),f=filt('bandpass',520,.5),l=A.createOscillator(),lg=gain(180);l.frequency.value=.23;l.connect(lg);lg.connect(f.frequency);l.start();n.connect(f);f.connect(o);const n2=noise(),f2=filt('highpass',2400);n2.connect(f2);const g2=gain(.25);f2.connect(g2);g2.connect(o)},
 tune:o=>{
  // four bars of a simple loop, scheduled on a repeating clock so it never drifts
  const notes=[262,330,392,330,294,349,440,349,262,330,392,494,440,392,330,294],step=.32,len=notes.length*step,t0=now()
  const bass=A.createOscillator(),bg=gain(0);bass.type='triangle';bass.connect(bg);bg.connect(o);bass.start()
  const lead=A.createOscillator(),lg=gain(0);lead.type='square';const lf=filt('lowpass',1400);lead.connect(lf);lf.connect(lg);lg.connect(o);lead.start()
  let k=0
  const plan=()=>{k=Math.max(k,Math.ceil((now()-t0)/len));const at=t0+k*len;if(at-now()>4)return;for(let i=0;i<notes.length;i++){const t=at+i*step
    lead.frequency.setValueAtTime(notes[i],t);lg.gain.setValueAtTime(.05,t);lg.gain.exponentialRampToValueAtTime(.006,t+step*.9)
    if(i%4===0){bass.frequency.setValueAtTime(notes[i]/4,t);bg.gain.setValueAtTime(.12,t);bg.gain.exponentialRampToValueAtTime(.02,t+step*3.8)}}
   k++;plan()}
  plan();o.tick=plan
 }
}
// A vehicle you can hear: an engine tone (none for a bike) plus road noise, panned
// and muffled like any other source, its pitch bent by its speed toward or away from you.
const VEHICLE={bus:{f:48,tone:.08,noise:.8,nf:300,level:1.3},car:{f:62,tone:.06,noise:.7,nf:380,level:.95},bike:{f:0,tone:0,noise:.6,nf:1900,level:.35}}
const SOUND_SPEED=40 // tiles a second: slow enough that a passing bus bends audibly, not comically
// Stereo position from the avatar's facing (yaw = atan2 of its heading in map
// coordinates, y pointing south): -1 is fully left, 1 fully right. Close sources
// sit nearer the middle so walking past a machine doesn't flip it ear to ear.
export function earPan(px,py,yaw,x,y){
 const dx=x-px,dy=y-py,d=Math.hypot(dx,dy);if(d<.01)return 0
 return (dx*-Math.sin(yaw)+dy*Math.cos(yaw))/d*Math.min(1,d/1.2)
}
export function doppler(vr){return Math.max(.8,Math.min(1.25,SOUND_SPEED/(SOUND_SPEED+vr)))}
// Sound that comes from something in the room: server racks, UPS cabinets,
// generators, tanks, TVs, and traffic outside. Each kind is one bed whose level
// is the sum over its sources, each falling off with distance and with every
// wall between it and you (walls also muffle it), panned to where it is on screen.
const SOURCES={rack:{bed:'fans',level:.34},ups:{bed:'hum',level:.4},generator:{bed:'rumble',level:.42},tank:{bed:'pumps',level:.3},tv:{bed:'tv',level:.26},
 console:{detail:'beepSoft',level:1},screen:{detail:'beepSoft',level:.6},med:{detail:'monitor',level:1},
 treadmill:{bed:'belt',level:.3},lamp:{bed:'buzz',level:.18,night:true}}
// props that sound different by place: a café counter makes espresso, a grocery counter scans
const BY_PLACE={cafe:{counter:{detail:'espresso',level:1}},netcafe:{counter:{detail:'espresso',level:.7}},grocery:{counter:{detail:'scan',level:1}}}
// things that come and go: the break-room coffee machine, event speakers, an event host's crowd
const LOOKS={coffee:{detail:'brew',level:1},speaker:{bed:'tune',level:.5},kiosk:{detail:'scan',level:.6}}
const zoneSources=new WeakMap(),propSets=new WeakMap()
export function sourcesOf(z){
 let list=zoneSources.get(z)
 if(!list){
  const local=BY_PLACE[z.kind]||{}
  list=(z.props||[]).filter(p=>local[p.kind]||SOURCES[p.kind]).map(p=>({x:p.x+.5,y:p.y+.5,...(local[p.kind]||SOURCES[p.kind])}))
  // a river: one source every few water tiles is enough for a wide, even wash
  if(z.outdoor)for(let y=1;y<z.map.length;y+=4)for(let x=1;x<z.map[y].length;x+=4)if(z.map[y][x]==='w')list.push({x:x+.5,y:y+.5,bed:'water',level:.09})
  // ducks on the park ponds
  for(const r of z.parks||[]){const w=r.pond;if(w)list.push({x:w.x,y:w.y,detail:'quack',level:1})}
  zoneSources.set(z,list)
 }
 return list
}
// walls (not furniture) crossed by the straight line from a to b
export function wallsBetween(z,ax,ay,bx,by){
 let props=propSets.get(z);if(!props){props=new Set((z.props||[]).map(p=>p.x+','+p.y));propSets.set(z,props)}
 const solid=z.solid??'#'
 const n=Math.ceil(Math.hypot(bx-ax,by-ay)/.2),seen=new Set(),sx=Math.floor(bx),sy=Math.floor(by)
 let walls=0
 for(let i=1;i<n;i++){
  const x=Math.floor(ax+(bx-ax)*i/n),y=Math.floor(ay+(by-ay)*i/n),k=x+','+y
  if(seen.has(k)||x===sx&&y===sy)continue;seen.add(k)
  const ch=z.map[y]?.[x]
  if(ch&&(solid.includes(ch)||ch==='L')&&!props.has(k))walls++
 }
 return walls
}
// What you hear from a list of sources at (x,y): per bed or detail, a level,
// a low-pass cutoff (muffling) and a pan. Pure, so Node can test it.
export function hear(z,x,y,sources,panOf=null){
 const out={}
 for(const s of sources){
  const d=Math.hypot(s.x-x,s.y-y);if(d>18)continue
  const w=wallsBetween(z,x,y,s.x,s.y),occ=Math.pow(.2,w),c=s.level/(1+(d/2.2)**2)*occ
  if(c<.002)continue
  const id=s.bed||s.detail,o=out[id]||(out[id]={sum:0,pan:0,cut:0,near:Infinity,detail:!s.bed})
  o.sum+=c;o.pan+=c*(panOf?panOf(s.x,s.y):Math.max(-1,Math.min(1,(s.x-x)/4)));o.cut+=c*Math.max(320,9000*Math.pow(.18,w));o.near=Math.min(o.near,d)
 }
 for(const o of Object.values(out)){o.pan/=o.sum;o.cut/=o.sum;o.level=o.detail?Math.min(1,o.sum):1-Math.exp(-o.sum*1.1)}
 return out
}
// a positional chain: source → level → low-pass → pan → ambience bus
function spot(id,make){
 if(spots[id])return spots[id]
 const out=gain(),lp=filt('lowpass',9000),pan=A.createStereoPanner?A.createStereoPanner():null
 out.connect(lp);if(pan){lp.connect(pan);pan.connect(bus.amb)}else lp.connect(bus.amb)
 if(make)make(out)
 return spots[id]={out,lp,pan}
}
// what each place sounds like: bed levels, plus a detail generator
const PLACES={
 cafe:{beds:{murmur:.4,hvac:.12},detail:()=>['page']},
 netcafe:{beds:{fans:.28,murmur:.22},detail:()=>['keys']},
 library:{beds:{hush:.35},detail:()=>['page']},
 warehouse:{beds:{wind:.12,hvac:.28},detail:()=>['clank']},
 city:{beds:{traffic:.12,wind:.14},detail:(day)=>day?['bird']:['cricket']},
 yard:{beds:{wind:.28,pumps:.08},detail:day=>day?['bird']:['cricket']},
 home:{beds:{hush:.35,traffic:.08},detail:()=>['clock']},
 office:{beds:{hvac:.5},detail:()=>['keys']},
 soc:{beds:{hvac:.3},detail:()=>['keys']},
 harbor:{beds:{hvac:.4},detail:()=>['monitor']},
 copperline:{beds:{hvac:.3,murmur:.25},detail:()=>['keys']},
 brightwater:{beds:{pumps:.12,hvac:.2},detail:()=>['clank']},
 paperkite:{beds:{hvac:.35,murmur:.15},detail:()=>['keys']},
 ridgeway:{beds:{hush:.4},detail:()=>['clock','page']},
 testing:{beds:{hush:.5},detail:()=>['clock']}
}
const placeOf=z=>z.id==='city'?'city':z.id==='brightwater-yard'?'yard':z.id==='lantern-2'?'soc':z.id==='lantern'?'office':PLACES[z.id]?z.id:PLACES[z.kind]?z.kind:z.kind==='flats'?'home':'office'
const DETAILS={
 // one of a few songs: a trill, a two-note call, a rising chirp run
 song:(to=bus.amb)=>{const k=Math.floor(Math.random()*3),f=1500+Math.random()*900
  if(k===0)for(let i=0;i<6;i++)tone(f*(1+.04*(i%2)),.05,{vol:.03,at:i*.06,to})
  else if(k===1){tone(f,.14,{vol:.035,to,bend:.85});tone(f*.8,.18,{vol:.03,at:.2,to,bend:1.1})}
  else for(let i=0;i<4;i++)tone(f*(1+i*.08),.07,{vol:.03,at:i*.09,to,bend:1.3})},
 quack:(to=bus.amb)=>{const count=1+Math.floor(Math.random()*3);for(let i=0;i<count;i++){tone(380,.13,{type:'sawtooth',vol:.03,at:i*.22,to,bend:.8});burst(.1,{f:900,q:2,vol:.02,at:i*.22,to})}},
 bird:()=>{const f=1450+Math.random()*750;for(let i=0;i<2+Math.random()*3;i++)tone(f*(1+Math.random()*.2),.09,{vol:.025,at:i*.11,bend:1.25,to:bus.amb})},
 cricket:()=>{for(let i=0;i<6;i++)tone(2550,.06,{vol:.012,at:i*.06,to:bus.amb,type:'sine'})},
 car:()=>{const t=now(),n=A.createBufferSource(),f=filt('lowpass',300),g=gain();n.buffer=noiseBuf;n.loop=true;n.connect(f);f.connect(g)
  if(A.createStereoPanner){
   const pan=A.createStereoPanner(),side=Math.random()<.5?1:-1
   pan.pan.setValueAtTime(.68*side,t);pan.pan.linearRampToValueAtTime(-.68*side,t+2.6)
   g.connect(pan);pan.connect(bus.amb)
  }else g.connect(bus.amb)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.35,t+1.2);g.gain.linearRampToValueAtTime(0,t+2.6);f.frequency.setValueAtTime(200,t);f.frequency.linearRampToValueAtTime(700,t+1.2);f.frequency.linearRampToValueAtTime(220,t+2.6);n.start(t);n.stop(t+2.7)},
 keys:()=>{for(let i=0;i<3+Math.random()*8;i++)burst(.02,{f:3500,vol:.035,at:i*(.07+Math.random()*.08),to:bus.amb})},
 beepSoft:(to=bus.amb)=>tone(1320,.08,{vol:.02,to}),
 monitor:(to=bus.amb)=>tone(980,.12,{vol:.03,to}),
 clank:()=>{tone(180,.4,{type:'triangle',vol:.05,to:bus.amb});burst(.15,{f:1200,vol:.05,to:bus.amb})},
 clock:()=>burst(.015,{f:5000,vol:.03,to:bus.amb}),
 // a referee's whistle: two or three trilled blasts
 whistle:(to=bus.amb)=>{const n=Math.random()<.5?1:Math.random()<.6?2:3
  for(let i=0;i<n;i++){const at=i*.32,len=i===n-1?.5:.18,t=now()+at,o=A.createOscillator(),tr=A.createOscillator(),tg=gain(90),g=gain(0)
   o.type='square';o.frequency.value=2950;tr.frequency.value=28;tr.connect(tg);tg.connect(o.frequency)
   const f=filt('bandpass',3000,4);o.connect(f);f.connect(g);g.connect(to)
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05,t+.02);g.gain.setValueAtTime(.05,t+len-.03);g.gain.linearRampToValueAtTime(0,t+len)
   o.start(t);tr.start(t);o.stop(t+len+.05);tr.stop(t+len+.05)}},
 // the crowd going up: a swell of noise with a few shouts on top
 cheer:(to=bus.amb)=>{burst(1.6,{f:900,q:.5,vol:.09,to});for(let i=0;i<4;i++)tone(300+Math.random()*250,.25,{type:'sawtooth',vol:.008,at:.1+Math.random()*.6,to,bend:1.3})},
 // a coffee machine: grind, then a long hiss and a gurgle
 brew:(to=bus.amb)=>{burst(.9,{f:900,q:.8,vol:.05,to});burst(2.2,{f:3200,q:.6,vol:.03,at:1,to});for(let i=0;i<5;i++)tone(220+Math.random()*120,.08,{vol:.02,at:1.4+i*.3,to,bend:1.4})},
 espresso:(to=bus.amb)=>{burst(.7,{f:800,q:.9,vol:.045,to});burst(1.6,{f:3600,q:.7,vol:.028,at:.9,to});tone(1100,.05,{vol:.015,at:2.7,to})},
 scan:(to=bus.amb)=>{for(let i=0;i<1+Math.floor(Math.random()*3);i++)tone(1870,.07,{vol:.025,at:i*(.5+Math.random()*.6),to,type:'square'})},
 page:()=>burst(.25,{f:2500,q:.5,vol:.03,to:bus.amb})
}
const PERIOD={song:1.6,quack:6,whistle:8,cheer:10,brew:14,espresso:11,scan:3.5,bird:9,cricket:1.3,car:9,keys:5,beepSoft:7,monitor:2.2,clank:6,clock:1,page:12}
let heard={}
// positional beds and details for this frame
function sources(view,panOf,day){
 const z=view.zone,p=view.player.pos,list=sourcesOf(z).filter(s=>!s.night||!day)
 for(const e of view.ents||[]){
  const l=LOOKS[e.look];if(l)list.push({x:e.pos.x,y:e.pos.y,...l})
  if(e.temp&&e.id.endsWith(':host'))list.push({x:e.pos.x,y:e.pos.y,bed:'murmur',level:.5})
  // everyone at an event adds to the crowd's roar; runners to the cheering along the course
  if(e.cit&&e.why==='event'||e.runner)list.push({x:e.pos.x,y:e.pos.y,bed:'crowd',level:.09})
  if(e.runner)list.push({x:e.pos.x,y:e.pos.y,detail:'cheer',level:.35})
 }
 // a game on at the arena: the referee's whistle and the crowd going up, from the court
 if(z.kind==='arena'&&(view.events||[]).some(e=>e.live&&e.zone===z.id)){
  const cx=(z.map[0]?.length||2)/2,cy=z.map.length/2-1
  list.push({x:cx,y:cy,detail:'whistle',level:1},{x:cx,y:cy,detail:'cheer',level:1})
 }
 // the flock sings as it flies over, and chatters once it has landed
 if(view.flock&&z.outdoor)list.push({x:view.flock.x,y:view.flock.z,detail:'song',level:view.flock.landed?1:.5})
 vehicles(view,panOf)
 heard=hear(z,p.x,p.y,list,panOf)
 for(const id of new Set([...Object.keys(spots),...Object.keys(heard)])){
  const h=heard[id],s=spot(id,BEDS[id]&&!h?.detail?o=>BEDS[id](o):null)
  if(h?.detail){fade(s.out,h.level*1,.25);continue}
  fade(s.out,h?h.level*(SOURCE_BED[id]||.4):0,.25)
  if(h){s.lp.frequency.setTargetAtTime(h.cut,now(),.25);s.pan?.pan.setTargetAtTime(Math.max(-.85,Math.min(.85,h.pan)),now(),.25)}
  if(h&&s.out.tick)s.out.tick()
 }
 // sporadic positional details (console beeps, patient monitors)
 for(const [id,h] of Object.entries(heard))if(h.detail&&DETAILS[id]){
  const k='spot:'+id;last[k]=(last[k]??Math.random()*PERIOD[id])-(view.dt||0)
  if(last[k]<=0){DETAILS[id](spots[id].out);last[k]=PERIOD[id]*(.5+Math.random())}
 }
}
const SOURCE_BED={crowd:.7,fans:.55,hum:.9,rumble:.9,pumps:.9,tv:.9,belt:.7,buzz:.5,water:.8,tune:.9,murmur:.6}

// Up to four vehicles at once, nearest first, plus the one you are riding. Each
// voice keeps its slot while its vehicle stays near, so a passing bus never jumps.
const voices=[],vlast=new Map()
function voiceChain(){
 const out=gain(),lp=filt('lowpass',9000),pan=A.createStereoPanner?A.createStereoPanner():null
 const osc=A.createOscillator(),og=gain(0),n=noise(),nf=filt('lowpass',300),ng=gain(0)
 osc.type='sawtooth';osc.frequency.value=60;osc.connect(og);og.connect(out);osc.start()
 n.connect(nf);nf.connect(ng);ng.connect(out)
 out.connect(lp);if(pan){lp.connect(pan);pan.connect(bus.amb)}else lp.connect(bus.amb)
 return {out,lp,pan,osc,og,nf,ng,id:null}
}
function vehicles(view,panOf){
 const z=view.zone,P=view.player.pos,dt=Math.max(.001,view.dt||.016),near=[]
 if(z.outdoor)for(const e of view.ents||[]){
  const kind=e.veh?'bus':e.cit&&e.driving?'car':e.cit&&e.bike&&e.path?.length?'bike':null
  if(!kind)continue
  const d=Math.hypot(e.pos.x-P.x,e.pos.y-P.y);if(d>22)continue
  const was=vlast.get(e.id),speed=was?Math.hypot(e.pos.x-was.x,e.pos.y-was.y)/dt:0
  // closing speed, smoothed: positive while it pulls away
  const vr=was?was.vr+(Math.max(-30,Math.min(30,(d-was.d)/dt))-was.vr)*Math.min(1,dt*6):0
  vlast.set(e.id,{x:e.pos.x,y:e.pos.y,d,vr,speed:was?was.speed+(speed-was.speed)*Math.min(1,dt*4):0})
  near.push({id:e.id,kind,d,x:e.pos.x,y:e.pos.y,vr,speed:vlast.get(e.id).speed})
 }
 if(vlast.size>80)for(const id of vlast.keys())if(!near.some(n=>n.id===id))vlast.delete(id)
 near.sort((a,b)=>a.d-b.d)
 const keep=near.slice(0,4)
 // the player's own ride, at your position: no doppler, centred
 if(z.outdoor&&view.ride){const was=vlast.get('player'),sp=was?Math.hypot(P.x-was.x,P.y-was.y)/dt:0,speed=was?was.speed+(sp-was.speed)*Math.min(1,dt*4):0
  vlast.set('player',{x:P.x,y:P.y,d:0,vr:0,speed});keep.push({id:'player',kind:view.ride==='car'?'car':'bike',d:0,x:P.x,y:P.y,vr:0,speed,own:true})
  if(view.ride==='bike'){ // freewheel ticks while you coast to a stop
   if(speed>.4)last.rolling=1.2;else if((last.rolling||0)>0){last.rolling-=dt;last.tick=(last.tick||0)-dt;if(last.tick<=0){burst(.012,{f:4200,q:3,vol:.025,to:bus.amb});last.tick=.07+(1.2-last.rolling)*.12}}
  }
 }
 while(voices.length<5)voices.push(voiceChain())
 const free=voices.filter(v=>!keep.some(k=>k.id===v.id))
 for(const k of keep){if(!voices.some(v=>v.id===k.id)){const v=free.shift();if(v)v.id=k.id}}
 const t=now()
 for(const v of voices){
  const k=keep.find(k=>k.id===v.id)
  if(!k){v.id=null;fade(v.out,0,.2);continue}
  const def=VEHICLE[k.kind],w=k.own?0:wallsBetween(z,P.x,P.y,k.x,k.y)
  const moving=Math.min(1,k.speed/4),level=(k.own?.5:1/(1+(k.d/4)**2))*def.level*Math.pow(.2,w)
  // a bike makes no sound standing still; engines idle
  fade(v.out,(k.kind==='bike'?moving:.45+.55*moving)*level,.12)
  const bend=doppler(k.vr)
  v.osc.frequency.setTargetAtTime(Math.max(20,def.f*(1+.35*moving))*bend,t,.08)
  v.og.gain.setTargetAtTime(def.tone,t,.1);v.ng.gain.setTargetAtTime(def.noise,t,.1)
  v.nf.frequency.setTargetAtTime(def.nf*(.7+.5*moving)*bend,t,.08)
  v.lp.frequency.setTargetAtTime(Math.max(320,9000*Math.pow(.18,w)),t,.2)
  v.pan?.pan.setTargetAtTime(k.own||!panOf?0:Math.max(-.85,Math.min(.85,panOf(k.x,k.y))),t,.1)
 }
}

// ---- 2. music ------------------------------------------------------------------------------
// Day: slow suspended chords. Night shift: a minor pulse, faster and brighter as the queue fills.
const DAY=[[220,277,330,415],[196,247,294,370],[175,220,262,330],[196,247,294,349]]
const NIGHT=[[110,131,165],[98,117,147],[104,123,156],[92,110,139]]
function musicTick(view,dt){
 music??={t:0,bar:0}
 music.t-=dt;if(music.t>0)return
 const shift=view.shift,open=shift?.open||0
 if(shift){
  const beat=Math.max(.48,.8-open*.05),set=NIGHT[Math.floor(music.bar/4)%4]
  tone(set[0]*2,beat*1.5,{type:'triangle',vol:.045,to:bus.mus,attack:.06})
  if(music.bar%2===0)tone(set[1+(music.bar>>1)%2]*2,beat*1.6,{vol:.025+open*.004,to:bus.mus,attack:.05})
  if(open>=3)burst(.04,{f:7000,vol:.02,to:bus.mus})
  music.t=beat;music.bar++
 }else{
  DAY[music.bar%4].forEach((f,i)=>tone(f,6,{vol:.018,at:i*.4,attack:1.5,to:bus.mus}))
  music.t=7;music.bar++
 }
}

// ---- 3. effects --------------------------------------------------------------------------
const VOICE={priya:1.05,walt:.75,dana:.9,rosa:1.15,femi:.85,hank:.7,mei:1.25,gloria:1,proctor:.95,nurse:1.2,teller:1.1,player:1}
function voice(who){
 const pitch=VOICE[who]??1
 chord([294*pitch,370*pitch],.072,{dur:.19,type:'triangle',vol:.035,attack:.021})
}
// Success and failure have one sound each, so they are never confused: success
// rises through a bright major arpeggio, failure drops a low, buzzy semitone.
// Bigger moments use the same shape, longer and louder.
function win(big=1){chord(big>1?[523,659,784,1047,1319]:[659,831,988],.075*big,{dur:.22+.12*big,vol:.075+.02*big,type:'sine'});if(big>1)burst(.4,{f:6500,vol:.03,at:.3})}
function lose(big=1){
 tone(233,.26*big,{type:'square',vol:.035+.01*big,bend:.94});tone(220,.34*big,{type:'square',vol:.035+.01*big,at:.16*big,bend:.9})
 burst(.12,{type:'lowpass',f:260,vol:.16,at:0})
}
const fx={
 win:()=>win(),lose:()=>lose(),
 click:()=>tone(620,.09,{type:'sine',vol:.036,bend:.82}),
 key:()=>burst(.018,{f:4200,vol:.06}),
 step:(out)=>burst(.05,{f:out?500:900,q:1.5,vol:out?.08:.06}),
 door:()=>{burst(.2,{f:300,type:'lowpass',vol:.18});tone(140,.12,{type:'triangle',vol:.07,at:.15})},
 granted:()=>chord([660,880],.07,{dur:.12,vol:.08,type:'sine'}),
 denied:()=>tone(130,.35,{type:'triangle',vol:.08}),
 alert:e=>chord(e.alertType==='attack'?[740,554,740]:e.alertType==='duty'?[523,659]:[880,988],.09,{dur:.22,vol:.075,type:'sine'}),
 impact:()=>{lose(2);burst(.8,{f:200,type:'lowpass',vol:.25,at:.2})},
 beat:()=>win(2),
 settled:e=>e.outcome==='fix'?win():e.outcome==='weak'?chord([523,587],.08,{dur:.25,vol:.06,type:'triangle'}):lose(),
 answered:e=>e.ok?win():lose(),
 questDone:()=>win(2),
 callDone:e=>e.ok?win():lose(),callMissed:()=>lose(),seized:()=>win(2),seizeFailed:()=>lose(),traced:()=>win(),warrant:()=>win(),buyFailed:()=>lose(),
 shiftStart:()=>{chord([220,262,330],.15,{dur:1.2,vol:.08,type:'triangle'});burst(1,{f:1500,q:4,vol:.04})},
 shiftEnd:()=>chord([523,659,784,1046],.18,{dur:1.4,vol:.07}),
 bought:()=>{win();burst(.08,{f:6000,vol:.05,at:.1})},
 call:()=>chord([523,659,784,523,659,784],.115,{dur:.28,vol:.065}),
 rode:()=>{
  tone(118,.85,{vol:.085,type:'triangle',bend:.58,attack:.12})
  burst(.56,{type:'bandpass',f:1250,vol:.17,at:.24})
  chord([659,494],.19,{dur:.46,vol:.055})
 },
 ride:e=>{if(e.mode==='bike')chord([1175,1568],.07,{dur:.32,vol:.04})
  else if(e.mode==='car')tone(75,.55,{vol:.08,type:'triangle',bend:1.65})},
 fieldNote:e=>e.ok?win():chord([587,659],.08,{dur:.3,vol:.05}),
 signedIn:()=>{for(let i=0;i<5;i++)burst(.06,{f:2200+i*200,q:3,vol:.05,at:i*.07})},
 coach:()=>tone(1175,.18,{vol:.05}),
 examDone:e=>e.pass?win(2):lose(2),
 ending:()=>chord([392,494,587,740,784,988],.16,{dur:2,vol:.08}),
 stepFailed:()=>lose()
}

// every effect is a no-op until the first gesture unlocks audio
export const sfx=Object.fromEntries(Object.entries(fx).map(([k,f])=>[k,e=>A&&f(e)]))

export function event(e,ctx={}){
 if(!A||ctx.muted)return
 if(e.type==='entered'&&e.id==='player'&&e.from!=='travel')return sfx.door()
 if(e.type==='answered'&&ctx.exam)return sfx.click()
 if(e.type==='honk')return horn(e)
 const f=sfx[e.type];if(f)f(e)
}
// a car or bus horn from where the vehicle is: two notes a third apart (a bus lower),
// a short toot first and a longer blast if you stay in the way
let listener=null
function horn(e){
 if(listener&&listener.z&&e.z!==listener.z)return
 const d=listener?Math.hypot(e.x-listener.x,e.y-listener.y):2,vol=.07/Math.max(1,d/3)
 const p=A.createStereoPanner?A.createStereoPanner():null,f=filt('lowpass',2400)
 if(p){p.pan.value=Math.max(-1,Math.min(1,listener?.panOf?listener.panOf(e.x,e.y):0));f.connect(p);p.connect(bus.sfx)}else f.connect(bus.sfx)
 const base=e.bus?290:415,dur=e.long?.75:.22
 for(const k of [1,1.26])tone(base*k,dur,{type:'square',vol,to:f,attack:.01})
 if(!e.long)for(const k of [1,1.26])tone(base*k,.18,{type:'square',vol,to:f,at:.3,attack:.01})
}

// Called every frame with the current view: ambience, music, footsteps and dialog voices.
export function frame(view,{dt,moving,settings,activity,panOf=null}){
 if(!A)return
 listener={x:view.player.pos.x,y:view.player.pos.y,z:view.zone?.id,panOf}
 mix(settings)
 if(settings.mute)return
 const z=view.zone,place=PLACES[placeOf(z)],day=(view.clock%1440)>=390&&(view.clock%1440)<1140
 // crossfade beds
 for(const id of Object.keys(BEDS)){
  // rain by how hard it falls (muffled indoors); wind by the weather, never a constant roar
  const wx=view.weather||{},wind=wx.wind??.5
  const want=id==='rain'?(view.rain?(.18+.4*view.rain)*(z.outdoor?1:.35):0):(place.beds[id]||0)*(z.outdoor&&!day&&id==='traffic'?.5:1)*(id==='wind'?.25+.75*wind:1)
  if(want&&!beds[id])bed(id,BEDS[id])
  if(beds[id])fade(beds[id].out,want,.45)
 }
 sources({...view,dt},panOf,day)
 // sporadic details
 for(const d of place.detail(day)){last[d]=(last[d]??Math.random()*PERIOD[d])-dt;if(last[d]<=0){DETAILS[d]();last[d]=PERIOD[d]*(.5+Math.random())}}
 musicTick(view,dt)
 // footsteps
 if(moving&&!activity&&!(z.outdoor&&view.ride)){last.step=(last.step??0)-dt;if(last.step<=0){sfx.step(z.outdoor);last.step=.27}}
 // people talking nearby: a soft murmur of syllables, quieter with distance and walls
 const P=view.player.pos,said=last.said||(last.said=new Map())
 for(const e of view.ents||[])if(e.say&&(e.cit||e.npc)){
  if(said.get(e.id)===e.say.text)continue
  said.set(e.id,e.say.text)
  const d=Math.hypot(e.pos.x-P.x,e.pos.y-P.y);if(d>8||activity)continue
  const k=Math.pow(.2,wallsBetween(z,P.x,P.y,e.pos.x,e.pos.y))/(1+(d/2.5)**2)
  let h=0;for(const ch of e.id)h=(h*31+ch.charCodeAt(0))>>>0
  const base=170+(h%9)*22,n=Math.min(6,2+Math.floor(e.say.text.length/12))
  for(let i=0;i<n;i++)tone(base*(1+((h>>i)&3)*.06),.09,{type:'triangle',vol:.022*k,at:i*.12,to:bus.amb,attack:.015})
 }
 if(said.size>200)said.clear()
 // a short voice when a new dialog line appears
 const line=activity?.kind==='dialog'?activity.who+activity.i:null
 if(line&&line!==last.line)voice(activity.who)
 last.line=line
}
