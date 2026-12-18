// Distances from Lantern. Pin coordinates are schematic, not geographic.
export const stops=[
 {id:'market',name:'Market',km:.6,x:.31,y:.7,task:'Pick up supplies'},
 {id:'home',name:'Home',km:5,x:.16,y:.33,task:'Check your gear'},
 {id:'family',name:'Family',km:68,x:.7,y:.19,task:'Visit family'},
 {id:'clinic',name:'Harbor',km:3,x:.39,y:.16,client:0},
 {id:'branch',name:'Copperline',km:18,x:.72,y:.67,client:1},
 {id:'plant',name:'Brightwater',km:110,x:.48,y:.87,client:2},
 {id:'studio',name:'Paperkite',km:840,x:.88,y:.38,client:3},
 {id:'archive',name:'Ridgeway',km:1,x:.14,y:.86,client:4}
]
export const modeFor=km=>km<=1?'Walk':km<=8?'Bus':km<=40?'Car':km<=400?'Train':'Plane'
export const hazards=[
 {title:'Shoulder surfing',card:'Hardening target: mobile devices',
  prompt:'Someone behind you leans in as you unlock your phone to read a client message.',
  choices:['Turn down the brightness and continue','Lock the screen and move somewhere private','Hold the phone above your shoulder'],right:1,
  why:'Locking the screen protects the message and moving prevents someone watching your PIN.'},
 {title:'Evil-twin hotspot',card:'Unsecure networks: wireless',
  prompt:'Two hotspots use the same venue name. One asks you to install a certificate to read your work mail.',
  choices:['Stay on mobile data and report the suspicious network','Choose the stronger signal','Accept the certificate for this session'],right:0,
  why:'A familiar network name does not prove who runs it. Avoid an unverified hotspot and its certificate.'},
 {title:'Juice jacking',card:'Removable media and cables',
  prompt:'At a public charging kiosk, a loose USB cable prompts you to allow data access.',
  choices:['Allow access until the battery fills','Close your apps and accept','Disconnect and use your own power bank'],right:2,
  why:'A USB cable can carry data as well as power. Use a trusted charger and cable or a power bank.'}
]
export function validTrips(t){
 return Array.isArray(t)&&t.length<=stops.length&&new Set(t.map(r=>r?.id)).size===t.length&&
  t.every(r=>r&&stops.some(p=>p.id===r.id)&&Number.isInteger(r.night)&&r.night>0&&r.night<100000)
}
// The branch warning belongs to S03, even after an off-duty visit.
export function journey(stop,night,visits=[],mission=false){
 const i=stops.indexOf(stop),prior=visits.find(r=>r.id===stop.id)
 const hazard=mission?hazards[1]:prior?.night===night?null:hazards[(night+i)%hazards.length]
 const seed=Math.imul(night+31*i,0x9e3779b1)>>>0
 // From the middle, choose a fork, then stay on it, then reach the exit.
 // The final row can require a lane change. A dead end costs a retry only.
 const side=seed%2?0:2
 return {mode:modeFor(stop.km),fast:!!prior,hazard,lanes:[[0,2],[side],[seed&4?1:side]]}
}
export function arrived(visits=[],stop,night){
 return [...visits.filter(r=>r.id!==stop.id),{id:stop.id,night}]
}
