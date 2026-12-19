// Timed onsite jobs (kind 'call'). The phone rings during the day; the job is
// at a real building, and the time allowed is set from how the player can get
// there right now (sim/field.js). Each job ends in a short in-person question
// set on its cards. `place` is a list of building kinds ('client' = one of the
// five client sites, 'own-flats' = a neighbour in your building).
// Text tokens: {place} {addr} {due} {who}.

export const calls=[
 {id:'pentest',title:'Observe a physical pentest',place:['client'],who:{name:'Jules Ortega',role:'Penetration tester',look:'p:#c98a5c,#211f2e,#5b9c5b'},
  text:'Jules is testing the door controls at {place} under a signed scope. Meet her at reception by {due} and log what got through.',
  cards:['Penetration testing: physical','Physical: RFID cloning','Access control vestibule','Security guard'],reward:{money:60,rep:2},requires:{quests:['S02']}},
 {id:'usb',title:'Collect a found USB stick',place:['cafe','library','grocery','netcafe'],who:{name:'Duty manager',role:'Staff',look:'p:#e0a274,#7d442e,#55c8be'},
  text:'Staff at {place} found a USB stick by the till and kept it sealed. Collect it by {due} before someone plugs it in.',
  cards:['Removable device','Chain of custody','Removable media and cables'],reward:{money:35,rep:1}},
 {id:'neighbour',title:'Help a neighbour after a scam call',place:['own-flats'],who:{neighbour:true},
  text:'{who} in your building got a call from “the bank” and read out a code. They’ll be home until {due}.',
  cards:['Vishing','Smishing','Impersonation','Pretexting'],reward:{money:15,rep:1}},
 {id:'camera',title:'Check a camera install',place:['grocery','cafe','office','warehouse'],who:{name:'Owner',role:'Small business',look:'p:#a96844,#2b233c,#b07a3c'},
  text:'{place} put up a new camera and asked us to check what it actually sees. Be there by {due}.',
  cards:['Video surveillance','Lighting','Category: physical'],reward:{money:40,rep:1}},
 {id:'badges',title:'Badge audit at an office',place:['office'],who:{name:'Office manager',role:'Facilities',look:'p:#f1c29b,#993f2b,#6c7a89'},
  text:'{place} wants a walk-through of their badge readers and visitor process. Meet the office manager by {due}.',
  cards:['Access badge','Access control vestibule','Physical security'],reward:{money:50,rep:2},requires:{quests:['S02']}},
 {id:'kiosk',title:'Lock down a public terminal',place:['library','netcafe'],who:{name:'Attendant',role:'Staff',look:'p:#5e3424,#211f2e,#8b80e0'},
  text:'A public terminal at {place} has been opening odd pages. Look at it with the attendant by {due}.',
  cards:['Watering hole','Brand impersonation','Removable device'],reward:{money:35,rep:1},requires:{night:3}}
]
