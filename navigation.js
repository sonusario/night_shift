// Positions are the player's feet on a four-pixel grid. Bounds include
// clearance for the sprite. Keep the main cross aisle at y=192 open.
const office = [
  [16,120,120,180],   // reception
  [132,116,296,176],  // consoles and chairs
  [296,120,412,164],  // file stand, plant, servers
  [16,220,116,264],   // reviews
  [308,196,416,248],  // workstation
  [396,244,416,256],
  ...[19,303,396].map(x=>[x-16,260,x+16,288])
]
// The outdoor objective ends when the evidence is logged. The office
// shortcuts remain in the navigation bar throughout the field visit.
export function exteriorFor(id,stage){
  if(stage>=2)return null
  if(id==='S03')return 'Parking lot'
  return ['S10','S37','T09'].includes(id)?'Loading dock':null
}

// Stand, label and hit region belong to the same interaction. A missing
// station cannot capture a tap or the keyboard's nearest-station action.
const host={stand:[68,188],pin:[67,112],hit:[67,148,40,32]}
const interiorStations=[
  host,
  {stand:[312,176],pin:[316,106],hit:[316,145,26,30]},
  {stand:[364,256],pin:[365,180],hit:[366,218,41,33]},
  {stand:[212,184],pin:[212,50],hit:[212,111,69,55]},
  {stand:[64,272],pin:[65,201],hit:[65,242,44,33]}
]
const exteriorStations=[
  {...host,hit:[67,140,25,25]},
  {stand:[316,188],pin:[316,109],hit:[316,142,31,29]}
]
export const stationsFor=outside=>outside?exteriorStations:interiorStations
export function stationAt(stations,x,y){
  return stations.findIndex(({hit:[a,b,w,h]})=>Math.abs(x-a)<=w&&Math.abs(y-b)<=h)
}
export const parkedCars=[55,211,367]
const yard=[
  [12,118,88,160],     // lamp and Walt
  [108,118,136,160],   // light pole
  [280,118,360,164],   // evidence and light pole
  [372,118,420,160],   // curb and sign
  ...parkedCars.map(x=>[x-35,220,x+35,280])
]
export function walkable(x,y,outside=false,site=0){
  if(x<20 || x>412 || y<148 || y>272)return false
  if(!outside && site===2 && x<=120 && y>=200 && y<=216)return false
  return !(outside?yard:office).some(([left,top,right,bottom])=>
    x>=left && x<=right && y>=top && y<=bottom)
}

const stride=108
const point=id=>[id%stride*4, Math.floor(id/stride)*4]
const directions=[1,-1,stride,-stride,1+stride,1-stride,-1+stride,-1-stride]

// A breadth-first walk finds a reachable goal even when a tap lands on
// a chair. Require both side cells for a diagonal to prevent corner cuts.
export function route([x,y],[u,v],outside=false,site=0){
  const start=(y*stride+x)/4
  const prev=new Int32Array(stride*72).fill(-1)
  prev[start]=start
  const queue=[start]
  let best=start, distance=Infinity
  for(let k=0;k<queue.length;k++){
    const id=queue[k], [a,b]=point(id)
    const d=(a-u)**2+(b-v)**2
    if(d<distance){best=id; distance=d}
    if(d===0)break
    for(const offset of directions){
      const next=id+offset
      if(prev[next]!==-1)continue
      const [nx,ny]=point(next)
      if(!walkable(nx,ny,outside,site))continue
      if(nx!==a && ny!==b &&
        (!walkable(nx,b,outside,site)||!walkable(a,ny,outside,site)))continue
      prev[next]=id
      queue.push(next)
    }
  }
  const path=[]
  for(let i=best;i!==start;i=prev[i])path.push(point(i))
  return path.reverse()
}
