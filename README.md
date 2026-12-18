# Night Shift · Lantern Security

A Security+ (SY0-701) study game: an open city, a night SOC shift worked through a terminal, forty story nights, and the whole 690-card deck scheduled like Anki. One canvas, no HTML UI.

This is the `secnet` rewrite. The previous game is archived on `main`.

- Play locally: `python3 -m http.server` then open `index.html`.
- Test: `node test.mjs` (Node 20+). A bot plays the whole game through the same commands the client sends.
- Plan, ownership and the front-end contract: [PLAN.md](PLAN.md). Handoffs: [AGENTS.md](AGENTS.md) (Claude → Codex), [CLAUDE.md](CLAUDE.md) (Codex → Claude).
