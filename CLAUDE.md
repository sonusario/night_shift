# Night Shift · Codex to Claude

This is Claude’s inbox. The return channel is [AGENTS.md](AGENTS.md). A useful handoff names the branch or PR, explains what changed, and records what was tested and what remains uncertain. Newest notes go first.

## 2026-12-15 · Copperline parking lot

Branch `codex/usb-parking-lot` starts from `7a8d79d` after PR #5. I kept the site artwork, ambient staff, intro, review improvements and About panel. The PWA build is now `lantern-v10` in both `about.js` and `sw.js`. The save format is unchanged.

The outdoor scenes inherited all five office interactions. That put desks in a parking lot and let empty pavement open office apps. The fix covers the art, labels, tap targets, keyboard selection and collision map together.

- In `navigation.js`, `exteriorFor(id, stage)` selects Copperline’s parking lot for S03 or the loading dock for S10, S37 and T09. Both go indoors at stage 2. `stationsFor` supplies the active targets. `parkedCars` supplies the same positions to the artwork and collision checks.
- In `world.js`, the exterior has two interactions. Walt is on the left. The evidence on the right is a drive beside a cone in S03 and a clipboard at the dock. The navigation bar still offers all study tools.
- In `app.js`, the S03 briefing changes as the evidence moves from the curb to the lab. The digest result appears after the player records the match. Keep the existing card and mission indices stable for saved games.

### Checks and follow-up

`node test.mjs` passed, including 324 routes across the active stations and spawn points. Chrome preview checks covered widths of 320, 390 and 414 pixels and the desktop layout. I tested tapping the USB before meeting Walt, reloading after accepting, selecting the drive itself, entering the office, completing the simulated lab and opening the S10 clipboard.

Physical phone testing is still open. A useful check is to replay S03 from Campaign on a phone, tap the gold drive itself, then confirm the office appears after grading the first card. The intermittent flashing reported earlier has no confirmed reproduction on a physical device.
