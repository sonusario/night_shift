// Plan 5A: duties beside the alert queue. One rotates in each night. A duty is
// a short review with a checked end state: the player flags the entries that
// break a stated rule, then submits. Pure data and logic, no DOM.
//
// Deciding facts (which entries break the rule, and how) come from one random
// stream. Cosmetic details (hosts, people, addresses, times) come from another,
// so renaming everything never changes the answer (plan 5B uses the same split).

function stream(seed){let s=seed>>>0||1;return()=>(s=(s*1664525+1013904223)>>>0)/4294967296}
const pick=(r,a)=>a[Math.floor(r()*a.length)]
function shuffle(r,a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const pad=n=>String(n).padStart(2,'0')
const clock=m=>pad(Math.floor(m/60)%24)+':'+pad(m%60)

export const DUTIES=['ports','doors','rules']
export const dutyFor=night=>DUTIES[(Math.max(1,night)-1)%DUTIES.length]
export const DUTY_AT=100,DUTY_TTL=120

// Card concepts each duty can grade. Resolved to indices by the caller.
const PORTS={
 sshd:{port:22,card:'SSH, SCP, SFTP port',name:'SSH'},
 named:{port:53,card:'DNS port',name:'DNS'},
 nginx:{port:443,card:'HTTPS port',name:'HTTPS'},
 postfix:{port:25,card:'SMTP port',name:'SMTP'},
 slapd:{port:389,card:'LDAP port',name:'LDAP'},
 smbd:{port:445,card:'SMB port',name:'SMB'},
 chronyd:{port:123,card:'NTP port',name:'NTP'},
 dovecot:{port:143,card:'IMAP port',name:'IMAP'},
 krb5kdc:{port:88,card:'Kerberos port',name:'Kerberos'}
}
const ODD_PORTS=[2222,4444,8081,6667,9001,31337,1337,5555]
const HOSTS=['app','mail','dc','files','web','db','vpn','print','ops','hr','scan','backup']
const PEOPLE=['E. Park','J. Kim','R. Diaz','M. Ortiz','A. Novak','T. Mensah','L. Chen','S. Haddad','B. Walsh','K. Ito','D. Romero','N. Patel']
const DOORS=['Rear door','Server room','Records room','Loading dock','Lab door','Stairwell B','Staff entrance']
const FAR=['Pump station 12','the north depot','the airport annex','the county archive']

function ports(r,c){
 const svc=shuffle(r,Object.keys(PORTS)).slice(0,7)
 const kinds=shuffle(r,['odd','odd','telnet']).slice(0,2)
 const bad=new Set(shuffle(r,[0,1,2,3,4,5,6]).slice(0,2))
 const hosts=shuffle(c,HOSTS)
 const items=svc.map((name,i)=>{
  const p=PORTS[name],host=hosts[i]+'-'+pad(1+Math.floor(c()*20))
  if(!bad.has(i))return {text:host+'  '+name+'  listening on :'+p.port,bad:false,card:p.card,why:p.name+' belongs on '+p.port+'. This one matches the baseline.'}
  const k=kinds[[...bad].indexOf(i)]
  if(k==='telnet')return {text:host+'  telnetd  listening on :23',bad:true,kind:'telnet',card:'Telnet port',why:'Telnet on 23 sends logins in clear text. The baseline bans it, so it should be disabled.'}
  const odd=pick(r,ODD_PORTS.filter(x=>x!==p.port))
  return {text:host+'  '+name+'  listening on :'+odd,bad:true,kind:'odd',card:p.card,why:p.name+' belongs on '+p.port+'. A '+name+' process on '+odd+' is off the baseline: a backdoor or an unapproved change.'}
 })
 return {title:'Port baseline check',rule:'The baseline says every service listens on its standard port and Telnet is not allowed. Flag every line that breaks it.',lead:'The weekly listening-ports scan just landed. Can you check it against the baseline?',items,card:'Secure baselines: establish'}
}

function doors(r,c){
 const people=shuffle(c,PEOPLE),doorsList=shuffle(c,DOORS)
 const kinds=shuffle(r,['tailgate','propped','clone']).slice(0,2)
 const decoys=shuffle(r,['nearby','held','twoReads'])
 let t=120+Math.floor(c()*60),p=0
 const next=()=>(t+=4+Math.floor(c()*14),clock(t))
 const normal=()=>({text:next()+'  '+pick(c,doorsList)+' · badge '+people[p++%people.length]+' · 1 person through',bad:false,why:'One badge read, one person through.'})
 const make={
  tailgate:()=>({text:next()+'  '+doorsList[0]+' · badge '+people[p++%people.length]+' · camera counts 2 people through',bad:true,kind:'tailgate',card:'Access control vestibule',why:'Two people on one badge read is tailgating. An access control vestibule stops it.'}),
  propped:()=>{const m=6+Math.floor(r()*12);return {text:next()+'  '+doorsList[1]+' · open '+m+' min · no badge read',bad:true,kind:'propped',card:'Video surveillance',why:'A door open for '+m+' minutes with no badge is propped. The camera is a detective control: it records, it doesn’t stop anyone.'}},
  clone:()=>{const who=people[p++%people.length],gap=2+Math.floor(r()*4),km=25+Math.floor(r()*40);return {text:next()+'  Gate at '+pick(c,FAR)+' · badge '+who+' · '+gap+' min after a lobby read '+km+' km away',bad:true,kind:'clone',card:'Indicator: impossible travel',why:'Nobody covers '+km+' km in '+gap+' minutes. The badge is cloned or shared.'}},
  nearby:()=>{const who=people[p++%people.length];return {text:next()+'  '+doorsList[2]+' · badge '+who+' · 3 min after a Lobby read in the same building',bad:false,why:'Same building, three minutes apart. That is someone walking to their desk.'}},
  held:()=>({text:next()+'  '+doorsList[3]+' · open 8 s · badge '+people[p++%people.length],bad:false,why:'Eight seconds is a door held for a cart, well within normal.'}),
  twoReads:()=>({text:next()+'  '+doorsList[4]+' · badge '+people[p++%people.length]+' · read twice, 1 person through',bad:false,why:'A double read with one person is a slow card, not a second person.'})
 }
 const slots=shuffle(r,['a','b','d1','d2','n','n','n'])
 const items=[];let k=0,d=0
 for(const s of slots){if(s==='a'||s==='b')items.push(make[kinds[k++]]());else if(s[0]==='d')items.push(make[decoys[d++]]());else items.push(normal())}
 return {title:'Door and camera log',rule:'Flag every entry that shows tailgating, a propped door or a badge in two places at once.',lead:'Here’s tonight’s door log with the camera counts. Anything I should send to facilities?',items,card:'Access badge'}
}

function rules(r,c){
 const o=()=>2+Math.floor(c()*200),admin='10.0.5.0/24'
 const kinds=shuffle(r,['rdp','telnet','subnet','any']).slice(0,2)
 const decoy=pick(r,['adminRdp','webIn','dns'])
 const good={
  webIn:()=>({text:'allow tcp internet → 10.0.2.'+o()+':443 (web)',bad:false,why:'Public HTTPS to the web server is what it’s for.'}),
  adminSsh:()=>({text:'allow tcp '+admin+' → 10.0.9.0/24:22',bad:false,why:'SSH from the admin subnet is allowed by policy.'}),
  adminRdp:()=>({text:'allow tcp '+admin+' → 10.0.9.'+o()+':3389',bad:false,why:'RDP is fine from the admin subnet. Only RDP from the internet breaks policy.'}),
  dns:()=>({text:'allow udp 10.0.0.0/16 → 10.0.1.'+o()+':53',bad:false,why:'Internal clients need the internal DNS server.'})
 }
 const badRules={
  rdp:()=>({text:'allow tcp internet → 10.0.9.'+o()+':3389',bad:true,kind:'rdp',card:'Open service ports',why:'RDP open to the internet breaks rule 1 and widens the attack surface.'}),
  telnet:()=>({text:'allow tcp 10.0.0.0/16 → 10.0.9.0/24:23',bad:true,kind:'telnet',card:'Hardening: disabling ports/protocols',why:'Telnet is cleartext. Rule 2 says disable it.'}),
  subnet:()=>{const n=[3,4,7,8][Math.floor(r()*4)];return {text:'allow tcp 10.0.'+n+'.0/24 → 10.0.9.0/24:22',bad:true,kind:'subnet',card:'Least privilege',why:'Admin SSH from 10.0.'+n+'.0/24 instead of '+admin+' breaks rule 3, least privilege.'}},
  any:()=>({text:'allow any any → any',bad:true,kind:'any',card:'Firewall: rules',why:'Allow any any breaks rule 4 and makes the final deny all meaningless.'})
 }
 const body=shuffle(r,[...kinds.map(k=>badRules[k]),...['webIn','adminSsh',decoy].filter((x,i,a)=>a.indexOf(x)===i).map(k=>good[k])]).map(f=>f())
 const items=[...body,{text:'deny any any → any',bad:false,why:'The deny all at the end is required.'}]
 items.forEach((it,i)=>it.text=(i+1)+'. '+it.text)
 return {title:'Firewall rule review',rule:'Policy: 1. No RDP or SSH from the internet. 2. No Telnet or FTP. 3. Admin SSH only from '+admin+'. 4. No allow-any rules. The list ends with deny all. Flag every rule that breaks policy.',lead:'Change board wants a second pair of eyes on the firewall rules before morning.',items,card:'Firewall: rules'}
}

const makers={ports,doors,rules}
// `cosmetic` defaults to the same seed. Tests pass another one to rename everything.
export function makeDuty(kind,seed,{cosmetic=seed}={}){
 const r=stream(seed*2246822519+7),c=stream(cosmetic*3266489917+11)
 return {kind,...makers[kind](r,c)}
}

// Right: every bad entry flagged, nothing else. Partial: at least one found
// and at most one false flag. Wrong: anything else.
export function gradeDuty(d,flags){
 const f=new Set(flags),bad=d.items.map((it,i)=>it.bad?i:-1).filter(i=>i>=0)
 const hits=bad.filter(i=>f.has(i)).length,falses=[...f].filter(i=>!d.items[i]?.bad).length
 const grade=hits===bad.length&&!falses?'right':hits&&falses<=1?'partial':'wrong'
 // Cards: a flagged bad entry shows the concept is known, a missed one or a
 // false flag on an entry with a card shows it isn't.
 const reviews=[]
 d.items.forEach((it,i)=>{if(!it.card)return;if(it.bad)reviews.push([it.card,f.has(i)?2:0]);else if(f.has(i))reviews.push([it.card,0])})
 return {grade,hits,total:bad.length,falses,reviews}
}
// Objectives each duty puts in front of the player, for COVERAGE.md.
export const dutyCards=kind=>{const d=makeDuty(kind,1);const set=new Set([d.card]);for(let s=1;s<60;s++)for(const it of makeDuty(kind,s).items)if(it.card)set.add(it.card);return [...set]}
