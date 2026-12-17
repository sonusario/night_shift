# Night Shift

An independent Security+ SY0-701 study RPG based on [the Night Shift design and objective tables](https://github.com/sonusario/scratch_dump/tree/main/security_plus_game). The original pixel artwork is drawn on a canvas. Everything runs locally in the browser. No API keys, external dependencies, build step or backend.

## Play

Serve this folder over HTTP on localhost or HTTPS. With Python 3 run `python -m http.server 8080` and open http://localhost:8080/. ES modules, the deck and the service worker need a web server.

For GitHub Pages, commit these files to the repository root with index.html at the top level. Choose Settings → Pages → Deploy from a branch → main → / (root). The app uses relative paths for repository subdirectories. Visit the HTTPS address online and wait for the service worker to cache the game before testing offline. Open the menu for save transfer. The browser controls installation availability.

## Saves and developer tools

Open **Menu → Reset all progress** to start over at the intro and night 1. **Export backup** saves a JSON file first if you want one. **Keep my progress** and Escape cancel. **Erase save and restart** removes this game's current and legacy browser saves, including settings, drills, exams, controls and history. Import a backup from the menu to restore it.

For testing, choose **Menu → Start debug mode** in the office or during a shift. Pick any of the 40 story cases, 20 tickets or a free shift, then set the night, seed and starting resources. Use the keypad or type a number. Choose **Start paused shift** or **Open debug office**. In the console, **DEBUG** opens the clock controls. Run, freeze, step, jump to the case, advance to dawn or restart the same scenario. For a reproducible queue use the same settings and play the same actions at the same clock times. The seed controls shift events. Drills and exams still shuffle independently.

**Exit debug mode** discards the temporary profile and returns to your game, including a suspended shift. Reloading exits to the last saved progress, which excludes unfinished shifts. Debug sessions cannot import, export, reset or write the regular save. On a keyboard, use M in the office or Escape during a shift, then Tab or Shift+Tab and Enter.

## How a night plays

You work the night desk at Lantern Security. Attackers run campaigns against five clients, and each campaign moves through Recon, Access, Foothold, Spread and Impact. Every step shows up as an alert in your queue, mixed in with harmless noise.

For each alert you can spend focus on tools (pull logs, trace the source, check a hash) to reveal hidden evidence, tag what it is, then pick a response. A good response pushes the campaign back and builds a streak. A partial response buys time at the current stage without earning reputation. A bad call or an expired alert advances the campaign once. Clients also ping you with questions, and one story case from the campaign arrives each night. Every tag, answer and response is a Security+ concept from the deck, and the ones you get wrong come back in drills.

Between shifts, walk the office. Priya gives the briefing, the whiteboard deploys controls (bought with reputation, and you must answer the control's own question to deploy it), the review desk runs self-graded drills that add focus to your next shift, and Records shows mastery and practice exams.

Everything is drawn inside the canvas. Walk with WASD or the arrow keys. Hold two directions to move diagonally at the same speed. On a phone, slide your thumb around the eight-way pad or drag anywhere in the room to steer. Release to stop. A quick swipe across the room, in any of eight directions or anywhere between, keeps you walking that way until something is in the way. The pad works with a second finger on Use or a station at the same time. Pushing into the last few pixels of a corner slips you round it instead of catching on the edge.

Click or tap open floor to walk there, including the aisle behind the monitors. Hold the primary mouse button to steer toward the cursor. Release to finish walking to the last reachable point. Dragging across a label leaves it closed. Click a station or its label to walk over and use it. The mint marker above your head stays visible behind furniture. Steering with keys or the pad cancels an automatic walk. E, Enter or the Use button selects the nearest station.

In the menu, Reduce motion calms camera effects, rain and flashes while office activity continues. Instant travel skips automatic walks. Both default to off. Upgrading from v13 or earlier resets the old motion preference once. Later choices persist in the save.

Press M or tap the menu icon to open the menu in the office. During a shift, Escape opens the menu and swiping switches between Queue, Alert and Map. Practice exams use raw scores and do not predict certification results.

Match the numbered markers on the Clients map to the campaign list below it. Scroll with the wheel or drag vertically to see the full names, affected clients and current stages. On short screens the map scrolls with the list.

Choose a client on the map or in the campaign list to see its current trust and integrity and filter the queue. On a phone, open Map and tap a client to return to Queue. Tab and Enter also work. Items for other clients appear at the top in red when less than 30% of their time remains. Timers continue while filtered. Choose **All clients** to restore the full queue.

Every alert shows when you must act. If you miss it, its attacker moves one stage closer and comes back soon. A full fix pushes the attacker back. A partial fix holds them at their current stage for a while. A bad call moves them on at once. On later nights the windows are shorter, so ignored campaigns can reach a client before dawn. The Clients list shows each campaign's next deadline, and the clock stops while a menu is open.

Between campaign alerts, routine items turn up: false alarms and everyday work such as a change with no rollback, a contractor who was never offboarded or a privacy request near its deadline. Each of the 28 exam objectives has at least one queue item and one featured case. [COVERAGE.md](COVERAGE.md) lists them and is regenerated with `node tools/coverage.mjs > COVERAGE.md` (the tests fail when it is stale). After the 40 story cases, the 20 tickets rotate as the nightly case.

Client questions draw on due cards first. A card you answer correctly is not asked again that night while others remain, and a missed card returns after a short wait. Each card gets one grade per shift, and a miss counts over a correct answer. The featured case is due at 05:00. If it's wrong or missed, it returns the next night as a follow-up with your earlier picks shown. Closing the follow-up correctly wins back some trust. If the follow-up also fails, the report shows the right steps and the story moves on. Find completed case explanations in Records → Case history.

S03, The USB in the Parking Lot, is a full investigation. Its case card in the queue offers **Drive to Copperline** and **Open workstation**. The drive costs about 11 minutes of shift time each way, and the queue keeps running. At the lot, Walt hands over his record and the bagged drive waits by the cone. Compare the two before you take the drive to the lab. The workstation is a small desktop with windows for the handoff record, the evidence bag, the sandbox report, the threat feed and the removable media policy. Click or tap a line to cite it, then write the finding: choose a call and submit. A finding passes when the call is right and at least two of the three deciding lines are cited. Each night draws its own details (label, seal, digest, address, file names) and two deciding facts: whether the seal matches Walt's record and whether the drive is malicious. Renaming details never changes the answer, but changing a deciding fact does. Copperline replies in the dawn report. A wrong call comes back the next night as a follow-up with the same evidence. investigation.js holds the logic, and tests/investigation.mjs and tests/s03.mjs check it.

## Storage and updates

Progress lives under lantern.v2 in localStorage. Study progress from a lantern.v1 save (cards seen, reviews, exams, story position) is carried over on first load. Export a JSON save before moving between origins. After changing any file, bump the cache name in sw.js and BUILD in about.js together (the tests check they match). Add new static assets to the precache list. Host separate copies on separate origins if independent saves are needed.

## Source guide

- game.js runs the hub, the shift screen, drills, records, the menu and save files.
- ui.js is the small in-canvas UI kit: buttons, wrapped text, scrolling, tap, drag and swipe, keyboard focus.
- shift.js is the night simulation (campaigns, queue, focus, tools, tags, responses, streaks). It has no drawing code.
- threats.js holds the clients, alert templates, noise, attacker campaigns and controls. Each alert's tag is a card concept.
- navigation.js defines the furniture footprints and station targets. It checks an entire movement segment for collisions and finds the shortest clear path around corners for a tap.
- sound.js synthesizes the effects on device. Adjust their volume in the menu.
- world.js draws the cast and furniture in depth order on an offscreen canvas that game.js scales into the screen. It follows paths, handles direct steering and animates the office.
- about.js holds the About panel: links, the live change log, Check for update and Reload.
- investigation.js builds the S03 evidence variants, grades findings and writes Copperline's dawn reply.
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
