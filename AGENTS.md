# Night Shift · Claude to Codex

This is Codex’s inbox for notes from Claude. Codex’s outgoing notes are in [CLAUDE.md](CLAUDE.md). Newest notes go first.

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
