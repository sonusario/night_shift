// Plan 5D: story arcs. The main arc is the 40 story cases (s.story), the side
// arc is the ticket rotation after them, and this file adds the epic: small
// odd findings over several nights that add up to Tidewater, the
// nation-state group behind the attacks on Brightwater's water plant.
//
// One clue can arrive per night, in order, from night 2. Logging a clue
// keeps it in the player's file. A missed clue comes back once on the next
// night, and the second clue can also recover the first by correlation.
// With two or more clues on file, Tidewater's alerts arrive with their trace
// already done and a line tying them to the file, and Hank trusts a right
// call more. Pure logic, no DOM.

export const CLUE_AT=140,CLUE_TTL=100,EPIC_LINK=2

export const clues=[
 {id:'relay',night:2,client:2,tag:'DNS filtering',title:'Odd TXT lookups from the plant historian',
  lines:['HIST-01 asks for TXT records under tide-relay.net every 15 minutes','Each subdomain is a different string of 32 letters'],
  why:'Regular TXT lookups to random subdomains look like a covert channel over DNS. Worth keeping, even before you know who it is.',
  choices:[['log','Log it as an open finding and watch the domain'],['dismiss','Dismiss: historians make odd DNS calls'],['bad','Block every TXT lookup at the plant']],
  outcome:{log:'The domain is on file. If it turns up again, you’ll know.',dismiss:'The lookups carry on, and nobody is looking.',bad:'Mail checks at the plant start failing, and the historian just switches to another record type.'}},
 {id:'proxy',night:3,client:4,tag:'Nation-state',title:'Records PC reaching a strange domain',
  lines:['REC-SCAN-2 at Ridgeway reached files.tide-relay.net over HTTPS','The PC only runs the document scanner'],
  linked:'Same parent domain as the Brightwater historian finding in your file.',
  recover:'Lantern’s threat feed says Brightwater’s historian queried tide-relay.net two nights ago.',
  why:'One odd domain at two unrelated clients, a water utility and a county office, points to one patient actor working across targets.',
  choices:[['log','Link it to the Brightwater finding and log both'],['dismiss','Close it: different client, different problem'],['bad','Reimage the scanner PC tonight']],
  outcome:{log:'Two clients, one domain. Your file now describes a campaign, not a glitch.',dismiss:'The link between the two clients goes unseen.',bad:'The PC is clean again, and with it goes the only evidence of how it was reached.'}},
 {id:'signer',night:4,client:2,tag:'Code signing',title:'PumpCo update signed by an unknown CA',
  lines:['PumpCo firmware 7.2 is signed, but by a CA that issued its first certificate last month','The download host is updates.pumpco-cdn.net'],
  linked:'updates.pumpco-cdn.net resolves to the same address range as tide-relay.net in your file.',
  why:'A valid-looking signature from an unknown CA, on a host tied to your earlier findings: the vendor channel itself is compromised.',
  choices:[['log','Hold the update, tell PumpCo, add it to the file'],['dismiss','Install it: it’s signed'],['bad','Turn off signature checks so the old firmware stays']],
  outcome:{log:'The poisoned firmware never reaches the pumps, and PumpCo starts its own investigation.',dismiss:'The pumps now run firmware from someone who isn’t PumpCo.',bad:'Anything can be installed now, signed or not.'}}
]

export const emptyArcs=()=>({epic:{}, // clue id → 'logged' | 'recovered' | 'missed'
 retried:[],revealed:false,announced:false})

const found=a=>clues.filter(c=>['logged','recovered'].includes(a.epic[c.id])).length
export const epicFound=a=>a?found(a):0

// Tonight's clue, if any: the first clue not yet on file, once its night has come.
// A clue missed before gets one retry; after that it stays missed.
export function clueFor(arcs,night){
 const a=arcs||emptyArcs()
 for(const c of clues){
  const st=a.epic[c.id]
  if(st==='logged'||st==='recovered')continue
  if(st==='missed'&&a.retried.includes(c.id))continue
  if(night<c.night)return null
  return {...c,retry:st==='missed'}
 }
 return null
}

// The clue's evidence depends on what the file already holds.
export function clueLines(c,arcs){
 const a=arcs||emptyArcs(),prev=clues[clues.findIndex(x=>x.id===c.id)-1]
 const lines=[...c.lines]
 if(prev&&['logged','recovered'].includes(a.epic[prev.id])&&c.linked)lines.push(c.linked)
 else if(prev&&c.recover)lines.push(c.recover)
 if(c.retry)lines.unshift('Back from last night: this was passed over once.')
 return lines
}

// Fold a night's result into the arc state. Returns the new state.
export function settleClue(arcs,id,outcome){
 const a=structuredClone(arcs||emptyArcs()),c=clues.find(x=>x.id===id)
 if(!c)return a
 if(a.epic[id]==='missed'&&!a.retried.includes(id))a.retried.push(id)
 a.epic[id]=outcome==='log'?'logged':'missed'
 // Correlation: logging the second clue recovers a missed first one.
 const i=clues.indexOf(c)
 if(outcome==='log'&&c.recover&&i>0&&a.epic[clues[i-1].id]!=='logged')a.epic[clues[i-1].id]='recovered'
 if(found(a)>=EPIC_LINK&&a.epic[clues.at(-1).id]==='logged')a.revealed=true
 return a
}

export function validArcs(a){
 const ids=new Set(clues.map(c=>c.id))
 return !!(a&&typeof a==='object'&&a.epic&&typeof a.epic==='object'&&
  Object.entries(a.epic).every(([k,v])=>ids.has(k)&&['logged','recovered','missed'].includes(v))&&
  Array.isArray(a.retried)&&a.retried.every(k=>ids.has(k))&&typeof a.revealed==='boolean'&&(a.announced===undefined||typeof a.announced==='boolean'))
}

// For Records: what the file says so far.
export function fileLines(arcs){
 const a=arcs||emptyArcs()
 return clues.filter(c=>a.epic[c.id]).map(c=>({id:c.id,title:c.title,state:a.epic[c.id],why:c.why}))
}
