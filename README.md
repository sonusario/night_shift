# Night Shift · Lantern Security

A Security+ (SY0-701) study game: an open city, a night SOC shift worked through a terminal, forty story nights, and the whole 690-card deck scheduled like Anki. One canvas, no HTML UI.

This is **CyberKnight**, the 3D branch: the `secnet` game seen through a 45° camera that turns in eighth turns. `secnet` keeps the 2D canvas version and `main` the archived first game.

- Play locally: `node tools/serve.mjs` (or `python3 -m http.server`) then open the address it prints. Needs WebGL2.
- Test: `node test.mjs` (Node 20+). A bot plays the whole game through the same commands the client sends, the 3D geometry and camera are checked for every zone and heading, and the client is driven through all 46 quests.
- GPU check and screenshots: `node tools/shots.mjs` (needs Playwright and Chromium).
- Plan, ownership and the front-end contract: [PLAN.md](PLAN.md). Handoffs: [AGENTS.md](AGENTS.md) (Claude → Codex), [CLAUDE.md](CLAUDE.md) (Codex → Claude).

## Starting a shift

Read Priya’s message and tap the gold objective. You’ll walk from your apartment to the office and speak to her. Select all the required actions in the case, submit them and answer the follow-up questions. Use the gold objective again to reach the SOC console. You can clock in there or spend the day exploring until 22:00.

| Action | Keyboard | Controller | Touch or mouse |
| --- | --- | --- | --- |
| Walk (up is away from the camera) | WASD or arrows | Left stick or D-pad | Drag, use the 8-way pad or tap a destination |
| Turn the camera 45° | Z / C or [ / ] | Bumpers or flick the right stick | Twist two fingers or use the curved arrows |
| Click anything on screen | Mouse | Hold LT, RT or both, then the face button or d-pad direction shown on it; LB / RB for more | Tap it |
| Zoom | Wheel, + / - | | Pinch with two fingers |
| Follow objective | Q | X | Gold strip |
| Interact | E | A | Tap a person, label or station |
| Map / journal | M / J | Y / Select | Map / Menu |
| Bike / car / walk (outdoors) | B | Click left stick | BIKE or RIDES, then PARK or FOLD |
| Get out of a rowing boat (at a jetty) | B | Click left stick | ASHORE |
| Ride your bike while held (walk when let go) | Hold Shift | | |
| Sit on a bench, sofa or bed / stand up | E | A | SIT / STAND |
| Field phone | P | Click right stick | Call strip or Journal → Field phone |
| Pause / back | Esc or Backspace | Start / B | Menu / Back |
| Choose | Arrows and Enter or number keys | D-pad and A | Tap |
| Scroll | Page Up / Down | Bumpers | Swipe or wheel |
| Terminal | Tab completes, Up recalls, Enter sends | X toggles keys, D-pad and A type | Tap suggestions and keys |

On shift, open **Queue** and tap an alert. Its tab shows the time remaining while you scroll through evidence, run tools, tag and respond. New arrivals stay in the queue. On long cases, use **Overview** to return to the result and evidence. **Identify**, **Respond** or **Records** scrolls to the relevant controls without submitting a choice. **Terminal** shows the command history. Both views use the same commands and the clock keeps running.

## Daytime calls and travel

In **Menu → Touch controls**, switch between dragging and the 8-way pad. Hold an arrow to walk, slide into the center to stop, or tap **Use** with a second finger while moving. You can tap a destination in either mode. Start both fingers on the world, clear of buttons, to pinch or twist. Release both before walking again.

**Menu → Picture** controls 3D resolution. On touch screens, sustained slow frames in crisp pixels mode trigger big pixels for the session. The menu marks this as automatic. Your saved choice survives a restart. Full detail and manually selected big pixels stay as selected.

Each save has its own city. You start with a bike. Ridge Motors sells cars. The map stays north-up. The gold arrow shows where the camera looks, so pressing Up moves you in that direction. Gold marks your location, blue marks bus stops, green marks parks and **!** opens a job. Use the numbered list for larger tap targets.

Tap **Home** on the street or map to return to your apartment on floor 2 of Lantern Flats. After you buy the house, Home leads there. **B** and **C** on the map locate your parked bike and car. Tap a parked vehicle or its map entry to walk to it and get on. You can cancel pickup by moving manually. **Park** leaves the vehicle behind. If you own both, **Rides** lets you pick one.

Tap the call strip above the story objective to check the caller, address, reward and deadline. The clock pauses while the phone is open. Choosing a bike or car route includes walking to the parked vehicle before continuing to the contact. With a folding bike, select **Bike** indoors to start walking and unfold it automatically outside. **Fold** keeps it with you. On long street routes, the gold objective can use a carried bike or pick up a nearby one. Travel times are estimates, so leave time to get inside. The bus option leads to a stop and lists the job first. Select that destination to pay the fare and continue from the front door. Back leaves without paying.

On shift, use `trace` on a campaign alert to identify the source machine. Visit while it runs to seize it. Ask the detective at the police station for a warrant if the site is locked. To try a call on demand, enable **Menu → About → Debug tools** and choose **Menu → Debug → Ring a timed job now**.

Inspect a physical control and finish its question to add it to **Menu → Journal → Field notes**. Completed TV lessons appear in Field notes with their episode titles and answers. The bus takes you to public entrances. Sign in at each client’s reception for access during your shift.

Weeks run Monday to Sunday with Saturday and Sunday nights off. On those nights the console offers rest until morning. The phone lists today’s community events, and the map marks them with **E**. Many events have a security moment to handle for a reward. Roof hatches set up **Lantern Mesh** nodes. Answer the node’s question to install it. Every covered home pays each morning, and the map shows coverage. Nodes sometimes break and need another question to fix. Better nodes need objective mastery.

Cars park in the parallel bays where some kerbs widen, or in car parks, never in the traffic lane. The charity fun run closes the road lane round its park for the race. The phone shows the race times, ropes mark the course and traffic goes round it.

Sounds come from what makes them: vehicles (pitch bends as they pass), your own bike or car, coffee machines, café and shop counters, treadmills, event speakers, crowds, the referee’s whistle at arena games, street lamps at night and the river. They pan by the way your character faces.

Use **Menu → Sound mixer** to mute the game or adjust effects and voices, music and ambience separately.

At the console use `ls` to see open alerts. For alert 1, try `open 1`, check the available tools, then use `tag 1` for choices. After tagging, `respond 1 2` selects response 2. For a duty, `flag 3 1 4` toggles rows 1 and 4 on duty 3 and `submit 3` sends the review. The terminal and tag prompt keep running on shift time. Type `help` for more.

## Progress

The client saves to `secnet.v1` between activities and during terminal work. Reopening a shift returns you to the world with the clock and alerts saved. Back keeps completed study answers. Leaving an exam early leaves it unscored. Retry an unfinished quest question with your contact. Use Menu → Save to export, import or reset. Archived Lantern v2 JSON imports study records into a fresh Secnet game. The archived game’s own storage is untouched.

Menu → About lists merged Secnet pull requests by date and links to GitHub. Checking for updates and loading the release history require a connection. The installed game itself uses local assets.
