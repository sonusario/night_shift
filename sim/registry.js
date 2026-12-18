// Content registry. Packs add definitions by kind; nothing in sim/ hard-codes
// content. Injection rules (the reason this file exists):
//  - Same id again = patch: fields merge over the earlier definition. Story
//    packs use this to replace placeholder text without touching mechanics.
//  - Lines: a def with `line` joins an ordered chain. `after:'S12'` or
//    `before:'S13'` splices it in; no anchor appends. Main-line quests
//    implicitly require the one before them, so splicing needs no other edit.
//  - Every def is checked against SCHEMA at freeze; a bad pack fails loudly.

const SCHEMA={
 card:['obj','concept','prompt','answer'],
 objective:['name'],
 act:['name'],
 quest:['title','steps'],
 npc:['name','zone','x','y'],
 zone:['name','map'],
 alert:['tag','title','lines','fix','weak','bad'],
 campaign:['actor','client','stages','act'],
 control:['tag','name','cost'],
 client:['name','short','zone'],
 item:['name','price'],
 exam:['n','pass'],
 case:['required','conflicting'],
 duty:['make'],
 rule:['value']
}

export function registry(){
 const defs={},order={}
 const r={
  add(kind,list,pack='core'){
   defs[kind]??=new Map();order[kind]??=[]
   for(const d of list){
    if(!d?.id)throw Error(`${pack}: ${kind} without id`)
    const old=defs[kind].get(d.id)
    if(old)Object.assign(old,d)
    else{defs[kind].set(d.id,{...d,pack});order[kind].push(d.id)}
   }
   return r
  },
  get:(kind,id)=>defs[kind]?.get(id),
  all:kind=>(order[kind]||[]).map(id=>defs[kind].get(id)),
  rule:id=>{const d=defs.rule?.get(id);if(!d)throw Error('Unknown rule '+id);return d.value},
  lines:{},
  freeze(){
   for(const [kind,keys] of Object.entries(SCHEMA))for(const d of r.all(kind))for(const k of keys)if(d[k]===undefined)throw Error(`${d.pack}: ${kind} ${d.id} missing ${k}`)
   for(const kind in defs){
    const byLine={}
    for(const d of r.all(kind))if(d.line)(byLine[d.line]??=[]).push(d)
    for(const [line,list] of Object.entries(byLine))r.lines[kind+':'+line]=splice(list)
   }
   // indexes
   r.cardsBy={obj:{},link:{},concept:{}}
   for(const c of r.all('card')){(r.cardsBy.obj[c.obj]??=[]).push(c.id);for(const l of c.links||[])(r.cardsBy.link[l]??=[]).push(c.id);r.cardsBy.concept[c.concept]??=c.id}
   return r
  },
  line:(kind,line)=>r.lines[kind+':'+line]||[]
 }
 return r
}

function splice(list){
 const out=list.filter(d=>!d.after&&!d.before).map(d=>d.id)
 let todo=list.filter(d=>d.after||d.before),guard=0
 const tail={} // several defs after one anchor keep pack order
 while(todo.length){
  if(++guard>1e4)throw Error('Unresolvable anchors: '+todo.map(d=>d.id).join(', '))
  const d=todo.shift(),a=d.after||d.before,i=out.indexOf(d.after?tail[a]||a:a)
  if(i<0){todo.push(d);continue}
  out.splice(d.after?i+1:i,0,d.id)
  if(d.after)tail[a]=d.id
 }
 return out
}
