// Weather: a pure function of the save seed and the game clock, so nothing is saved.
// Temperature wanders (smooth noise over days and hours) round the month's normal and
// swings with the time of day. Precipitation comes in spells; below about 1 °C it falls
// as snow. Snow on the ground builds while it snows and melts above freezing, worked out
// hour by hour over the last few days. The month comes from the real calendar (or
// g.month, which the client sets from ?season=), so the city has the season you are in.
//
// Live weather (an opt-in setting) replaces the model: the client passes what a weather
// service reported with g.weather.live(report) and the rest still follows from it.
import {hash} from './core.js'

// °C normals, January … December (a temperate northern city)
const NORMAL=[-1,0,4,9,14,18,21,20,16,10,5,1]
export function weather(g){
 const s=g.s
 const month=()=>g.month??new Date(g.now()).getMonth()
 // smooth value noise: random values on a lattice, eased between
 // (FNV alone barely changes its high bits for neighbouring numbers: mix it)
 const lattice=(k,i)=>{let x=hash(s.seed,'wx',k,i);x^=x>>>16;x=Math.imul(x,0x85ebca6b);x^=x>>>13;x=Math.imul(x,0xc2b2ae35);x^=x>>>16;return (x>>>0)/4294967296*2-1}
 const noise=(k,h,period)=>{const u=h/period,i=Math.floor(u),f=u-i,e=f*f*(3-2*f);return lattice(k,i)*(1-e)+lattice(k,i+1)*e}
 const hourOf=(day=s.day,min=s.clock.min%1440)=>day*24+min/60
 let live=null
 function at(h){
  const m=month(),norm=NORMAL[m]+(NORMAL[(m+1)%12]-NORMAL[m])*.3
  const daily=-Math.cos(((h%24)-3)/24*Math.PI*2)*4 // coldest about 03:00, warmest about 15:00
  let temp=norm+daily+noise('t1',h,70)*5+noise('t2',h,17)*2
  const wet=noise('p1',h,30)*.7+noise('p2',h,7)*.5
  let precip=Math.max(0,Math.min(1,(wet-.34)*2.4))
  const wind=Math.max(0,Math.min(1,.45+noise('w1',h,20)*.4+noise('w2',h,2.5)*.25))
  if(live){temp=live.temp+(daily-live.daily);precip=live.precip;if(live.snow!=null)return {temp,precip,kind:precip?(live.snow?'snow':'rain'):null,wind:live.wind??wind}}
  return {temp,precip,kind:precip>0?(temp<1?'snow':'rain'):null,wind}
 }
 // snow lying on the ground, 0 … 1, built up and melted hour by hour over four days
 const cover=new Map()
 function snowAt(h){
  const H=Math.floor(h);if(cover.has(H))return cover.get(H)
  const m=month();let c=[11,0,1].includes(m)&&NORMAL[m]<2?.5:0
  for(let k=H-96;k<=H;k++){
   const w=at(k)
   if(w.kind==='snow')c+=w.precip*.08
   else if(w.kind==='rain'&&w.temp>2)c-=w.precip*.05
   if(w.temp>0)c-=.012*w.temp
   c=Math.max(0,Math.min(1,c))
  }
  if(cover.size>200)cover.clear()
  cover.set(H,c);return c
 }
 function now(){
  const h=hourOf(),w=at(h)
  const a=snowAt(h),b=snowAt(h+1),f=h-Math.floor(h)
  return {...w,snow:a+(b-a)*f,month:month()}
 }
 // a report from a weather service: {temp, precip 0…1, snow bool, wind 0…1}
 function setLive(r){live=r?{...r,daily:-Math.cos(((hourOf()%24)-3)/24*Math.PI*2)*4}:null;cover.clear()}
 return {now,at,snowAt,hourOf,live:setLive}
}
