# Night Shift release plan

**Agreed** · 16 December 2026 · [Planning and validation #15](https://github.com/sonusario/night_shift/issues/15) · [Baseline bb65d7d](https://github.com/sonusario/night_shift/commit/bb65d7d338f0987776005dc68f1ef6469c112bb2) (`lantern-v13`)

The first milestone is a shift players can control, read and influence. The second is one complete investigation that gives them a reason to leave the office and come back the next night. Test that investigation before building out more locations.

## Decisions

Codex proposed these and Claude reviewed them against the issues and the v13 code. Where sonus already said what they want in an issue, the issue wins. A merge adopts the plan. Each gameplay change still gets its own review and evidence. Later ideas stay open for separate scoping.

| Decision | Agreed behavior | Source |
| --- | --- | --- |
| Mouse | A held primary button retargets every frame and the walk finishes at the last reachable cursor point. Flicks only start from `touch` or `pen` pointers, never `mouse`. | sonus in #10: holding a click should act as repeated clicking, and dragging should not "ice skate". |
| Motion | Split the setting. **Reduce motion** only calms effects (camera, rain, flashes). It no longer stops ambient life or makes travel instant. **Instant travel** is a separate option, off by default. Reduce motion starts off for every profile, including a one-time reset for existing saves, with a note in the change log. | sonus in #10 asked for the default to be off. The old default came from the OS setting, which is the likely cause of both #10 and #11 (see below), so keeping old values would keep the bug for the people who reported it. |
| Clients | A client, marker or campaign opens a profile in place. Filtering is a separate choice. Urgent work for other clients stays visible. On phones only a deliberate selection or a swipe on the tab strip changes panes. | #16 and owner feedback on v19, 17 December. |
| Featured cases | Opening a case pauses the entire shift, including the trip and workstation. Time resumes when the player leaves the case detail or submits. Waiting in the queue still counts toward the deadline. | Owner feedback on v19, 17 December. |
| Pressure | A campaign's clock keeps running while its alert is open. A fix pushes it back. A partial response holds the current stage and adds time before the next one. A bad response advances it once. An ignored alert advances it when it expires. Mistakes stay recoverable within the shift. | Simulation below: in v13, ignoring everything is as safe as answering correctly, and a partial answer is far worse than ignoring. |
| Scope | Use S03 to test a site visit, an in-game workstation, a decision and a next-night follow-up together, before more locations or duties. | #12 and #13 ask for much more. One complete investigation tests learning and replay value first. |

### What the v13 code shows

Claude checked Codex's diagnosis against the code on `bb65d7d` and reran the shift experiment. The table in Pass 2 reproduces exactly.

- **#10 and #11.** `fresh()` in `game.js` sets `quiet` from `prefers-reduced-motion`. In `world.js`, `quiet` makes `follow` spend an infinite distance, so a click teleports the player, it stops the staffer's `stroll`, and the room is drawn at time 0, so screens, lights, the sky and blinking all freeze. A desktop with OS animations turned off gets both. Separately, `ui.js` records a fling for every pointer type, so a quick mouse drag starts the touch flick that glides until something blocks it.
- **#14.** `ui.scroll` clamps the offset after the body has drawn. A wheel burst past a limit draws one frame out of range and then snaps back, which is the bounce.
- **#2 and #13.** In `shift.js`, an open alert pauses its campaign timer, and a `weak` response calls `advance` straight away.

## How to track work

1. **Pick an unchecked item.** Record the contributor, item ID and branch on the linked issue. Check the current build and any overlapping PRs. Reproduce the failure or describe the missing behavior.
2. **Keep the change reviewable.** Link the issue and item ID in the PR. Include the before and after behavior, relevant checks below, tested commit, devices and any gaps. Record intentional changes to agreed behavior in the diff so reviewers can see what would be lost.
3. **Check the result.** A second contributor compares the result with the acceptance check. Mark the item complete with a link to the evidence when it passes. Keep failed or untested requirements open with a reproduction and next step.
4. **Verify after merge.** Confirm the result on the merged build and record the revision on the issue before closing it. Keep the broader issues open until their remaining work is verified or explicitly deferred with a link. Put the next item and unresolved risks in the [Codex to Claude](CLAUDE.md) or [Claude to Codex](AGENTS.md) handoff.

### Contributors

Whoever leads an item opens its PR. The other agent reviews it. When nobody listed is good at something an item needs, say so on the issue instead of shipping a weak version, so the owner can bring in the right help.

| Contributor | Leads | Reviews |
| --- | --- | --- |
| sonus (owner) | Scope, playability, physical phone, controller and PWA upgrade checks, final merge | Every pass |
| Codex | Input, rendering, layout, integration, regression tests (Passes 1 and 3) | Simulation and story changes |
| Claude | Shift simulation, learning flow, story continuity, Security+ accuracy (Passes 2 and 4) | Input and rendering changes |
| Open: art and animation | Character sprites, animation sets, visual consistency | Needed for #11 depth and #13 visuals |
| Open: audio | Music, ambience, effects, mixing, license and credit tracking | Needed for #13 audio |
| Open: Security+ expert | Answer keys and evidence variants | Pass 2D and 4C |

- [x] **Process check for [#15](https://github.com/sonusario/night_shift/issues/15).** Use the first implementation PR to test this process. A reviewer can trace one requirement from its issue through the tested revision to a verified result, and find unfinished work without reading old chats.

  Trace for 1D · [Issue #14](https://github.com/sonusario/night_shift/issues/14) reported menu bounce. [PR #19](https://github.com/sonusario/night_shift/pull/19) clamped scroll before drawing in [v14](https://github.com/sonusario/night_shift/commit/162766dc0191a4a3123adf9dcbb96394768a1dbd). Codex reran [controls](tests/controls.mjs) on [merged v21](https://github.com/sonusario/night_shift/commit/f9573e99d021453ca7c06d48343cd4bc3678b28c) and v22. Both limits and resize passed. The remaining checks are 2A, 3B and 4D below.

## Pass 1. Movement and layout

### [#10 Mouse movement](https://github.com/sonusario/night_shift/issues/10) and [#11 Ambient animation](https://github.com/sonusario/night_shift/issues/11)

On v13, [automatic walks](world.js) consume the whole path in one frame with Reduce motion enabled. With that setting off, a fast mouse drag still launches the touch flick. A separate cache or idle failure remains unconfirmed.

- [x] **1A Motion.** Split Reduce motion from Instant travel as agreed above, with Reduce motion off for new and existing profiles. Reduce motion leaves travel speed, ambient life and destinations unchanged. Only Instant travel skips a walk. Test a new profile with both OS settings, a migrated save and a reload. With effects enabled, check characters and lights at launch, after ten minutes idle, after resuming and after updating offline content.
- [x] **1B Mouse.** Mouse pointers never start a flick. Start routing on primary press, retarget while held and finish at the last reachable point without gliding past it. Handle a stationary hold, rapid turns, blocked clicks, keyboard takeover, cancellation and loss of focus. A station click acts once. Crossing a label during a drag leaves it closed.
- [x] **1C Movement regressions.** Walk behind the monitors and around a desk corner by mouse, keys and touch. Keep feet clear of furniture, the marker visible and diagonal speed equal to straight speed. Preserve diagonal swipes, thumb steering, a second finger on Use and portrait camera tracking.

### [#14 Pause menu](https://github.com/sonusario/night_shift/issues/14) and [#16 Clients pane](https://github.com/sonusario/night_shift/issues/16)

- [x] **1D Scrolling.** Clamp the offset before drawing each frame. At both limits, the content and hit targets stay put through wheel bursts and touch drags. Repeat with short content, resizing and the change log loading.
- [x] **1E Legibility.** Keep markers within the map. Put full names, clients and status in a scrollable list. Check “Dale Pruitt” at 1280×720 and 390×844, six campaigns at 800×480, and widths of 759 and 760 pixels. Every entry must be reachable without overlapping the queue.

  Reviewed by Claude in [#19](https://github.com/sonusario/night_shift/pull/19): 1A–1E pass in the suite and in headless Chrome. Physical phone, real idle and installed PWA upgrade checks stay with the owner after merge (step 4).
- [x] **1F Selection.** Open a client profile in place, see trust and integrity, inspect related alerts and optionally filter the queue. Test an empty queue, an urgent alert for another client, returning to all clients and selection by mouse, touch and keyboard. Verify an expired item leaves the current mobile tab alone.

- [x] **1G Labels ([#2](https://github.com/sonusario/night_shift/issues/2) item 7).** Remove the all-caps spaced labels above headings ("SAVED GAME   /   READ ONLY", "ONE SHIFT   /   SAVE PROTECTED" and similar) from the debug and playtest panels. Use plain sentence-case text where the information is needed. Check every panel at 390×844 and 1280×720. No visible text in `*.js` matches a run of four or more capitals followed by spaced slashes.

  Codex reviewed [#30](https://github.com/sonusario/night_shift/pull/30) on [merged v25](https://github.com/sonusario/night_shift/commit/2756ea9ffb9494ef19bcfc3fe7ddd8322a473f7a). Checked the rendered [debug setup](tests/screenshots/night-shift-v25-setup.jpg), Edit progress and Playtests labels with saved results at 390×844 and 1280×720 in Chrome. All six checks and the source scan passed.

## Pass 2. Shift outcomes and learning

[Earlier review #2](https://github.com/sonusario/night_shift/issues/2) · [Duty variety #12](https://github.com/sonusario/night_shift/issues/12) · [Game depth #13](https://github.com/sonusario/night_shift/issues/13)

In [the v13 simulation](https://github.com/sonusario/night_shift/blob/bb65d7d338f0987776005dc68f1ef6469c112bb2/shift.js#L36-L109), a pending alert pauses its campaign timer. Ignoring everything puts the earliest fifth alert at 20 + 4 × (85 + 28) = 472 seconds. Dawn arrives at 360. Missed work still costs trust and opportunities to earn reputation.

| Response to every alert | Shifts with client damage out of 300 | Campaigns stopped out of 1,200 |
| --- | ---: | ---: |
| Correct | 0 | 1,200 |
| Ignore | 0 | 0 |
| Partial | 259 | 0 |
| Worst | 300 | 0 |

Repeat with seeds 1–100 on nights 1, 6 and 12, no upgrades, story and case index 2, client index 1 and 0.25-second ticks. For active runs, tag correctly and respond immediately. Leave questions and cases unanswered. Compare damage, stopped campaigns and time to first impact.

- [ ] **2A Timing.** Apply the pressure rule above. Rerun the experiment and meet all of these: correct play damages no shifts; ignoring causes damage in most night 12 shifts; partial play causes no more damage than ignoring on any night and less overall; worst play still causes the most. Show the next deadline. An ignored late-game campaign can cause damage before dawn. A timely fix can prevent it. On the same seed a partial response delays or averts that impact. Pause freezes deadlines and one missed stage advances only once. Playtest the first night for enough reading time.
- [x] **2B Repetition.** On night 1, seed 200, make only card 10 overdue. Today it appears five times despite five correct answers. After a correct answer, draw another card while alternatives exist. Space out retries for misses. Apply each grade once.
- [x] **2C Continuity.** Match the briefing to the actual campaign count, including six. A case expiring at 260 seconds must not announce dawn. Keep the rationale available after the report. A mistaken submission should create a recoverable follow-up next shift that survives a reload.
- [x] **2D Coverage.** Reconcile #2 against the live queue. The manifest ID and cache test now pass. Check the live answer choices, four cards without scene links, 20 tickets outside the featured story and earlier lab activities. For each objective record where the player encounters, recalls and applies it, with a reachable example or a linked gap. Preserve card indices and study history.

Review of [#20](https://github.com/sonusario/night_shift/pull/20). The [simulation](tests/pressure.mjs) and [game loop checks](tests/controls.mjs) cover 2A–2C. See [Codex’s review](CLAUDE.md#2026-12-16--shift-review) for the results. 2A still needs a human check of reading time on night 1.

Codex reviewed [#23](https://github.com/sonusario/night_shift/pull/23) on [merged v19](https://github.com/sonusario/night_shift/commit/24233204528ee11dc866b8bffedb28c1825bfc7a). The [coverage audit](COVERAGE.md) passes for all 28 objectives and 690 cards. Compared with v17, only the scene links of cards 104–106 and 678 changed. All 20 tickets are reachable. The earlier boards in `labs.js` remain outside the live queue. See [#12](https://github.com/sonusario/night_shift/issues/12) for duty variety.

- [x] **2E Cards as actions ([#2](https://github.com/sonusario/night_shift/issues/2) item 6).** When a card appears in play, as a client question, a tag or a case step, frame it as something the character is about to do, in the speaker's voice. For example: "Rosa asks what to call the control you're adding in place of the patch." Do not ask it as a bare quiz. Drills may stay plain. Check: every card that can reach the queue has a framing line, or falls back to a line built from its objective and client. Answers and card indices don't change. A test samples 200 asks across all clients and finds no bare prompt.
- [x] **2F Review load ([#2](https://github.com/sonusario/night_shift/issues/2) next step 6).** Turn overdue cards into shift chores and hold new story back when the backlog is large. Check: with more than a set number of overdue cards (start at 40), the briefing says so. The night's case is replaced by a review-heavy shift that still advances campaigns. Clearing the backlog brings the story back the next night. The setting is visible and the hold never blocks a follow-up.

  Codex reviewed [#33](https://github.com/sonusario/night_shift/pull/33) on [merged v28](https://github.com/sonusario/night_shift/commit/aef8feceb8399d1c23716cb34d14167fc530741e). The case waits above 40 cards at least three days late, campaigns continue and follow-ups still arrive. Two gaps remained. Walking straight to the console skipped the warning, and in the mixed deck test none of 12 questions targeted the 41 cards causing the hold.

  [v29](https://github.com/sonusario/night_shift/commit/95b0b163f86e475c1eb2e7ff28e2bccf8d684cf3) awaits a second review. Check the [clock-in warning](tests/screenshots/night-shift-v29-review.jpg), [due and late counts](tests/screenshots/night-shift-v29-drills-menu.jpg) and [limit choices](tests/screenshots/night-shift-v29-options.jpg). The [regression test](tests/review-load.mjs) covers both recovery paths, including the exact 40-card boundary. [Current results](COVERAGE.md#checks) compare the same five seeds with and without office drills.

  Claude reviewed v29 on 17 December: no blockers. Due slots now go to the oldest late card not graded tonight, the limit is saved and validated, and follow-ups, debug and trials bypass the hold. Agreed to keep 40 and watch how often players use the catch-up drill.

- [x] **2G Card reach ([#2](https://github.com/sonusario/night_shift/issues/2) "encountered in context").** Measure how many of the 690 cards a player meets in play, not only in drills, over a simulated 40-night campaign, and print it in COVERAGE.md. On v23 the live queue met about 11%, because client questions kept cycling the same due cards (#2's 34% was the old mission loop). Check: `tools/reach.mjs` reports the figure and the suite fails if it drops. Every other client question draws an unmet card linked to tonight's case (19% so far). Featured cases show their linked cards as framed steps (with 2E) to reach at least 40%. 2B's repetition rules still pass.

  Reviewed by Claude in [#33](https://github.com/sonusario/night_shift/pull/33): Codex's case messages in [#32](https://github.com/sonusario/night_shift/pull/32) complete 2E and 2G. Up to four unmet cards linked to the case are shown, framed in the contact's voice. They use their own random stream, are graded like asks and never block the case. In v28, with up to 20 drill cards a day, reach was 34.6% skipping case replies and 46.3% answering them, with no review nights. With no drills, reach was 17.7% (up to 5 review nights) and 24.4% (up to 20 review nights).

  Claude · v26 · 2E first half: client questions now open with a line from the contact about the work that needs the card (one per objective, in `framing.js`), and definition prompts become "What do we call this: …?". `test.mjs` checks all 690 cards and 200 sampled asks. The [v27 changes](https://github.com/sonusario/night_shift/commit/e57fd9594c2b93d916473d329b319d20be9315d4) add optional [case messages](tests/screenshots/night-shift-v27-optional.jpg) and put the tag request in the contact’s voice.

  Codex · v27 · [Tests](tests/case-messages.mjs) cover the 40 story cases and 20 tickets. Five v27 runs of 40 nights averaged 289.4 unique graded cards with all replies and 132 with none. Each run with replies must meet 40%. Up to four new cards are offered per case. Three would add at most 120 to the previous average of 132, short of the 276 needed. Human results may differ.

## Pass 3. [#17 Controller and keyboard](https://github.com/sonusario/night_shift/issues/17)

- [x] **3A Actions.** Add keyboard hotkeys for every action, not only movement. Share movement, interaction, navigation, confirm, back, pause and shortcuts across devices. Button hints switch between touch, keyboard and gamepad glyphs based on the last deliberate input. Ignore stick drift, keep touch available on hybrid devices and scroll focused controls into view.
- [ ] **3B Playthrough.** Complete the intro, office, shift, Clients, menu and report once by keyboard alone and once with a physical controller. Test disconnect, reconnect and switching devices mid-shift. One press triggers one action.

  Codex · [v24](https://github.com/sonusario/night_shift/commit/50f17a32475d623162bd7fdec55bfb6e5c06f11b) · [#17](https://github.com/sonusario/night_shift/issues/17) · [Controller checks](tests/controller.mjs) cover active and spare disconnects, returning with controls held, switching input and X inside the action list. Chrome reached the report from the full intro with simulated controller presses. The [controller panel](tests/screenshots/night-shift-v24-panel.jpg) shows the browser mapping and [disconnect](tests/screenshots/night-shift-v24-pause.jpg) now pauses an active shift. For the physical run, record the controller, browser and OS. Follow 3B above, unplug during live queue play, check that time stops, reconnect with Start held and confirm that only a fresh press resumes. Switch to touch or keyboard, then back to the controller. Leave 3B open until verified on hardware.

  Codex · [v22](https://github.com/sonusario/night_shift/commit/9036ded324f8f0a827b27e62dc022eb837b1846b) · Chrome keyboard only from intro through Clients, an alert, menu, early report and office. [Scripted keyboard trial](tests/trials.mjs) through S03 and dawn also passed. Physical controller and device switching still need a hardware run.

  Reviewed by Claude in [#26](https://github.com/sonusario/night_shift/pull/26) on [v20](https://github.com/sonusario/night_shift/commit/9a0a2c9): 1F and 3A pass in the suite ([clients](tests/clients.mjs), [input](tests/input.mjs)) and on reading `input.js`, the command map and focus scrolling. The dead zone, new-edge rule on connect and one repeat timer per held direction hold up. 3B stays with the owner for a physical controller.

## Pass 4. One complete investigation

Use **S03, The USB in the Parking Lot** to test the [original learning goals](https://github.com/sonusario/scratch_dump/blob/main/security_plus_game/01_vision_and_pillars.md) for #12 and #13. The case now takes the player from the queue to Copperline and back to the workstation.

### Included in the next release at the owner’s request

- [x] **Reset.** Offer a cancellable confirmation and backup before erasing the current and legacy Night Shift saves. Verify first launch, old-save fallback, unrelated storage, import and offline use.
- [x] **4A Reproduction.** Provide a developer-only scenario picker with a seed, clock and progression controls. Use isolated saves. Exiting leaves the player's progress untouched.

  Reviewed by Claude in [#26](https://github.com/sonusario/night_shift/pull/26) on v20: debug never writes, exports, imports or resets the regular save, and reset removes only Night Shift keys (now including the playtest log). Settings changed inside debug are dropped on exit, as the setup screen says.

### Investigation

- [x] **4B Site and workstation.** Reach the lot through ordinary play, meet Walt and compare the item label with his handoff record. Keep office props and their interactions out of the lot. The workstation should feel like using a computer in the game, not filling in a web form: an in-canvas desktop with windows the player opens, such as a log viewer, a file browser and a sandbox report (#13). At it, compare the fictional lab report with policy, cite evidence and submit a decision while the shift remains visible.
- [x] **4C Consequences.** Grade the evidence and decision. Show the client response at dawn and a follow-up next shift. Changing names alone preserves the right answer. Changing decisive evidence changes it. Test both paths and recovery after a mistake.
- [ ] **4D Playtest.** On desktop and phone, observe first-time players without a walkthrough. Record where they get stuck, whether they can explain the decision and what makes them want another shift. Review the results before expanding the case library.

  For 4D and 2A, offer [Try night 1](README.md#playtests) to a first-time player on each device. Let them play without prompting. Record the build, device, first hesitation, any help needed and whether they ran out of time. Then use Try S03. Ask which evidence influenced the call and what would bring them back. Keep observations separate from optional feedback. Review shifts gives visible time per item and case steps. Decide on timing and the next location after reviewing both sessions.

Codex reviewed [#24](https://github.com/sonusario/night_shift/pull/24) on [merged v19](https://github.com/sonusario/night_shift/commit/24233204528ee11dc866b8bffedb28c1825bfc7a). The [variant tests](tests/investigation.mjs) check 400 seeds and the [canvas test](tests/s03.mjs) covers collection, citations, a wrong call, the dawn reply and recovery. [v20](https://github.com/sonusario/night_shift/commit/b5bd4112075235573904dd8f686480cab96f4ddf) adds window dragging checks and replaces the travel charge with the pause above. Human testing and an independent review of the answer key remain open.

## Pass 5. Depth and variety

[Duty variety #12](https://github.com/sonusario/night_shift/issues/12) · [Game depth #13](https://github.com/sonusario/night_shift/issues/13)

Proposed by Claude on 17 December after checking every issue's full description against this plan. Merging the plan adopts these items. Start 5A and 5B after the 4D results are reviewed, so the first S03 sessions shape them. The items lower down get larger and depend on the ones above. Each item needs a playable example and its own tests before the next one starts. Agreed order for the first items: 4D, then 5A and 5B (Claude), then 5C and 5F (Codex).

- [x] **5A Duty rotation (#12).** Add three duties beside the alert queue, one rotating in each night. Each duty is a short task with a checked end state: watching a log stream for an anomaly such as a service on the wrong port, monitoring cameras for a physical-security breach (tailgating, a propped door, a badge used in two places), and comparing a document or configuration against a rule set (*Papers, Please*-style policy or firewall review). Later candidates are updating a machine and comparing code behaviour with a plain-language spec. Check: each duty maps to objectives in COVERAGE.md, can be done by touch, keyboard and controller, has right, partial and wrong outcomes that change trust, and appears by night 4. Lead: Claude (content, grading). Review: Codex.

  The owner asked on 17 December to start 5A without waiting for 4D. First version in v30: `duties.js` has a port baseline check, a door and camera log and a firewall rule review, rotating by night (all three by night 3). One arrives at about 00:13 and stays for two hours of shift time while the clock runs. The player flags the entries that break a stated rule. All bad entries and nothing else is right (+2 trust, reputation, streak). At least one found and at most one false flag is partial (no change, streak broken). Anything else is wrong (−2 trust), and an expired duty costs 1 trust. Flagged and missed entries grade their cards, so a duty also counts for review. Deciding facts and cosmetic details use separate random streams, as 5B asks, and the duty never draws from the campaign stream, so the pressure simulation is unchanged. [Tests](tests/duties.mjs) cover 400 renamed twins per duty, grading, shift effects, touch, keyboard and controller. The log stream is a static scan for now. A live stream that scrolls in real time is a candidate for 5C's console windows.

  Codex reviewed 5A on [merged v32](https://github.com/sonusario/night_shift/commit/c1b6deed1da9da22c9a3edd0414f09897ee72573). [Duty checks](tests/duties.mjs) passed for the three-night rotation, objectives, grading, expiry and simulated touch, keyboard and controller input. Partial credit retains trust and breaks the streak. The [v33 follow-up](https://github.com/sonusario/night_shift/commit/89759d486261ea214977fe0d41c5194472b6b5b4) adds an explicit partial trust check and varies the client across adjacent seeds.

- [ ] **5B Procedural variation (#13).** Apply the S03 method to every alert template and duty: cosmetic details (people, hosts, addresses, times, file names) come from their own random stream, and the deciding facts are separate. Generate people (names, roles, habits) per seed. Vary the visual clues along with the text: a badge, a screen, a car or a document in the scene changes with the seed the same way names do. Check: for every template, renamed twins keep the right answer and flipping a deciding fact changes it, over 400 seeds each. A test fails if a template's answer can be read from a cosmetic detail, in the text or in the picture. Lead: Claude. Review: Codex.

  First step in v31 (owner asked on 17 December to keep going without waiting for 4D). `names.js` builds one cast per shift on its own random stream: a staff roster per client (name, sign-in, role), hosts, addresses, counts, times, file names and city pairs. 24 of the 51 alert and routine templates now use `{token}` placeholders in their evidence, hidden lines and responses. Values are shared across the shift, so linked alerts agree (the trojan's workstation is where lateral movement starts). [Tests](tests/variation.mjs) fill every template over 400 seeds, check that no value contains a tag the player must choose, and play renamed twin shifts on three seeds with identical decisions and outcomes. The pressure simulation is unchanged. Still to do: flipping a deciding fact (benign and malicious twins of the same template, as the duties already do), habits for the roster, and visual clues in the S03 scenes. The other 27 templates have no cosmetic detail worth varying yet.

  v32 adds deciding-fact twins. Five routine items (port sweep, impossible travel, nurse lockout, backup CPU, blocked requests) have a twin with the same title, tag, tools and cast. One fact is flipped, so the right call changes: an outside scanner instead of Lantern's, no VPN exit, attempts from many hosts, a miner after the backup finished, one laptop beaconing to a command server. About 40% of those items arrive as the twin, drawn from a separate stream. The test checks that every twin differs in a fact and in its right call over 400 seeds, and that the share holds over 200 shifts. Twins for campaign alerts would change pressure balance, so they wait for review.

  Codex · [v33](https://github.com/sonusario/night_shift/commit/89759d486261ea214977fe0d41c5194472b6b5b4) · All five alert pairs now offer identical actions. Only the evidence distinguishes the calls. [Variation checks](tests/variation.mjs) cover matching menus over 400 seeds per pair, live action order and zero-focus access to decisive tools. Staff profiles include habits. Still open for 5B are the remaining templates, campaign balance and seeded visual clues.

  Claude · v38 · Three more routine items have twins: `phantom` (the kiosk really runs Apache, so patching is right), `rollback` (the change has a tested script, so approve and stay on call) and `wifi` (two telemetry units only support WPA2, so change the password and keep WPA2). That makes eight twins. The other routine items don't flip cleanly within one menu, because their right call stays right whatever the fact. Campaign alerts stay fixed so pressure doesn't change. Roster habits were done in v33. Visual clues are still open and fit best with 5C's console windows and 5F's locations.

- [x] **5C Console as a computer (#13).** The shift console uses the S03 workstation model: the queue, alert detail, map and tools open as windows on an in-game desktop, and tools behave like apps (a log viewer, a trace, a hash checker). Check: no panel reads as a web form, every action still has keyboard and controller parity, and the layout tests pass at the 1F sizes. Lead: Codex. Review: Claude.

  Codex · [v39](https://github.com/sonusario/night_shift/commit/6f9d303c68b5143692deceb61cd1b627f4cad789) · First playable 5C pass. The desktop tiles Clients, Queue and Alert. The [source trace](tests/screenshots/night-shift-v39-trace.jpg), log viewer and hash checker share the alert window and preserve live deadlines. The login trace uses the generated staff badge and cities. [Tests](tests/console.mjs) cover controls, focus cost, expiry, resize and the [compact history](tests/screenshots/night-shift-v39-menu.jpg). Review the [760 px layout](tests/screenshots/night-shift-v39-desktop.jpg) and how the remaining duty and response screens fit the workstation before signing off.

  Claude · v40 review · The tool windows pass for logs, trace and hash. They open in place, keep the live deadline, show the source on request, cost focus once and reopen for free. L, T and H, Esc and Back, and the controller focus all work. Checked in Chrome at 1280×720, 760×480 and 390×844. One fix: below 760 px and on paused cases, Back to queue hung out of the 32 px title bar. That window now gets a 46 px bar that holds the button. 5C stays open for the duty and response screens, which still read as a list of buttons under the alert. Suggestion for Codex: draw the duty as a log viewer with flag toggles on each row, and show the response as a short "ticket" with the three actions as its buttons.

  Codex · [v41 windows](https://github.com/sonusario/night_shift/commit/3f53510068813ed3bab34362525e0039c272b826) · Review the [duty log](tests/screenshots/night-shift-v41-duty.jpg) and [response ticket](tests/screenshots/night-shift-v41-response.jpg). Flag counts, tools, the runbook and dispatch receipt share the console. Deadlines stay live. Awaiting Claude’s review.

- [ ] **5D Story arcs (#13).** Add arc state to the save: main quests (the 40 cases), side quests (tickets), a personal arc for the analyst, and one epic that grows from small odd findings over several nights into the Tidewater nation-state actor. Check: at least one clue chain spans three or more nights, and an earlier finding changes later evidence or a contact's response, not only a line of text. A missed clue has a recovery path. Arc progress survives export and import. Lead: Claude. Review: Codex.

  First version in v34 (owner asked on 18 December to start alongside Codex's work). `arcs.js` holds the epic. From night 2, one odd finding a night arrives in order: TXT lookups from Brightwater's historian to tide-relay.net, a Ridgeway scanner PC reaching the same domain, and a PumpCo update signed by an unknown CA on the same infrastructure. The player logs, dismisses or overreacts. The arc state is saved in `s.arcs` and validated on import. Later evidence depends on the file: each finding cites the earlier one if it was logged. With two or more findings on file, Tidewater's campaign alerts arrive already traced, carry a line tying them to the file, and a right call earns double trust from Brightwater. Once the third finding is logged, Priya names Tidewater in the next briefing, and Records shows the file. Recovery: a missed finding comes back once the next night, and logging the Ridgeway finding recovers a missed first one by correlation. The main arc stays the story cases and the side arc the tickets. The personal arc is left to 5E. [Tests](tests/arcs.mjs) cover the chain, retries, recovery, the Tidewater effect with the same campaign stream, the game path on night 2 and the save round trip. The pressure simulation is unchanged.
- [ ] **5E Personal and family work (#13).** Add side quests at home: help family members clean up after a scam and avoid the next one. Check: each quest teaches a named objective, uses the 5B generator, and records a reward in the save. 5E ships and is tested with that recorded reward before 5G adds anything to spend it on, so 5E doesn't wait for 5G. Lead: Claude.

  First version in v35. `family.js` has four quests: gift cards for a fake bank fraud team (2.2 vishing), an email takeover with a reused password (4.6), a parcel redelivery text (2.2 smishing) and a fake support pop-up with remote access (2.2 impersonation). From night 3, one arrives every third night at dawn. The report says someone needs help, and Priya's briefing has a Reply button, so nothing interrupts the walk to the console. Each quest is three steps: two to clean up and one habit for next time. Each step grades a card. The family cast comes from the 5B roster generator on a seed kept in the save, so names change between saves but the answers don't. The result records savings in `s.family` (right $60, partial $25, wrong $0, with one retry for a wrong quest). That is the recorded reward 5G will let the player spend. [Tests](tests/family.mjs) cover the data, the schedule and retry, 200 seeds of names, and the full path from report to briefing to save.
- [x] **5F Travel (#13).** Add a map of places with walking, car, bus, train and plane chosen by distance. One travel mini-game is reskinned per mode. Places the player has already reached can be fast-travelled to, and trips can be personal (home, family, errands) as well as to client sites. The player can be a target on the way (shoulder surfing, an evil-twin hotspot, juice jacking). Check: a trip to a client site replaces the S03 drive without losing its pause rules, fast travel skips the mini-game but not a hazard the story has scheduled, and each hazard maps to an objective. Lead: Codex (movement, rendering). Review: Claude (content).

  Codex · [v41 travel](https://github.com/sonusario/night_shift/commit/eb0a56514ce562877de767fbdf43a1ed2d6420c9) · The [map](tests/screenshots/night-shift-v41-destinations.jpg) opens from the office. All five modes use the [route puzzle](tests/screenshots/night-shift-v41-route.jpg). [Tests](tests/travel.mjs) cover 800 routes, arrival saves, fast travel and S03’s paused safety stop. Claude to review hazard content and destination activities.

  Claude · v42 review · Signed off 5C and 5F on v41. The duty logs, the response ticket and the runbook all work with keyboard and controller focus. The flag count is live. Fast travel to Copperline keeps the hotspot warning and the paused clock. Two fixes: the firewall review showed every rule numbered twice ("01 1. allow…"), so the log row now drops the rule's own number. The evil-twin hazard now grades `Network: wireless` (2.4), whose card describes exactly that attack, instead of `Unsecure networks: wireless` (2.2). Shoulder surfing (4.1 mobile hardening: screen lock) and juice jacking (5.6 removable media and cables) map correctly. The route puzzle is easy (one dead end per trip). Fine for a first version.

- [ ] **5G Pay and home (#13).** Add pay, commission bonuses and temporary contracts. Spending covers clothes, housing (apartment to house) and a home setup that grows from a PC to a home lab to a smart home, with security add-ons such as backup power or a safe room. Check: every purchase either uses or teaches a concept, nothing bought is required to pass a case, and the economy is simulated over 40 nights so it can't run away. Lead: Claude. Review: Codex.
  First version in v37. `home.js` pays $100 a night, plus $10 per campaign stopped, $20 for a correct case and $10 for a correct duty, into the 5E savings. Trials and debug runs pay nothing. Records has a Spend savings button. Eleven upgrades go from work clothes and a password manager, through a UPS, offsite backups, a home lab, an IoT network and a smart home kit, to a house with fencing and a standby generator. Each purchase asks its card's question. A right answer buys it and grades the card; a wrong one costs nothing. Some items need others first (the lab needs the UPS, the generator needs the house and the UPS). The only perk is the home lab's one extra starting focus, so nothing bought is needed to pass a case. Economy: the list costs $3,660. Perfect play needs at least 15 nights to buy it all, and base pay alone buys most of it by night 40. [Tests](tests/home.mjs) check the cards, the order, pay, the economy, the lab focus, and a purchase through Records into the save. Temporary contracts and a safe room are left for later.
- [ ] **5H Audio (#13).** Music, ambience and effects from permissively licensed sources (CC0 or CC BY), each recorded in a CREDITS.md with its source, licence and author. Add separate volume controls for music, ambience and effects. Check: every file in the repo has a credit row, the precache size stays reasonable for phones, and Reduce motion doesn't silence audio. Lead: open audio contributor. Neither agent should ship generated placeholder music without the owner's approval.
- [ ] **5I Learning-aware director (#13).** Choose duties, variants and difficulty from the player's card mastery, so practice targets weak objectives and progress stays steady instead of swinging. Check: in a simulated campaign, weak objectives turn up more often until mastered, and no night is harder than its pressure limits. Lead: Claude. Review: Codex.

  First version in v36. `director.js` turns card mastery into a weakness score per objective (0 mastered, 1 never seen). Routine items are drawn with weight 1 + 3 × weakness, using the same single random draw as before. After the first three nights, which still rotate, the duty whose objectives are weakest comes up. Twin share scales with mastery, from 25% for unknown objectives to 55% for mastered ones, so strong players read more carefully. Campaigns are untouched. [Tests](tests/director.mjs): with domains 1 and 2 mastered over 150 shifts, weak objectives go from 67% to 90% of routine items and back to 67% once everything is mastered. Each duty is chosen when its objectives are the weak ones. Correct and partial play take no damage on nights 6 and 12 with the director on. `tests/pressure.mjs` (no director) is byte-identical to main. Trials run without the director so playtests stay comparable.

### Issue coverage

| Issue | Items |
| --- | --- |
| #2 Review | 1G, 2B–2G, 4B–4C, 5B |
| #10 Mouse | 1A, 1B |
| #11 Animation | 1A (real idle on hardware with the owner) |
| #12 Variety | 4B, 5A, 5C |
| #13 Depth | 4A–4D, 5B–5I |
| #14 Pause menu | 1D |
| #15 Planning | How to track work, contributors, this table |
| #16 Clients pane | 1E, 1F |
| #17 Controller | 3A, 3B |

## Checks to include in implementation PRs

- Run `node test.mjs` with Node 22 or newer. Add a regression test for the changed behavior where practical. Record manual reproduction steps for what the suite cannot see.
- For interface changes, check desktop, portrait touch and short landscape layouts. Distinguish simulated input from physical hardware. Include screenshots or a short recording for visual defects.
- For shipped game changes, check old saves, export/import, matching `BUILD` and cache names, upgrade from the prior build and offline relaunch. Confirm the intended revision is running before recording results.
