// Community events (kind 'event'): something on somewhere in the city, a few
// times a day, more at weekends. Policy only: sim/events.js schedules them from
// the save seed and the day, sends citizens who are free and in the mood, and
// runs the Security+ action when an event has one.
//
//  venue    place kinds it can happen at ('park' = a city park)
//  hours    [from, to) on the clock; `days` limits weekdays (0 = Monday)
//  draw     which needs it satisfies for those who go (community, exercise, food)
//  pull     how strongly it draws a crowd (0..1)
//  props    looks set out round the venue (stalls, banners, a speaker stack)
//  host     the organiser you can talk to: {name, role, look, lines}
//  sec      a Security+ moment: {name, look, lines, cards, reward, done}. The
//           first right answer for that event pays out and counts as a field note.
export const events=[
 {id:'market',name:'Night Market',venue:['park'],hours:[17,21],pull:.7,draw:{community:1,food:1},props:['stall','stall','stall','banner'],
  host:{name:'Odile Marsh',role:'Market organiser',look:'p:#a96844,#211f2e,#f39736',lines:['Twelve stalls tonight. Dumplings at the end, honey by the gate.','Pay at the stalls, not at anyone walking round with a card reader.']},
  sec:{name:'Free market Wi-Fi',look:'kiosk',cards:['Network: wireless','Unsecure networks: wireless'],reward:{money:25,rep:1},
   lines:['A laminated sign on the honey stall: “Free Wi-Fi: NightMarket_Guest”. Your phone lists two networks with that name.','One of them is much stronger, and it asks for your email before it lets you on.'],
   done:'The stall holder takes the fake sign down and points people to the organiser’s real network.'}},
 {id:'clinic',name:'Scam clinic',venue:['community','library'],hours:[13,16],days:[3,5],pull:.45,draw:{community:1},props:['banner','table'],
  host:{name:'Bea Underwood',role:'Volunteer',look:'p:#f1c29b,#b2acb0,#618acb',lines:['Bring any message you’re not sure about. We don’t judge.','Last week someone nearly paid a “parcel fee” of $1.99. That’s how they get your card.']},
  sec:{name:'Help a resident',look:'clipboard',cards:['Smishing','Vishing','Impersonation','Pretexting','Phishing'],reward:{money:15,rep:2},
   lines:['An older man holds out his phone. “The bank texted. Then they rang to say I should read them the code.”','Help him work out what happened.'],
   done:'He writes the bank’s real number on the back of his card and thanks you twice.'}},
 {id:'match',name:'Game night',venue:['arena'],hours:[19,22],days:[4,5,6],pull:.75,draw:{community:1},props:['banner'],
  host:{name:'Steward Kim',role:'Steward',look:'p:#c98a5c,#211f2e,#f39736',lines:['Gates open at seven. Bags open for the check, please.','We’re short of stewards at the turnstiles tonight.']},
  sec:{name:'Turnstile',look:'reader',near:'-gate',cards:['Access badge','Security guard','Access control vestibule'],reward:{money:30,rep:1},
   lines:['A man in a hi-vis vest stands at the ticket gate with two crates of drinks. He asks you to scan him through on your ticket, his pass is in the van.','The steward on this gate is on a break.'],
   done:'You call a steward over. The man has no pass, and no delivery is booked.'}},
 {id:'lan',name:'LAN party',venue:['netcafe'],hours:[18,23],days:[4,5],pull:.4,draw:{community:1},props:['banner'],
  host:{name:'Ravi Iqbal',role:'Organiser',look:'p:#a96844,#211f2e,#8b80e0',lines:['Bracket starts at eight. Bring your own headset.','Use the wired ports if you can. The Wi-Fi’s been odd tonight.']},
  sec:{name:'Tournament USB',look:'box',cards:['Removable device','Malicious update','Trojan'],reward:{money:20,rep:1},
   lines:['A box of USB sticks by the door: “Free tournament patch! Plug in before you play.”','Nobody running the event knows where they came from.'],
   done:'The organiser bins the box and posts the patch link on the official page instead.'}},
 {id:'techhelp',name:'Tech help morning',venue:['library','community'],hours:[10,13],days:[1,5],pull:.35,draw:{community:1},props:['table','banner'],
  host:{name:'Mo Haddad',role:'Librarian',look:'p:#83462f,#211f2e,#5b9c5b',lines:['Phones, passwords, printers. One at a time, please.','We’re showing people how to turn on two-step sign-in.']},
  sec:{name:'Password questions',look:'pc',cards:['Hardening: default password changes','Default credentials','AAA: authentication of people'],reward:{money:15,rep:2},
   lines:['A woman bought a camera doorbell. It still uses the password printed on the box, and the app wants it online.','She asks what she should do first.'],
   done:'She changes the password before the doorbell goes online, and writes the new one down somewhere safe at home.'}},
 {id:'run',name:'Charity fun run',venue:['park'],hours:[9,12],days:[5,6],pull:.6,draw:{exercise:1,community:.6},props:['banner','stall'],
  // course: the road lane round the park's block is roped off and closed to traffic for the race
  course:'block',race:[.5,-.5],runners:12,
  host:{name:'Coach Ade',role:'Run leader',look:'p:#5e3424,#211f2e,#55c8be',lines:['Laps of the block on the closed lane, no stopwatch. Walkers welcome.','Sponsor forms at the table. Scan the poster to donate.']},
  sec:{name:'Donation poster',look:'board',cards:['Image-based','Brand impersonation','Typosquatting'],reward:{money:20,rep:1},
   lines:['The QR code on the donation poster has a sticker over it. Your phone opens a page called “charlty-run-donate”.','The real charity’s name has an i, not an l.'],
   done:'You peel the sticker off and tell Coach Ade. They put a staffed tin out instead.'}},
 {id:'jobs',name:'Jobs fair',venue:['community','school'],hours:[11,15],days:[2],pull:.4,draw:{community:1},props:['stall','stall','banner'],
  host:{name:'Hana Lund',role:'Careers adviser',look:'p:#e0a274,#7d442e,#c771c8',lines:['Twelve employers today, three of them hiring this week.','Bring a CV, but don’t hand anyone your bank details.']},
  sec:{name:'Too-good offer',look:'clipboard',cards:['Business email compromise','Impersonation','Pretexting','Financial gain'],reward:{money:20,rep:1},
   lines:['A stall with no logo offers “work from home, $400 a day”. They want a photo of your passport and your bank login “for payroll”.','A student is filling in the form.'],
   done:'The student keeps their passport in their pocket. The organiser asks the stall to leave.'}},
 {id:'cleanup',name:'Park clean-up',venue:['park'],hours:[10,13],days:[6,0,3],pull:.35,draw:{community:1,exercise:.6},props:['banner','box'],
  host:{name:'Lou Tran',role:'Friends of the Park',look:'p:#c98a5c,#993f2b,#5b9c5b',lines:['Gloves and bags at the bench. Two hours, then tea.','We found a laptop in the hedge last month. Turned it in to the police.']}},
 {id:'concert',name:'Open-air concert',venue:['park'],hours:[18,21],days:[5,6,2],pull:.65,draw:{community:1},props:['speaker','speaker','banner'],
  host:{name:'DJ Tallow',role:'Musician',look:'p:#211f2e,#211f2e,#c771c8',lines:['Bring a blanket. We start when the sun goes.','Tips in the hat, not on that “tip us” QR on the lamp post. That’s not ours.']}},
 {id:'quiz',name:'Pub quiz night',venue:['cafe'],hours:[19,22],days:[1,3],pull:.35,draw:{community:1,food:.5},props:['banner'],
  host:{name:'Quizmaster Gus',role:'Quizmaster',look:'p:#f1c29b,#d9b45a,#db5b48',lines:['Round three is computers. You look like you’d know.','No phones out, and no googling.']},
  sec:{name:'Round three',look:'tv',cards:['Confidentiality','Integrity','Availability','Non-repudiation','Hashing'],reward:{money:10,rep:1},
   lines:['“Round three! Name the property this describes.”','The whole café turns to look at your table.'],
   done:'Your table wins round three. The barista gives you a free coffee voucher.'}},
 {id:'fitness',name:'Free gym taster',venue:['gym'],hours:[7,10],days:[0,2,4],pull:.4,draw:{exercise:1},props:['banner'],
  host:{name:'Trainer Bo',role:'Trainer',look:'p:#a96844,#211f2e,#7b3f52',lines:['First session’s free. Lockers by the door.','Don’t leave your phone on the bench. People film everything in here.']}},
 {id:'swim',name:'River swim',venue:['river'],hours:[13,17],days:[5,6,2],pull:.55,draw:{exercise:1,community:.7},props:['banner','stall','table'],
  // warm: only on when it is at least this warm (°C) at the start, and never in winter
  warm:20,race:[1,-1.5],swim:{swimmers:10},
  host:{name:'Marta Quill',role:'Race marshal',look:'p:#c98a5c,#211f2e,#ff9184',lines:['Down to the orange buoy and back. Stay out of the rowing lane.','Hats on, chips on ankles. Results go up on the board after.']},
  sec:{name:'Results laptop',look:'pc',cards:['Classification: sensitive','Data state: in use','Obfuscation: data masking','Least privilege'],reward:{money:20,rep:1},
   lines:['The timing laptop sits open on the table, nobody at it. The screen shows every entrant’s phone number, birthday and emergency contact.','Spectators keep stopping to read it.'],
   done:'The marshal locks the laptop and switches the board to show names and times only.'}},
 {id:'block',name:'Block party',venue:['flats'],hours:[15,20],days:[5,6],pull:.5,draw:{community:1,food:.7},props:['table','banner','speaker'],
  host:{name:'Wren Price',role:'Residents’ committee',look:'p:#e0a274,#211f2e,#9860ae',lines:['Food’s on the ground floor, music upstairs.','Someone’s been trying door handles on floor two. Lock up if you leave.']},
  sec:{name:'Propped door',look:'reader',cards:['Access badge','Physical security','Security guard'],reward:{money:10,rep:1},
   lines:['The front door has been propped open with a fire extinguisher so guests can come and go.','Anyone can walk in from the street.'],
   done:'You put the extinguisher back and leave a resident by the door to buzz people in.'}}
]
