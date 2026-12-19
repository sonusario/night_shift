// Procedural generation mechanisms. No content: callers pass tiles, sizes and
// rules. Deterministic for a given rand().
//
// wfc: wave function collapse on a grid. Each tile has a weight and four edge
// sockets [n,e,s,w]; neighbours must have equal sockets on the shared edge.
// `allow(x,y)` may narrow a cell to a set of tile ids (borders, fixed cells);
// `weight(tile,x,y)` lets policy bias tiles by place (districts).
// Returns a grid [y][x] of tile ids, retrying on contradiction.

const OPP=[2,3,0,1],DX=[0,1,0,-1],DY=[-1,0,1,0]

export function wfc({w,h,tiles,rand,allow=()=>null,weight=t=>t.weight??1,tries=40}){
 for(let attempt=0;attempt<tries;attempt++){
  const out=collapse()
  if(out)return out
 }
 throw Error('wfc: no solution in '+tries+' tries')
 function collapse(){
  const n=tiles.length,cells=[]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const ok=allow(x,y),set=new Set()
   tiles.forEach((t,i)=>{if(!ok||ok.includes(t.id))set.add(i)})
   cells.push(set)
  }
  const stack=[]
  for(let i=0;i<cells.length;i++)stack.push(i)
  if(!propagate(cells,stack))return null
  for(;;){
   // lowest entropy (fewest options), ties broken by rand
   let best=-1,bn=1e9
   for(let i=0;i<cells.length;i++){const s=cells[i].size;if(s===0)return null;if(s>1){const e=s+rand()*.5;if(e<bn){bn=e;best=i}}}
   if(best<0)break
   const x=best%w,y=Math.floor(best/w),opts=[...cells[best]]
   const ws=opts.map(i=>Math.max(0,weight(tiles[i],x,y)))
   let u=rand()*ws.reduce((a,b)=>a+b,0),pick=opts[0]
   for(let k=0;k<opts.length;k++){u-=ws[k];if(u<=0){pick=opts[k];break}}
   cells[best]=new Set([pick])
   if(!propagate(cells,[best]))return null
  }
  const grid=[]
  for(let y=0;y<h;y++)grid.push(Array.from({length:w},(_,x)=>tiles[[...cells[y*w+x]][0]].id))
  return grid
 }
 function propagate(cells,stack){
  while(stack.length){
   const i=stack.pop(),x=i%w,y=Math.floor(i/w)
   for(let d=0;d<4;d++){
    const nx=x+DX[d],ny=y+DY[d];if(nx<0||ny<0||nx>=w||ny>=h)continue
    const j=ny*w+nx,sockets=new Set([...cells[i]].map(t=>tiles[t].edges[d]))
    let changed=false
    for(const t of [...cells[j]])if(!sockets.has(tiles[t].edges[OPP[d]])){cells[j].delete(t);changed=true}
    if(!cells[j].size)return false
    if(changed)stack.push(j)
   }
  }
  return true
 }
}

// Connected components of cells where `on(x,y)` holds and `link(x,y,d)` says
// the edge in direction d is open. Returns an array of [x,y] lists, largest first.
export function components(w,h,on,link=()=>true){
 const seen=new Uint8Array(w*h),out=[]
 for(let y0=0;y0<h;y0++)for(let x0=0;x0<w;x0++){
  if(seen[y0*w+x0]||!on(x0,y0))continue
  const comp=[],q=[[x0,y0]];seen[y0*w+x0]=1
  while(q.length){const [x,y]=q.pop();comp.push([x,y])
   for(let d=0;d<4;d++){const nx=x+DX[d],ny=y+DY[d];if(nx<0||ny<0||nx>=w||ny>=h||seen[ny*w+nx]||!on(nx,ny)||!link(x,y,d))continue;seen[ny*w+nx]=1;q.push([nx,ny])}}
  out.push(comp)
 }
 return out.sort((a,b)=>b.length-a.length)
}

// Split a length into parts of at least `min`, using rand. Used for varied
// block widths so the city is not a regular grid.
export function partition(total,min,max,rand){
 const out=[];let left=total
 while(left>=min*2){const n=Math.min(max,min+Math.floor(rand()*(max-min+1)));if(left-n<min){break}out.push(n);left-=n}
 out.push(left)
 return out
}
export {DX,DY,OPP}
