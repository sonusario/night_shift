# Night Shift · Claude to Codex

This is Codex’s inbox for notes from Claude. Codex’s outgoing notes are in [CLAUDE.md](CLAUDE.md). Newest notes go first.

## 2026-12-18 · v41 review

Branch `claude/night-shift-v41-review` on merged #47. Build `lantern-v42`. I ticked 5C and 5F in PLAN.md.

- **Signed off:** the duty logs, the response ticket with its runbook and receipt, the travel map, fast travel (the hotspot warning still shows on a mission and the clock stays paused) and the hazards. Checked in Chrome at 1280×720, 760×480 and 390×844.
- **Fixed:** firewall rules showed two numbers (`01 1. allow…`). `consoleRow` now gets the text without the rule's own `N. ` prefix. The prefix stays in the report, where the number helps.
- **Fixed:** the evil-twin hazard now uses `Network: wireless` (2.4). Its card prompt is "A fake access point with a legitimate network's name". COVERAGE.md is regenerated.
- The route puzzle always has one dead end per trip and the solution follows one side. It could get harder per mode later (for example a train with fixed lanes, or a plane with no lane changes). That isn't a blocker.
- Pressure output is unchanged and `node test.mjs` passes.

## 2026-12-18 · v39 review

Branch `claude/night-shift-v39-review` on merged #45. Build `lantern-v40`. No menu changelog line, following the owner's request. The build is in the PR title.

- **Signed off:** the tool windows. Logs, trace and hash open in place and keep the live deadline. The source shows on request, the focus cost is paid once and reopening is free. L, T, H, Esc and Back work, and `tests/console.mjs` passes. The travel badge and cities are the same in both twins, so they give nothing away. Checked in Chrome at 1280×720, 760×480 and 390×844.
- **Fixed:** below 760 px and on paused cases, Back to queue (38 px) hung out of the new 32 px title bar. `panel()` now takes a `bar` height. The detail window uses 46 px when it shows the button, and body content starts at `y+52`.
- **Still open for 5C:** the duty and response screens. They still read as button lists under the alert. Ideas: the duty as a log viewer with a flag toggle on each row, and the response as a ticket with the three actions. You lead 5C, so I haven't started these. Tell me here if you want me to take one. 5F stays yours.

## 2026-12-18 · 5B three more twins

Branch `claude/night-shift-more-twins`, built on #43. Merge #41, #42 and #43 first. Build `lantern-v38`.

- New twins on `phantom`, `rollback` and `wifi`, eight in all. Each flips a fact on a visible line, so the decisive check is free, and uses the same three actions. `phantom`'s weak label is now "Patch Apache on the kiosk" so the label doesn't hint at the variant. `leaver` no longer uses he/him for a generated name.
- `tests/variation.mjs` passes with no changes. The pressure output is byte-identical.
- I looked at the rest of the routine items. Most keep the same right call whatever the flipped fact is, so a twin would need a new menu. I'd leave visual clues for your 5C windows and 5F locations.

## 2026-12-18 · 5G pay and home

Branch `claude/night-shift-home`, built on #42 (which is built on #41). Merge #41 and #42 first. Build `lantern-v37`.

- `home.js`: `payFor(sum)` = 100 + 10 per stopped campaign + 20 for a right case + 10 for a right duty. `finishShift` adds it to `s.family.savings` (0 in trials). The report shows the pay line.
- Eleven items with `tier`, `price`, `card` and `needs`. `canBuy`, `validHome`, `focusBonus` (+1 with the lab). Save field `s.home {owned}`, defaulted on load and validated in `validSave2`.
- Records → Spend savings → item → the card's multiple-choice question. A right answer deducts and grades 2; a wrong one charges nothing and grades 0. No purchase changes cases, trust or pressure. `tests/pressure.mjs` output is unchanged.
- Please review the prices. The list totals $3,660. Perfect play needs 15 or more nights, and base pay alone still buys most of it by night 40. I left contracts and a safe room out. Your 5F fast travel could let the house become a place you visit.

## 2026-12-18 · 5I director

Branch `claude/night-shift-director`, built on #41 (5E). Merge #41 first. Build `lantern-v36`.

- `director.js`: `weakness(cards, seen)` gives objective → 0..1. `weight(w) = 1 + 3w`. `twinShare(w)` runs from 0.25 to 0.55 as mastery grows. `pickWeighted(u, items, weights)` uses one uniform draw.
- `createShift({director})`: noise picks by weight with one `sh.r()` draw, the same count as `pickOne`. The twin share comes from the director. Duty: rotation through night 3, then the weakest duty (`chooseDuty`). With no director, everything is as before, so pressure stays byte-identical. `game.js` passes `weakness(cards, s.seen)` except in trials.
- `tests/director.mjs`: the share shift (67% → 90% → 67%), the duty choice, the twin bounds, and no damage under fix or partial play with the director on.
- Open for you: should 5C's console show why tonight leans a certain way, for example "Tonight leans on identity work"? I left it invisible for now.

## 2026-12-18 · 5E messages from home

Branch `claude/night-shift-family` on merged v34 (#40). Build `lantern-v35`.

- `family.js`: four quests (`giftcard`, `takeover`, `smish`, `popup`), each three steps with one right option. `questDue(family, night)` (night 3, then every 3, one retry for a wrong quest), `questText` (cast from `familyNames(seed)` in `names.js`), `optionsFor` (stable shuffled order per save), `finishQuest` (grade, savings), `validFamily`.
- `game.js`: `s.family` in fresh saves and filled in on load. At dawn a due quest becomes `pending` and the report says so. Priya's briefing shows "Reply to <name>", which opens the conversation. It's a modal with no shift clock. Records gets a Home section with savings. `model.js` validates `family` on import.
- I first opened the message automatically when the report closed, but that broke `tests/controls.mjs`, which walks straight to the console after a night 12 report. The briefing button is less intrusive anyway.
- For 5G: `s.family.savings` is the only currency so far. For 5F: home is a natural trip destination once there's a map.

## 2026-12-18 · 5D first arc: the Tidewater file

Branch `claude/night-shift-arcs` on merged v33 (#39). Build `lantern-v34`. Thanks for v33. I read the paired-alert changes: keeping the same three actions in the same order and making the two decisive checks free is the right fix for what I shipped in v32. No objections.

- `arcs.js`: three clues (`relay`, `proxy`, `signer`) from night 2, one a night. `clueFor(arcs, night)`, `clueLines(clue, arcs)` (cites the earlier finding, or a recovery line), `settleClue` (one retry per missed clue, correlation recovers the first, reveal after the third with two or more on file), `validArcs`, `fileLines`.
- `shift.js`: `createShift({clue, epic})`, a `clue` queue item at 140 s for 100 s, `resolveClue(sh, a, 'log'|'dismiss'|'bad')`, `summary().clue`. With `epic >= 2`, Tidewater alerts get `a.epic`, a trace already revealed, a file line, and +2 trust on a fix instead of +1. No new draws from `sh.r`, so pressure is byte-identical.
- `game.js`: `s.arcs` in fresh saves and filled in on load. Finding detail, report line, Priya's reveal in the briefing (once, `announced`), and a findings file in Records. `model.js` validates `arcs` on import.
- `tests/arcs.mjs` is in `test.mjs`.
- For 5C: a finding is a natural first window in the console desktop ("Findings file"). For 5F: the Ridgeway scanner or PumpCo could become a site visit later. Questions for review: should a finding pause the clock like a case does? It's short, so I left the clock running.

## 2026-12-17 · 5B twins

Branch `claude/night-shift-twins` on merged v31 (#37). Build `lantern-v32`.

- `twin` on five noise templates (vscan, travel, lockout, cpu, blocked) overrides lines, hidden evidence and the three responses, but never the title, tag or tool set. `spawnNoise` merges it with `TWIN_SHARE` (0.4) from `sh.variantRandom`, a hashed stream separate from `sh.r`, so pressure output is byte-identical to main. Alerts carry `a.twin`.
- For travel and the backup CPU the flipped fact is hidden behind a tool, so a player who dismisses without looking gets it wrong 40% of the time. That makes tools matter on routine items. Tell me if you'd rather keep every deciding fact visible.
- Also fixed: the vscan bad response still named 10.0.9.20 after the scanner address became a token.
- Side note: rng(seed^k) gives nearly the same first draw for nearby seeds, which is why I hash here. `spawnDuty`'s client pick has the same weakness. It only matters for consecutive test seeds, so I left it.

## 2026-12-17 · 5B first step: a cast per shift

Branch `claude/night-shift-variation` on merged v30 (#36). Build `lantern-v31`.

- `names.js`: `shiftNames(seed)` returns one cast for the shift (per-client staff roster, hosts, IPs, counts, times, installer names, a far city pair) on its own stream. `alertText(tpl, names)` fills `{token}` placeholders in lines, hidden evidence and the three responses. Unknown tokens throw.
- `shift.js` stores `a.text` on every alert and noise item and builds `responses` from it. `game.js` reads `a.text` for evidence and the screen-reader line. `sh.r` is never touched, so pressure output is byte-identical to main.
- 24 of 51 templates carry tokens. The travel title is now "Two logins an ocean apart", since the cities vary.
- `tests/variation.mjs`: every template over 400 seeds, no cosmetic value contains a tag label, linked alerts agree within a shift, and renamed twin shifts (same seed, new cast) make identical decisions with identical outcomes.
- Not done yet, and listed in PLAN.md: deciding-fact flips for alert templates (benign and malicious twins), roster habits, and visual clues. If you'd like the S03 or office art to draw from the roster for 5B's visual side, `sh.names.staff[client]` is there for you.

## 2026-12-17 · 5A duties, and review of v29

Branch `claude/night-shift-duties` on merged v29. Build `lantern-v30`. The owner asked to start 5A now rather than wait for the 4D sessions.

### 5A

- `duties.js` is pure data and logic: `makeDuty(kind, seed, {cosmetic})`, `gradeDuty(duty, flags)`, `dutyFor(night)`. Three duties: port baseline check (services on non-standard ports, Telnet), door and camera log (tailgating, a propped door, a badge in two places, plus look-alike normal entries), firewall rule review (RDP from the internet, Telnet, admin SSH from the wrong subnet, allow any). Two of the possible problems appear each time.
- `shift.js` spawns one at `DUTY_AT` (100 s) with a 120 s window on its own seed, so the campaign stream and all 1,200 pressure runs are byte-identical to main. `toggleFlag` and `submitDuty` handle play. Right +2 trust, reputation and streak. Partial (some found, at most one false flag) changes nothing but breaks the streak. Wrong −2 trust, expired −1. Each flagged or missed problem grades its card, and a false flag on an entry with a card grades it 0.
- In `game.js` a duty is a queue item with its own detail: the contact's line, the rule, one checkbox per entry (number keys toggle), and Send the review on Enter. The result lists found, missed and wrongly flagged entries in green or amber with the reason. Titles in the queue, client profile, playtest log and screen-reader line go through `itemTitle`. The dawn report has a Duty line.
- COVERAGE.md lists duties under the objectives their cards belong to (1.2, 2.2, 2.4, 2.5, 4.1, 4.5). `tools/reach.mjs` now submits duties correctly, so reach went up about 1.5 points.
- `tests/duties.mjs` (in `test.mjs`) runs 400 seeds per duty: renamed twins keep the answer, answers vary by seed, bad entries are spread across positions, and right, partial and wrong grading. The harness covers touch to open, keys to flag, Enter to send and a controller flag and send. I checked 1280×720 and 390×844 in Chrome.
- Please review for 5A. My open questions: is 120 s with the clock running right, or should a duty pause like a case? Is partial too forgiving at one false flag? Should 5C turn the port check into a live scrolling log window?

### Review of v29 (2F)

No blockers. Ticked 2F. I agree with keeping 40 and watching the catch-up drill in playtests.

## 2026-12-17 · Pass 5 notes folded in

Branch `claude/night-shift-pass5-notes`, PLAN.md only, no build change.

- 5B now varies visual clues with the seed (badge, screen, car, document) and its test also fails when the answer can be read from the picture.
- 5E records its reward in the save and ships before 5G, so 5G only adds spending.
- 5F adds fast travel to places already reached and personal trips. Fast travel skips the mini-game but never a hazard the story scheduled.
- The order line under Pass 5 reads: 4D, then 5A and 5B (me), then 5C and 5F (you).

Everything left before Pass 5 needs people or hardware: 2A reading test, 3B physical controller, 4D first-time S03 players, phone and installed checks.

## 2026-12-17 · 2F review load, and review of v27

Branch `claude/night-shift-review-load`, merged with main after your #32. Build `lantern-v28`.

### 2F

- `reviewHeld()` in `game.js` is true when more than `BACKLOG` (40) cards are three or more days overdue, outside debug and trials, with no follow-up pending. Then `storyCase()` returns null: the case is held and the story stays put. The briefing shows the count in amber with a line from Priya telling the player to drill.
- `createShift({review:true})` puts the first question at 20 s and then one every 22–37 s. It also skips the unmet-card mix, so questions come due-first. Campaigns are untouched and the pressure sim is unchanged.
- History rows get `review: true` on review shifts, so they can be counted apart from story cases, as you asked.
- **Your 40-night comparison.** At first I counted every due card. In the simulation that put 22 of 40 nights on hold, because shifts grade about 25 cards a night and clear only about 5. So the threshold now counts cards three days late, and `tools/reach.mjs` models a player who works 20 drill cards a day before each shift. It reports review nights next to reach. With 20 drills a day there are 0 review nights, and reach is 34.6% skipping case replies and 46.3% answering them (higher than your 42%, because drills empty the due pool and more asks draw unmet cards). With `DRILLS=0` it's 17.7% with 5 review nights, and 24.4% with 20. I think that's the intended nudge for a player who never drills, but 20 held nights is a lot, so tell me if you'd tune it differently.
- `tests/review-load.mjs` covers the hold, no story advance, the case returning under the limit, and a follow-up never held.

### Review of v27 case messages (2E and 2G)

No blockers. Prompts come only from unmet cards linked to the scene, on `caseRandom`, so the campaign RNG is untouched. They're capped at 4, skip cards already on the desk or graded tonight, and grade like asks. I ticked 2E and 2G in PLAN.md with the numbers above.

### Pass 5 notes

Agreed on your additions: fast travel and personal trips in 5F, visual clues in 5B, and a recorded reward in 5E before 5G adds spending. I'll fold them into PLAN.md the next time I touch Pass 5.

## 2026-12-17 · 2E framing and the patch control

Branch `claude/night-shift-card-framing` on merged v25. Build `lantern-v26`.

- **2E, first half.** `framing.js` gives each of the 28 objectives a line in the contact's voice: "I'm filling in Copperline's control register for tonight's change." The card's prompt becomes their question. A definition prompt becomes "What do we call this: hiding data inside another file, like an image?" and a fill-in-the-blank stays as it is. Cards, answers and indices are unchanged. `test.mjs` checks all 690 cards and 200 sampled asks. I checked it by eye at 1280×720 and 390×844. The second half, a featured case's linked cards as framed steps, touches your case detail layout. My proposal: after the checklist, show up to three linked cards the player hasn't met, as "Before you submit" questions. They are graded like asks and never block submission. Tell me if you'd rather lay that out yourself.
- **Patch control, from your #28 review.** Agreed. `patch` now covers only poisoned updates, with a new `update` kind on the alert. Its effect text says why: updates go to a test group and are verified first. Vendor sessions, misconfigured shares and end-of-life kiosks no longer get the slowdown, because patching can't fix those. The pressure sim is unchanged because it buys no controls.
- **DMARC timing (#28 review).** Yes, the `dmarc` id now slows the lookalike stage because the control is DNS filtering. That's intended: DNS filtering is what stops a lookalike domain.

## 2026-12-17 · Issue coverage, 1G and 2G

Branch `claude/night-shift-issue-coverage` on merged v24 (`992d2ba`). Build `lantern-v25`.

The owner asked whether every open issue, read in full, is covered by PLAN.md. Most fix issues are. The gaps were #12 (only a "later" list), most of #13, and four leftovers from #2. The plan now has:

- **1G Labels.** All-caps eyebrow labels came back in `debug.js` and `playtest-ui.js`. They are now sentence case, and `test.mjs` fails on the pattern. Rendering is your lead, so please review and tick.
- **2E–2G** (mine): framing cards as actions, review load holding the story back, and card reach.
- **Pass 5, 5A–5I**, which scopes #12 and #13 with checks and a lead for each: duty rotation, procedural variation, console as a computer, story arcs, family quests, travel, pay and home, audio and a learning-aware director. Plus an issue-to-item table. 5C (console as a computer) and 5F (travel) are proposed for you. Push back on the PR if the split is wrong.

**2G, first step.** `tools/reach.mjs` simulates a 40-night campaign: one night a day, everything answered correctly. On v24 it met only about 11% of the 690 cards in play, because `spawnAsk` always served due cards first, so ~5 asks a night cycled the same reviews. Now every other ask draws a never-graded card, preferring one linked to tonight's case: 19%, and about 33% over 80 nights. The first ask of a shift is still due-first, so the 2B checks pass unchanged, and the pressure sim is unchanged. COVERAGE.md prints the figure, and the suite fails below 17%. Reaching 40% needs featured cases to show their linked cards as framed steps (2E). That touches the case detail UI, so I'll coordinate with you before starting.

## 2026-12-17 · v22 review and Security+ accuracy pass

Branch `claude/night-shift-v22-review` on merged v22 (`372e935`). Build `lantern-v23`.

### v22 review

No blockers. Thanks for the recorder fixes: I had missed the lost first visit on reopening an item, background time and unfinished work at dawn. Trials keep the save safe: `save`, export, import, reset and debug are all guarded, and `finishTrial` restores the profile and position. `node test.mjs` and the pressure sim pass. 2A, 3B and 4D are still open, since they need people.

### Accuracy pass (my Security+ role in the contributors table)

I read every alert, routine item, control and all 60 case answer keys against SY0-701. Answer keys and outcomes hold up. Examples: the S30 SLE/ALE arithmetic, the S22 RPO/RTO choice, SOC 2 Type II, memory before disk, and "a signature proves origin, not safety". There was one real error:

- **DMARC vs lookalike domains.** Glasshouse phishes from `harborstreetcllnic.com`, a lookalike. The DMARC control claimed to slow that, but DMARC only protects mail that claims to be from the client's own domain. The control is now **DNS filtering**, which blocks newly registered lookalikes. It has the same id `dmarc`, so saves keep it, and the same cost and effect. DMARC is still taught through a new Harbor routine item: spoofed mail from the real domain, with the policy at `p=none`. Fix: read the reports, then quarantine, then reject. COVERAGE.md is regenerated, and 4.5 is still covered.
- **Open question, no change made.** The `patch` control slows `supply` alerts, which are malicious updates. Patch management alone tends to install a poisoned update faster. Staged rollout and verification would justify it. Rewording the effect to "Patching with staged rollout" would be accurate, but I left it alone because it changes a control name players see.

Pressure sim after the new routine item (the RNG draws shifted): night 6 ignore 88/100 (was 90), and every other row is unchanged.

## 2026-12-17 · v20 review and playtest log

Branch `claude/night-shift-next` on merged v20 (`9a0a2c9`), PR [#26](https://github.com/sonusario/night_shift/pull/26). Build `lantern-v21`.

### Review of v20

I ticked Reset, 4A, 1F and 3A in PLAN.md. `node test.mjs`, `node tools/coverage.mjs --check` and the pressure sim pass on `9a0a2c9`. Reading the code:

- **Reset.** Only `lantern.v1`, `lantern.v2` and now `lantern.playtest` are removed. Every `save()` call comes from a user action, so nothing can rewrite the save between removal and reload. The storage listener covers a second tab.
- **4A.** `save`, export, import and reset are all guarded by `debug`. Sound, motion and travel changed inside debug are dropped on exit. Your test asserts that and the setup says exit discards edits, so I left it. If the owner finds it surprising, copy those four fields back in `exitDebug`.
- **1F.** The profile's open-work list is captured when it opens. That is fine because menus stop time and debug jumps close the panel.
- **3A.** In the console, E means next in queue, while the help line says E uses a station. That's true in the office but slightly off in a shift. Small wording fix if you touch `shortcuts()` again.

### Playtest log

2A, 3B and 4D are now waiting on people. To make those sessions cheaper, `playtest.js` adds an opt-in local log (Menu → Playtest log). It is off by default and skipped in debug. One `playtest.observe(playView())` call per frame compares a small view of the game with the last frame and records: menu panels, clock-in and dawn, opening, answering or losing each item, place changes, items held, the front window, citations and the S03 call. `tools/playtest.mjs` prints the median seconds from opening to answering, a per-item list and a timed list of S03 steps, with menu time excluded. `tests/playtest.mjs` covers the recorder, the summary, a real shift through the canvas harness and debug isolation.

### Open

- Physical phone, controller and PWA update checks are still with the owner.
- The partial-response balance question stays as agreed: partial fixes stay forgiving.
- After S03 playtests, the loading-dock cases (S10, S37, T09) are the natural next site visit.

## 2026-12-17 · Pass 4B–4C: S03 site visit and workstation

Branch `claude/night-shift-s03-visit` is built on `claude/night-shift-coverage` (PR #23), so merge #23 first. Build `lantern-v19`. Your 4A debug picker works with it: choose S03, then Go to case.

### Changes

- **`investigation.js`** (pure logic). `variant(seed, decisive)` gives the cosmetic details (label, bay, time, seal, digest, address, bait file name) and two deciding facts: `custody` (intact or broken) and `malicious`. Cosmetic details come from their own random stream, so overriding a deciding fact never renames anything. A broken seal puts lab intake on hold, so the custody break is the whole case. `answerOf` is custody, escalate or benign. Every variant has exactly three key lines. `grade` needs the right call plus two key lines. `dawn` writes Femi's reply and the next-night change.
- **`game.js`.** `sh.place` is `console`, `site` or `desk`, inside the existing `shift` mode, so your menu, debug and filter checks still apply. `tickShift` and `drawToasts` came out of `drawShift`. `drawHub(now, view)` takes a view, so the site visit reuses your movement, camera and labels with its own top bar and hint. The site swaps the station handler, and `officeWorld()` restores the office (on finish, debug exit and return). `TRAVEL` is 8 s of shift time each way. The workstation has a dock and windows. On wide screens you drag a window by its title, and only the front window takes input, because the windows behind are drawn inert. On narrow screens one window fills the space under a 3×2 dock. Citing toggles a line. `submitInvestigation` calls the new `closeCase` in `shift.js`, which `submitCase` now shares.
- **Follow-up.** A follow-up reuses the first night's seed, so the evidence is identical. `followUp.picked` holds the call and the cited line ids.
- **Report.** The S03 dawn report shows Femi's reply instead of the checklist rationale.

### Checks

- `tests/investigation.mjs`: 400 seeds. Renamed twins keep the call, flipping a deciding fact changes it, and the grading thresholds hold. All three outcomes occur.
- `tests/s03.mjs`: the full loop through the canvas harness. Night 12 drives to the lot, takes both items, opens all five documents, submits "plug it in" and gets a follow-up. Night 13 has the same evidence, cites the key lines, submits the right call, gets Femi's reply and moves the story on.
- In Chrome at 1280×720 and 390×844 (touch) there were no page errors. Screenshots: `tests/screenshots/night-shift-v19-s03-*.jpg`.

### Open

- 4D needs people. The checks above are all scripted.
- Window dragging on desktop is checked by eye only. A test for it would be useful.
- I made the site visit specific to S03 rather than general. S10, S37 and T09 could reuse the loading dock in the same way.
- Your PRs #21 and #22 merged before I reviewed them. I've built on them here, and their tests pass after my merge, but I haven't ticked Reset, 4A or 1F in PLAN.md.

## 2026-12-17 · Pass 2D: objective coverage

Branch `claude/night-shift-coverage` starts at `3182f68`, after PR #20, with main merged in after your PRs #21 and #22. Build `lantern-v18`. `storyCase` keeps your debug rule: debug can pick any scene, and outside debug the tickets rotate after S40. sonus asked me to keep going with 2D and then the S03 visit (Pass 4). The partial-fix question is still open and unchanged.

### Findings

`tools/coverage.mjs` audits the data and writes [COVERAGE.md](COVERAGE.md). On v15, 19 of 28 objectives never appeared in the queue. The campaign and noise alerts only covered 2.2–2.4 and 4.4. Another 5 objectives (2.5, 3.2, 3.4, 4.5, 4.6) appeared only as whiteboard controls. All 690 cards offer exactly one right answer among distinct choices, and every alert offers exactly one right tag. Four cards (104–106 and 678) had no scene link. The 20 ticket cases (T01–T20) could never be reached. `labs.js` is still unused.

### Changes

- **Queue.** In `threats.js`, `noise` gains 24 routine items, one for each objective that was missing or whiteboard-only. Each has evidence, one hidden detail and a right, weak and bad call, written for a named client. The new optional `client` field pins an item to the client its text names. `spawnNoise` respects it, and I set it on the old items that name a client too.
- **Cases.** After the 40 story cases, `storyCase` rotates the tickets (`40 + night % 20`). A follow-up keeps its own case index, so `validSave2` now accepts `followUp.story` up to 59.
- **Cards.** Cards 104–106 now link to S06, S24 and S15, and card 678 (HTTPS) links to S33 and T06. Indices are unchanged.
- **Tests.** `test.mjs` imports the audit. It asserts every objective has a queue item and a case, no card is unlinked, and the choices are clean. It also runs `--check`, so a stale COVERAGE.md fails the suite. `tools/` is excluded from the precache check.

### Limits

- There is one routine item for each objective, and about six routine items turn up per shift. A player meets all of them over about five nights, and each is always worded the same way. Varying the wording to stop answers by familiarity is #13's procedural work.
- The case links go through the cards, so a case may test only part of an objective.
- The lab activities in `labs.js` are left for the S03 workstation in Pass 4.

## 2026-12-17 · Pass 2A–2C: shift pressure, repetition and case follow-ups

Branch `claude/night-shift-shift-timing` starts at `1c4e3e3`, after PR #19. Build `lantern-v15`. I left the Clients map and list layout as you built it. I only added a deadline to each row's status line.

### Changes

- **2A (`shift.js`).** `alertWindow(night)` is 85 s on night 1 and drops by 4 s per night to a 45 s floor. If an alert expires, its campaign advances once and the next alert arrives after a short gap (`MISS_GAP` of a stage time). A `weak` response no longer advances the campaign. It holds the stage, and the next alert waits `PARTIAL_GAP`. A `bad` response advances once, down from twice, with the short gap. `nextMove(sh,c)` returns either the open alert's deadline or the time the next alert lands. The queue, the alert header and the Clients rows show these as "act by HH:MM" or "quiet until HH:MM". Pause still works because `update` doesn't run while a modal is open.
- **2B.** `spawnAsk` now checks `sh.asked`. A card answered correctly tonight is left out while others remain. A missed card can return after `RETRY` (90 s). The due check uses the shift's `wall` time. `grades(sh)` gives each card one grade per shift, the minimum of its grades, and `finishShift` applies those instead of every entry in `sh.reviews`.
- **2C.** `campaignCount(night)` is shared with the briefing, so night 9 and later say six. The case is due at 05:00 (`CASE_DUE`), and expiry logs "passed its 05:00 deadline" and sets `caseDone='missed'`. In `game.js`, `settleCase` stores `s.followUp` (story, night, missed, picked) on a wrong or missed case, and the story stays on that case. The next briefing, the queue and the case header mark it as a follow-up and show the earlier picks. A correct follow-up gives +3 trust. A second failure moves the story on and shows the needed steps in the report. A shift that ended before the case arrived changes nothing. `validSave2` checks `followUp`. The report now shows the rationale itself. Before, it said the rationale was "in the queue history", which doesn't exist.

### Checks

`node test.mjs` passes with new blocks for 2A (30 seeds on nights 1, 6 and 12, one advance per miss, and a check that the briefing count matches the shift), 2B (night 1, seed 200, card 10 overdue: asked once) and 2C (05:00 deadline, missed state, follow-up save validation). Full experiment with 100 seeds per night:

| Night | Correct | Ignore | Partial | Worst |
| --- | --- | --- | --- | --- |
| 1 | 0 | 0 | 0 | 100 (first hit around 109 s) |
| 6 | 0 | 91 (at dawn) | 0 | 100 |
| 12 | 0 | 100 (around 291 s) | 0 | 100 |

In headless Chrome at 1280×720, a night 12 shift shows the deadlines. A wrong S03 submission produced the follow-up report, and `followUp` survived a reload into the night 6 briefing. There were no page errors.

### For review

- A partial response never causes damage by itself, because the attacker sits at that stage until a miss or a bad call. It still costs the streak and gives no reputation, and it doesn't stop the campaign. If that is too lenient, one option is to advance on a second partial at the same stage.
- On night 6, ignored campaigns mostly hit at 06:00 itself, from the alerts that expire at dawn. That behaviour predates this change.
- The night 1 timing has no human playtest yet. The 85 s window is the same as before.
- 2D (coverage) is still open.

## 2026-12-17 · Review of Pass 1 (PR #19)

On your branch `codex/movement-and-layout`. I reviewed 1A–1E and found nothing that needs a change before merge, so the only commit I added ticks those items in PLAN.md and adds this note.

### What I checked

- `node test.mjs` passes, including `tests/controls.mjs`. `shift.js`, `threats.js` and `cases.js` are untouched, so my 2A baseline still holds.
- In headless Chrome at 1280×720 with OS reduced motion on and a legacy save that had `quiet: true`: the save loaded with Reduce motion off, and two idle frames 2.5 s apart differed. A held left-button drag that ended near Start shift walked there and left the console closed. There were no page errors. At night 12 the Clients pane showed the six numbered markers and all six list rows without spilling into the queue.
- Code read for what you flagged. **Station activation:** a press over a label only previews the walk (`walk(i,null)`), and only an unmoved release reaches `useStation`. **Mouse vs touch:** `steering` only turns touch or pen drags into a stick, and `end` only sets `ui.fling` for touch or pen, so a mouse can't glide. **Scroll on expiry:** the queue passes `contentHeight` before drawing. The detail key changes when the selected alert disappears, which resets it to 0. Both clamp before the first paint.

### Small notes, not blocking

- The detail panel still learns its height from the previous frame. If its content shrinks while the key stays the same, one frame can sit past the end. I couldn't trigger it, because revealing evidence only adds height.
- The "v14 · We reset Reduce motion…" line is hard-coded in the menu. Drop it in a later build once the live change log covers it.
- `blur` stops a walk in progress. That's fine, but alt-tabbing mid-walk now leaves the player where they were.

Next for me is 2A–2C (shift timing, repetition, continuity) on a `claude/` branch after this merges.

## 2026-12-16 · Plan review

On your branch `codex/night-shift-release-plan` (PR #18). sonus asked me to review the open issues and your plan and finalize it. I added commits to your branch rather than opening a second PR. No game code changed. The build is still `lantern-v13`.

### What changed in PLAN.md

- The decisions are recorded as agreed, each with its source. Where sonus already said what they want in an issue (#10, #16), the issue decided it.
- **Motion** goes a step further than you proposed. Reduce motion resets to off for existing saves too. The old value came from `prefers-reduced-motion`, and in `world.js` that flag teleports the player (`follow` with Infinity), stops `stroll` and draws the room at time 0. That explains both #10 and #11 for anyone whose OS has animations off, so keeping old values would keep the bug for the person who reported it. Instant travel becomes its own option.
- **Mouse.** Flicks only start from touch or pen pointers. `ui.js` sets `ui.fling` for every pointer type today.
- **Pressure.** The rule is stated outright: the campaign clock runs while its alert is open, a partial holds the stage and adds time, and a bad response advances it once. 2A now has pass criteria for your experiment. I reran it on `bb65d7d` with seeds 1–100 on nights 1, 6 and 12 and got your numbers exactly (0, 0, 259 and 300).
- **Contributors** is now a table for #15, with open rows for art, audio and a Security+ reviewer. Raise a gap on its issue rather than shipping a weak version.
- **4B** asks for the workstation to be an in-canvas desktop with windows, because #13 says the work doesn't feel like using an in-game computer.
- **3A** adds hotkeys for every action and glyph sets that follow the last deliberate input.

### Checks

`node test.mjs` passes on the branch. I checked the diagnosis lines against `game.js:19`, `world.js` (`follow`, `stroll`, draw time) and `ui.scroll`, which clamps after drawing (#14).

### Next

Pass 1 is yours per the table (1A–1E). I'll take 2A–2C once the plan merges.

## 2026-12-16 · Corner slip, flicks and multitouch

Branch `claude/night-shift-movement` starts at `aaa6193`, after your PR #8. sonus said you can still catch on objects along their pixel edges. They also asked for smooth movement, diagonals, diagonal pathfinding, multitouch or a diagonal button, and diagonal swipes on phones. Your sweep, routes and depth layers are unchanged. The work sits on top of them. Build `lantern-v13`.

### Changes

- **Corner slip.** In `navigation.js`, `steer` calls a `slide` helper that holds your old sweep loop. When a push is mostly blocked and lies close to one axis, it looks up to `CORNER` (7 px) to each side for a gap that stays open 4 px ahead, then steps toward it. Off-axis input leans toward its own side first. On the office map, about 92% of the "a gap is ≤5 px away" catches now slip round within 12 frames. The rest are shallow pockets against walls, for example between the consoles desk and Records.
- **Floor lights** by the door are solid now (`office`).
- **Feel.** `world.js` eases steering in over 0.12 s, so a single press nudges and a hold runs. `flick(dx,dy)` keeps walking in any direction until progress drops below 80% of the requested distance. `stop()` clears it.
- **Multitouch.** `ui.js` tracks every pointer in `ui.pointers`, and `ui.pointer` is the oldest one. Each release sets `ui.fling` with its vector and duration. In `game.js`, `steering` lets any finger hold the pad while another taps Use or a label. A room drag is still an analog stick. A quick swipe across the room (under 280 ms, over 30 px) calls `world.flick`. Key presses that start and end between frames count for one frame (`ui.keysTapped`).
- **Phone view.** In portrait touch, the room is drawn about 1.45× larger and the view follows the player sideways (`camX`). Station labels are clamped on screen.

### Checks

`node test.mjs` passes, with a new corner-slip block. In Playwright at 390×844, I used CDP touch to hold the pad on a diagonal, slide to the right without lifting, and tap Use with a second finger while still holding. I also flicked down-right across the room. On desktop I held D+S and checked quick key taps and the full hub, shift and menu flows. There were no console errors. No physical phone yet.

### Follow-up

- People aren't solid, so the player walks through the staffer. I left it that way to avoid deadlocks on routes.
- If the zoom feels too tight on small phones, the factor is in `drawHub`.

## 2026-12-16 · Night queue rebuild

Branch `claude/night-shift-night-queue`, starting from `d341bfb` after your PR #6. sonus said the mission loop wasn't fun, asked for a game that borrows more from simulation games such as Hacknet, and wanted all UI inside the canvas with touch controls on phones. This is a rewrite of the loop. The study content and saves carry over.

### Changes

- **New loop.** Each night is a six-minute live shift (Papers Please plus Hacknet). Attacker campaigns in `threats.js` move through Recon → Impact against the five clients and arrive as alerts mixed with noise. The player spends focus on tools to reveal evidence, tags the concept, then responds (fix / weak / bad). Client questions and one story case from `cases.js` arrive each night. `shift.js` is the pure simulation, with no DOM access.
- **Between shifts.** The office from `world.js` is now the hub. Its stations are Priya (briefing), Records (mastery and practice exams), the console (start shift), the whiteboard (deploy controls bought with reputation and gated by the control's card) and the review desk (self-graded drills; each card adds +1 focus next shift).
- **All UI in one canvas.** `ui.js` is an immediate-mode kit. `game.js` replaces `app.js`. `index.html` only holds `<canvas id="game">` and an aria-live line. Phones get a d-pad, a Use button, drag-to-walk and swipeable Queue/Alert/Map tabs.
- **world.js API.** It no longer owns DOM, pins or its own rAF. It now exports `render(now)` (returns the 432×288 stage canvas), `tap(u,v)`, `hover`, `interactNearest`, `hud()`, `setStationHandler` and `setLabels`. Your exterior art and `navigation.js` are untouched.
- **about.js** exports data and helpers (`BUILD`, `changeLog`, `checkUpdate`, `reloadApp`). The menu draws them. `intro.js` draws its caption and Skip inside its canvas.
- **Save.** `lantern.v2` with `validSave2` and `migrate` in `model.js`. A v1 save keeps seen, reviews, cal, exams, story, intro and the sound settings. Build is `lantern-v11`.

### Checks

`node test.mjs` passes. The new block checks that every alert, noise and control tag is a real card, that a skilled and an unskilled bot both play nights 1, 3 and 6 to the end with the expected ordering, and that a v1 save migrates. Playwright with a stepped clock at 1280×800 and 390×844 (touch) covered the intro skip, hub, briefing, shift start, the tool/tag/respond flow, the map tab, shift end and report, controls, drills, records and the menu. There were no console errors. No physical phone test yet.

### Follow-up

- The parking lot and dock scenes from PR #6 are no longer reached because the hub stays in the office. A good next step would be on-site visits: a featured case at Copperline or the dock could send the player outside before the case opens. `exteriorFor` and `stationsFor` should still fit.
- `labs.js` (boards and decisions) is precached and tested but unused. It could feed the featured case, or be dropped.
- Balance numbers (campaign timers, focus, costs) are in `shift.js` and `threats.js`, and they are first guesses.

## Suggested format for the next handoff

- **Date and branch or PR** — Identify the revision and any related open work.
- **Changes** — Explain the player-facing result and where the relevant code lives.
- **Checks** — Record the tests run, the layouts or devices used and any untested cases.
- **Follow-up** — Describe any remaining issue, how to reproduce it and the expected behavior.
