// Lantern City TV (kind 'program'): what is on every screen in town. Shows and
// public-service ads with a security point. The schedule is policy: one
// program per `slot` game minutes, in this order, the same on every set.
// A program with a `card` asks it the first time you sit down and watch
// (a field note, +1 rep), like inspecting a physical control.
export const slot=20
export const programs=[
 {id:'cu-giftcards',show:'Cyber Unit: Lantern City',kind:'show',title:'Episode 4, “The Gift Card Boss”',card:'Business email compromise',
  lines:['A bookkeeper gets an email from “the CEO”: buy gift cards for a client, read the codes back, keep it quiet.','Detective Alvarez traces the sender to a lookalike domain registered the night before. The real CEO was on a plane.']},
 {id:'ad-bank-code',show:'Copperline Credit Union',kind:'ad',title:'“We will never ask for your code.”',card:'Vishing',
  lines:['A teller smiles at the camera: “If someone calls from the bank and asks for the code we just texted you, hang up.”','“Call the number on the back of your card. That one is really us.”']},
 {id:'bn-water',show:'Breach Night',kind:'show',title:'“The Pump Station”',card:'ICS/SCADA',
  lines:['A documentary about a small town whose water plant left a remote-access tool open to the internet.','The operator saw the mouse move by itself and caught it. The plant now keeps its control network off the internet.']},
 {id:'ad-patch',show:'Lantern Public Library',kind:'ad',title:'“Update tonight.”',card:'Patching',
  lines:['An animated laptop yawns. “Restart to install updates?” “Later.” A burglar climbs in through the gap.','“Patches close holes that attackers already know about. Restart tonight.”']},
 {id:'cu-wrongnumber',show:'Cyber Unit: Lantern City',kind:'show',title:'Episode 7, “Wrong Number”',card:'Smishing',
  lines:['Half the city gets a text: a parcel is held, pay $1.99 at the link.','The link is a copy of the courier’s site. The squad finds the sender renting phones at a market stall.']},
 {id:'ad-backup',show:'Saltbox Depot Storage',kind:'ad',title:'“Three copies, two kinds of storage, one far away.”',card:'Backups: onsite/offsite',
  lines:['A family loses every photo when a laptop is stolen. The next family loses nothing: their backup lives across town.','“Keep one copy offsite. A fire or ransomware at home can’t reach it.”']},
 {id:'cu-usb',show:'Cyber Unit: Lantern City',kind:'show',title:'Episode 9, “Finders Keepers”',card:'Removable device',
  lines:['USB sticks labelled SALARIES turn up in a company parking lot.','One curious clerk plugs one in. The squad follows the beacon home to a burner laptop in a cafe.']},
 {id:'ad-passwords',show:'Lantern Security',kind:'ad',title:'“One password, everywhere? Not any more.”',card:'Password managers',
  lines:['A ring of identical keys opens every door in a house, then every door on the street.','“A password manager makes a different one for every site and remembers them for you.”']},
 {id:'bn-update',show:'Breach Night',kind:'show',title:'“The Update That Wasn’t”',card:'Malicious update',
  lines:['A software vendor’s build server is quietly changed. Its next update ships with a back door to thousands of customers.','Signed, trusted and installed automatically. The episode follows the analyst who noticed one odd outbound connection.']},
 {id:'ad-lookalike',show:'Ridge Motors',kind:'ad',title:'“Check the address before you pay.”',card:'Typosquatting',
  lines:['“ridgemotors.com is us. ridge-m0tors.com is not.”','“Type our address yourself or use your bookmark. We’ll never send a payment link by text.”']},
 {id:'cu-cafe',show:'Cyber Unit: Lantern City',kind:'show',title:'Episode 11, “Free Wi-Fi”',card:'Unsecure networks: wireless',
  lines:['Customers in a busy cafe join “Free_Cafe_WiFi”. It isn’t the cafe’s.','A man two tables over runs the access point from his bag and reads every unencrypted login.']},
 {id:'ad-lights',show:'Lantern City Council',kind:'ad',title:'“Light it up.”',card:'Lighting',
  lines:['Before and after shots of a dark parking lot and the same lot with new lights.','“Good lighting deters thieves and gives cameras a picture worth having.”']},
 {id:'bn-ransom',show:'Breach Night',kind:'show',title:'“Friday, 4:55 p.m.”',card:'Ransomware',
  lines:['A clinic’s screens fill with a ransom note just before the weekend.','They restore from backups by Monday. The episode is about the backups they almost didn’t test.']}
]
