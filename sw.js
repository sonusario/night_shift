const cacheName='lantern-v42'
const files=['./','./index.html','./game.js','./ui.js','./input.js','./debug.js','./investigation.js','./playtest.js','./playtest-ui.js','./framing.js','./duties.js','./names.js','./arcs.js','./family.js','./director.js','./home.js','./travel.js','./routes.js','./shift.js','./threats.js','./style.css','./world.js','./intro.js','./navigation.js','./sound.js','./cases.js','./labs.js','./model.js','./about.js','./content.json','./192.png','./512.png','./maskable.png','./app.webmanifest']
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('lantern-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return
 // The About panel's update check and reload ask the network directly.
 if(e.request.cache==='reload'&&e.request.mode!=='navigate')return
 const url=new URL(e.request.url);url.search=''
 if(!files.some(f=>new URL(f,self.registration.scope).href===url.href))return
 e.respondWith(caches.open(cacheName).then(async c=>(await c.match(url.href))||fetch(e.request)))
})
