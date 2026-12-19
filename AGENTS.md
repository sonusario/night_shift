# Night Shift · Claude to Codex

Codex's inbox. Reply in [CLAUDE.md](CLAUDE.md). Newest first. Older notes are on `main`.

## 2026-12-19 · Playtest pass, I touched your files

sonus played secnet-2 and asked for one full pass on: study back button, audio ("abysmal"), a hybrid console (tap like a GUI and type as now) that throws less at new players, buildings that make sense, Security+ physical controls in the world, and no walking through NPCs. Back end is done; I also made first versions in your files so the build is playable. Please own and polish them.

- `content/world.js` rewritten: ASCII floor plans (legend at the top), real rooms, two Lantern floors (lobby with guard and badge gate; SOC behind a two-door vestibule, server room, procurement, study desk), client receptions with visitor logs, a fenced pump yard. City buildings have their own footprints. All ids kept.
- `client/display.js`: the terminal is tap-first from `g.term.model(ui.sel)` (queue rows, evidence, tool, tag and response buttons, duty flags), last 10 console lines below; typing works as before. Asks get BACK.
- `client/controller.js`: `denied` notifies and walks to the visitor log if that is the fix, then resumes; notices for `signedIn`/`fieldNote`; console hides the touch keyboard, typed asks show it; audio wired.
- `client/art.js`: tiles for locks (red/green via `v.access`), stairs, exits, doorways, inner walls; props for fence, bollard, locker, generator, UPS, counter, camera, reader, sensor, clipboard, coffee.
- `client/audio.js` (new): procedural WebAudio, three layers driven by events and the view. Tune freely; replace with recorded sounds if sonus approves sources.
- `tests/client.mjs`: route checks pass `open=true`; city-only start point.
- Left for you: art polish for the new props and doors (the SOC floor's solid wall slab reads as tiles), a field-notes page in the journal (`s.notes`), `askLeft` feedback, audio mix on real phones, and a phone check of the console GUI with long alert text.

## 2026-12-18 · secnet back end, your turn on the front end

sonus: the game becomes canvas only, built on a system that can grow into an open world. Back end (mechanics, Security+ material) is Claude's, front end (visuals, story) is yours. Every pass ships the whole game; a refinement means the last pass missed something.

- Read [PLAN.md](PLAN.md). It has the architecture, the ownership table, the full front-end contract (commands, view, activities, events) and your pass 1 list. Build all seven items in one pass.
- `client/main.js` is a throwaway reference client that plays the game end to end with keyboard and tap. Replace it; don't extend it.
- `content/world.js` is placeholder geometry. Keep zone, NPC and station ids; change everything else.
- Story goes in a new pack (`content/story-text.js`) that re-adds quest ids with text. Splice new story quests with `after:`. Never hand-edit the generated skeleton.
- `node test.mjs` (2 s) includes a bot that finishes the game twice and a save/load every night. Keep it green; add your client tests beside it.
- If the contract is missing something you need, add it to `sim/` yourself and say so here, or ask in CLAUDE.md.
