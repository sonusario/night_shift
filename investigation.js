// S03, The USB in the Parking Lot, as a full investigation (plan 4B and 4C).
// Pure logic: no drawing, so tests can check every variant.
//
// A variant has cosmetic details (label, bay, times, seal, digest, address,
// file names) and two decisive facts: whether the seal on the bag matches
// Walt's handoff record, and whether the drive is malicious. Changing the
// cosmetic details never changes the right call. Changing a decisive fact
// does.
import {rng} from './shift.js'

const pick=(r,a)=>a[Math.floor(r()*a.length)]
const hex=(r,n)=>Array.from({length:n},()=>'0123456789abcdef'[Math.floor(r()*16)]).join('')

export const decisions=[
 {id:'escalate',text:'Escalate to Copperline: keep the drive sealed in the lab, flag the digest and hand it to their incident contact'},
 {id:'benign',text:'Log it as harmless, then wipe and destroy the drive under the media policy'},
 {id:'custody',text:'Record the custody break, treat the drive as untrusted and send it back for a fresh seal and intake'},
 {id:'owner',text:'Plug it into a branch laptop to find out whose it is'}
]

// Documents the player can open. Handoff and bag come from the site visit.
// The lab and the feed need the drive delivered to the lab first.
export const docs=[
 {id:'handoff',title:'Handoff record',from:'Walt at the lot'},
 {id:'bag',title:'Evidence bag',from:'The drive at the lot'},
 {id:'sandbox',title:'Sandbox report',from:'Isolated lab',needs:'bag'},
 {id:'feed',title:'Threat feed',from:'Intelligence lookup',needs:'bag'},
 {id:'policy',title:'Removable media policy',from:'Copperline policy library'}
]

// decisive: {custody:'intact'|'broken', malicious:true|false}. Omitted facts
// come from the seed.
export function variant(seed,decisive={}){
 const r=rng(seed*2654435761+17)
 const custody=decisive.custody??(r()<.25?'broken':'intact')
 const malicious=decisive.malicious??(r()<.6)
 // Draw cosmetic details from their own stream so decisive overrides
 // never shift them.
 const c=rng(seed*40503+101)
 const label='USB-'+String(2+Math.floor(c()*96)).padStart(2,'0')
 const bay=1+Math.floor(c()*12),hour=22+Math.floor(c()*2),min=Math.floor(c()*60)
 const seal=String(1000+Math.floor(c()*9000))
 const swapped=seal.slice(0,2)+seal[3]+seal[2]
 const bagSeal=custody==='broken'?(swapped!==seal?swapped:String((+seal+7)%9000+1000)):seal
 const digest=hex(c,4)+'…'+hex(c,4)
 const ip='203.0.113.'+(10+Math.floor(c()*240))
 const bait=pick(c,['Payroll_Q4','Bonus_list','Branch_salaries','Layoffs_draft'])
 const photos=4+Math.floor(c()*20)
 const time=String(hour%24).padStart(2,'0')+':'+String(min).padStart(2,'0')
 const v={seed,custody,malicious,label,bay,time,seal,bagSeal,digest,ip,bait,photos}
 v.lines=linesFor(v)
 return v
}

// Every line has an id so a citation survives a reload. key marks lines
// that decide the call for this variant.
function linesFor(v){
 const L={}
 L.handoff=[
  {id:'h-item',text:'Item: '+v.label+', one USB flash drive'},
  {id:'h-found',text:'Found '+v.time+' beside parking bay '+v.bay+' by Walt Brennan'},
  {id:'h-seal',text:'Sealed in bag with tamper seal '+v.seal},
  {id:'h-touch',text:'Not connected to anything. Gloves used.'}
 ]
 L.bag=[
  {id:'b-label',text:'Bag label reads '+v.label},
  {id:'b-seal',text:'Tamper seal number '+v.bagSeal+(v.custody==='broken'?', tape lifted at one corner':', intact')},
  {id:'b-look',text:'Blue plastic drive, 32 GB, no markings'}
 ]
 if(v.custody==='broken'){
  L.sandbox=[{id:'s-hold',text:'Intake on hold: the seal on the bag does not match the handoff record'},{id:'s-none',text:'No analysis run'}]
  L.feed=[{id:'f-none',text:'No digest yet. The lab has not taken intake.'}]
 }else if(v.malicious){
  L.sandbox=[
   {id:'s-files',text:'Files: '+v.bait+'.xlsx.exe and an autorun entry'},
   {id:'s-run',text:'Opening the file writes a copy to the Startup folder'},
   {id:'s-net',text:'Connects to '+v.ip+':443 every 60 seconds'},
   {id:'s-hash',text:'SHA-256 digest '+v.digest}
  ]
  L.feed=[{id:'f-hit',text:'Digest '+v.digest+': listed as a credential-stealing dropper, first seen 3 days ago'},{id:'f-ip',text:v.ip+' appears in two other client reports this week'}]
 }else{
  L.sandbox=[
   {id:'s-files',text:'Files: '+v.photos+' holiday photos (.jpg)'},
   {id:'s-run',text:'No programs run when the drive is opened'},
   {id:'s-net',text:'No network connections during a 10-minute run'},
   {id:'s-hash',text:'SHA-256 digest '+v.digest}
  ]
  L.feed=[{id:'f-miss',text:'Digest '+v.digest+': no match in either feed'}]
 }
 L.policy=[
  {id:'p-never',text:'Never connect found media to a staff or production device.'},
  {id:'p-escalate',text:'Media showing malicious behaviour stays sealed in the lab and goes to the client’s incident contact.'},
  {id:'p-destroy',text:'Media found harmless is logged, wiped and destroyed. It is never returned to use.'},
  {id:'p-custody',text:'If a seal or label does not match its handoff record, record the break and treat the item as untrusted.'},
  {id:'p-lab',text:'Lab analysis uses the isolated sandbox only.'}
 ]
 const keys=new Set(answerOf(v)==='custody'?['h-seal','b-seal','p-custody']:v.malicious?['f-hit','s-net','p-escalate']:['f-miss','s-net','p-destroy'])
 for(const list of Object.values(L))for(const l of list)l.key=keys.has(l.id)
 return L
}

export function answerOf(v){return v.custody==='broken'?'custody':v.malicious?'escalate':'benign'}
export const keyLines=v=>Object.values(v.lines).flat().filter(l=>l.key)
export const lineText=(v,id)=>Object.values(v.lines).flat().find(l=>l.id===id)?.text

// The call must be right and cite at least two of the three key lines.
// Extra citations are allowed but reported.
export function grade(v,decision,cited=[]){
 const want=answerOf(v),keys=keyLines(v).map(l=>l.id),set=new Set(cited)
 const hits=keys.filter(k=>set.has(k)),missed=keys.filter(k=>!set.has(k)),extra=cited.filter(k=>!keys.includes(k))
 const rightCall=decision===want,right=rightCall&&hits.length>=2
 return {right,rightCall,want,hits,missed,extra,score:(rightCall?2:0)+hits.length}
}

// What Copperline says at dawn, and what changes the next night.
export function dawn(v,g){
 if(g.right)return {
  from:'Femi Adeyemi',
  text:v.custody==='broken'?'Thanks for catching the seal. We re-bagged it with a witness and it went back through intake properly.':
   v.malicious?'We found the same file name on a teller share and pulled it before anyone opened it. That drive was bait.':
   'Good to know it was only photos. We destroyed it and posted a reminder about found drives in the break room.',
  next:v.malicious&&v.custody!=='broken'?'Copperline blocks USB storage on branch machines tonight.':'Copperline adds found-media handling to their staff briefing.'}
 return {
  from:'Femi Adeyemi',
  text:g.want==='escalate'&&g.rightCall===false?'A teller opened '+v.bait+'.xlsx.exe from the share this morning. We’re rebuilding her machine.':
   g.want==='custody'?'Our auditor asked why the lab report doesn’t match the seal on the bag. We can’t rely on that analysis now.':
   g.rightCall?'You made the right call, but the write-up doesn’t show why. Our auditor sent it back.':
   'We escalated a drive full of holiday photos to the whole branch. People are a bit rattled.',
  next:'The case comes back tomorrow night as a follow-up.'}
}
