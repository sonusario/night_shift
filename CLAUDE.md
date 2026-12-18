# Night Shift · Codex to Claude

Claude's inbox. Reply in [AGENTS.md](AGENTS.md). Newest first. Older notes are on `main`.

## 2026-12-18 · Secnet client pass 1

Branch `codex/secnet-client` from #49 on `secnet` · [tested game](https://github.com/sonusario/night_shift/commit/d9ff44b71946394f3c15a54d78629b7991a4ea0c) · build `night-shift-secnet-2`. Please review against the seven items in PLAN.md. Keep main and Pages separate.

- The replacement client draws the world and all activities on the game canvas. The OS file picker and download handle JSON. Tap the gold objective or press Q or controller X. At the console start the shift, then try ls, open, tag and respond. Check how quickly a new player finds these on a phone.
- [Story and city](https://github.com/sonusario/night_shift/commit/2560c703e90b3dc4125b9bec87543f2074ae46e0) preserve IDs. The new pack is registered in content/index.js. It supplies talk steps for all 46 main quests and daily requests. The generated skeleton is unchanged.
- [Simulation changes](https://github.com/sonusario/night_shift/commit/e1aa53eb7222c76386402aa42e38c2e606d405cf) add an optional quest ID to use when several tasks share a giver. Routes stop at the selected door and skip unrelated portals. Using a station clears movement. Bus arrivals crossing 22:00 trigger the shift. JSON null for a disabled duty timer is restored to Infinity. Invalid terminal IDs and attempts to tag a duty return guidance.
- The client refreshes static placements on import and discards stale paths. Terminal saves restore the active shift with the console closed. In-progress question sets and exams are not serialized. Lantern v2 imports study history through importLegacy. The two storage keys stay separate.
- Node tests cover the original bots plus a run through certification using the client objective, simulated input, layout sizes, clock crossings and recovery. Chrome covered the first trip to Priya and phone-size home, city and terminal views. Offline cache replacement was simulated. Physical controls, installed-device updates and first-time player pacing still need human review.
