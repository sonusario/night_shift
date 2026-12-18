// Briefing and dawn debrief in syllabus order. Keep the generated steps intact.
const calls={
 S01:["Your badge photo came out green. So did mine. Walt’s waiting by the reader. First, let’s get you a login of your own.","That green badge opened the right door. Tomorrow we check which doors it shouldn’t open."],
 S02:["Walt’s put blue tape on every safeguard in the lobby. Tell me what each one does. Then find the spot he missed.","We could buy another camera. Walt moved a plant and got the whole doorway back."],
 S03:["A teller found a silver drive in bay four. She brought it in sealed. I’d like to thank her before anyone asks what’s on it.","Femi called. That teller is teaching the next intake what to do with a found drive."],
 S04:["We carry more client files in one laptop than fit in this building. Imagine leaving yours on the last bus.","Walt found my old password book. Blank, luckily. He’s using it for the boiler readings."],
 S05:["That benefits email was ours. I clicked too. Let’s make it easier for Copperline staff to spot the next one.","The first report came in before the second wave went out. That’s the number I’m sending upstairs."],
 S06:["Five clients on one line. Ask each what they’d hate to lose. Then find out who’s allowed to decide for them.","Our first joint call ended in an argument about who gets priority. Good. We can settle that before a real outage."],
 S07:["This server is old enough to vote. I have six hundred deeds waiting and one Sunday to replace it.","Gloria printed the rollback plan. When the network went down for the swap, everyone borrowed her copy."],
 S08:["We hired across six time zones. I can’t keep pretending everybody on the tunnel is sitting beside me.","Mei just revoked one session without sending the entire studio home. She sounds relieved."],
 S09:["Payroll froze and a pump screen blinked. Those two things ought to have very little to say to each other.","Hank put the new boundary diagram above the kettle. Both crews have marked it up already."],
 S10:["Out at East Lift we’ve got a mile of fence, a dark gate and a fire exit. Walk the perimeter with me.","Walt tested the exit from the inside. He said to tell you that part matters most."],
 S11:["A loan officer wants her work mail on her own phone. She’s also got the only photos of her kid’s first steps.","Femi handed out a plain-language guide. People finally know what the bank can erase."],
 S12:["Our release jobs build a whole city before lunch and tear it down by dinner. One bad template gets copied everywhere.","Mei’s release crew caught the error in a preview build. Nobody had to wake the on-call engineer."],
 S13:["We counted every desktop twice. Somehow the pump beside bed seven is still missing from your list.","Rosa sent a picture of the missing pump. It moves between wards. Now its record travels with it."],
 S14:["Six machines, six different ideas of a safe default. Give the night crew one reliable starting point.","The morning scan found drift on a spare. Spares count too."],
 S15:["I’ve got one failed login per artist. Individually boring. Together they line up like a sheet of music.","Mei says the attempts stopped. Keep that pattern in the handover, in case the tempo changes."],
 S16:["The imaging vendor called to schedule Tuesday’s repair. Their little support light has been on since Friday.","The vendor confirms nobody was booked for Friday. Keep Harbor on the board."],
 S17:["It’s three in the morning. Our scanner room is locked, but the machine is talking. What woke it up?","Two clocks were four minutes apart. Once we lined them up, the vendor session came first."],
 S18:["First appointments in twenty minutes. If the chart system goes dark I need runners, paper and a reason.","Rosa kept triage open. Write down exactly which boundary let her do that."],
 S19:["Same little burst every minute. Then a long one. Can you tell me whether patient files went with it?","We can show the transfer. Be careful about promising what was inside it."],
 S20:["There’s a note on every screen. They say they’ll publish the records even if we bring the systems back.","Counsel has the timeline. Rosa is calling patients herself, one family at a time."],
 S21:["Someone brought a screwdriver to the scanner room. I sent them for coffee. What do we need to keep first?","Every hand that touched the evidence is in the ledger. Even the courier signed."],
 S22:["We’ve got a spare site and a waiting room full of people. How stale will the charts be when we switch?","The first restored scan came through. Rosa checked the patient name before she cheered."],
 S23:["I want the new nurse to be able to raise this alarm on her first day. Where did we make it hard?","Harbor rewrote the vendor check-in. There’s a place for the person who ends the session now."],
 S24:["Dale’s account approved a transfer here and opened a file overseas minutes later. Start with the records, please.","Keep the original logs. An account name alone won’t tell us who was at the keys."],
 S25:["The examiner has my policy binder. Now she wants to see what actually happened on Tuesday.","Femi found the missing approval in a paper file. He’s linking those records from now on."],
 S26:["Our European publisher wants assurance before launch. They asked for a report covering the whole season.","Mei has a shorter list of promises and evidence for every one."],
 S27:["Copperline turned the questionnaire around on us. Get the incident terms and find out who can inspect our work.","We signed the same terms we ask of others. I’ve put the review date on my calendar."],
 S28:["Three hundred red findings before breakfast. Which ones can hurt a client today, and how will we know they’re fixed?","The second scan caught a machine the patch job skipped. Leave that ticket open."],
 S29:["Jules is here for the exercise. The rehearsal system and the live voter rolls look alike. Put the limits in writing.","Gloria called time on the dot. Jules says that was the cleanest stop she’s seen."],
 S30:["Marcus has money for one safeguard. Give him a yearly loss estimate he can check with a pencil.","Marcus signed for the risk we’re carrying. There’s a date beside his name."],
 S31:["Remember Dale’s account? HR has a decision. I need the records preserved and every borrowed privilege accounted for.","The review found a second administrator token. We’ve added token returns to every departure."],
 S32:["Three departments each say they own this file. All three say somebody else should decide when to destroy it.","Gloria got one signature on the retention schedule. It took all afternoon."],
 S33:["The branch screens say our certificate expired. Somebody wants to turn back the settings just until lunch.","Renewal is on two calendars now. Femi asked for an alarm that rings before opening time."],
 S34:["The update had a good signature. Half an hour later the control room started calling out to a stranger.","The vendor’s build history has a gap. Tidewater may have been inside before the package was signed."],
 S35:["No strange programs. Just maintenance tools running when my crew was at supper. One log’s gone quiet.","The missing minutes line up with a service login. Save the copy from the other end."],
 S36:["The ratepayers’ site is down. Every phone is ringing. Keep one pair of eyes on the pumps for me.","While the phones rang, someone tried the east gate. Hank’s sending the access record."],
 S37:["My badge got into East Lift at midnight. I was home, badge and all. There’s fresh wire under the fence.","Walt matched the gate time to the cabinet sensor. Two independent witnesses, neither one a person."],
 S38:["I can run these pumps by hand. I need clean power and a crew that knows when to take over.","Pressure held until dawn. The relief crew has a paper copy of every setting."],
 S39:["The next town uses the same supplier. Tell them what to look for without sending them our whole plant layout.","The next town found the same signal. They caught it before the update went live."],
 S40:["The board wants a neat ending to Tidewater. Give them the decisions we made, what they cost and what’s still exposed.","The board stayed for the entire exercise. Your exam seat is booked. I’ll keep the coffee warm."]
}
const reviews=[
 'Badge, evidence, controls. Walk me through the first six nights while the details are fresh.',
 'Show me where the boundaries are, from a phone in a pocket to the fence at East Lift.',
 'Let’s reconstruct the Harbor incident. Start with the first doubtful signal and take me through recovery.',
 'The audit team is gone. Let’s see which decisions you can still defend without the binders.'
]
const voices={
 priya:['Bring your notebook. I saved three questions from handover.','The kettle clicks off at exactly the same pitch as a new alert. I ought to replace it.'],
 walt:[null,'I change a lamp, I write the date inside the shade. Next person up the ladder deserves a clue.'],
 rosa:['I’ve got a few minutes before rounds. Help me explain these to the new nurses.','Hear that squeak? The chart cart has a bad wheel. I know which ward it’s on by ear.'],
 femi:['Could you check three things before I open the counters? I want the tellers to hear the same answer.','I keep the first passbook we ever issued in the window. People still ask for paper.'],
 hank:['Got a minute? The relief crew left questions on the whiteboard.','You can feel a healthy pump through your boots. Come back when the motors start.'],
 mei:['Our build is still running. Quick design review while we wait?','I keep a spare keyboard for visitors. The space bar sticks if you look at it funny.'],
 gloria:['Three slips in my in-tray, all marked urgent. Let’s file them properly.','I can find a deed from 1912 faster than last week’s lunch receipt.'],
 proctor:[null,'Leave your bag in a locker. I’ll call you when your seat is ready.']
}
export const intro=['At eight the city starts to hum. Pumps under the river. Scanners at the clinic. A bank shutter rattling up.','Your phone lights up. “Priya here. First day? Come to Lantern before the night shift. Tap the gold objective and I’ll meet you inside.”']
export const endings={
 trusted:'Five voices on the morning call. Rosa wants you to teach the next class. Hank wants you on the radio. Priya slides you the lead headset and takes her coffee outside.',
 kept:'Three clients renew before breakfast. The others want a monthly check-in. You open a fresh ledger and draw the first two dates in ink.',
 thin:'The morning line is quiet. Priya leaves a list of people who stopped calling. You dial the clinic. After six rings, Rosa picks up.'
}
export function storyText(reg){
 const patch=(id,lines)=>{
  const q=reg.get('quest',id)
  reg.add('quest',[{id,steps:q.steps.map(s=>s.do==='talk'?{...s,say:[lines.shift()]}:s)}])
 }
 for(const [id,pair] of Object.entries(calls))patch(id,[...pair])
 reviews.forEach((line,i)=>patch('A'+(i+1),[line]))
 patch('CERT',['Seat seven, by the window. Ninety questions. Take your time and check every exhibit.'])
 patch('END',['You passed. Walt’s downstairs putting your name on the shift board. Go on, pick up the line.'])
 for(const [id,[daily,idle]] of Object.entries(voices)){
  reg.add('npc',[{id,idle:[idle]}])
  if(daily)patch('R-'+id,[daily])
 }
}
