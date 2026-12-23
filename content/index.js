import {storyText} from './story-text.js'
// Default packs, in load order. A pack is (reg)=>void. To inject content,
// append a pack (or a module exporting one) after these; ids that already
// exist are patched, new ids are added, `after/before` splice lines.
import cards from './cards.js'
import cases from './cases.js'
import {objectives,acts,scenes} from './syllabus.js'
import * as T from './threats.js'
import {makeDuty,gradeDuty,DUTIES} from './duties.js'
import {items as homeItems} from './home-items.js'
import {npcs} from './world.js'
import {makeCity} from './city.js'
import {calls} from './field.js'
import {quests,exams} from './story.js'
import {programs,slot as tvSlot} from './tv.js'
import {chats,barks,thoughts} from './chatter.js'
import {events} from './events.js'
import {mesh} from './mesh.js'

const CLIENTS=['harbor','copperline','brightwater','paperkite','ridgeway']
const CAMPAIGN_IDS=['glasshouse','zer0cool','pruitt','openvalve','drift','tidewater']
const CAMPAIGN_ACT={zer0cool:0,drift:1,glasshouse:2,pruitt:3,openvalve:3,tidewater:4}

// Tunables. Everything a designer might balance lives here, not in sim/.
export const rules=reg=>reg.add('rule',Object.entries({
 walkSpeed:4.5,reach:1.6,dayMinPerSec:2,shiftMinPerSec:480/360,
 start:{z:'home',x:7,y:5},dayStart:8*60,shiftStart:22*60,
 focus:6,campaignsPerNight:(night,act)=>Math.min(3,1+Math.floor(act/2)+(night>12?1:0)),
 alertTTL:night=>Math.max(55,95-2*night),noiseTTL:75,noiseGap:40,stageGap:65,stageGapJitter:35,
 weakGap:.8,missGap:.25,controlSlow:1.4,controlPrice:25,
 impactTrust:15,impactRep:5,fixTrust:3,fixRep:2,noiseTrust:2,campaignResolve:3,
 // first shifts: [campaigns, noise alerts, timer ×, duty, tools]
 ramp:n=>{const r=[[0,2,2,false,['logs']],[1,3,1.5,false,['logs','trace']],[1,5,1.25,true,['logs','trace','hash']]][n-1]||[9,99,1,true,['logs','trace','hash']];return {camps:r[0],noise:r[1],ttl:r[2],duty:r[3],tools:r[4]}},
 directorBoost:3,twinShare:w=>.25+.3*(1-w),dutyFromNight:3,dutyTTL:150,
 pay:(st)=>100+15*st.fixed+(st.duty==='right'?20:0)-10*st.impacts,
 examRetryNights:1,travelCost:5,busWait:8,busSpeed:7,studyN:10,
 // vehicles: speed × walking by the tile underfoot outdoors; avg is for trip estimates
 // `only`: the tiles a vehicle may use (cars keep to roads, car parks and driveways)
 vehicles:{bike:{item:'bike',carry:'foldbike',avg:2.2,base:1.6,speed:{'=':2.6,'_':2.4,'+':2.3,'v':2.3,':':2.2,'b':2.2,'.':1.5,',':1.2}},car:{item:'car',avg:3.6,base:1,only:'=_:vb',speed:{'=':5,'_':4.6,':':1.6,'v':1.6,'b':1.4}},
  // hired at a river jetty (no item); rows on the river only, see sim/world.js boatable
  boat:{hire:true,avg:1.1,base:1.1,speed:{'w':1.1,'_':1.1}}},
 buses:3,busDwell:3,tvSlot,
 starterItems:['bike'],
 // timed onsite jobs: offered at these clock times, time allowed, how long the contact waits after
 callTimes:[9*60,13*60,17*60],callBudget:45,callStay:20,
 // the week: Saturday and Sunday nights off (0 = Monday)
 nightsOff:[5,6],
 // Lantern Mesh, the daytime network you build (content/mesh.js)
 mesh,
 ending:s=>{const t=Object.values(s.trust),avg=t.reduce((a,b)=>a+b,0)/t.length;return avg>=70?'trusted':avg>=40?'kept':'thin'}
}).map(([id,value])=>({id,value})))

export const syllabus=reg=>{
 reg.add('objective',Object.entries(objectives).map(([id,name])=>({id,name})))
 reg.add('act',acts.map((name,i)=>({id:String(i),name})))
 reg.add('card',cards)
 reg.add('case',cases.map((c,i)=>({id:scenes[i].id,obj:scenes[i].objs[0],...c})))
}

export const threats=reg=>{
 reg.add('client',T.clients.map((c,i)=>({id:CLIENTS[i],zone:CLIENTS[i],...c})))
 reg.add('alert',Object.entries(T.alerts).map(([id,a])=>({id,...a})))
 reg.add('noise',Object.entries(T.noise).map(([id,a])=>({id,...a,client:a.client==null?undefined:CLIENTS[a.client]})))
 reg.add('campaign',T.campaigns.map((c,i)=>({id:CAMPAIGN_IDS[i],...c,client:CLIENTS[c.client],act:CAMPAIGN_ACT[CAMPAIGN_IDS[i]]})))
 reg.add('control',T.controls)
 reg.add('duty',DUTIES.map(id=>({id,make:seed=>makeDuty(id,seed),grade:gradeDuty})))
 reg.add('item',homeItems.map(i=>({...i,focus:i.id==='lab'?1:0})))
 reg.add('item',[
  {id:'bike',shop:'dealer',name:'Bicycle',price:80,note:'Your starter ride. Twice as fast as walking on the road.'},
  {id:'foldbike',shop:'dealer',name:'Folding bike',price:240,needs:['bike'],note:'Folds up and comes with you, so your bike is always where you are.'},
  {id:'car',shop:'dealer',name:'Used hatchback',price:900,note:'Fast on roads, no bus fares. Slow across grass.'},
  {id:'coffee',shop:'cafe',name:'Large coffee',price:4,consumable:true,buff:{focus:1},note:'One more focus on tonight’s shift.'}])
 reg.add('call',calls)
 reg.add('program',programs)
 reg.add('chat',chats)
 reg.add('bark',Object.entries(barks).map(([id,lines])=>({id,lines})))
 reg.add('thought',Object.entries(thoughts).map(([id,lines])=>({id,lines})))
 reg.add('event',events)
}

export const world=reg=>{
 reg.add('npc',npcs())
 // the city, its buildings and people come from the save seed (content/city.js)
 reg.add('gen',[{id:'city',make:makeCity}])
}

export const story=reg=>{
 reg.add('quest',quests())
 reg.add('exam',exams())
}

export const packs=[rules,syllabus,threats,world,story,storyText]
