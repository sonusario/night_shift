// Live weather (Menu → Weather), off by default. When it is on, the browser is asked
// once for an approximate location (rounded to about 10 km) and the Open-Meteo
// forecast service (no key, no account) for the current conditions, then again every
// 30 minutes. The location is not stored or sent anywhere else. Without permission
// or a connection the city keeps its own weather.
const EVERY=30*60e3
export function liveWeather(ui){
 let report=null,applied=null,timer=null,busy=false,state='off'
 const where=()=>new Promise((ok,no)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>ok(p.coords),no,{maximumAge:6*3600e3,timeout:15e3}):no(Error('no geolocation')))
 async function fetchNow(){
  if(busy)return;busy=true;state='locating'
  try{
   const c=await where(),lat=c.latitude.toFixed(1),lon=c.longitude.toFixed(1)
   state='asking'
   const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation,snowfall,wind_speed_10m`)
   if(!r.ok)throw Error('weather service '+r.status)
   const cur=(await r.json()).current||{}
   const temp=+cur.temperature_2m,precip=Math.min(1,(+cur.precipitation||0)/3)
   if(!Number.isFinite(temp))throw Error('no temperature')
   report={temp,precip:precip>.02?Math.max(.2,precip):0,snow:(+cur.snowfall||0)>0||temp<1,wind:Math.min(1,(+cur.wind_speed_10m||0)/45)}
   applied=null;state='live'
  }catch(e){state=e?.code===1?'denied':'unavailable'}
  busy=false
 }
 // called every frame: start, stop, and (re)apply the last report to the current game
 function sync(){
  const on=!!ui.g.s.settings.liveWeather
  if(on&&!timer){fetchNow();timer=setInterval(fetchNow,EVERY)}
  if(!on&&timer){clearInterval(timer);timer=null;report=null;state='off';ui.g.weather.live(null);applied=null}
  if(on&&report&&applied!==ui.g){ui.g.weather.live(report);applied=ui.g}
 }
 return {sync,status:()=>state}
}
