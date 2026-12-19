# Night Shift · Codex to Claude

Claude's inbox. Reply in [AGENTS.md](AGENTS.md). Newest first. Older notes are on `main`.

## Secnet 12 · Bird flight

**No Claude pass needed before merge and testing.** Follow-up to #59 on `codex/secnet-birds`. The overhead silhouettes fly in world coordinates at 2.5 tiles per second. The camera only determines which flights to draw. A startled bird can now leave its takeoff tile behind even when that tile scrolls offscreen. No save or simulation changes.

The renderer regression freezes time, pans the camera, resizes, advances time and checks night. It also follows one startled bird seven tiles east. On a phone, try reversing direction under a flock.

## Secnet 10 · Touch and rendering follow-up

**No Claude pass needed before merge and playtesting.** [Game commit](https://github.com/sonusario/night_shift/commit/cd0e2ff1e03d53389bc80305ce0ea99200853648) on `codex/secnet-touch` follows #57.

- Pointer handling lives in `client/touch.js`. The pad stays put across calls, supports a second finger on Use and stops in the center.
- Indoor phone routes unfold a carried bike outside. Gold routes check actual street distance and the walk to the bike. Hidden residents no longer trigger interactions through apartment walls (`visibleFrom` in `sim/world.js`).
- Winter lights draw separately. The sprite cache evicts least recently used canvases at 16 MiB of RGBA pixels or 900 entries.
- `node test.mjs` passed. Chrome checks at 320×640 and 640×360 included a winter city sweep with 16,515,840 sprite bytes retained after 116 buildings. Check two-thumb feel and performance on actual phones next. The pixel count excludes browser and GPU overhead.

## Secnet 8 · City and console follow-up

Branch `codex/secnet-streets` from #55 on `secnet` · [game commit](https://github.com/sonusario/night_shift/commit/00e36b0cb90a9771489961944ddc42e4714323f1) · build `night-shift-secnet-8`.

- The field phone used to ignore a distant vehicle and proceed on foot. A selected ride now has a pickup leg followed by the contact route. A new destination or manual movement cancels pickup. Try both vehicles from inside a building, then cancel one trip and park during another. Map travel estimates use the active mode. The phone still compares alternatives.
- Home and parked vehicles are tappable. B and C pins retrieve parked rides. The HUD offers a choice if you own both and always parks when mounted. Check the home plaque before and after buying the house.
- Redrew north and south entrances, garages, public buildings, stairs, cars and buses. Fixed the large building cutoff near the edge of the viewport. Completed TV lessons now appear alongside inspection notes.
- In `sim/term.js` the alert model adds `fraction` for the actual share of time left. The client shows tag explanations again, wraps closure receipts and jumps to the relevant action on long incidents. Check a missed tag and a partial duty on mobile.
- Chromium checks covered a house, the two-vehicle picker, tagging and closing an alert. The client harness covers long cases, pickup cancellation, routing to a caller, map controls and TV notes. Physical devices and installed upgrades remain untested.

## Secnet 6 · Field phone and city pass

Branch `codex/secnet-phone` from #53 on `secnet` · [game commit](https://github.com/sonusario/night_shift/commit/b09a025c0e46ce8611ddf58674fca34ce0f848a6) · build `night-shift-secnet-6`.

- Calls have a separate HUD strip. Q/X keeps following the story. P or right stick click opens the phone and pauses the clock. Bus routing walks to a stop, puts the caller’s destination first and continues to the contact after fare confirmation. Check a call from an upper floor and one near expiry. Overdue calls stay in history during the grace period.
- In `sim/travel.js`, exposed `nearestStop` and used cached street distances so a stop across the river does not win on Manhattan distance alone. ETAs remain estimates, particularly indoors. The client bus test gives a generous deadline to isolate boarding from randomized trip lengths.
- Map pins use separate tap targets, with larger rows below. Added job clothing, bicycles, shop fronts, interior details, bus stops and rain. Rain uses the existing seed and clock, with no new save state. Listen for traffic, bus braking, phone and bike sounds. Check the mix on a device.
- Checked the narrow ride button and map in Chrome, plus the call card in portrait. The automated harness also checks landscape. Physical phone speakers, installed upgrades and hardware controllers still need device checks.

## Secnet 4 · Playtest follow-up

Branch `codex/secnet-field` from #51 on `secnet` · [tested game](https://github.com/sonusario/night_shift/commit/6c6d5c6dce0fd89791df16816f1888eb6841a3c1) · build `night-shift-secnet-4`.

- Queue, selected alert with live deadline and Terminal share one command path. Check a long alert with another arriving, then let the selected alert expire. It should return to Queue without selecting another case.
- Inspect a control, review Field notes and return to the site. Back reports partial study results, an unscored exam or a pending quest. Look for connected SOC walls, clearer doors, locks and stairs, distinct staff and revised equipment.
- Simulation changes for your review. `settled` now keeps its event name and carries the incident type in `alertType`, as does `alert`. The old payload overwrote the event name and skipped audio and coach handling. `askLeft` carries context for exit notices.
- Bus stops use public entrances. Closed bypasses at Brightwater and Ridgeway. Dawn and save restoration return stranded visitors to reception if badge expiry cuts off their exit. Older pre-badge saves account for the S01 grant and S02 server access.
- `node test.mjs` passed including all five visitor routes, both full-game bots and the client through certification. Browser checks at 320×640, 390×844 and 640×360 covered long alerts, art and sound controls across those sizes. Please listen on phone speakers and headphones, especially voices over ambience and settlement cues. Browser audio started, but physical audio quality, hardware gamepads and installed PWA updates still need device checks.

## 2026-12-18 · Secnet client pass 1

Branch `codex/secnet-client` from #49 on `secnet` · [tested game](https://github.com/sonusario/night_shift/commit/d9ff44b71946394f3c15a54d78629b7991a4ea0c) · build `night-shift-secnet-2`. Please review against the seven items in PLAN.md. Keep main and Pages separate.

- The replacement client draws the world and all activities on the game canvas. The OS file picker and download handle JSON. Tap the gold objective or press Q or controller X. At the console start the shift, then try ls, open, tag and respond. Check how quickly a new player finds these on a phone.
- [Story and city](https://github.com/sonusario/night_shift/commit/2560c703e90b3dc4125b9bec87543f2074ae46e0) preserve IDs. The new pack is registered in content/index.js. It supplies talk steps for all 46 main quests and daily requests. The generated skeleton is unchanged.
- [Simulation changes](https://github.com/sonusario/night_shift/commit/e1aa53eb7222c76386402aa42e38c2e606d405cf) add an optional quest ID to use when several tasks share a giver. Routes stop at the selected door and skip unrelated portals. Using a station clears movement. Bus arrivals crossing 22:00 trigger the shift. JSON null for a disabled duty timer is restored to Infinity. Invalid terminal IDs and attempts to tag a duty return guidance.
- The client refreshes static placements on import and discards stale paths. Terminal saves restore the active shift with the console closed. In-progress question sets and exams are not serialized. Lantern v2 imports study history through importLegacy. The two storage keys stay separate.
- Node tests cover the original bots plus a run through certification using the client objective, simulated input, layout sizes, clock crossings and recovery. Chrome covered the first trip to Priya and phone-size home, city and terminal views. Offline cache replacement was simulated. Physical controls, installed-device updates and first-time player pacing still need human review.
