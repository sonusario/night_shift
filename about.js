// About panel logic: the change log with one line per merged pull request,
// Check for update and Reload. The game draws the panel. BUILD must match
// cacheName in sw.js.
export const BUILD='lantern-v41'
const REPO='sonusario/night_shift',PREFIX='lantern-'
export const REPO_URL='https://github.com/sonusario/night_shift',HUB_URL='https://sonusario.github.io/'
let log=null
// Change log entries [date, url, title, build], fetched once per session.
export function changeLog(){return log||(log=changes().catch(e=>{log=null;throw e}))}
// Walk first parents from the tip so each merged pull request shows once.
async function changes(){
 const r=await fetch('https://api.github.com/repos/'+REPO+'/commits?sha=main&per_page=100')
 if(!r.ok)throw Error(r.status)
 const commits=await r.json(),bySha=new Map(commits.map(c=>[c.sha,c])),items=[]
 for(let c=commits[0];c;c=c.parents[0]&&bySha.get(c.parents[0].sha)){
  const lines=c.commit.message.split('\n'),merged=/^Merge pull request #\d+/.test(lines[0])
  let title=((merged&&lines.slice(1).find(l=>l.trim()))||lines[0]).trim()
  // Only explicit release markers count. A review of v22 may ship in v23.
  const prefix=/^(v\d+)\s*[·:–-]\s*/i,suffix=/\((?:[^()]*,\s*)?(v\d+)\)$/i
  const build=(prefix.exec(title)||suffix.exec(title))?.[1]||''
  if(build)title=title.replace(prefix,'').replace(/\(v\d+\)$/i,'').replace(/,\s*v\d+\)$/i,')').trim()
  items.push([c.commit.committer.date.slice(0,10),c.html_url,title,build])
 }
 return items
}
// Check asks the site for sw.js and compares its cache name with BUILD.
// Resolves to {state:'new'|'current'|'offline'|'file', version}.
const web=()=>/^https?:$/.test(location.protocol)
const reg=()=>web()&&'serviceWorker' in navigator&&window.isSecureContext?navigator.serviceWorker.getRegistration().catch(()=>null):Promise.resolve(null)
export const version=v=>v.replace(PREFIX,'')
export async function checkUpdate(){
 if(!web())return {state:'file'}
 try{
  const r=await reg();if(r)await r.update().catch(()=>{})
  const res=await fetch('./sw.js',{cache:'reload'});if(!res.ok)throw Error(res.status)
  const live=(/cacheName='([^']+)'/.exec(await res.text())||[])[1]
  if((live&&live!==BUILD)||r?.installing||r?.waiting)return {state:'new',version:version(live||BUILD)}
  return {state:'current',version:version(BUILD)}
 }catch{return {state:'offline'}}
}
// Reload lets a new service worker take over, refreshes this app's own cached
// files (the whole site shares one Cache Storage), then reloads. Offline,
// nothing changes and it resolves false.
export async function reloadApp(){
 if(!web()){location.reload();return true}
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
  location.reload();return true
 }catch{return false}
}
