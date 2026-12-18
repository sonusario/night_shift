// Plan 5E: work at home. Every few nights a family member messages at dawn
// after a scam. The player walks them through the cleanup and one habit that
// stops the next one. Each step grades a card, and the result pays into
// savings, which plan 5G will let the player spend. Pure logic, no DOM.
import {familyNames} from './names.js'

export const FIRST_NIGHT=3,EVERY=3,REWARD={right:60,partial:25,wrong:0}

// who: index into the family roster (grandmother, brother, partner, father).
// Each step lists three options; the first is right in the data and the
// order is shuffled for display by the caller.
export const quests=[
 {id:'giftcard',who:0,objective:'2.2',title:'Gift cards for the “fraud team”',
  story:'{name} got a call from “the bank’s fraud team”. To “protect the account”, {name} bought $400 in gift cards and read the codes out over the phone.',
  steps:[
   {card:'Vishing',ask:'What first?',options:['Call the gift card company now with the receipts so the codes can be frozen','Call back the number the caller left to cancel','Wait for the bank to call about it'],
    why:'Unspent codes can sometimes be frozen if the issuer hears fast. The number the caller left goes straight back to the scammer.'},
   {card:'Impersonation',ask:'Then what about the bank?',options:['Call the bank on the number printed on the card and check every account','Reply to the caller’s text with the account number so the bank can find it','Nothing, the bank wasn’t really involved'],
    why:'The caller pretended to be the bank. Only a number looked up from the card reaches the real bank, and they may have tried the account too.'},
   {card:'Social engineering',ask:'How do they spot the next one?',options:['Banks never ask for gift cards. Hang up and call the number on the card','Only answer calls from known numbers','Install antivirus on the phone'],
    why:'Caller ID can be faked, and antivirus can’t hear a phone call. The rule about gift cards and calling back works every time.'}]},
 {id:'takeover',who:1,objective:'4.6',title:'Friends got “help me” messages',
  story:'{name}’s email was taken over. Friends got messages asking for money, and the same password is used on three other sites.',
  steps:[
   {card:'Network: credential replay',ask:'What first?',options:['From a clean device, change the email password and sign out every session','Change the passwords on the shopping sites first','Delete the email account'],
    why:'Email resets every other account, so take it back first and kick out the attacker’s sessions. Deleting it loses the account you need to recover the rest.'},
   {card:'Hard/soft authentication tokens',ask:'Before logging off?',options:['Turn on MFA with an authenticator app and check the recovery phone and forwarding rules','Add a security question','Tell friends to ignore the messages'],
    why:'Attackers often add a forwarding rule or their own recovery number so they can come back. An app-based code stops a reused password from being enough.'},
   {card:'Password managers',ask:'What stops this happening again?',options:['A password manager with a different password for every site','One strong password used everywhere','Changing the same password every month'],
    why:'The other three sites fell because the password was shared. A manager makes unique passwords painless.'}]},
 {id:'smish',who:2,objective:'2.2',title:'A $2.99 redelivery fee',
  story:'{name} got a text about a missed parcel, opened the link and paid a $2.99 “redelivery fee” with a card.',
  steps:[
   {card:'Smishing',ask:'What first?',options:['Call the bank to cancel the card and dispute the charge','Reply STOP to the text','Delete the text and move on'],
    why:'The fee was bait. The card details are what they wanted, so the card has to go before bigger charges arrive.'},
   {card:'Brand impersonation',ask:'The page looked exactly like the courier’s. What else?',options:['Report the text to the carrier’s spam number and the courier','Go back to the page to look for a phone number','Pay again on the real courier site to be safe'],
    why:'The page copied the courier’s look. Reporting it helps get the domain taken down, and going back gives it another chance.'},
   {card:'Social engineering',ask:'Next time a parcel text arrives?',options:['Check deliveries only in the courier’s own app or by typing its address','Only click links from couriers they use','Look for a padlock on the page'],
    why:'The scam picks couriers everyone uses, and fake sites have padlocks too. Going in by your own route is the habit that works.'}]},
 {id:'popup',who:3,objective:'2.2',title:'“Microsoft” on the line',
  story:'A pop-up told {name} the PC was infected and gave a number. The “technician” installed a remote access tool and is still connected.',
  steps:[
   {card:'Impersonation',ask:'Right now?',options:['Unplug the PC from the internet','Ask the technician to finish quickly','Restart the PC'],
    why:'While the session is open they can see and do anything. Cutting the connection ends it, and a restart may bring it back.'},
   {card:'Spyware',ask:'Then?',options:['Remove the remote tool, scan the PC, and change passwords from another device','Leave the tool installed in case it’s needed again','Change passwords on that same PC'],
    why:'Anything typed on that PC may be recorded until it is cleaned. Change passwords somewhere safe.'},
   {card:'Social engineering',ask:'What should they remember?',options:['Real support never calls you or puts a phone number in a pop-up. Close the browser','Only trust pop-ups with the Microsoft logo','Keep the technician’s number for next time'],
    why:'Logos are free to copy. A pop-up with a number to call is the scam itself.'}]}
]

export const emptyFamily=seed=>({seed:seed>>>0,done:{},retried:[],pending:null,savings:0})

// The next quest after a given night, if one is due. Unfinished quests come
// first; a wrong one gets one retry once the others have been offered.
export function questDue(f,night){
 if(night<FIRST_NIGHT||(night-FIRST_NIGHT)%EVERY)return null
 const fresh=quests.find(q=>!f.done[q.id])
 if(fresh)return fresh.id
 const retry=quests.find(q=>f.done[q.id]==='wrong'&&!f.retried.includes(q.id))
 return retry?.id??null
}

export function castFor(f){return familyNames(f.seed)}
export function questText(q,f){const who=castFor(f)[q.who];return {who,story:q.story.replaceAll('{name}',who.name.split(' ')[0])}}

// Options in a stable shuffled order per save and quest, so the right one
// isn't always first. Returns [label, right] pairs.
export function optionsFor(f,qi,si){
 const opts=quests[qi].steps[si].options.map((t,i)=>[t,i===0])
 let s=Math.imul(f.seed^((qi+1)*7919+(si+1)*104729),0x9e3779b1)>>>0||1
 const r=()=>(s=(s*1664525+1013904223)>>>0)/4294967296
 for(let i=opts.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[opts[i],opts[j]]=[opts[j],opts[i]]}
 return opts
}

// rights: booleans per step. Returns the new family state and the result.
export function finishQuest(f,id,rights){
 const n=rights.filter(Boolean).length,grade=n===rights.length?'right':n>=2?'partial':'wrong'
 const g=structuredClone(f)
 if(g.done[id]==='wrong')g.retried.push(id)
 g.done[id]=grade;g.pending=null;g.savings+=REWARD[grade]
 return {family:g,grade,reward:REWARD[grade]}
}

export function validFamily(f){
 const ids=new Set(quests.map(q=>q.id))
 return !!(f&&typeof f==='object'&&Number.isInteger(f.seed)&&f.seed>=0&&f.done&&typeof f.done==='object'&&
  Object.entries(f.done).every(([k,v])=>ids.has(k)&&REWARD[v]!=null)&&Array.isArray(f.retried)&&f.retried.every(k=>ids.has(k))&&
  (f.pending===null||ids.has(f.pending))&&Number.isFinite(f.savings)&&f.savings>=0)
}
