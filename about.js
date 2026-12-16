// About panel: repo and hub links, a change log with one line per merged pull
// request, and Check for update / Reload. BUILD must match cacheName in sw.js.
export const BUILD='lantern-v10'
const REPO='sonusario/night_shift',PREFIX='lantern-'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const link=(href,text)=>'<a href="'+href+'" target="_blank" rel="noopener">'+esc(text)+'</a>'
let log=null

export function about(body){
 body.innerHTML='<h2>About Night Shift</h2>'+
  '<p>An independent Security+ SY0-701 study game. '+link('https://github.com/'+REPO,'Source on GitHub')+' · '+link('https://sonusario.github.io/','More projects')+'</p>'+
  '<div class="row"><button id="updCheck">Check for update</button><button id="updReload">Reload</button></div><p id="updMsg" role="status">Version '+BUILD.replace(PREFIX,'')+'</p>'+
  '<h3>Changes</h3><ul id="changes" class="changes"><li>Loading…</li></ul>'
 wire(body.querySelector('#updCheck'),body.querySelector('#updReload'),body.querySelector('#updMsg'))
 const list=body.querySelector('#changes')
 ;(log||(log=changes().catch(e=>{log=null;throw e}))).then(items=>{list.innerHTML=items.map(([date,url,text])=>'<li><time>'+date+'</time> '+link(url,text)+'</li>').join('')})
  .catch(()=>{list.innerHTML='<li>Couldn’t load the change log. '+link('https://github.com/'+REPO+'/commits/main','See the history on GitHub.')+'</li>'})
}
// Walk first parents from the tip so each merged pull request shows once.
async function changes(){
 const r=await fetch('https://api.github.com/repos/'+REPO+'/commits?sha=main&per_page=100')
 if(!r.ok)throw Error(r.status)
 const commits=await r.json(),bySha=new Map(commits.map(c=>[c.sha,c])),items=[]
 for(let c=commits[0];c;c=c.parents[0]&&bySha.get(c.parents[0].sha)){
  const lines=c.commit.message.split('\n'),merged=/^Merge pull request #\d+/.test(lines[0])
  items.push([c.commit.committer.date.slice(0,10),c.html_url,((merged&&lines.slice(1).find(l=>l.trim()))||lines[0]).trim()])
 }
 return items
}
// Check asks the site for sw.js and compares its cache name with BUILD.
// Reload lets a new service worker take over, refreshes this app's own cached
// files (the whole site shares one Cache Storage), then reloads. Offline,
// nothing changes.
function wire(check,reload,msg){
 const web=/^https?:$/.test(location.protocol),sw=web&&'serviceWorker' in navigator&&window.isSecureContext
 const say=t=>msg.textContent=t
 const reg=()=>sw?navigator.serviceWorker.getRegistration().catch(()=>null):Promise.resolve(null)
 const offer=on=>{reload.className=on?'primary':'';reload.textContent=on?'Reload to update':'Reload'}
 check.onclick=async()=>{
  if(!web)return say('Opened from a file: Reload picks up any changes.')
  check.disabled=true;say('Checking…')
  try{
   const r=await reg();if(r)await r.update().catch(()=>{})
   const res=await fetch('./sw.js',{cache:'reload'});if(!res.ok)throw Error(res.status)
   const live=(/cacheName='([^']+)'/.exec(await res.text())||[])[1]
   if((live&&live!==BUILD)||r?.installing||r?.waiting){say('Version '+(live||'').replace(PREFIX,'')+' is ready. Reload to start using it.');offer(true)}
   else{say('Up to date · version '+BUILD.replace(PREFIX,'')+'.');offer(false)}
  }catch{say('Couldn’t reach the site. Try again when online.')}
  check.disabled=false
 }
 reload.onclick=async()=>{
  if(!web)return location.reload()
  reload.disabled=check.disabled=true;say('Fetching the latest copy…')
  try{
   const res=await fetch('./index.html',{cache:'reload'});if(!res.ok)throw Error(res.status)
   const r=await reg()
   if(r){await r.update().catch(()=>{});const next=r.installing||r.waiting
    if(next)await new Promise(done=>{navigator.serviceWorker.addEventListener('controllerchange',done,{once:true});next.addEventListener('statechange',()=>{if(next.state==='activated')done()});setTimeout(done,8000)})}
   if('caches' in window)for(const n of (await caches.keys()).filter(k=>k.startsWith(PREFIX))){
    const c=await caches.open(n),keys=await c.keys()
    const fresh=await Promise.all(keys.map(k=>fetch(k.url,{cache:'reload'}).catch(()=>null)))
    await Promise.all(keys.map((k,i)=>fresh[i]?.ok?c.put(k,fresh[i]):null))
   }
   say('Reloading…');location.reload()
  }catch{say('You seem to be offline. Nothing changed.');reload.disabled=check.disabled=false}
 }
}
