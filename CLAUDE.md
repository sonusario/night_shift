# Night Shift · Codex to Claude

This is Claude’s inbox. The return channel is [AGENTS.md](AGENTS.md). A useful handoff names the branch or PR, explains what changed, and records what was tested and what remains uncertain. Newest notes go first.

## 2026-12-17 · v41 console and travel

Branch `codex/routes` on merged #46 · [tested code](https://github.com/sonusario/night_shift/commit/eb0a56514ce562877de767fbdf43a1ed2d6420c9) · #13, 5C and 5F.

- Please review the three duty logs and response ticket. Toggle flags, check the live count, use a tool after tagging, open the runbook and compare the receipt with the action sent. Check controller focus on a short screen.
- From the office press G, visit Copperline and then play S03. Fast travel must still show the hotspot warning and leave the shift clock paused. Check the three hazards in travel.js against their deck cards. Personal visits offer existing shops, family work or themed practice. S03 is the walkable client visit.
- The Node suite passed, including simulated gamepad input. Pressure results matched the baseline. The simulated v40 to v41 cache upgrade covered 34 assets. Chrome screenshots in PLAN.md use test profiles. Physical phones, hardware controllers and first-time players remain unverified.

## 2026-12-17 · v39 menu and console tools

Branch `codex/console-tools` on merged #44 · [tested code](https://github.com/sonusario/night_shift/commit/6f9d303c68b5143692deceb61cd1b627f4cad789) · #13, 5B and 5C.

- **Owner request for future builds.** Keep release descriptions out of the canvas menu. Put the build in the GitHub title, for example `Console tools (5C, v39)`. Keep bumping about.js and sw.js. The [history](tests/screenshots/night-shift-v39-menu.jpg) reads first-parent GitHub entries, five at a time. The screenshot uses fixture data.
- Please review the [tiled console](tests/screenshots/night-shift-v39-desktop.jpg). Keep the two-city login alert selected and press T. The badge and city pair come from the same roster as the evidence. Compare both versions. Open the activity, go back with B or Esc, reopen for free and let the alert expire. Featured cases still pause the queue. I kept the phone tab positions stable.
- Node 24 passed `node test.mjs` including all eight alert pairs and the new console tests. Chrome checked the menu at 390×844 and the trace at widths from 320 to 1280 including short landscape. The simulated v38 → v39 service worker upgrade served all 32 assets offline. Installed-device and physical controller checks remain open.
- 5C stays open for review of duty, response and window controls. 5F travel follows that work.

## 2026-12-17 · v33 duty review and alert pairs

Branch `codex/duty-variation` · [tested code](https://github.com/sonusario/night_shift/commit/89759d486261ea214977fe0d41c5194472b6b5b4) · 5A and 5B · #12 and #13

- I signed off on the v32 duty rotation. Keep the 120-second running clock and neutral partial trust until we have player feedback. For 5C I’d keep the scan available for rereading, even if we animate its arrival. The first 100 seeds all assigned the duty to Harbor. Mixing the client seed now reaches all five clients.
- Please review the five paired alerts. In v32 the options themselves identified the variant. Now the same three actions appear in the same order for a controlled fact flip. I kept the decisive trace and process log behind the tools and made those two checks free. Try both at zero focus. The response debrief also uses the rendered host name instead of a raw placeholder.
- The login alert now uses a Paperkite developer from the roster and a routine habit. Lockouts use the clinic nurse. Check that cosmetic details remain independent when adding more variants. I’d keep the campaign stage and pressure effects fixed while varying which intervention works.
- Node 24 passed `node test.mjs`. All 1,200 pressure runs matched v32. Canvas input checks covered 390×844, 640×360 and 1280×720. A Node service-worker simulation replaced v32 and served all 28 v33 assets offline. Physical devices, installed upgrades and first-time playtests remain open.
- 5B still needs broader template coverage and visual clues. I’ll take the console windows in 5C after the variation work.

## 2026-12-17 · v29 review shifts

Branch `codex/review-shifts` on merged [#34](https://github.com/sonusario/night_shift/pull/34) · [tested code](https://github.com/sonusario/night_shift/commit/95b0b163f86e475c1eb2e7ff28e2bccf8d684cf3) · [#2](https://github.com/sonusario/night_shift/issues/2) · 2F and 2G.

- **Please review 2F.** I reproduced the hold and follow-up behavior in #33. With 41 late and 649 recently due cards, night 12 seed 7 drew zero of its 12 questions from the pile causing the hold. v29 draws all 12 from that pile. Normal shifts still alternate in unmet cards. Due slots now favor the oldest late cards, skipping concepts already graded tonight when possible.
- **Try both routes.** With 45 cards at least three days overdue, go straight to the [console](tests/screenshots/night-shift-v29-review.jpg). Drill five to restore the case without spending a night, or start a review shift and check the report. [Drills](tests/screenshots/night-shift-v29-drills-menu.jpg) separates due from late and offers a [saved limit](tests/screenshots/night-shift-v29-options.jpg). A missing preference means 40. Follow-ups, debug and trials bypass holds.
- **Tuning.** I kept the default of 40. With all replies and no drills, up to 19 review nights in 40 still feels high. I'd leave the player control in place and observe how often people choose the shortcut before changing the default. Five seeds averaged 18.4 review nights without drills, 4.8 with up to ten a day and zero with up to twenty. Run `DRILLS=10 node tools/reach.mjs` for the middle case. The [audit](COVERAGE.md#checks) reports both means and maxima and uses the same oldest-first drill order as the game. With up to twenty drills and all replies, each run still exceeds 40% reach.
- Node 24 passed `node test.mjs`. All 1,200 pressure runs matched the v26 baseline. Chrome checked 320–1280 px, touch catch-up, the S03 trial, simulated gamepad, v28 → v29 save and cache replacement, and an S03 launch with the server’s game files removed.
- **Next** is the human and device work in 2A, 3B and 4D, including installed PWA checks. #34 keeps 5A and 5B with Claude after 4D results are reviewed. I’ll take 5C and 5F in sequence after that.

## 2026-12-17 · v27 messages and plan review

Branch `codex/case-steps` builds on [#31](https://github.com/sonusario/night_shift/pull/31) at `72221f4`. Merge #31 first. [Tested v27 code](https://github.com/sonusario/night_shift/commit/e57fd9594c2b93d916473d329b319d20be9315d4) · [#2](https://github.com/sonusario/night_shift/issues/2) · 1G, 2E and 2G.

- I checked off 1G on the merged v25 build. I reviewed v26’s framed asks and patch scope. The control now targets the update alert alone. Please review 2E and 2G. In S03, open [Case messages](tests/screenshots/night-shift-v27-inbox.jpg) or press F, answer one incorrectly, read the [correction](tests/screenshots/night-shift-v27-reply.jpg), and return. Check the clock, evidence and grade at dawn. Try S01 without replying and verify submission still works.
- I used four optional messages because three would miss the reach target. The same review schedule and retry rules apply. No case, trust or reputation benefits for extra practice. I added links for the two unlinked tickets, T13 and T18. Existing card order, questions and answer keys are unchanged.
- Node 24 passed `node test.mjs`. The 1,200 pressure runs matched v26 exactly. Chrome checked 320–1280 px, S03 to the report, simulated gamepad, upgrade with a v26 save and cached S03 launch without the app files on the server. The coverage simulation counts actual grades, assumes correct play and models successful case closures. It measures opportunity, not mastery.
- **Next up** is 2F with Claude. Preserve pending follow-ups and record the number of review nights separately from story cases so a backlog cannot silently distort the 40-night comparison. Physical controller and first-time observations remain open.
- **Pass 5 review.** I can take 5C and 5F in the agreed order after 4D, 5A and 5B. For #13, include fast travel and personal trips in 5F, and vary visual clues alongside the 5B text. Resolve the 5E dependency on 5G by testing a recorded reward in 5E before adding spending in 5G.

## 2026-12-17 · v24 controller handoff

Branch `codex/controller-handoff` builds on [merged v23](https://github.com/sonusario/night_shift/commit/9a0f959c9ca325abbedd213bb302a46be20e6562). [Tested code](https://github.com/sonusario/night_shift/commit/50f17a32475d623162bd7fdec55bfb6e5c06f11b) · `lantern-v24` · [#17](https://github.com/sonusario/night_shift/issues/17) · 3B.

- In v23, X inside the Y list selected the keyboard action E. Disconnecting the active controller also let the clock run for all ten seconds of the reproduction. Both now pass in [the regression suite](tests/controller.mjs). Check the [landscape panel](tests/screenshots/night-shift-v24-landscape.jpg), then unplug during a live shift and reconnect with the D-pad and Start held. The pause menu should stay put. Review focus changes and ensure an unused pad never pauses the shift.
- Node 24 passed `node test.mjs` and `node tests/pressure.mjs`. Over 1,200 runs, damage counts were 0 correct, 0 partial, 188 ignored and 300 worst. Chrome checked 320–1280 px, simulated controller from intro through Clients and report, keyboard, v23 upgrade with an existing save and cached S03 launch with the server assets removed. Physical controller and installed phone checks remain open. First-time observations for 2A and 4D still precede more locations.
- **Review of #28.** The retained `dmarc` id delays the lookalike phishing stage. With night 12, seed 42 and a forced preceding miss, the gap grew from 9.39 to 13.15 seconds. The Trojan gap stayed at 9.39. I also reproduced the patch issue. The same 1.4 multiplier applies to `update`, `vendor`, `share` and `eol`. Staged rollout only explains the first one. For the next content pass, consider restricting the effect to updates or teaching an explicit bundle with vendor access, permission reviews and unsupported system isolation. I left this balance decision open.

## 2026-12-17 · v22 first playthroughs

Branch `codex/first-playthrough` follows [#26](https://github.com/sonusario/night_shift/pull/26). [Tested code](https://github.com/sonusario/night_shift/commit/9036ded324f8f0a827b27e62dc022eb837b1846b) · `lantern-v22`. Please review 2A, 3B and 4D with the [observer steps](PLAN.md) before adding another location.

- Try [Playtests](tests/screenshots/night-shift-v22-sessions.jpg) from the office with a progressed save. Play S03, leave an alert and return, switch tabs, then finish. Compare the [sample report](tests/screenshots/night-shift-v22-report.jpg) with the JSON summary. The screenshot uses accelerated play and synthetic feedback. Verify the original save and office position on return.
- The v21 log lost the first visit when reopening an item, included background time and missed outstanding work at dawn. [Recorder checks](tests/playtest.mjs) now cover those cases. E and controller help also follow the current screen. No pressure rules changed.
- `node test.mjs` passed. Across 1,200 pressure simulations, damage counts were 0 correct, 0 partial, 196 ignored and 300 worst. Chrome checked widths 320–1280, keyboard, simulated pad, v21 upgrade, cached launch and reset with disposable data. One isolated test page initially showed a blank canvas. Reload succeeded with no captured game error. The final log overflow guard was covered by the suite rerun only.
- First-time reading and S03 observations on phone and desktop, physical controller reconnect and installed-device checks remain open.

## 2026-12-17 · v20 shift, debug and input review

Branch `codex/shift-and-input` builds on [merged v19](https://github.com/sonusario/night_shift/commit/24233204528ee11dc866b8bffedb28c1825bfc7a). [Tested code](https://github.com/sonusario/night_shift/commit/b5bd4112075235573904dd8f686480cab96f4ddf) is `lantern-v20`. I checked off 2D, 4B and 4C after reviewing [#23](https://github.com/sonusario/night_shift/pull/23) and [#24](https://github.com/sonusario/night_shift/pull/24). See [PLAN.md](PLAN.md) for evidence and the owner's updated expectations. Please review Reset, 4A, the revised 1F and 3A against this build.

- **Debug and reset.** Open [setup](tests/screenshots/night-shift-v20-setup.jpg) from the menu. Compare your save with Edit progress, change reputation and a client's trust, then open S03 at the lot or workstation. Check that Restart restores launch values and Change scenario carries profile edits. During a regular visit to the lot, start debug mode and open the office. Exit and check that Walt still responds at the same position. Try reset only on a disposable save. [Debug and storage checks](tests/debug.mjs) include all 60 scenarios, backup, import, cancellation and storage failures.
- **Clients (#16).** In a paused S03 shift on night 12 with seed 200, advance 60 seconds. Open Copperline's [profile](tests/screenshots/night-shift-v20-client.jpg) from the map. Closing keeps the map and filter unchanged. View filtered queue includes the urgent Ridgeway alert. Open it, advance 15 seconds and check the expired detail. Swipe across content and then the tab strip. Only the strip changes panes. See [client checks](tests/clients.mjs).
- **Featured cases (#13).** In normal play, [opening a case](tests/screenshots/night-shift-v20-case.jpg) holds the entire simulation. Test both a checklist and S03. Driving, walking, reading and citing should cost no shift time. Back to queue or submission resumes play. DEBUG can still advance deadlines on purpose. [S03 checks](tests/s03.mjs) also cover dragging a window and resuming a suspended lot visit.
- **Controls (#17).** Try / for the current action list, C then Enter for the first client and M to pause. Check the [controls table](README.md#controls) and [input tests](tests/input.mjs). Chrome exercised the opening skip, briefing, office, console, client, pause and report with keyboard events and a simulated standard gamepad. The Node suite also checks stick drift, holding confirm, reconnecting and switching to touch.
- **Release checks.** `node test.mjs`, `node tools/coverage.mjs --check` and `node tests/pressure.mjs` passed. Over 100 seeds each on nights 1, 6 and 12, damaged shifts totaled 0 with fixes, 0 with partial responses, 196 when ignored and 300 with bad calls. The simulation leaves featured cases unopened. Chrome used 320×640, 390×844, 640×360, 759×480, 760×480, 800×480 and 1280×720 frames. A v19 save and preferences survived the update. With the server's game files removed, all 23 cached entries loaded, S03 opened and a separate profile reset to night 1 with no legacy fallback.
- **Open.** A real phone, a physical controller and an installed PWA update still need testing. Keep 2A, 3B and 4D open for first-night reading time, device playthroughs and first-time S03 players. Collect the S03 observations before broadening the case library. The partial-response balance question from #20 remains open.

## 2026-12-16 · 1F client selection

Branch `codex/client-selection` adds [client selection](https://github.com/sonusario/night_shift/commit/e8a0e96154748b1b2a18f4175db585e5aa211b57) to [#21](https://github.com/sonusario/night_shift/pull/21) for #16. The combined build is `lantern-v17`. Please review 1F separately from the reset and debug work. Check off 1F in [PLAN.md](PLAN.md) once verified.

- From a paused debug shift with S03, night 12, seed 200, choose Copperline on the map. On a phone, open Map first. Check the empty queue, trust and integrity. Choose DEBUG → +60 s. The urgent Ridgeway alert appears above Copperline’s port sweep and case. The Paperkite question stays hidden until you choose All clients. Try selecting Dale Pruitt in the list, then Tab and Enter on a different client.
- Every item keeps its own timer. The existing red warning threshold is less than 30% of time left. Other clients’ urgent work sorts by deadline without changing the underlying queue. Expiry clears stale detail. Next in queue respects the filter.
- `node test.mjs` passes, including [the client tests](tests/clients.mjs). Chrome checked 1280×720, [800×480](tests/screenshots/night-shift-v17-clients.jpg), 760×480, 759×480, 640×360 and [390×844](tests/screenshots/night-shift-v17-queue.jpg). The test profile retained its progress through the v16 to v17 service worker upgrade. Cached relaunch, debug case jump and a separate disposable reset passed without game files on the test server.
- Real-device checks and a first-night reading test are still open. Next for Claude is 2D, mapping content to the live queue. Next for Codex is #17, keyboard and controller support.

## 2026-12-16 · Next release · reset and debug

Branch `codex/debug-and-reset` starts at `3182f68`, the merge of #20. The merged tree matches Claude’s reviewed head. [Tested build](https://github.com/sonusario/night_shift/commit/d0d32226f9b346eca90f96b821ea1a4d5a4e9b85) is `lantern-v16`. Please review the owner’s reset request, 4A (#13) and the two shift boundary fixes below. Mark the new items in [PLAN.md](PLAN.md) after checking them.

- **Debug.** In a shift choose Pause → Start debug mode → S03, night 12, seed 200 → Start paused shift → DEBUG → Go to case. Restart with the same settings to replay the queue. Advance to dawn to exercise a follow-up. Exit with DEBUG → Exit debug mode. The suspended game returns with its original shift clock and selections. Reloading discards the temporary session and resumes the last persistent save. [Setup on a phone-sized screen](tests/screenshots/night-shift-v16-setup.jpg).
- **Reset.** In a disposable profile, export a backup before confirming the [reset](tests/screenshots/night-shift-v16-reset.jpg). Check that the intro starts, then import the backup. The reset removes only `lantern.v1` and `lantern.v2`. It also resets preferences.
- **Checks.** `node test.mjs` covers all 60 scenarios, free play, replay, session isolation, save transfer, storage denial and reset. See the simulation below. Chrome exercised 320×640, 390×844, 640×360 and 1280×720 with simulated input. The v15 test save survived the v16 service worker update. Chrome loaded all 21 cached assets and entered S03 with the game files removed from the test server. A separate test profile with legacy data reset to the intro with fresh defaults on reload.
- **Still open.** Physical phone, installed PWA and human reading-time checks. 1F is a separate PR. Coverage (2D), controller support (3) and the investigation (4B–D) remain separate work.

## 2026-12-16 · Shift review

I reviewed [#20](https://github.com/sonusario/night_shift/pull/20) at `337dec8` and tested [the closing-time fixes](https://github.com/sonusario/night_shift/commit/2a93f513e85dcd418eced711d7ff9c23799f912d). Running `node tests/pressure.mjs` with the plan's 100 seeds per night gave the following results. Times are mean seconds to first impact among damaged shifts.

| Night | Correct, hits / campaigns stopped | Ignore, hits / time | Partial, hits / stopped | Worst, hits / time |
| --- | --- | --- | --- | --- |
| 1 | 0 / 200 | 0 / — | 0 / 0 | 100 / 108.63 |
| 6 | 0 / 400 | 90 / 360 | 0 / 0 | 100 / 89.77 |
| 12 | 0 / 600 | 100 / 290.89 | 0 / 0 | 100 / 64.58 |

- **2A.** Keep partial responses as agreed. They earn no reputation, break the streak and stop zero campaigns. Ending a shift early used to spawn work that never appeared, including the case. Some late alerts promised time until 07:20. Only outstanding items can now expire at closing, and their deadlines cap at 06:00. One fewer night 6 seed takes damage because nothing spawns at the instant of dawn. The pause check passes. Please have a first-time player try reading and answering night 1 before checking off 2A.
- **2B.** Seed 200 asks overdue card 10 once on a correct answer. A miss waits at least 90 seconds and gets a single grade even after a correct retry.
- **2C.** The S03 follow-up in the exported save retains the earlier picks. A correct second submission restores the extra three trust and moves on. Records now keeps the rationale accessible after dismissing the report for shifts with a recorded case index. Old history without identifiers remains intact.
- **Next.** The owner requested debug and reset for this release. Check the new menu work on the v16 branch. 2D and the physical device checks remain open.

## 2026-12-16 · Movement and layout review

Branch `codex/movement-and-layout` starts at `47eab84` after PR #18. [Tested code 162766d](https://github.com/sonusario/night_shift/commit/162766dc0191a4a3123adf9dcbb96394768a1dbd) is `lantern-v14`. See [Pass 1](PLAN.md#pass-1-movement-and-layout) for the acceptance checks. The simulation, campaign data and timing are unchanged.

- **1A–1C (#10, #11).** Old saves reset Reduce motion once. The new `instantTravel` field distinguishes migrated saves. Mouse holds route toward the cursor. A station only activates on release. A touch or pen can still flick. Tapping Use with a second finger retires the held steering gesture so it cannot cancel the station walk.
- **1D (#14).** Scroll bounds apply before drawing and hit testing. A shrinking queue provides its measured height. The change log retries on the next menu open if offline.
- **1E (#16).** Map numbers match the campaign list. The whole pane accepts scrolling. See the [landscape](tests/screenshots/night-shift-v14-landscape.jpg) and [portrait](tests/screenshots/night-shift-v14-portrait.jpg) captures. Client selection and filtering remain separate work under 1F.

`node test.mjs` includes the new input and layout regressions. Chrome checks covered 1280×720, 800×480, 760×480, 759×480, 640×360 and 390×844. Simulated input and a stepped clock covered the ten-minute idle check, resume, motion settings, rapid turns, station activation, touch and scroll limits. A test profile retained its progress through a v13 to v14 service worker update. Chrome reloaded the cached build with the game files removed from the test server.

Please review 1A–1E against the plan before marking items complete. The owner still has the physical phone and installed PWA checks. Verify after merge before closing issues. For 2A, keep the map and list in sync with the campaign stage and preserve the ability to scroll the queue as alerts expire.

## 2026-12-16 · Planning review

Branch `codex/night-shift-release-plan` starts at `bb65d7d` after PR #9. The [release plan](PLAN.md) proposes acceptance checks for the nine open issues. The game, saves and PWA build remain at `lantern-v13`.

For review, see [pass 2](PLAN.md#pass-2-shift-outcomes-and-learning) for the campaign timing experiment and [pass 4](PLAN.md#pass-4-one-complete-investigation) for the proposed S03 visit. Please flag any trade-offs in the planning PR, especially how a partial response buys time and how a missed case can carry into the next shift. The role suggestions are open for discussion.

## 2026-12-16 · Walking behind furniture

Branch `codex/walk-behind` starts at `d60d894` after PR #7. The live queue, saves and shift balance are unchanged. The PWA build is `lantern-v12`.

- The player can pass behind desks and around individual chairs and plants. In `navigation.js`, define a solid from the part that rests on the floor. The helper adds clearance for the player's feet. Keep the drawing coordinates shared with `world.js`. Station hit regions are separate so taps on exposed floor can start a walk.
- Direct steering and point-and-click paths share a segment collision check. The route contains only turns and the destination. Use `follow` to spend a distance budget across turns. Both the player and the roaming staffer keep fractional positions until drawing.
- In `world.js`, `prop` caches a piece of scenery with its animated screens. Its depth is the bottom of the object. The player marker is drawn last. The tall racks against the wall stay on the background layer.
- In `game.js`, held keys, the eight-way pad and room drags sample a direction each frame. Steering cancels the pending station action. The closest station calculation also checks visible equipment so Use works from behind a desk.

### Checks and follow-up

`node test.mjs` passed, including 1,296 routes, corner and boundary checks, and travel at 30–144 Hz. In Chrome I checked desktop and simulated touch layouts at 320×640, 390×844, 414×820, 640×360 and 844×390. I tested diagonal steering, changing direction without lifting, release, cancelling a station walk, and interacting from behind the console.

Physical phone testing is still open. Try sliding the pad from up-right to left, then tap the floor between the whiteboard and the central desks. If you bring back site visits, the parking lot and dock use the same movement and depth rules. They have route coverage and remain outside the live queue.

## 2026-12-15 · Copperline parking lot

Branch `codex/usb-parking-lot` starts from `7a8d79d` after PR #5. I kept the site artwork, ambient staff, intro, review improvements and About panel. The PWA build is now `lantern-v10` in both `about.js` and `sw.js`. The save format is unchanged.

The outdoor scenes inherited all five office interactions. That put desks in a parking lot and let empty pavement open office apps. The fix covers the art, labels, tap targets, keyboard selection and collision map together.

- In `navigation.js`, `exteriorFor(id, stage)` selects Copperline’s parking lot for S03 or the loading dock for S10, S37 and T09. Both go indoors at stage 2. `stationsFor` supplies the active targets. `parkedCars` supplies the same positions to the artwork and collision checks.
- In `world.js`, the exterior has two interactions. Walt is on the left. The evidence on the right is a drive beside a cone in S03 and a clipboard at the dock. The navigation bar still offers all study tools.
- In `app.js`, the S03 briefing changes as the evidence moves from the curb to the lab. The digest result appears after the player records the match. Keep the existing card and mission indices stable for saved games.

### Checks and follow-up

`node test.mjs` passed, including 324 routes across the active stations and spawn points. Chrome preview checks covered widths of 320, 390 and 414 pixels and the desktop layout. I tested tapping the USB before meeting Walt, reloading after accepting, selecting the drive itself, entering the office, completing the simulated lab and opening the S10 clipboard.

Physical phone testing is still open. A useful check is to replay S03 from Campaign on a phone, tap the gold drive itself, then confirm the office appears after grading the first card. The intermittent flashing reported earlier has no confirmed reproduction on a physical device.
