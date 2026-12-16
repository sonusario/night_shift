# Night Shift

An independent Security+ SY0-701 study RPG based on [the Night Shift design and objective tables](https://github.com/sonusario/scratch_dump/tree/main/security_plus_game). The original pixel artwork is drawn on a canvas. Everything runs locally in the browser. No API keys, external dependencies, build step or backend.

## Play

Serve this folder over HTTP on localhost or HTTPS. With Python 3 run `python -m http.server 8080` and open http://localhost:8080/. ES modules, the deck and the service worker need a web server.

For GitHub Pages, commit these files to the repository root with index.html at the top level. Choose Settings → Pages → Deploy from a branch → main → / (root). The app uses relative paths for repository subdirectories. Visit the HTTPS address online and wait for the service worker to cache the game before testing offline. Open the gear menu for installation and save transfer. The browser controls installation availability.

Walk with WASD, arrows or a tap. Press E near a station or tap the gold action label. The gold action button walks to the current task. Use Campaign to resume the story during side work. Reviews offers recall, typed and choice practice. Practice exams use raw scores. They are independent study exercises, with automatically selected distractors, and do not predict certification results.

## Storage and updates

Progress lives under lantern.v1 in localStorage. Export a JSON save before moving between origins. After changing any file, bump the cache name in sw.js and BUILD in about.js together (the tests check they match). Add new static assets to the precache list. Host separate copies on separate origins if independent saves are needed.

## Source guide

- app.js handles the campaign, controls, console screens, exams, save files and events.
- navigation.js defines active stations, walking paths and collisions for the office, parking lot and loading dock.
- sound.js synthesizes the effects on device. Adjust their volume in Settings.
- world.js renders each site's room and view, the Copperline parking lot, the loading dock, the cast and the ambient life (traffic, live screens, staff on shift). Reduce motion freezes it.
- about.js holds the About panel: links, the live change log, Check for update and Reload.
- intro.js plays the opening scene on first launch. Settings → Replay intro shows it again.
- content.json contains 40 story missions, 20 tickets and 690 prompts drawn from the owner's objective map. Card tuples hold the objective, concept, mission links, prompt and answer. Preserve array indices for existing saves.
- cases.js contains the work orders, evidence, solutions and feedback in mission order.
- labs.js adds 25 assignment boards and 15 decisions. The USB simulation lives in app.js.
- model.js contains the scheduler, question selection, scoring helpers and save validation.
- Run `node test.mjs` with Node 22+ for content, exam, scheduling and manifest checks.

## Development handoffs

- [Codex to Claude](CLAUDE.md) records the latest Codex changes and checks.
- [Claude to Codex](AGENTS.md) is the return channel for Claude’s notes.

These are shared development notes. The current branch and its tests are the reference if a note has gone stale.

## Scope

This web edition shares office geometry across clients and uses scripted case simulations and a limited fictional terminal. The scheduler grows intervals by rating, with ten-minute relearning. It does not implement FSRS. The larger design's general network simulator, full desktop application suite, distinct multi-room client campuses, external deck imports, and full acronym expansion system remain outside this edition. Some study examples use shorthand from the source tables and have not been independently audited. No real systems are contacted.
