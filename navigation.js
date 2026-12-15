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
const dock = [
  [16,120,104,168], [164,120,252,168], [268,120,416,168],
  [112,120,136,168], [32,220,108,260], [320,196,412,236],
  ...[120,188,252].map(x=>[x-12,220,x+52,280])
]
export const stands = [[68,188],[312,176],[364,256],[212,184],[64,272]]
export function walkable(x,y,outside=false,site=0){
  if(x<20 || x>412 || y<148 || y>272)return false
  if(!outside && site===2 && x<=120 && y>=200 && y<=216)return false
  return !(outside?dock:office).some(([left,top,right,bottom])=>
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
