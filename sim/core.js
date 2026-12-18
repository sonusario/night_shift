// Mechanism only. No DOM, no canvas, no content. Runs in Node and the browser.
//
// State is one JSON object (s) and is the save. Entities live in s.e as
// {id:{component:value}}. Ids come from content ("npc:rosa") or a counter
// ("e:12"), so content added later spawns into old saves by id.
// Systems run in order each step. Commands are the only way in; events are
// the only way out (front end, quests, logs all listen).

export function rng(seed){let a=seed>>>0||1;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
export function hash(...xs){let h=2166136261;for(const ch of xs.join('|')){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
export const pick=(r,a)=>a[Math.floor(r()*a.length)]
export function shuffle(r,a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))

export function engine(s){
 const systems=[],handlers={},listeners={},queue=[]
 const g={s,systems,handlers,
  // entities
  spawn(comps,id='e:'+(s.nextId=(s.nextId||0)+1)){s.e[id]={...comps};return id},
  ent:id=>s.e[id],
  kill(id){delete s.e[id]},
  *q(...ks){for(const id in s.e){const e=s.e[id];if(ks.every(k=>e[k]!==undefined))yield [id,e]}},
  // events: listeners run synchronously after the step that emitted them
  emit(type,data={}){queue.push({type,...data})},
  on(type,fn){(listeners[type]??=[]).push(fn)},
  out:[],
  flush(){let n=0;while(queue.length){if(++n>1e4)throw Error('event loop');const ev=queue.shift();g.out.push(ev);if(g.out.length>2000)g.out.splice(0,1000);for(const fn of [...(listeners[ev.type]||[]),...(listeners['*']||[])])fn(ev)}},
  // the front end drains events after each frame
  drain(){const o=g.out;g.out=[];return o},
  system(id,run,at=systems.length){systems.splice(at,0,{id,run})},
  handle(t,fn){handlers[t]=fn},
  do(cmd){const h=handlers[cmd.t];if(!h)throw Error('Unknown command '+cmd.t);const r=h(cmd);g.flush();return r},
  step(dt){for(const sys of systems)sys.run(dt);g.flush()},
  rand:name=>rng(hash(s.seed,name))
 }
 return g
}
