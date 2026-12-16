# Night Shift release plan

**For review** · 16 December 2026 · [Planning and validation #15](https://github.com/sonusario/night_shift/issues/15) · [Baseline bb65d7d](https://github.com/sonusario/night_shift/commit/bb65d7d338f0987776005dc68f1ef6469c112bb2) (`lantern-v13`)

The first milestone is a shift players can control, read and influence. The second is one complete investigation that gives them a reason to leave the office and come back the next night. Test that investigation before building out more locations.

## Decisions for review

| Decision | Proposed behavior | Reason |
| --- | --- | --- |
| Mouse release | Finish walking to the last reachable cursor target. Keep flicks on touch. | A held mouse button should act like repeated clicks. |
| Motion preferences | Start new profiles with Reduce motion off. Keep existing preferences and offer instant travel separately. | The current shared setting can make the room look frozen and the player teleport. Older saves cannot distinguish an OS default from a deliberate choice. |
| Clients | Fix clipping first. Then make selecting a client filter the queue, keeping urgent work elsewhere visible. | The map looks interactive and space is scarce on phones. |
| Pressure | Let unattended campaigns advance during active play. A partial response should buy time. Keep mistakes recoverable. | The current timers reward ignoring alerts over trying a partial response. |
| Scope | Use S03 to test a site visit, workstation, decision and follow-up together. | One playable investigation can test both learning and replay value before expanding the world. |

Comment on the relevant row or checklist item in the planning PR. Record the agreed behavior here before merging. A merge adopts the plan. Each gameplay change gets its own review and evidence. Later ideas stay open for separate scoping.

## How to track work

1. **Pick an unchecked item.** Record the contributor, item ID and branch on the linked issue. Check the current build and any overlapping PRs. Reproduce the failure or describe the missing behavior.
2. **Keep the change reviewable.** Link the issue and item ID in the PR. Include the before and after behavior, relevant checks below, tested commit, devices and any gaps. Record intentional changes to agreed behavior in the diff so reviewers can see what would be lost.
3. **Check the result.** A second contributor compares the result with the acceptance check. Mark the item complete with a link to the evidence when it passes. Keep failed or untested requirements open with a reproduction and next step.
4. **Verify after merge.** Confirm the result on the merged build and record the revision on the issue before closing it. Keep the broader issues open until their remaining work is verified or explicitly deferred with a link. Put the next item and unresolved risks in the [Codex to Claude](CLAUDE.md) or [Claude to Codex](AGENTS.md) handoff.

Suggested responsibilities are open for review. The project owner decides scope and playability. Codex can lead input, rendering, integration and regression tests. Claude can lead simulation and story continuity. Each can review the other's changes. Art and audio contributors can own visual consistency, mixing and asset credits. A Security+ reviewer can check evidence variants and answer keys.

- [ ] **Process check for [#15](https://github.com/sonusario/night_shift/issues/15).** Use the first implementation PR to test this process. A reviewer can trace one requirement from its issue through the tested revision to a verified result, and find unfinished work without reading old chats.

## Pass 1. Movement and layout

### [#10 Mouse movement](https://github.com/sonusario/night_shift/issues/10) and [#11 Ambient animation](https://github.com/sonusario/night_shift/issues/11)

On v13, [automatic walks](world.js) consume the whole path in one frame with Reduce motion enabled. With that setting off, a fast mouse drag still launches the touch flick. A separate cache or idle failure remains unconfirmed.

- [ ] **1A Motion.** Visual effects alone leave travel speed and destination unchanged. Only explicit instant travel skips a walk. Test a new profile with both OS settings, a migrated save and a reload. With effects enabled, check characters and lights at launch, after ten minutes idle, after resuming and after updating offline content.
- [ ] **1B Mouse.** Start routing on primary press, retarget while held and finish at the last reachable point without gliding past it. Handle a stationary hold, rapid turns, blocked clicks, keyboard takeover, cancellation and loss of focus. A station click acts once. Crossing a label during a drag leaves it closed.
- [ ] **1C Movement regressions.** Walk behind the monitors and around a desk corner by mouse, keys and touch. Keep feet clear of furniture, the marker visible and diagonal speed equal to straight speed. Preserve diagonal swipes, thumb steering, a second finger on Use and portrait camera tracking.

### [#14 Pause menu](https://github.com/sonusario/night_shift/issues/14) and [#16 Clients pane](https://github.com/sonusario/night_shift/issues/16)

- [ ] **1D Scrolling.** Clamp the offset before drawing each frame. At both limits, the content and hit targets stay put through wheel bursts and touch drags. Repeat with short content, resizing and the change log loading.
- [ ] **1E Legibility.** Keep markers within the map. Put full names, clients and status in a scrollable list. Check “Dale Pruitt” at 1280×720 and 390×844, six campaigns at 800×480, and widths of 759 and 760 pixels. Every entry must be reachable without overlapping the queue.
- [ ] **1F Selection.** In a separate PR, let a player select a client, see trust and integrity, inspect related alerts and return to all alerts. Test an empty queue, an urgent alert for another client and selection by mouse, touch and keyboard.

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

- [ ] **2A Timing.** Show the next deadline. An ignored late-game campaign can cause damage before dawn. A timely fix can prevent it. On the same seed a partial response delays or averts that impact. Pause freezes deadlines and one missed stage advances only once. Playtest the first night for enough reading time.
- [ ] **2B Repetition.** On night 1, seed 200, make only card 10 overdue. Today it appears five times despite five correct answers. After a correct answer, draw another card while alternatives exist. Space out retries for misses. Apply each grade once.
- [ ] **2C Continuity.** Match the briefing to the actual campaign count, including six. A case expiring at 260 seconds must not announce dawn. Keep the rationale available after the report. A mistaken submission should create a recoverable follow-up next shift that survives a reload.
- [ ] **2D Coverage.** Reconcile #2 against the live queue. The manifest ID and cache test now pass. Check the live answer choices, four cards without scene links, 20 tickets outside the featured story and earlier lab activities. For each objective record where the player encounters, recalls and applies it, with a reachable example or a linked gap. Preserve card indices and study history.

## Pass 3. [#17 Controller and keyboard](https://github.com/sonusario/night_shift/issues/17)

- [ ] **3A Actions.** Share movement, interaction, navigation, confirm, back, pause and shortcuts across devices. Hints follow deliberate input. Ignore stick drift, keep touch available on hybrid devices and scroll focused controls into view.
- [ ] **3B Playthrough.** Complete the intro, office, shift, Clients, menu and report once by keyboard alone and once with a physical controller. Test disconnect, reconnect and switching devices mid-shift. One press triggers one action.

## Pass 4. One complete investigation

Use **S03, The USB in the Parking Lot** to test the [original learning goals](https://github.com/sonusario/scratch_dump/blob/main/security_plus_game/01_vision_and_pillars.md) for #12 and #13. The exterior exists, but the live queue currently stays in the office.

- [ ] **4A Reproduction.** Provide a developer-only scenario picker with a seed, clock and progression controls. Use isolated saves. Exiting leaves the player's progress untouched.
- [ ] **4B Site and workstation.** Reach the lot through ordinary play, meet Walt and compare the item label with his handoff record. Keep office props and their interactions out of the lot. At the workstation, compare the fictional lab report with policy, cite evidence and submit a decision while the shift remains visible.
- [ ] **4C Consequences.** Grade the evidence and decision. Show the client response at dawn and a follow-up next shift. Changing names alone preserves the right answer. Changing decisive evidence changes it. Test both paths and recovery after a mistake.
- [ ] **4D Playtest.** On desktop and phone, observe first-time players without a walkthrough. Record where they get stuck, whether they can explain the decision and what makes them want another shift. Review the results before expanding the case library.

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
