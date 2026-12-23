// GPU check and screenshots: node tools/shots.mjs [outDir] [--quick]
// Starts a local server, opens the game in headless Chromium (SwiftShader WebGL2)
// and, for a set of places × all eight camera headings:
//  - renders a frame and saves a screenshot,
//  - probes the pixels round the player with and without the player drawn:
//    if they match, something is hiding the player (the cutaway failed on the GPU),
//  - fails on any page error or shader error.
// Needs the playwright package and a Chromium build (preinstalled in Claude's cloud
// sessions; elsewhere: npm i playwright && npx playwright install chromium).
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
import {serve} from './serve.mjs'

const args=process.argv.slice(2),quick=args.includes('--quick'),out=args.find(a=>!a.startsWith('--'))||new URL('./out/',import.meta.url).pathname
mkdirSync(out,{recursive:true})
const {chromium}=createRequire(import.meta.url)('playwright')
const server=await serve(),url=`http://127.0.0.1:${server.address().port}/index.html?dev&season=none`
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
const errors=[],report=[]
// where to stand: [label, zone, x, y, clock, headings]
const all=[0,1,2,3,4,5,6,7]
const places=[
 ['plant-yard','brightwater-yard',10.5,8.5,12*60,all],
 ['flat','home',6.5,6.5,9*60,all],
 ['lobby','lantern',10.5,8.5,10*60,all],
 ['soc','lantern-2',11.5,3.5,23*60,all],
 ['street-day','city','lantern',null,12*60,all],
 ['street-night','city','lantern',null,22*60+30,quick?[0,3]:all],
 ['flats','flat-home',11.5,5.5,20*60,quick?[0]:all],
 ['clinic','harbor',11.5,8.5,14*60,quick?[0]:[0,2,5]]
]
for(const [vw,vh] of quick?[[390,844]]:[[390,844],[1280,800]]){
 const page=await browser.newPage({viewport:{width:vw,height:vh},deviceScaleFactor:1})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(url);await page.waitForFunction(()=>window.ui&&window.drawNow)
 await page.evaluate(()=>{ui.begin();ui.g.s.flags['badge:lantern']=ui.g.s.flags['badge:soc']=true})
 for(const [label,zone,x,y,clock,headings] of places){
  for(const h of headings){
   const r=await page.evaluate(({zone,x,y,clock,h})=>{
    const g=ui.g,p=g.ent('player')
    if(typeof x==='string'){const door=g.reg.get('zone','city').portals.find(d=>d.to===x);p.pos={z:'city',x:door.x+.5,y:door.y+2.5}}
    else p.pos={z:zone,x,y}
    delete p.goal;delete p.path;g.s.clock.min=clock;g.s.shift=null;g.stack.length=0
    ui.cam.heading=h;ui.cam.yaw=null;ui.cam.zone=null
    // a second of frames: the camera eases in and anything hiding the player fades
    let t=100;for(let i=0;i<20;i++)drawNow(t+=.05)
    // read the 3D image itself (labels and HUD are drawn over it on the 2D canvas)
    const gc=ui.gl.glCanvas
    const probe=()=>{const s=ui.map.cam.project(p.pos.x,.75,p.pos.y),k=gc.width/innerWidth,out=[]
     for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)out.push(...ui.gl.renderer.read(Math.round(s[0]*k)+i,Math.round(s[1]*k)+j));return out}
    const t0=performance.now();for(let i=0;i<5;i++)drawNow(t)
    const ms=(performance.now()-t0)/5
    const shown=probe();ui.debugHide='player';drawNow(t);const gone=probe();ui.debugHide=null;drawNow(t)
    let diff=0;for(let i=0;i<shown.length;i+=4)diff+=Math.abs(shown[i]-gone[i])+Math.abs(shown[i+1]-gone[i+1])+Math.abs(shown[i+2]-gone[i+2])
    return {diff:diff/(shown.length/4),ms,zone:p.pos.z,lost:!!ui.gl.renderer?.lost?.(),ok:!!ui.gl.renderer}
   },{zone,x,y,clock,h})
   const name=`${vw}x${vh}-${label}-h${h}.png`
   await page.screenshot({path:out+name})
   report.push({name,...r})
   if(!r.ok)errors.push('no WebGL2 renderer')
   if(r.diff<12)errors.push(`player hidden in ${name} (pixel change ${r.diff.toFixed(1)})`)
  }
 }
 await page.close()
}
await browser.close();server.close()
writeFileSync(out+'report.json',JSON.stringify(report,null,1))
const ms=report.map(r=>r.ms).sort((a,b)=>a-b)
console.log(`${report.length} frames, median ${ms[ms.length>>1].toFixed(1)} ms per frame on SwiftShader (CPU), worst ${ms.at(-1).toFixed(1)} ms`)
if(errors.length){console.error([...new Set(errors)].join('\n'));process.exit(1)}
console.log('ok GPU frames: no page or shader errors, player visible in every frame. Screenshots in '+out)
