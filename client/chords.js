// Controller chords: hold LT, RT or both, and every clickable thing on screen
// (buttons, list rows, world labels, vehicles, people) shows the face button or
// d-pad direction that clicks it. Eight per layer:
//   LT          first eight, in reading order
//   RT          next eight
//   LT + RT     next eight
//   LB / RB     while a trigger is held, the page of 24 before or after
// Releasing the trigger without pressing anything does nothing.
export const SLOTS=[0,1,2,3,12,15,13,14]            // A B X Y, d-pad up right down left
export const GLYPH={0:'A',1:'B',2:'X',3:'Y',12:'↑',15:'→',13:'↓',14:'←'}
export const LAYERS=['LT','RT','LT+RT']
export const layerOf=(lt,rt)=>lt&&rt?2:lt?0:rt?1:-1
// Everything clickable right now, each with the point that a tap would use.
export function targets(ui,W,H){
 const out=[]
 for(const b of ui.buttons||[]){
  let y0=Math.max(0,b.y),y1=Math.min(H,b.y+b.h)
  if(b.area){y0=Math.max(y0,b.area.top);y1=Math.min(y1,b.area.end)}
  const x0=Math.max(0,b.x),x1=Math.min(W,b.x+b.w)
  if(x1-x0<6||y1-y0<6)continue
  out.push({x:x0,y:y0,w:x1-x0,h:y1-y0,cx:(x0+x1)/2,cy:(y0+y1)/2,id:b.id})
 }
 const world=!ui.page&&!ui.view?.activity&&ui.map
 if(world)for(const h of ui.map.hits||[]){
  const x0=Math.max(0,h.x),x1=Math.min(W,h.x+h.w),y0=Math.max(0,h.y),y1=Math.min(H,h.y+h.h)
  if(x1-x0<6||y1-y0<6)continue
  const cx=(x0+x1)/2,cy=(y0+y1)/2
  // the tap at this point must land on this thing, not a HUD button above it
  if(out.some(o=>cx>=o.x&&cx<o.x+o.w&&cy>=o.y&&cy<o.y+o.h))continue
  if(out.some(o=>o.world&&Math.abs(o.cx-cx)<4&&Math.abs(o.cy-cy)<4))continue
  // one chord per person or thing: its label (listed first) stands for its body too
  const key=h.id||(h.portal?'portal:'+h.portal.x+','+h.portal.y:h.mode?'veh:'+h.mode:h.home?'home':null)
  if(key&&out.some(o=>o.key===key))continue
  out.push({x:x0,y:y0,w:x1-x0,h:y1-y0,cx,cy,world:true,key})
 }
 // reading order: rows of 28 px, then left to right
 out.sort((a,b)=>Math.round(a.cy/28)-Math.round(b.cy/28)||a.cx-b.cx)
 return out
}
export const pages=list=>Math.max(1,Math.ceil(list.length/24))
// the target for button `slot` on layer `layer` of page `page`
export function pick(list,layer,page,button){
 const s=SLOTS.indexOf(button);if(s<0||layer<0)return null
 return list[page*24+layer*8+s]||null
}
// Draw the glyphs for the held layer, and a strip that says what the others hold.
export function drawChords(ui,c,W,H){
 const ch=ui.chord
 if(!ch){ui.chordList=null;return}
 const list=targets(ui,W,H),n=pages(list)
 ch.page=Math.min(ch.page||0,n-1)
 ui.chordList=list
 const ink='#0c1323',gold='#ffd27c',white='#edf6ff'
 c.save()
 c.font='bold 13px monospace';c.textAlign='center';c.textBaseline='middle'
 for(let i=0;i<8;i++){
  const t=list[ch.page*24+ch.layer*8+i];if(!t)continue
  c.strokeStyle=gold;c.lineWidth=2;c.strokeRect(t.x+1,t.y+1,t.w-2,t.h-2)
  // the glyph sits on the left edge, so the label stays readable
  const gx=Math.min(W-11,Math.max(11,t.x)),gy=Math.min(H-11,Math.max(11,t.y+Math.min(t.h/2,14)))
  c.fillStyle=gold;c.beginPath();c.arc(gx,gy,10,0,Math.PI*2);c.fill()
  c.fillStyle=ink;c.fillText(GLYPH[SLOTS[i]],gx,gy+1)
 }
 // legend: which layer is held, how many each holds, and the page
 const count=l=>Math.max(0,Math.min(8,list.length-ch.page*24-l*8))
 const parts=LAYERS.map((name,l)=>name+' '+count(l)).concat(n>1?['LB/RB page '+(ch.page+1)+'/'+n]:[])
 const text=parts.join('   ·   '),w=Math.min(W-16,c.measureText(text).width+24)
 // under the header if that's free, else the first free band lower down
 const x0=(W-w)/2,free=y=>!list.some(t=>t.x<x0+w&&t.x+t.w>x0&&t.y<y+24&&t.y+t.h>y)
 const y=[54,Math.round(H*.55),Math.round(H*.35),Math.round(H*.72)].find(free)??54
 c.fillStyle=ink;c.fillRect(x0,y,w,24)
 c.fillStyle=white;c.fillText(text,W/2,y+12,w-12)
 c.restore()
}
