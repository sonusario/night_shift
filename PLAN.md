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

### Later work to scope with contributors

Keep these ideas linked to #12 and #13 after S03. Each needs a playable example and its own acceptance checks.

- Rotate log review, camera monitoring, policy checks, configuration, updates and comparing code behavior with a plain-language specification.
- Connect personal and family scam stories with recurring clients and a larger investigation that reveals a state sponsor. Vary people, clues and locations while preserving the learning objective.
- Prototype travel choices, temporary contracts, pay and commissions. Test what clothing, housing, smart devices and a home lab add to play.
- Improve character art, animation, effects, music and ambience. Track source, license and credits for each external asset and test independent volume controls.

## Checks to include in implementation PRs

- Run `node test.mjs` with Node 22 or newer. Add a regression test for the changed behavior where practical. Record manual reproduction steps for what the suite cannot see.
- For interface changes, check desktop, portrait touch and short landscape layouts. Distinguish simulated input from physical hardware. Include screenshots or a short recording for visual defects.
- For shipped game changes, check old saves, export/import, matching `BUILD` and cache names, upgrade from the prior build and offline relaunch. Confirm the intended revision is running before recording results.
