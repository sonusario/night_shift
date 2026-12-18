// Plan 5B: cosmetic details for one shift. Hosts, people, addresses, counts
// and times in alert text come from this generator on its own random stream,
// so the same seed tells the same story while the deciding facts (which
// template, which tag, which response is right) stay in threats.js.
// Values are shared across a shift so linked alerts agree: the workstation
// that ran the trojan is the one the lateral movement starts from.

function stream(seed){let s=seed>>>0||1;return()=>(s=(s*1664525+1013904223)>>>0)/4294967296}
const pick=(r,a)=>a[Math.floor(r()*a.length)]
const int=(r,lo,hi)=>lo+Math.floor(r()*(hi-lo+1))
const pad=n=>String(n).padStart(2,'0')
const grouped=n=>n>=1000?Math.floor(n/1000)+','+String(n%1000).padStart(3,'0'):String(n)

const FIRST=['Ana','Ben','Cora','Dev','Eli','Farah','Gus','Hana','Ivan','Jade','Kofi','Lena','Milo','Nia','Omar','Pia','Quinn','Rafa','Sana','Tom','Uma','Vic','Wren','Yara','Zane']
const LAST=['Abbott','Baker','Castro','Dunn','Ekwueme','Flores','Grant','Hale','Iqbal','Jensen','Kowalski','Lund','Moreau','Nakamura','Okafor','Price','Quist','Reyes','Sato','Tran','Underwood','Vance','Weber','Young','Zhou']
const ROLES={0:['nurse','radiology tech','front desk','billing clerk'],1:['teller','loan officer','branch manager','member services'],2:['plant operator','SCADA engineer','field tech','dispatcher'],3:['developer','SRE','support engineer','designer'],4:['records clerk','deputy clerk','IT liaison','archivist'],family:['grandmother','brother','partner','father']}
// Far-apart city pairs for impossible-travel style alerts.
const CITY_PAIRS=[['Lisbon','Denver'],['Seoul','Chicago'],['Nairobi','Toronto'],['Oslo','Phoenix'],['Lima','Warsaw'],['Perth','Boston']]

// A small staff roster per client: name, sign-in name and role.
export function roster(r,client,n=4){
 const out=[],used=new Set()
 while(out.length<n){
  const first=pick(r,FIRST),last=pick(r,LAST),user=first.toLowerCase()+'.'+last[0].toLowerCase()
  if(used.has(user))continue
  used.add(user);out.push({name:first+' '+last,user,role:ROLES[client][out.length%ROLES[client].length]})
 }
 return out
}

// The analyst's family (plan 5E). One cast per save, from the save's own seed.
export const familyNames=seed=>roster(stream((seed>>>0)*2246822519+0x2f),'family')

export function shiftNames(seed){
 const r=stream((seed>>>0)*2654435761+0x5b)
 const staff=[0,1,2,3,4].map(c=>roster(r,c))
 // Keep profile details independent of the existing host and address draws.
 const habits=stream(Math.imul(seed^0x71a5,0x9e3779b1))
 for(const team of staff)for(const person of team){
  person.habit=pick(habits,['checks mail before handoff','reviews tickets at shift change','reads the team log on arrival','checks the rota after signing in'])
 }
 const octet=()=>int(r,11,223)+'.'+int(r,0,255)+'.x.x'
 const host=(prefix,lo=1,hi=19)=>prefix+'-'+pad(int(r,lo,hi))
 const time=(h0,h1)=>pad(int(r,h0,h1))+':'+pad(int(r,0,11)*5)
 const [cityA,cityB]=pick(r,CITY_PAIRS)
 const gapStart=int(r,0,2),gapFrom=int(r,0,3)*5,gapMin=int(r,10,40)
 const n={
  staff,
  ws:host('IMG'),ws2:host('IMG',20,39),fs:host('FS'),devBox:'dev-box-'+int(r,2,9),cam:host('CAM'),hmi:host('HMI'),plc:'PLC-'+int(r,1,9),
  recHost:host('rec'),elec:host('ELEC'),bk:host('BK'),ap:'AP-'+int(r,1,9),cr:'CR-'+int(r,100,399),
  c2:octet(),badIp:octet(),scanner:'10.0.9.'+int(r,10,60),
  installer:pick(r,['DICOMViewerSetup.exe','ImageViewerPro.exe','PACSLiteInstall.exe','ScanReaderSetup.exe']),
  clinicUser:staff[0][1].user,nurse:staff[0][0].user,leaver:staff[2][3].user,tempAcct:pick(r,['temp-it','it-temp2','helpdesk-tmp','svc-temp']),
  traveler:staff[3][0].user,profile:staff[3][0].name+' · '+staff[3][0].role+' · '+staff[3][0].habit,
  recips:String(int(r,9,40)),accounts:String(int(r,120,480)),hostsN:String(int(r,6,14)),mins:String(int(r,3,7)),
  files:grouped(int(r,1800,9500)),records:String(int(r,18,60)),acctNums:grouped(int(r,1200,8800)),countries:String(int(r,6,19)),
  ports:grouped(int(r,600,2400)),scanHosts:String(int(r,20,60)),blocks:String(int(r,120,600)),shareAccts:String(int(r,2,6)),
  late:time(1,3),gap:pad(gapStart+1)+':'+pad(gapFrom)+'–'+pad(gapStart+1)+':'+pad(Math.min(59,gapFrom+gapMin)),
  lockWin:'06:'+pad(int(r,0,2)*5)+'–06:'+pad(int(r,4,8)*5),leaverAt:time(0,3),testerAt:time(1,3),
  cityA,cityB,travelMin:String(int(r,25,70))
 }
 return n
}

// Replace {token} with this shift's value. Unknown tokens are a content bug.
export function fill(text,names){
 return text.replace(/\{(\w+)\}/g,(m,k)=>{if(typeof names[k]!=='string')throw Error('Unknown token '+m);return names[k]})
}
export function alertText(tpl,names){
 const both=([a,b])=>[fill(a,names),fill(b,names)]
 return {lines:tpl.lines.map(l=>fill(l,names)),hidden:Object.fromEntries(Object.entries(tpl.hidden).map(([k,v])=>[k,fill(v,names)])),
  fix:both(tpl.fix),weak:both(tpl.weak),bad:both(tpl.bad)}
}
