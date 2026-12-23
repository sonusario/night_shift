// What people in Lantern City say to each other, to themselves and to you.
// Used by sim/life.js. Lines alternate between the two people in a chat,
// starting with the one who walked over.
// Tokens: {name} the other person's first name, {place} where they are,
// {show} what is on TV tonight, {season}, {role} the speaker's job.
// `when` keys (all must hold): kinds [zone kinds], rain, dry, night, day,
// morning, evening, outdoor, indoor, camp (a campaign hits a client tonight),
// season, role (regex on the speaker's role), tv (a TV in the room).

export const chats=[
 // weather and the day
 {id:'rain-1',when:{rain:true},lines:['Did you bring an umbrella?','I brought optimism. It is not waterproof.']},
 {id:'rain-2',when:{rain:true},lines:['The bus shelter on the corner leaks right over the timetable.','So that is why nobody knows when the bus comes.']},
 {id:'dry-1',when:{dry:true,outdoor:true,day:true},lines:['Lovely out, {name}.','Too nice to be indoors. Shame about the inbox.']},
 {id:'morning-1',when:{morning:true},lines:['Morning. Coffee yet?','Second one. The first was a warm-up.','Pace yourself.']},
 {id:'evening-1',when:{evening:true},lines:['Long day?','Long enough that my badge photo looks younger than me.']},
 {id:'night-1',when:{night:true},lines:['You are up late.','Night owl. The city is quieter after ten.','Except the pumps under the river.']},
 {id:'winter-1',when:{season:'winter'},lines:['Cold enough for you?','My car door froze shut. I had to climb in through the boot.']},
 {id:'autumn-1',when:{season:'autumn'},lines:['The leaves on Mill Street are all orange now.','And all in the gutter by Thursday.']},
 {id:'spring-1',when:{season:'spring'},lines:['Blossom on every tree by the school.','My hay fever noticed before I did.']},

 // places
 {id:'cafe-1',when:{kinds:['cafe']},lines:['What are you having?','Whatever is fastest.','That is the drip coffee. It is fast and it tastes like it.']},
 {id:'cafe-2',when:{kinds:['cafe']},lines:['They changed the Wi-Fi name again.','Did they change the password too?','No. It is still on the chalkboard.']},
 {id:'net-1',when:{kinds:['netcafe']},lines:['Do you log out when you leave these?','Always. And I never tick “remember me” on a shared machine.']},
 {id:'net-2',when:{kinds:['netcafe']},lines:['This keyboard has a sticky shift key.','At least it is only sticky.']},
 {id:'lib-1',when:{kinds:['library']},lines:['Have you seen the new study carrels?','I have. Someone already left a USB stick in one.','Hand it to the desk. Do not plug it in.']},
 {id:'lib-2',when:{kinds:['library']},lines:['Shh.','I did not say anything.','You were thinking loudly.']},
 {id:'gym-1',when:{kinds:['gym']},lines:['How many sets is that?','I stopped counting at “some”.']},
 {id:'gym-2',when:{kinds:['gym']},lines:['Who leaves a phone on the treadmill?','Same person who leaves the locker open.','Hope it is not you, {name}.']},
 {id:'shop-1',when:{kinds:['grocery']},lines:['They moved the bread again.','It is next to the batteries now. Logically.']},
 {id:'com-1',when:{kinds:['community']},lines:['Going to the scam clinic on Thursday?','My aunt should. She got a call from “the bank” asking for a code.','Nobody real asks for the code.']},
 {id:'com-2',when:{kinds:['community']},lines:['Bake sale tomorrow.','Is it the lemon cake again?','It is always the lemon cake.']},
 {id:'arena-1',when:{kinds:['arena']},lines:['Did you see that pass?','I saw the replay. Same thing, slower.']},
 {id:'arena-2',when:{kinds:['arena']},lines:['Ticket gate scanned me twice.','Then it owes you a second seat.']},
 {id:'school-1',when:{kinds:['school']},lines:['Phishing drill results are up on the board.','Did we beat last term?','Two fewer clicks. Progress.']},
 {id:'police-1',when:{kinds:['police']},lines:['Busy night?','Three stolen bikes and one stolen identity.','The bikes are easier to find.']},
 {id:'ware-1',when:{kinds:['warehouse']},lines:['Forklift two is making that noise again.','Log it. If it is not written down it did not happen.']},
 {id:'office-1',when:{kinds:['office']},lines:['IT says to restart before the update tonight.','I restarted last month.','That is not how it works, {name}.']},
 {id:'office-2',when:{kinds:['office']},lines:['Who booked the meeting room for the entire day?','Someone called “Test”.','Test has a lot of meetings.']},
 {id:'home-1',when:{kinds:['flats','house']},lines:['Did you hear the neighbours last night?','Is that what that was? I thought it was the pipes.']},
 {id:'park-1',when:{outdoor:true},lines:['Are those the same pigeons as yesterday?','They are always the same pigeons.']},
 {id:'bus-1',when:{outdoor:true},lines:['The number four was late again.','It was early yesterday. It averages out.']},

 // security small talk
 {id:'sec-1',lines:['I got an email saying my parcel is held at customs.','Did you order anything?','No.','Then delete it.']},
 {id:'sec-2',lines:['My bank sent a text with a link.','Your bank or someone wearing your bank’s logo?','…I will call the number on my card.']},
 {id:'sec-3',lines:['Do you use the same password everywhere?','Not any more. I use a password manager now.','Me too. I just have to remember one good one.']},
 {id:'sec-4',lines:['Someone held the door for me at work today.','Nice of them.','I did not have my badge. That is the problem.']},
 {id:'sec-5',lines:['My phone wants an update.','Do it tonight.','It wants to do it now. In the middle of my game.']},
 {id:'sec-6',lines:['A man in a hi-vis vest walked straight into our server room.','Did anyone ask who he was?','He had a clipboard. Nobody asks the clipboard.']},
 {id:'sec-7',lines:['My cousin’s shop got ransomware.','Did they have backups?','On a drive plugged into the same machine.','Ah.']},
 {id:'sec-8',lines:['Free Wi-Fi at the station now.','Which one is real? There are two with the same name.','Exactly.']},
 {id:'sec-9',lines:['Somebody found a USB stick in the car park labelled “Salaries”.','And?','IT has it now. In a bag. Like evidence.']},
 {id:'sec-10',lines:['Got a call from “Microsoft” about my computer.','Was it broken?','It is now. I hung up, though.']},
 {id:'sec-11',when:{camp:true},lines:['Our systems have been slow all evening.','Ours too. Someone said the security people are on it.','Lantern? They work nights.']},
 {id:'sec-12',when:{camp:true},lines:['Did you get the “reset your password” email from IT?','IT says they never sent one.','Then I may have a problem.']},

 // telly
 {id:'tv-1',when:{tv:true},lines:['Is this {show}?','The episode where the intern finds the backdoor.','I love that one.']},
 {id:'tv-2',when:{tv:true},lines:['Can someone turn it up?','The remote is under {name}.','No it is not.']},

 // work
 {id:'work-1',when:{role:'barista|cashier|attendant'},lines:['How is the till today?','It froze twice. Turned it off and on.','Classic.']},
 {id:'work-2',when:{role:'nurse|doctor'},lines:['How was the ward?','Every monitor beeped at once. Twice.']},
 {id:'work-3',when:{role:'teller|accountant|clerk'},lines:['Someone tried to change their address and withdraw on the same day.','Did you call them back on the number we have?','Of course. Wasn’t them.']},
 {id:'work-4',when:{role:'loader|forklift|stocker'},lines:['Delivery came early.','Did they sign the log?','They signed it “Delivery”.']},
 {id:'work-5',when:{role:'student'},lines:['Did you finish the homework?','The dog ate my laptop.','Did you have a backup?','The dog ate that too.']},
 {id:'work-6',when:{role:'retired'},lines:['Back in my day we wrote passwords on the monitor.','Some people still do, {name}.']},

 // small things
 {id:'small-1',lines:['Did you see the game last night?','Only the last ten minutes. The best part, apparently.']},
 {id:'small-2',lines:['How is your sister?','Still training for that marathon. I get tired watching.']},
 {id:'small-3',lines:['I am thinking of getting a bike.','Get a good lock. Two good locks.']},
 {id:'small-4',lines:['Have you tried the new place round the corner?','Is that the one with the blue door?','That is a dentist, {name}.']},
 {id:'small-5',lines:['My plant died.','Did you water it?','Was I supposed to?']},
 {id:'small-6',lines:['What are you doing this weekend?','Sleeping. Possibly also on Sunday.']}
]

// One-liners said aloud while doing something (and to the player walking past).
export const barks={
 order:['Flat white, please.','Just a tea, thanks.','Is that oat milk?','Card is fine.'],
 drink:['Ahh. Better.','Too hot.','That hit the spot.'],
 eat:['This is good.','I needed that.'],
 type:['Where did that file go…','Save. Save. Save.','Why is it asking me to log in again?'],
 browse:['Here it is.','Who shelved this upside down?','Hm. Interesting.'],
 sit:['Feet up for a minute.','Ahh.'],
 watch:['Oh, not this advert again.','Turn it up!','I knew it was him.'],
 run:['Two more minutes.','Nearly there.'],
 lift:['One more.','Heavier than it looks.'],
 phone:['Huh.','No way.','Who posts this much?'],
 check:['Looks fine.','Still humming.','Note it in the log.'],
 cheer:['Go on!','Yes!','Oh, come on, ref!'],
 water:['There you go.'],
 hello:['Evening.','Hi there.','Morning.','Alright?','Busy night?','Nice headset.'],
 // story people, on their marks
 shift:['Queue looks quiet. For now.','Coffee, then tickets.','Has anyone seen my good pen?','Note it in the log.','Who left the kettle on?']
}

// Thoughts: what someone's top need makes them think (shown as a thought bubble now and then, and in conversation).
export const thoughts={
 thirst:['I’m thirsty.','I could do with a coffee.'],
 food:['I’m hungry.','Is it lunch yet?','I could eat a horse.'],
 sleep:['I’m tired.','I need to sit down.','Bed soon.'],
 community:['I’d like someone to talk to.','Quiet today.','Is there anything on this week?'],
 exercise:['I should get out for a run.','I’ve been sitting all day.','My back needs a walk.'],
 fun:['I’m bored.','Something interesting, please.'],
 happy:['Good day, this.','Feeling good.','I like it here.']
}
