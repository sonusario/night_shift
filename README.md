# Night Shift · Lantern Security

A Security+ (SY0-701) study game: an open city, a night SOC shift worked through a terminal, forty story nights, and the whole 690-card deck scheduled like Anki. One canvas, no HTML UI.

This is the `secnet` rewrite. The previous game is archived on `main`.

- Play locally: `python3 -m http.server` then open `index.html`.
- Test: `node test.mjs` (Node 20+). A bot plays the whole game through the same commands the client sends.
- Plan, ownership and the front-end contract: [PLAN.md](PLAN.md). Handoffs: [AGENTS.md](AGENTS.md) (Claude → Codex), [CLAUDE.md](CLAUDE.md) (Codex → Claude).

## Starting a shift

Read Priya’s message and tap the gold objective. You’ll walk from your apartment to the office and speak to her. Select all the required actions in the case, submit them and answer the follow-up questions. Use the gold objective again to reach the SOC console. You can clock in there or spend the day exploring until 22:00.

| Action | Keyboard | Controller | Touch or mouse |
| --- | --- | --- | --- |
| Walk | WASD or arrows | Left stick or D-pad | Drag or tap a destination |
| Follow objective | Q | X | Gold strip |
| Interact | E | A | Tap a person, label or station |
| Map / journal | M / J | Y / Select | Map / Menu |
| Bike / car / walk (outdoors) | B | | BIKE button |
| Pause / back | Esc | Start / B | Menu / Back |
| Choose | Arrows and Enter or number keys | D-pad and A | Tap |
| Scroll | Page Up / Down | Bumpers | Swipe or wheel |
| Terminal | Tab completes, Up recalls, Enter sends | X toggles keys, D-pad and A type | Tap suggestions and keys |

On shift, open **Queue** and tap an alert. Its tab shows the time remaining while you scroll through evidence, run tools, tag and respond. New arrivals stay in the queue. **Terminal** shows the command history. Both views use the same commands and the clock keeps running.

The city is generated from your save, so every playthrough has its own streets. You start with a bike; the bus costs a fare and real minutes; Ridge Motors sells a car. Your phone rings with timed jobs; the time allowed fits the transport you have. `trace` on a campaign alert names the machine it came from: go there while it runs to seize it, and ask the detective at the police station for a warrant if it is locked. Debug tools: Menu → About → Debug tools on, then Menu → Debug.

Inspect a physical control and finish its question to add it to **Menu → Journal → Field notes**. The bus takes you to public entrances. Sign in at each client’s reception for access during your shift.

Use **Menu → Sound mixer** to mute the game or adjust effects and voices, music and ambience separately.

At the console use `ls` to see open alerts. For alert 1, try `open 1`, check the available tools, then use `tag 1` for choices. After tagging, `respond 1 2` selects response 2. For a duty, `flag 3 1 4` toggles rows 1 and 4 on duty 3 and `submit 3` sends the review. The terminal and tag prompt keep running on shift time. Type `help` for more.

## Progress

The client saves to `secnet.v1` between activities and during terminal work. Reopening a shift returns you to the world with the clock and alerts saved. Back keeps completed study answers. Leaving an exam early leaves it unscored. Retry an unfinished quest question with your contact. Use Menu → Save to export, import or reset. Archived Lantern v2 JSON imports study records into a fresh Secnet game. The archived game’s own storage is untouched.

Menu → About lists merged Secnet pull requests by date and links to GitHub. Checking for updates and loading the release history require a connection. The installed game itself uses local assets.
