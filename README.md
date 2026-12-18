# Night Shift

An independent Security+ SY0-701 study RPG based on [the Night Shift design and objective tables](https://github.com/sonusario/scratch_dump/tree/main/security_plus_game). The original pixel artwork is drawn on a canvas. Everything runs locally in the browser. No API keys, external dependencies, build step or backend.

## Play

Serve this folder over HTTP on localhost or HTTPS. With Python 3 run `python -m http.server 8080` and open http://localhost:8080/. ES modules, the deck and the service worker need a web server.

For GitHub Pages, commit these files to the repository root with index.html at the top level. Choose Settings → Pages → Deploy from a branch → main → / (root). The app uses relative paths for repository subdirectories. Visit the HTTPS address online and wait for the service worker to cache the game before testing offline. Open the menu for save transfer. The browser controls installation availability.

## Saves and developer tools

Open **Menu → Reset all progress** to start over at the intro and night 1. **Export backup** saves a JSON file first if you want one. **Keep my progress** and Escape cancel. **Erase save and restart** removes this game's current and legacy browser saves, including settings, drills, exams, controls and history. Import a backup from the menu to restore it.

### Playtests

Between shifts, open **Menu → Playtests**. Choose **Try night 1** for the intro and first shift, or **Try S03** for the night 3 briefing and parking lot case. Start the shift normally and wait for the case to arrive. Each trial records one shift locally. Finish the report, answer or skip the optional questions, then review the results. Your campaign, settings and office position return automatically.

**Playtest log** separately enables recording during regular play. It starts off and excludes debug. The last 5,000 events stay on this device, including times, screen dimensions, input types, controller connection changes, queue decisions, investigation steps and any feedback. **Review shifts** shows the results. Item timing adds visible visits and excludes menus, other items and hidden tabs. It measures time on screen, not comprehension.

**Export playtest log** saves the local history as JSON. Run `node tools/playtest.mjs night-shift-playtest.json` for a summary. **Clear playtest log** removes the history independently of your campaign. A full game reset clears both.

### Debug mode

Open **Menu → Start debug mode** in the office or during a shift. The game sets aside your current session and gives you an editable copy. The first button opens the picker for 40 story cases, 20 tickets and a free shift. Night sets difficulty. The seed controls events and S03 evidence. For a repeatable queue, use the same starting profile and act at the same clock times. Drills and exams shuffle independently.

- **Edit progress** compares your saved and temporary profiles. Start from your save or a preset. Set reputation, extra starting focus, trust by client and deployed controls. Use the keypad or type a number. A preset keeps the selected night and scenario.
- **Open featured case** skips to its arrival. **Start paused shift** begins at 22:00. **Open debug office** includes the briefing, whiteboard, drills and Records. Choose S03 to visit the parking lot directly or open the workstation with both items collected. Pick a broken seal, malicious drive or harmless drive under **Evidence**, or let the seed decide. Turn on **Follow-up** to try a repeat case.
- **DEBUG** opens the session controls. Run or freeze the clock, step by 1, 15 or 60 seconds, jump to the case or advance to dawn. During a shift, **Edit progress** also lets you change current focus and client integrity. Manual steps advance deadlines even inside a case. **Resume queue and clock** leaves the case and starts time.
- **Restart scenario** restores your launch settings and starting location. **Change scenario** carries your temporary profile to the picker. Current focus, integrity and unsettled shift results belong to the outgoing shift.

**Exit debug mode** discards the temporary profile and returns to your game, including a suspended shift. Reloading exits to the last saved progress, which excludes unfinished shifts. Debug sessions cannot import, export, reset or write the regular save.

## How a night plays

You work the night desk at Lantern Security. Attackers run campaigns against five clients, and each campaign moves through Recon, Access, Foothold, Spread and Impact. Every step shows up as an alert in your queue, mixed in with harmless noise.

For each alert you can spend focus on tools (pull logs, trace the source, check a hash) to reveal hidden evidence, tag what it is, then pick a response. A good response pushes the campaign back and builds a streak. A partial response buys time at the current stage without earning reputation. A bad call or an expired alert advances the campaign once. Clients also ping you with questions, most nights bring a featured case, and one duty a night (a port baseline check, a door and camera log or a firewall rule review) asks you to flag what breaks a stated rule. Every tag, answer and response is a Security+ concept from the deck, and the ones you get wrong come back in drills.

Between shifts, walk the office. Priya gives the briefing, the whiteboard deploys controls (bought with reputation, and you must answer the control's own question to deploy it), the review desk runs self-graded drills that add focus to your next shift, and Records shows mastery and practice exams.

Everything is drawn inside the canvas. Walk with WASD or the arrow keys. Hold two directions to move diagonally at the same speed. On a phone, slide your thumb around the eight-way pad or drag anywhere in the room to steer. Release to stop. A quick swipe across the room, in any of eight directions or anywhere between, keeps you walking that way until something is in the way. The pad works with a second finger on Use or a station at the same time. Pushing into the last few pixels of a corner slips you round it instead of catching on the edge.

Click or tap open floor to walk there, including the aisle behind the monitors. Hold the primary mouse button to steer toward the cursor. Release to finish walking to the last reachable point. Dragging across a label leaves it closed. Click a station or its label to walk over and use it. The mint marker above your head stays visible behind furniture. Steering with keys or the pad cancels an automatic walk. E, Enter or the Use button selects the nearest station.

In the menu, Reduce motion calms camera effects, rain and flashes while office activity continues. Instant travel skips automatic walks. Both default to off. Upgrading from v13 or earlier resets the old motion preference once. Later choices persist in the save.

### Controls

Use **Menu → Controls and shortcuts** for the current screen. Press **/** or **?** anywhere in play to see the letter codes for available actions, including those below the fold. Type the displayed code to choose an action. On a standard gamepad, **Y** opens the same list. Hints follow your last input. Touch remains available when a controller is connected.

Open **Menu → Controller check** to see whether the browser recognizes a standard gamepad. Press and release a button to wake it. Move the left stick and hold buttons to see them light up. B returns to the menu. If the browser reports an unrecognized layout, try standard or XInput mode on controllers that offer it.

During controller play, disconnecting the active pad or leaving the game window pauses the shift. Reconnect, center the stick and release held buttons before resuming. You can also resume with touch or keyboard. Disconnecting a spare controller leaves the clock alone.

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Advance or skip intro | Enter or Space, Esc to skip | A, B to skip |
| Walk and use a station | WASD or arrows, E to use | Left stick, X to use |
| Select and confirm | Tab or Shift+Tab, Enter or Space | D-pad, A |
| Scroll | Page Up or Page Down | Left or right trigger |
| Pause or open menu | M or Esc during a shift, M in the office | Start |
| Back | Esc in a panel, Backspace in a shift | B |
| Switch panes | Q for Queue, R for Alert, C for Clients, [ and ] to cycle | LB or RB |
| Open first queue item | E | X |
| Read optional case messages | F from case details, number keys to reply | D-pad and A, B to return |
| Choose office station or workstation app | 1–5 in the office or 1–6 at the workstation | D-pad and A, or Y for actions |

On a phone, tap a tab or swipe across the tab strip to change panes. Swiping through content leaves the pane in place. If an open item expires, its detail stays on screen until you choose where to go next. Practice exams use raw scores and do not predict certification results.

### Clients and deadlines

Match the numbered markers on the Clients map to the campaign list below it. Scroll with the wheel or drag vertically to see the full names, affected clients and current stages. On short screens the map scrolls with the list.

Tap a client, numbered marker or campaign row to open its profile. Check the contact, trust, integrity, campaigns and open work. **Back to map** closes the profile. **View filtered queue** limits the list to this client and urgent items from others. These appear first in red when less than 30% of their time remains. Timers continue while filtered. **All clients** restores the full queue.

Every alert shows when you must act. If you miss it, its attacker moves one stage closer and comes back soon. A full fix pushes the attacker back. A partial fix holds them at their current stage for a while. A bad call moves them on at once. On later nights the windows are shorter, so ignored campaigns can reach a client before dawn. The Clients list shows each campaign's next deadline, and the clock stops while a menu is open.

Between campaign alerts, routine items turn up: false alarms and everyday work such as a change with no rollback, a contractor who was never offboarded or a privacy request near its deadline. Each of the 28 exam objectives has at least one queue item and one featured case. [COVERAGE.md](COVERAGE.md) lists them and is regenerated with `node tools/coverage.mjs > COVERAGE.md` (the tests fail when it is stale). On ordinary shifts, every other client question is a card you haven't met yet, preferably one linked to tonight's case. `node tools/reach.mjs` estimates how much of the deck a 40-night campaign reaches in play. Compare with `DRILLS=0 node tools/reach.mjs` to see how skipping the usual two daily batches of ten affects the result. After the 40 story cases, the 20 tickets rotate as the nightly case.

**Case messages** in a featured case let you reply to up to four questions from the contact, one at a time. The questions use new cards linked to that case. If there are none left, the button disappears. The shift stays paused. Go back to the case at any time, or submit without replying. For the USB case, look below **Open workstation** in the case details.

The shift report shows how many replies were correct. Replies count toward study progress. They leave your case result, reputation, focus and client trust unchanged. The [coverage report](COVERAGE.md#checks) compares answering all optional messages with skipping them. It counts distinct graded cards across five simulated campaigns, so individual results will vary.

Client questions draw on due cards first. A card you answer correctly is not asked again that night while others remain, and a missed card returns after a short wait. Each card gets one grade per shift, and a miss counts over a correct answer. The featured case is due at 05:00. If it's wrong or missed, it returns the next night as a follow-up with your earlier picks shown. Closing the follow-up correctly wins back some trust. If the follow-up also fails, the report shows the right steps and the story moves on. Find completed case explanations in Records → Case history.

### Console tools

Select an alert, then open **Pull logs** (L), **Trace source** (T) or **Check hash** (H) when available. Each tool opens in the alert window. Expand the source to compare the original activity with the result. Reopening a check costs no extra focus. **Return to alert**, Esc or controller B takes you back to the decision. The shift keeps running during routine checks.

### Duties and routine alerts

Open a duty to see a log window. Tap a row to toggle its flag and check the count above the log. After tagging a routine alert, review the evidence in the response ticket, open the runbook with **V** if needed, then choose one action to dispatch. The receipt records what you sent. Both windows keep their live deadlines.

About two minutes into a shift, look for a port scan, door log or firewall review. The three duties rotate by night. Flag each entry that violates the rule and send the review before the time runs out. The clock keeps running. A correct review earns two trust points. Partial credit leaves trust unchanged and breaks your streak. A wrong review costs two trust points and an expired review costs one.

The same alert can return with a different cause. Read the evidence before choosing an action. On the two-city login alert, **Trace source** checks the VPN exit. On the backup CPU alert, **Pull logs** identifies the process. Both checks are free on those alerts, even at zero focus.

### Travel

Between shifts, choose **Menu → Travel map** or press **G**. Visit the Market for supplies, Home for upgrades or Family for a pending request or practice. Each of the five client stops offers field practice. The distance determines whether you walk or take a bus, car, train or plane.

Start a route and read the diagram from the bottom up. Choose a connected stop in each row with **1–3**, touch or the controller. A dead end lets you retry. Your first arrival unlocks **Fast travel** (**F**) for that destination. Safety questions can still come up on a new night. The Instant travel setting only skips automatic walks.

### Review shifts

If more than 40 cards are at least three days past due, the next new case waits. Clients ask questions about twice as often, starting with the oldest late cards. Campaigns keep moving. Follow-ups always go ahead.

Priya and the console show how many cards to review. For example, with 45 late cards you can choose **Drill 5 cards before clocking in** to play the case tonight. Larger backlogs take batches of up to ten. You can also start the review shift and check the remaining count at dawn. The case returns once the count is at or below your limit.

Open **Drills → Review shifts** to choose 20, 40 (default), 80 or Off. Only cards at least three days late count toward the limit. **Work due cards** starts with the oldest even when holds are off. Debug and playtest sessions skip holds.

### Featured cases

Opening a featured case pauses the whole shift. Deadlines, campaigns, new arrivals and focus recovery all wait, including during travel, the visit and workstation use. A case sitting in the queue still has a deadline. Submit the case, choose **Back to queue**, switch away from its detail on a phone or select other work on a wide screen to resume. A manually frozen debug clock stays frozen.

S03, The USB in the Parking Lot, offers **Drive to Copperline** and **Open workstation**. Drive via the route puzzle or fast travel. The first trip for this case always includes the hotspot question, even if you visited earlier that night. At the lot, Walt hands over his record and the bagged drive waits by the cone. Compare the two before you take the drive to the lab. At the workstation, open the handoff record, evidence bag, sandbox report, threat feed and removable media policy. Select lines to cite them, then choose **Write finding** and submit a decision.

A finding passes with the right call and at least two of the three deciding lines cited. Labels and file names can change. What matters is whether the seal matches Walt's record and whether the drive is malicious. Copperline replies in the dawn report. A wrong call comes back the next night with the same evidence.

## Storage and updates

**Menu → Changes** lists the five most recent GitHub entries. Tap the date or title to open the linked commit. **Show older changes** reveals another five. Versions appear beside dates when the title has a release marker. The list needs a network connection.

Progress lives under lantern.v2 in localStorage. Study progress from a lantern.v1 save (cards seen, reviews, exams, story position) is carried over on first load. Export a JSON save before moving between origins. After changing any file, bump the cache name in sw.js and BUILD in about.js together (the tests check they match). Add new static assets to the precache list. Host separate copies on separate origins if independent saves are needed.

## Source guide

- game.js runs the hub, the shift screen, drills, records, the menu and save files.
- ui.js is the small in-canvas UI kit: buttons, wrapped text, scrolling, tap, drag and swipe, keyboard focus.
- input.js maps standard gamepad buttons and sticks to movement and commands.
- debug.js draws the scenario picker and progress editor and advances the test clock.
- shift.js is the night simulation (campaigns, queue, focus, tools, tags, responses, streaks). It has no drawing code.
- threats.js holds the clients, alert templates, noise, attacker campaigns and controls. Each alert's tag is a card concept.
- navigation.js defines the furniture footprints and station targets. It checks an entire movement segment for collisions and finds the shortest clear path around corners for a tap.
- sound.js synthesizes the effects on device. Adjust their volume in the menu.
- world.js draws the cast and furniture in depth order on an offscreen canvas that game.js scales into the screen. It follows paths, handles direct steering and animates the office.
- about.js holds the About panel: links, the live change log, Check for update and Reload.
- investigation.js builds the S03 evidence variants, grades findings and writes Copperline's dawn reply.
- framing.js turns a card into the contact's question: a line about the work they're doing, then the prompt.
- playtest.js keeps the optional playtest log and summarises an export. playtest-ui.js handles trials, feedback and review. tools/playtest.mjs prints that summary.
- intro.js plays the opening scene on first launch. Menu → Replay intro shows it again.
- content.json contains 40 story missions, 20 tickets and 690 prompts drawn from the owner's objective map. Card tuples hold the objective, concept, mission links, prompt and answer. Preserve array indices for existing saves.
- cases.js contains the work orders, evidence, solutions and feedback in mission order.
- labs.js holds 25 assignment boards and 15 decisions from the earlier loop. The night queue does not use them yet.
- model.js contains the scheduler, question selection, scoring helpers and save validation.
- Run `node test.mjs` with Node 22+ for content, exam, scheduling, manifest, route and night-simulation checks. It also runs [input and layout tests](tests/controls.mjs) with simulated events. The browser screenshots under `tests/screenshots` are outside the offline cache.

## Development handoffs

See the [release plan](PLAN.md) for the order of work, agreed decisions and acceptance checks. Use the linked issues and PRs to track who is working on each item and how it was verified.

- [Codex to Claude](CLAUDE.md) records the latest Codex changes and checks.
- [Claude to Codex](AGENTS.md) is the return channel for Claude’s notes.

These are shared development notes. The current branch and its tests are the reference if a note has gone stale.

## Scope

This web edition shares office geometry across clients and uses scripted case simulations and a limited fictional terminal. The scheduler grows intervals by rating, with ten-minute relearning. It does not implement FSRS. The larger design's general network simulator, full desktop application suite, distinct multi-room client campuses, external deck imports, and full acronym expansion system remain outside this edition. Some study examples use shorthand from the source tables and have not been independently audited. No real systems are contacted.
