# Night Shift · secnet plan

`main` is the archive (lantern-v42, still live on Pages). `secnet` is the rewrite and is permanent. When secnet is ready, sonus decides whether it replaces main.

## Rule for every pass

Each pass ships the whole game, not a step toward it. A later pass exists only because an earlier one missed something; it fixes that and anything else still missing in the same pass. Most important first: a player can start, play every night, learn the whole SY0-701 deck, pass the exam and see an ending.

End every Codex pass by saying whether Claude needs another pass before sonus merges and starts playtesting. If so, name the blocker.

## Shape

One canvas. No HTML UI, no DOM widgets, no web-style panels layered over a game. Everything the player sees is drawn in the game's own visual language: dialogs, terminals, menus, keyboards and maps belong to the world.

```
sim/      mechanism (Claude). No DOM, no canvas, no content. Node-testable.
content/  policy and data. Rules, cards, threats, quests, maps.
client/   presentation (Codex). Canvas renderer, input, audio, story staging.
```

Mechanism vs policy: `sim/` never names a card, client, quest or number. Every tunable is a `rule` in `content/index.js`. Every definition goes through `sim/registry.js`.

| Owner | Files |
| --- | --- |
| Claude (back end: mechanics, Security+ material) | `sim/*`, `content/{index,cards,cases,syllabus,threats,duties,names,home-items}.js`, `test.mjs`, `tests/bot.mjs` |
| Codex (front end: visuals, story) | `client/*`, `content/world.js` (maps, placement, looks), story text and new story quests in `content/story-*.js`, assets, `sw.js` list |

Either may touch the other's files to fix a bug; say so in the handoff.

## The game (as built in sim/)

- **Open world.** Zones are tile maps joined by doors. Lantern City is generated from the save seed (`content/city.js`, WFC road network, river, ~190×130 tiles, open border, every building walkable round): flats with neighbours' units, shops, offices, police, a car dealer, internet cafes, libraries, warehouses, parks, plus the fixed story buildings. ~125 citizens live, work shifts and go out (`sim/people.js`, not saved). Walk, ride the starter bike, take the bus (fare, real minutes) or buy a car (`sim/travel.js`).
- **Field work.** Timed onsite jobs ring during the day, placed so the deadline fits the transport the player has now (`sim/field.js`, `content/field.js`). Campaign traffic comes from real machines (`origin`): trace names them, a live machine can be seized (a fix), locked places need a warrant from the detective.
- **Debug.** Menu → About → Debug tools, then Menu → Debug: jump to any story quest, set time, money, shift, teleport.
- **Day.** 06:00–22:00. Main quest steps, daily client requests, side tickets, studying, shopping. Activities pause the clock.
- **Night shift.** 22:00 starts the shift wherever the player is; the SOC console is where the work happens. Campaigns walk Recon → Impact against clients; noise (with twins) and a duty fill the queue. All work is in the analyst terminal: `ls open logs trace hash tag respond flag submit clients controls deploy status`. Tag first (typed, or choices), then respond. Pressure rules from v13 kept: fix pushes back, partial holds, bad/missed advances, impact costs trust and reputation. Three fixes beat a campaign.
- **Story spine.** 40 main quests (legacy S01–S40) plus four act reviews, the certification exam and an ending. Each main quest: talk to the contact, solve the case (PBQ), answer three cards in context, work that night's shift, debrief with Priya. Act finales need that act's campaign beaten (S06 zer0cool, S15 drift, S24 Glasshouse, S33 Pruitt, S40 Tidewater).
- **Study.** FSRS-style scheduling on real time. Cards are asked as choice until learned, then typed. Daily requests (one per contact, repeat each day) mix 2 unmet cards + 1 due, which is how the deck gets met. Study desks drill due cards. Noise selection is weighted toward weak objectives. Act reviews (20 q, 700) and the final (90 q, SY0-701 domain weights, 5 PBQs, 750 on a 100–900 linear scale). A failed exam waits one night.
- **Economy.** Pay per shift, quest and request rewards. Controls (procurement at the office) and home upgrades (laptop at home) are bought by answering their card; a wrong answer costs nothing.
- **Ending.** `trusted`, `kept` or `thin` from average client trust. Codex writes them.

## Front-end contract

```js
import {createGame} from './sim/game.js'; import {packs} from './content/index.js'
const g=createGame({packs,save:localStorage.getItem('secnet.v1')})   // throws on a bad save
// each frame
g.do({t:'walk',dx,dy}); g.step(dt); const v=g.view(); for(const ev of g.drain()) react(ev)
localStorage.setItem('secnet.v1',g.save())   // when g.stack is empty
```

**Commands** `walk{dx,dy}` `walkTo{z?,x,y}` `use{id?}` `next` `answer{value}` `term{line}` `close` `buy{id}` `travel{zone}` (a place id) `ride{mode}` `sleep` `clockIn` `debug{op,…}`. Terminal also takes `pick <id> <n>` (tag with the n-th choice; typed tags grade higher). Helpers: `g.term.model(sel)` (tap-first console: `{clock,focus,alerts[{id,title,client,type,left,urgent,tag,line}],detail{lines,revealed,tools[],tags[]|responses[],duty?,submit?},quick[]}`, every button is `{label,line}` to send through `term`), `g.term.complete(prefix)`, `g.world.path/route`, `g.quests.where(questId)` for markers, `g.mastery(obj)`.

**View** `zone` (def + map rows) · `ents` in zone (`pos, name, look, npc?, use?`) · `player` · `clock` (minutes) · `night act money rep trust focus shift` · `activity` (top of stack) · `tracker` (open quests, main first, `{title, do, where, blocked}`) · `nearest` usable · `ending` · `access(need)` (true if the player may pass a lock).

**Activities** (render the top one; it owns input)

| kind | fields | input |
| --- | --- | --- |
| dialog | `name lines i` | `next` |
| ask | `title questions i feedback done result exam partial leavable` (`close` leaves: study keeps answers, a quest ask or exam is not attempted) · question `{kind card/case/tag, mode choice/typed/select, prompt, evidence?, options?, answer}` | `answer`, then `next` |
| terminal | `lines` (scrollback) | `term`, `close` |
| report | `title rows summary` | `next` |
| shop | `items[{id,name,price,owned,note}]` | `buy`, `close` |
| travel | `zones[{id,name}]` | `travel`, `close` |
| notice | `text` | `next` |

**Events** `call callDone callMissed traced seized seizeFailed warrant rode ride tool` `entered arrived blocked use alert settled log impact beat shiftStart shiftEnd reviewed answered step stepFailed questDone act flag examDone bought buyFailed studied slept ending activity idleTalk denied{lock} granted signedIn{client} fieldNote{id,ok} askLeft{quest} coach{key}`.

**Physical world** Zone `locks:[{x,y,need,label,card}]` are door tiles, solid until `access(need)`: a flag (`badge:lantern`, `badge:soc`, `badge:server`, granted by S01/S02) or `visit:<client>` (signed the visitor log tonight). NPCs are solid. Use kinds `inspect` (first look asks the control's card, +1 rep, then a note) and `visitor` (day badge). Zone ents and NPC spots take `requires:{quests,flags}`; NPCs take `moves:[{requires,to}]`. Floor plans are ASCII in `content/world.js` (legend at the top). First shifts ramp by shifts worked (rule `ramp`: campaigns, noise, TTL, duty, unlocked tools) and the console coaches once per new thing (`s.coach`).

## Adding content (must stay trivial)

- **Card:** add `{id:'2.2/new-thing',obj,concept,prompt,answer,links:['S12']}` to a pack. Ids are permanent. It joins pools, requests, exams and distractors automatically.
- **Story quest mid-game:** `reg.add('quest',[{id:'X1',line:'main',after:'S12',act:1,title,giver,steps:[…]}])`. The quest after it now waits for X1. No other edit.
- **Story text only:** re-add an existing id with `title`, `text`, `say` or `summary`; fields merge, mechanics stay.
- **Threat:** add an `alert` (tag must be a card concept) and a `campaign` with five stage ids, `client`, `act`. Noise: `noise` with optional `twin`.
- **Physical control:** add a prop letter or a marker with `look(id,name,card concept,note,{requires})` to a floor plan.
- **New mechanic:** a step kind (`grant{flags}` exists) in `sim/quests.js`, a terminal command via `reg.add('cmd',[{id,use,does,run}])`, a system via `g.system()`.
- **Zone:** a floor plan in `content/world.js` FLOORS (story) or a generator in `content/city.js`. Portal letters: `D` street, `S` stairs (bottom wall), `U` stairs up (top wall), `E` exit, `H` your flat. Tests prove every zone is reachable both ways and no portal bounces a held direction.
- **Timed job:** add `{id,title,place:[kinds],who,text,cards,reward}` to `content/field.js`.
- **Campaign source:** `origin` entries come from `content/city.js` (place, machines, people, optional lock).

`node test.mjs` checks all of this, including a bot that plays the whole game through commands only.

## Codex pass 1 (one pass, complete)

Build the real client on this contract. Done means all of it:

1. Renderer for every zone, entity, activity and the HUD, in one consistent pixel style. Phone portrait, phone landscape and desktop.
2. Input: keyboard, mouse, touch (stick or drag to walk, tap to walk/use), gamepad. An on-canvas keyboard for typed answers and the terminal on touch, with `g.term.complete` suggestions.
3. Maps and placement in `content/world.js`: a city worth walking and real interiors (furniture solid, stations where they make sense). Keep ids.
4. Story: an intro, a voice for Priya, Walt and the five contacts, text for all 46 main quests (`say` per talk step), daily request lines, idle lines, the three endings. Put it in `content/story-text.js` as a pack; do not edit generated quests by hand.
5. Feedback: sound and effects from events (alert, impact, beat, answered, questDone).
6. About panel inside the canvas: repo link, hub link, changelog from merged PRs, Check for update and Reload. Bump `BUILD` in `sw.js`. Release notes go in the PR title, not the menu.
7. Save handling: autosave, export/import, reset. Import of a `lantern.v2` save calls `importLegacy`.

Then Claude reviews against this list and the owner plays.

## Playtest pass (secnet-3)

sonus played secnet-2: no back button at study desks, no audio, console too much on mobile and from night 1, buildings made no sense, physical security missing, walking through NPCs. Claude's PR covers all of it, including first versions in Codex's files (see AGENTS.md). `client/audio.js` is procedural WebAudio (ambience per place, day/night music that follows the queue, event and input effects, NPC voice blips); no files, no licences.

## City life pass (secnet-7)

sonus played secnet-6: hidden stairs, home hard to find, SOC console layout, unclear success/failure, diagonal visuals, pixel look, shortest-not-fastest paths, nobody drives, bumped people stay displaced, houses like flats, no parking/racks/front walks, no seasonal decor, no books or TV, few communal places. Covered in one pass: houses with garages (mostly locked, one for sale becomes the player's house and the new home target), schools, gyms, a community centre and an arena; parking lots, bike racks, driveways and front walks; A* over per-mode tile costs (cars only on `=_:v`); parked vehicles you walk back to; driving citizens and looping buses (`sim/traffic.js`); TV programs in `content/tv.js`; seasonal decor from the real date; dithered shading; a Home pin and row on the map; a tick/cross outcome flash with matching sounds.

## Density pass (secnet-9)

sonus played secnet-8. Art is drawn on a fine grid (half an art pixel, whole device pixels), sprites bake at 2× with Scale2x, everyone and every vehicle faces eight ways, cars are solid on foot, other flats stay dark until entered, touch gets an optional 8-way pad, the golden path takes your bike, a folding bike stays with you, and no question's title or framing names its answer.

## Open

- Balance (gaps, TTLs, pay, prices) is first-guess policy in `content/index.js`. Tune from play.
- Exam scaled score is linear; the real one is not.
