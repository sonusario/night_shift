// Threat data for the night queue. Each alert names the Security+ concept the
// player tags it with (a card concept in content.json, resolved at load) and
// offers three responses: one right, one weak, one harmful.
//
// kind   groups alerts for controls (a control slows every alert of its kinds)
// lines  evidence shown at once; hidden lines are revealed by console tools
// fix    [response, outcome] for the right call; weak and bad are the others

export const clients=[
 {name:'Harbor Street Clinic',short:'Harbor',host:'Rosa Delgado'},
 {name:'Copperline Credit Union',short:'Copperline',host:'Femi Adeyemi'},
 {name:'Brightwater Municipal Water',short:'Brightwater',host:'Hank Sorensen'},
 {name:'Paperkite',short:'Paperkite',host:'Mei Tanaka'},
 {name:'Ridgeway County Records',short:'Ridgeway',host:'Gloria Banks'}
]

export const tools={logs:'Pull logs',trace:'Trace source',hash:'Check hash'}

export const alerts={
 // Glasshouse: organized crime, ransomware against the clinic.
 typo:{kind:'phish',tag:'Typosquatting',title:'Lookalike domain registered',
  lines:['New domain seen in DNS: harborstreetcllnic.com','Registered 6 hours ago, MX record set'],
  hidden:{trace:'Registrar account also holds harbor-billing-portal.net',logs:'Two staff mailboxes received links to the new domain'},
  fix:['Block the domain and warn staff','Mail to the lookalike is blocked and staff know what to look for.'],
  weak:['Note it for the weekly report','The domain stays live and the first phishing wave lands tomorrow.'],
  bad:['Reply to the registrar asking who owns it','You tip off the attacker and they move to a new domain.']},
 phish:{kind:'phish',tag:'Phishing',title:'Invoice email with a login link',
  lines:['From: billing@harborstreetcllnic.com','Subject: Overdue imaging invoice — sign in to view','14 recipients, 2 clicked'],
  hidden:{logs:'One of the clickers entered a password on the linked page',trace:'Link resolves to a host rented yesterday'},
  fix:['Pull the email, reset the two clicked accounts','The message is gone from every inbox and the stolen password is useless.'],
  weak:['Send a staff reminder about phishing','Good habit, but the password already entered still works.'],
  bad:['Mark the sender as safe so the invoice arrives','You have just let the phishing campaign through the filter.']},
 spray:{kind:'cred',tag:'Password: spraying',title:'Many accounts, one password each',
  lines:['Failed sign-ins: 212 accounts × 1 attempt','Same source ASN, 90 seconds apart'],
  hidden:{logs:'Every attempt used Winter2026!',trace:'Source is a residential proxy network'},
  fix:['Block the source range and force resets on weak passwords','The spray stops and the accounts it was guessing are out of reach.'],
  weak:['Lock the 212 accounts','The attacker stops, but so does the clinic’s morning shift.'],
  bad:['Ignore it, nobody got in','Two hours later one guess works.']},
 trojan:{kind:'malware',tag:'Trojan',title:'Unsigned “viewer” installed',
  lines:['IMG-04: DICOMViewerSetup.exe executed by rosa.d','Process opened a connection to 185.22.x.x:443'],
  hidden:{hash:'Hash matches a known loader family in the threat feed',logs:'Installed from an email attachment, not the vendor site'},
  fix:['Isolate IMG-04 and collect the file','The loader is cut off before it can pull its payload.'],
  weak:['Uninstall the program remotely','The installer is gone, but the scheduled task it created is not.'],
  bad:['Add it to the allow list so imaging keeps working','The loader now runs everywhere the allow list applies.']},
 lateral:{kind:'malware',tag:'Network: credential replay',title:'Admin hash reused across hosts',
  lines:['svc-backup logged on to 9 hosts in 4 minutes','No password entered: NTLM hash only'],
  hidden:{logs:'First logon came from IMG-04',trace:'Logon type 3 from a workstation, not the backup server'},
  fix:['Disable svc-backup and rotate its credential','The stolen hash stops working and the spread halts.'],
  weak:['Reboot the 9 hosts','The hash still works after a reboot.'],
  bad:['Give svc-backup domain admin so backups keep running','You have handed the attacker the whole domain.']},
 ransom:{kind:'ransom',tag:'Ransomware',title:'Mass file renames on the EHR share',
  lines:['\\\\ehr-01\\records: 4,812 files renamed *.glass in 2 min','README_RESTORE.txt created in every folder'],
  hidden:{logs:'Writes come from svc-backup on FS-02',hash:'Encryptor matches Glasshouse samples'},
  fix:['Isolate FS-02 and cut the share, restore from offline backup','Encryption stops at one share and the clinic restores by morning.'],
  weak:['Shut down the EHR server','You stop the damage and lose the evidence in memory.'],
  bad:['Contact the attackers to negotiate','Paying funds the next attack and does not guarantee a key.']},

 // Dale Pruitt: insider at the credit union.
 hours:{kind:'insider',tag:'Indicator: out-of-cycle logging',title:'Teller account active after hours',
  lines:['d.pruitt signed in from the branch VPN at 02:40','No shift scheduled'],
  hidden:{logs:'Opened 31 member records he has never touched',trace:'VPN client on a personal laptop'},
  fix:['Flag for review and require manager sign-off on access','His access is watched and HR has a record.'],
  weak:['Email him asking why he is online','You warn the insider.'],
  bad:['Ignore it, he is a trusted employee','Trust is not a control.']},
 perms:{kind:'insider',tag:'Application: privilege escalation',title:'Teller added to Loan Officers group',
  lines:['d.pruitt added to LoanOfficers by d.pruitt','Change made through the old HR portal'],
  hidden:{logs:'Portal has a known flaw that skips approval',trace:'No change ticket exists'},
  fix:['Revert the group change and patch the HR portal','The extra rights are gone and the hole is closed.'],
  weak:['Revert the group change','He can do it again tomorrow.'],
  bad:['Approve it after the fact','You have legitimized an escalation.']},
 exfil:{kind:'data',tag:'Data loss prevention (DLP)',title:'Member list leaving by personal email',
  lines:['DLP: 4,100 account numbers in an outbound attachment','To: a free webmail address'],
  hidden:{logs:'Sender is d.pruitt',trace:'Recipient matches a known fraud ring mule'},
  fix:['Block the send, preserve the message, call HR and legal','The data never leaves and the evidence is intact.'],
  weak:['Delete the message from the outbox','The data is safe but the evidence is gone.'],
  bad:['Let it through, DLP has false positives','4,100 members now need new cards.']},
 vish:{kind:'social',tag:'Vishing',title:'Caller asking to reset an MFA device',
  lines:['Help desk call: “I am the CFO, lost my phone, need MFA reset now”','Caller ID matches the CFO’s mobile'],
  hidden:{trace:'Caller ID was spoofed through a VoIP provider',logs:'CFO badge was used in the office 10 minutes ago'},
  fix:['Refuse and call back on the number in the directory','The real CFO is at their desk and never called.'],
  weak:['Ask the caller a security question','The answer is on their public social profile.'],
  bad:['Reset the device to keep the CFO happy','The attacker now owns the CFO’s second factor.']},

 // Open Valve: hacktivists against the water utility.
 deface:{kind:'web',tag:'Web-based: SQL injection',title:'Odd input on the bill-pay form',
  lines:['WAF log: account=1\' OR \'1\'=\'1 on /billpay','Response size jumped from 2 KB to 480 KB'],
  hidden:{logs:'Query returned every customer row',trace:'Source posted the same request to a public forum'},
  fix:['Take the form offline and switch to parameterized queries','The hole is closed before the dump spreads.'],
  weak:['Block the source IP','A thousand forum readers try the same thing.'],
  bad:['Increase the page timeout so it loads','You made the dump faster.']},
 ddos:{kind:'ddos',tag:'Network: DDoS amplified',title:'Traffic flood on the payment site',
  lines:['Inbound 38 Gbps of UDP/53 responses','Requests never sent from our side'],
  hidden:{trace:'Thousands of open DNS resolvers are replying',logs:'Spike started when Open Valve posted their message'},
  fix:['Turn on upstream scrubbing and drop unsolicited DNS','Customers can pay again within minutes.'],
  weak:['Add more web servers','The pipe is full before traffic reaches them.'],
  bad:['Open more ports to spread the load','More doors, same flood.']},
 dns:{kind:'web',tag:'Network: DNS attacks',title:'Utility domain now points elsewhere',
  lines:['brightwater.gov A record changed to 45.9.x.x','Registrar notice: nameservers updated'],
  hidden:{logs:'Registrar account signed in without MFA',trace:'New host serves a copy of the outage map'},
  fix:['Lock the registrar account and restore the records','Residents see the real outage map again.'],
  weak:['Post on social media that the site is fake','Helpful, but the redirect stays live.'],
  bad:['Wait for the TTL to expire','The TTL is 48 hours.']},

 // zer0cool_17: unskilled attacker at the startup.
 scan:{kind:'cred',tag:'Open service ports',title:'Scan hits an exposed admin port',
  lines:['Inbound TCP 3389 to dev-box-7 from 12 countries','Security group allows 0.0.0.0/0'],
  hidden:{logs:'Port opened by an engineer for “quick testing” last month',trace:'Scanner banner: a free script kit'},
  fix:['Close the port and require the VPN','The kit moves on to an easier target.'],
  weak:['Change the RDP port to 3390','Scanners check every port.'],
  bad:['Leave it, the password is strong','The kit tries a password list next.']},
 defpw:{kind:'cred',tag:'Default credentials',title:'Login to a new camera with admin/admin',
  lines:['Lobby camera CAM-2: successful login admin/admin','Device added to the network yesterday'],
  hidden:{logs:'Viewer stream opened from an unknown IP',trace:'Same IP as the RDP scans'},
  fix:['Change the password and move cameras to their own VLAN','The camera is no longer a way in.'],
  weak:['Unplug the camera','Fixes it, and the lobby has no camera.'],
  bad:['Post the stream link in chat so the team can watch','The attacker sees your reaction.']},
 update:{kind:'supply',tag:'Malicious update',title:'Build plugin update phones home',
  lines:['CI runner fetched lint-helper 4.2.1','New outbound call to a paste site during builds'],
  hidden:{hash:'4.2.1 is not signed by the usual maintainer',logs:'Builds since the update contain an extra script'},
  fix:['Pin the previous version and rotate CI secrets','Builds are clean and the leaked keys are dead.'],
  weak:['Disable outbound traffic for one build','The secrets already left.'],
  bad:['Upgrade to the latest version to be safe','The latest version is also theirs.']},

 // Tidewater: nation-state against the water plant.
 usb:{kind:'malware',tag:'Removable device',title:'USB stick plugged into the HMI',
  lines:['HMI-1: new USB mass storage device','Autorun attempted: setup.lnk'],
  hidden:{hash:'Shortcut launches a payload not seen in any feed',logs:'Operator found the stick in the parking lot'},
  fix:['Pull the stick, image the HMI, block USB by policy','The OT network stays sealed.'],
  weak:['Run an antivirus scan','The payload is new, signatures miss it.'],
  bad:['Copy the files off so the operator can see them','You moved the payload to a second machine.']},
 vendor:{kind:'supply',tag:'Supply chain: vendors',title:'Vendor remote session outside the window',
  lines:['Remote session from PumpCo support at 03:10','Maintenance window is Sundays only'],
  hidden:{logs:'Session uploaded a new PLC configuration',trace:'Vendor confirms no technician was working'},
  fix:['End the session, disable the vendor account, verify the PLC config','The pumps keep their real settings.'],
  weak:['Ask the vendor to explain on Monday','The PLC runs the new config all weekend.'],
  bad:['Extend the maintenance window to cover it','You have authorized the intrusion.']},
 plc:{kind:'ot',tag:'Indicator: resource consumption',title:'PLC cycle time doubled',
  lines:['PLC-3 scan time 40 ms → 85 ms','Chlorine dosing set point changed'],
  hidden:{logs:'Set point change came from the vendor account',trace:'HMI shows the old value, PLC holds the new one'},
  fix:['Switch dosing to manual and restore the known-good config','Operators hold the water safe while you clean up.'],
  weak:['Restart the PLC','The bad config loads again on boot.'],
  bad:['Trust the HMI, it says all is well','The HMI is being lied to.']},

 // Ridgeway: misconfiguration and legacy systems.
 share:{kind:'vuln',tag:'Misconfiguration',title:'Court records share open to Everyone',
  lines:['\\\\rec-02\\sealed: Everyone has Read','Change made during last week’s migration'],
  hidden:{logs:'Accessed by 3 accounts outside the clerk’s office',trace:'One account belongs to a contractor'},
  fix:['Restore least-privilege permissions and review who opened files','Sealed records are sealed again and you know who looked.'],
  weak:['Hide the share from browsing','Hidden is not protected.'],
  bad:['Leave it until the migration is finished','Sealed means sealed now.']},
 eol:{kind:'vuln',tag:'Hardware: end-of-life',title:'Exploit published for the kiosk OS',
  lines:['Public kiosk runs an OS out of support since 2023','Exploit released today, no patch coming'],
  hidden:{logs:'Kiosk is on the same VLAN as the records server',trace:'Exploit is already in scanning kits'},
  fix:['Move the kiosk to an isolated VLAN and plan replacement','The kiosk can still serve the public but cannot reach records.'],
  weak:['Wait for a patch','No patch is coming.'],
  bad:['Turn off the kiosk firewall to make it faster','Now it is exposed and slow.']},
 logs:{kind:'insider',tag:'Indicator: missing logs',title:'Audit log gap on the election server',
  lines:['ELEC-01: no security events 01:12–01:47','Service restarted twice in that window'],
  hidden:{logs:'Admin account used: temp-it',trace:'temp-it was created last week without a ticket'},
  fix:['Disable temp-it, preserve the server image, open an incident','You keep the evidence and the account is gone.'],
  weak:['Restart logging and move on','The gap is the evidence.'],
  bad:['Delete the restart events to keep the report clean','You have just destroyed evidence.']}
}

// Noise: real alerts about harmless things. Dismissing correctly is a skill.
export const noise={
 vscan:{tag:'Vulnerability scanners',title:'Port sweep across every client',
  lines:['10.0.9.20 touched 1,100 ports on 40 hosts','Source: Lantern’s own scanner, Tuesday schedule'],
  hidden:{trace:'Scan profile matches the approved weekly job'},
  fix:['Dismiss and tune the rule for the scheduled job','The queue is quieter and the real scans still alert.'],
  weak:['Escalate to Priya','Priya reminds you it is Tuesday.'],
  bad:['Block 10.0.9.20','You blocked your own scanner.']},
 travel:{tag:'Indicator: impossible travel',title:'Login from Lisbon, then Denver',
  lines:['mei.t signed in from Lisbon, 40 minutes later from Denver','Both sessions used MFA'],
  hidden:{trace:'Lisbon IP belongs to the company VPN exit node'},
  fix:['Dismiss: it is the VPN exit, add it to known locations','Mei keeps working and the rule learns.'],
  weak:['Force a password reset','Mei is locked out mid-deploy for nothing.'],
  bad:['Disable the account','The CTO cannot ship the fix.']},
 lockout:{tag:'Indicator: account lockout',title:'Nurse locked out three times',
  lines:['j.ortiz locked out 3 times, 06:00–06:20','Same workstation in the ward'],
  hidden:{logs:'Password changed yesterday, old password still saved in the ward PC'},
  fix:['Unlock and clear the saved password','The nurse can chart again.'],
  weak:['Escalate as a brute-force attempt','Three tries from one PC is not a brute force.'],
  bad:['Disable the account until Monday','Patients wait for their meds.']},
 cpu:{tag:'Indicator: resource consumption',title:'CPU at 100% on the backup server',
  lines:['BK-01 CPU 100% for 40 minutes','Nightly full backup window 01:00–03:00'],
  hidden:{logs:'Process is the backup agent, compressing'},
  fix:['Dismiss: expected during the backup window','The backup finishes on time.'],
  weak:['Restart the backup service','Tonight’s backup starts over.'],
  bad:['Kill the process','No backup tonight.']},
 blocked:{tag:'Indicator: blocked content',title:'Web filter blocked 300 requests',
  lines:['Paperkite office: 300 blocks to ads.tracker-cdn.net','All from browsers, all blocked'],
  hidden:{trace:'Domain is an ad network on the block list'},
  fix:['Dismiss: the filter did its job','Nothing reached the network.'],
  weak:['Unblock it to stop the noise','Now the ads load, and so might their malware.'],
  bad:['Wipe every laptop in the office','A day of work lost to ads.']}
}

// Campaigns: one per actor type, a chain of five stages ending in impact.
export const campaigns=[
 {actor:'Glasshouse',type:'Organized crime',client:0,stages:['typo','phish','trojan','lateral','ransom']},
 {actor:'zer0cool_17',type:'Unskilled attacker',client:3,stages:['scan','defpw','scan','update','update']},
 {actor:'Dale Pruitt',type:'Insider threat',client:1,stages:['hours','vish','perms','hours','exfil']},
 {actor:'Open Valve',type:'Hacktivist',client:2,stages:['deface','dns','deface','ddos','ddos']},
 {actor:'Ridgeway drift',type:'Misconfiguration',client:4,stages:['share','eol','logs','share','eol']},
 {actor:'Tidewater',type:'Nation-state',client:2,stages:['vendor','usb','vendor','plc','plc']}
]
export const stageNames=['Recon','Access','Foothold','Spread','Impact']

// Controls the player deploys between shifts. Each is gated by its card.
export const controls=[
 {id:'siem',tag:'Security information and event management (SIEM)',name:'SIEM correlation',cost:6,effect:'Shows one hidden evidence line on every alert.'},
 {id:'mfa',tag:'Security keys',name:'Phishing-resistant MFA',cost:8,kinds:['cred','social'],effect:'Credential and social attacks advance 40% slower.'},
 {id:'dmarc',tag:'Email security: Domain-based Message Authentication Reporting and Conformance (DMARC)',name:'DMARC enforcement',cost:6,kinds:['phish'],effect:'Phishing advances 40% slower.'},
 {id:'edr',tag:'Endpoint detection and response (EDR)/extended detection and response (XDR)',name:'EDR on endpoints',cost:10,kinds:['malware','ransom'],effect:'Malware advances 40% slower and hash checks cost no focus.'},
 {id:'uba',tag:'User behavior analytics',name:'User behavior analytics',cost:8,kinds:['insider','data'],effect:'Insider activity advances 40% slower.'},
 {id:'waf',tag:'Firewall types: web application firewall (WAF)',name:'Web application firewall',cost:8,kinds:['web'],effect:'Web attacks advance 40% slower.'},
 {id:'scrub',tag:'Network appliances: load balancer',name:'Load balancing and scrubbing',cost:6,kinds:['ddos'],effect:'Floods advance 40% slower.'},
 {id:'patch',tag:'Patching',name:'Patch management',cost:6,kinds:['vuln','supply'],effect:'Vulnerabilities and bad updates advance 40% slower.'},
 {id:'seg',tag:'Segmentation',name:'Network segmentation',cost:10,kinds:['ot','malware'],effect:'Impact damage at every client is halved.'},
 {id:'backup',tag:'Backups: onsite/offsite',name:'Offline backups',cost:8,kinds:['ransom'],effect:'Ransomware damage drops by 60%.'}
]
