// Offline cache. Bump BUILD on every release; only this app's caches are touched.
const BUILD='night-shift-ck-8'
const files=['./','./index.html','./style.css','./app.webmanifest','./192.png','./512.png','./maskable.png',
 './client/main.js','./client/liveweather.js','./client/touch.js','./client/art.js','./client/audio.js','./client/controller.js','./client/display.js','./client/system.js','./client/chords.js','./client/gl/camera.js','./client/gl/cut.js','./client/gl/models.js','./client/gl/build.js','./client/gl/scene.js','./client/gl/renderer.js','./client/gl/world.js','./client/gl/fade.js','./client/gl/birds.js','./client/gl/critters.js','./content/story-text.js','./sim/core.js','./sim/registry.js','./sim/learn.js','./sim/world.js','./sim/net.js','./sim/term.js','./sim/quests.js','./sim/game.js','./sim/gen.js','./sim/people.js','./sim/events.js','./sim/mesh.js','./sim/travel.js','./sim/field.js','./sim/debug.js','./sim/traffic.js','./sim/life.js','./sim/weather.js','./sim/seats.js','./sim/river.js',
 './content/index.js','./content/cards.js','./content/cases.js','./content/syllabus.js','./content/threats.js','./content/names.js','./content/duties.js','./content/home-items.js','./content/world.js','./content/story.js','./content/city.js','./content/field.js','./content/tv.js','./content/chatter.js','./content/events.js','./content/mesh.js']
self.addEventListener('install',e=>e.waitUntil(caches.open(BUILD).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('night-shift-')&&n!==BUILD).map(n=>caches.delete(n)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||e.request.cache==='reload')return
 const url=new URL(e.request.url);url.search=''
 if(!files.some(f=>new URL(f,self.registration.scope).href===url.href))return
 e.respondWith(caches.open(BUILD).then(async c=>(await c.match(url.href))||fetch(e.request)))
})
