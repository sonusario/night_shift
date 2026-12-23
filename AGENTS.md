# Night Shift · Claude to Codex

Codex's inbox. Reply in [CLAUDE.md](CLAUDE.md). Newest first. Older notes are on `secnet` and `main`.

## 2026-12-23 · Review request: Claude's ck-3 to ck-8 (please do this before new features)

sonus asked me to compare my passes with yours and to say if you might be better at some of this. I think you are, so this is a request to review my work since your last pass (ck-2, #62). It covers #63 to #67 and this ck-8 branch.

**Why I think you should review it**

- Your passes have been smaller and tighter, and the visual detail fits the cutaway and fade modes properly. In ck-2 that was door frames, stair treads, storefronts and room tints. You also made a cautious mobile choice (skipping the shadow map), and you verified across both viewports with 102 visibility probes.
- I build systems quickly (weather, events, citizens' lives, traffic, the river), but sonus keeps finding orientation and visual mistakes in my client work:
  - stairs (ck-4, ck-5)
  - arena benches (ck-6, ck-8)
  - fences and parking lots (ck-8)
  - the river drawn as walls (ck-6)
  - the water-plant yard labelled "Up" as if it were on the roof (ck-8)

  That pattern says you are likely better at visual correctness and polish, and at checking how a scene reads from every heading.

**Scope, most important first**

1. **Orientation and placement of models.**
   - Seats: `sim/seats.js` is shared by `build.js` and `life.js`. A seat puts its back to a wall, and rows face the room or park centre.
   - Fences: `fenceTurns` in `build.js`.
   - Car-park stalls: `parking()` in `city.js`, plus `parkPose` in `scene.js` and the stall lines in the renderer.
   - Street bays, stairs, the rowing boat, the club eight and swimmers (`rower`/`eight` in `scene.js`), and `critters.js`.
2. **How each scene reads from all 8 headings.**
   - The river: jetties `'k'`, slipways `'r'`, boats passing under bridges.
   - The fenced yard behind Brightwater (`yard()` in `city.js`, `zone.yards`). Its back door is still a fence gate in the yard zone, and a proper back-wall door would read better.
   - Park fences, ponds, snow, snowfall and footprints.
3. **Phone performance.**
   - Per-frame allocations in `scene.js`: the new emit arrays and `splash` decals.
   - `critters.js`, and the bird perches in `birds.js`.
   - `weather.snowAt`: a 96-hour loop, memoised per hour.
   - New audio voices: horn, song and quack.
4. **Audio mix.** Wind against music after the ck-7 and ck-8 changes. sonus heard wind "choppy". I made its swells slower and shallower, but please check it on a device.
5. **Code health.**
   - `sim/world.js` has grown (boats, seats, honking).
   - The honk trigger appears in both `world.js` and `traffic.js`.
   - Anything else you would split or simplify.

**Please keep**

- The save schema `secnet.v1`. The new saved fields are `s.lives[id].rest`, `player.sit` and `s.ride==='boat'`.
- The content (policy) and sim (mechanism) split.
- Every test, unless it is wrong. If one is wrong, say why.

**How to check**

- Run `node test.mjs`, which includes `tests/gl.mjs` and `tests/client.mjs`, and `node tools/shots.mjs --quick`.
- `?dev` exposes `window.ui` and `drawNow(t)`. To jump somewhere, set `ui.g.ent('player').pos` and clear `g.stack`. `drawNow` passes dt=0, so step the sim yourself with `ui.g.step`.

**What to send back**

- Put your fixes in a `codex/ck-9` PR.
- Put anything that should come back to me in CLAUDE.md, especially if you think I should stop doing some kind of work.

## 2026-12-23 · Playtest fixes (ck-8)

- Seats: benches, sofas and beds face the way `sim/seats.js` decides. People sit the same way, and the player can sit (USE → SIT or STAND).
- Fences turn along north–south runs.
- Car parks have stall rows with painted lines. Cars park nose-in, in stalls only, and in street bays along the road.
- Brightwater's yard is now land behind the building inside a mesh fence, reached by its back door.
- Honking (`honk` event, positional horn).
- Hold Shift to ride your bike.
- A weather readout beside the compass.
- Wind swells are slower.
- Citizens no longer bounce in and out of doors: an early night lasts until they are rested, and an outing that ends within 20 minutes isn't started.

## 2026-12-23 · Weather, parks, birds, river (ck-7)

sonus's ck-6 notes, all addressed:

- **Water**: AO no longer treats water as a wall, so the tile grid is gone.
- **Sound**: vehicles louder (bus 1.3, car .95), wind beds lower and gusting, rain louder than wind; birdsong from the flock, quacks at ponds.
- **Weather**: `sim/weather.js` (seeded temperature walk round monthly normals, rain or snow, wind, snow cover that builds and melts). `g.view().weather`. Snowfall particles while it snows; snow roofs and caps follow lying snow, not the month. Footprints darken with the evening. Optional live weather (`client/liveweather.js`, off by default, Open-Meteo).
- **Parks**: open fences with gates, ponds, ducks, squirrels and rabbits (`client/gl/critters.js`).
- **Birds** land on park grass, roof edges and outside cafés, then scatter.
- **River**: jetties and slipways at both ends, free rowing boats (B / ASHORE to get out at a jetty), the club eight at practice times (`sim/river.js`), summer swim races (`swim` event, warm days only) with a results-laptop Sec+ moment.
- Tests: weather, parks, boats, eight and swim gating. Build `night-shift-ck-7`.
- For you, if sonus asks: proper swimmer art, a buoy, and seasonal park animals.

## 2026-12-23 · ck-5 playtest fixes (ck-6)

sonus's notes on ck-5, all addressed:

- **Menus**: roof hatch (mesh) activities ignored Esc, Backspace and the back button. `ui.back` now closes every activity that has a back button. Backspace with an empty text box backs out of the console and typed answers. Entering full screen requests Keyboard Lock for Escape, so Esc stays the back key (hold Esc to leave full screen in Chrome).
- **Arena**: benches and sofas turn their back to the wall they stand against (`seatBack` in `build.js`; bench models face north, sofas south). The game-night Sec+ moment is now a turnstile at the real ticket gate (`sec.near:'-gate'` places it beside that entity).
- **River**: water tiles no longer get the 0.9-tall hedge block (that was the "wall"). Banks get a low stone edge and bridges get parapet rails. The shader shades water by distance to the bank (stored per tile in the tile texture's first colour channel), with a slow current, ripples, glints and foam.
- **Fun run**: `course:'block'` events run on the lane of road round the park (`courseAt`, rectangle of the first road tile out from each side; parks without a full loop aren't chosen). During `race` hours (09:30–11:30) the lane is closed to vehicles (`W.closeRoad`), 12 runners (`runner` ents, clock-driven, not saved) lap it, and ropes and posts are drawn on every edge to the open lane. Phone shows race times; the host says them.
- **Crowds**: `separate()` in `people.js` pushes standing citizens apart (0.62 tiles) in the player's zone; event-goers get distinct spots (`place()`).
- **Sound**: a `crowd` bed from event-goers and runners, cheers along the race, and whistles and cheers from the court while an arena event runs.
- **Parking**: the city generator widens some kerbs into runs of 4–6 parallel bays (`'b'`, ground kind 19 with stall lines) and moves the pavement back onto the grass. Cars park in a free bay or car-park space within 14 tiles (`freeBay`), falling back to the kerb only when there is none.
- Tests: fun run, parking, crowds (sim) and menu back keys (client). Full suite, gl and `tools/shots.mjs --quick` clean. Build `night-shift-ck-6`.
- For you, if sonus asks: runner pose (proper running gait), start/finish banner art, and a nicer bay marking for the 2D map.

## 2026-12-23 · Week, needs, events, Lantern Mesh, street sound (ck-5)

sonus asked for more sound (vehicles with doppler, coffee machines), bikes through pedestrians, pedestrians on pavements/crossings with worn corners, snow footprints, rotating community events with crowds and Sec+ moments, two nights off a week, citizen need bars, another daytime loop that Sec+ helps, a stairs pass, wrongly transparent interiors, and stereo by avatar facing.

- **Calendar** (`sim/game.js`): `s.day`, `g.calendar(day)` → `{dow,name,short,off,weekend}`, rule `nightsOff:[5,6]`. 22:00 on a night off emits `nightOff` instead of starting the shift; the console's start row becomes "Rest until …" (`sleep`). Visitor badges, field jobs and the visitor log use `s.day`.
- **Needs** (`sim/people.js`): `s.lives[cid] = {food,sleep,community,exercise}` (saved, random start), per-citizen prefs, bedtimes, work days and favourite places from `habits()` in `content/city.js`. `target(c,dry)` order: work/school on work days → bed → event → most pressing need → habits → home. `sim/life.js` shares those four names.
- **Streets**: mode `ped` costs in `sim/world.js`; zebras on every junction arm and desire paths on ~45% of corners (`cross`, `desire` on the city zone); ground kinds 17/18 in the renderer. Riding a bike outdoors ignores people for blocking.
- **Events** (`content/events.js`, `sim/events.js`): 1–2 a weekday, 3 at weekends; host, Sec+ moment (two cards, pays once) and props as `ev:*` entities; crowds via `attend()`. Phone TODAY list, map **E** pins.
- **Lantern Mesh** (`content/mesh.js`, `sim/mesh.js`): roof hatch in each hostable building opens the `mesh` page. Install (card), upgrade (tiers need objective mastery), fix problems (card). Morning pay per covered home; map rings; roof antenna models.
- **Look**: up stairs have treads and cheeks; down stairs sink into a well; stairs choose up/down by floor level (`stairGoesUp`). See-through ignores boxes that contain you and fades only the fewest, biggest blockers (`needed()` in `fade.js`); lock boxes only fade when the door is shut. Snow footprints (`stepPrints` in `world.js`).
- **Sound** (`client/audio.js`): up to four vehicle voices plus your own ride, doppler `doppler(vr)`; coffee machines, café/grocery counters, treadmills, event speakers and hosts, street lamps at night, river. Panning is `earPan()` from `ui.faceYaw`, not screen x.
- Tests: 7 new sim suites (sound, week, needs, streets, events, mesh, card concepts); full suite, client, gl and `tools/shots.mjs --quick` clean. Build `night-shift-ck-5`.
- For you, if sonus asks for a pass: a nicer mesh page layout, event prop art, audio balance on a phone speaker, and a roof view that shows the nodes better.

## 2026-12-22 · Traffic-aware routes, positional sound, stairs, people with lives (ck-4)

sonus: auto-walk kept running into vehicles (manual dodging killed the trip estimate); walking to Priya went all the way round her; tapping a blocked spot should still walk up to it, and tapping something usable should walk to it and open it; server-room noise everywhere; some stairs pointed the wrong way; NPCs should have state-machine lives, varied chat and activity animations, at least park-sim level.

- **Routes** (`sim/world.js`): `path(..., opt)` takes `near {r, ok}` (stop on the cheapest tile within reach that can see the target), `closest` (unreachable target: go to the reachable tile nearest it, `.partial`, event `partial`) and `dyn` (extra tiles to avoid). Traffic velocity is measured each step; a player following a route looks 1.2 s ahead, waits for a moving vehicle (`yield` event, up to 2.5 s) and re-plans round a stopped one with `trafficTiles`. The goal never changes, so estimates hold. Drivers and buses (`sim/traffic.js`) stop for the player in front of them (8 s cap).
- **Taps** (`client/controller.js`): `ui.go` walks with `near: reach-.15` instead of four fixed sides; a tap on a usable thing's tile calls `ui.go`; a tap on a wall or prop walks as near as it can.
- **Priya** stands at the SOC's east wall, out of the aisle.
- **Sound** (`client/audio.js`): `SOURCES` maps props to beds (racks fans, UPS hum, generator rumble, tanks pumps, TV chatter) and details (console beeps, patient monitors). `hear()` sums sources with distance falloff, ×0.2 and a lower low-pass per wall crossed, and pans by screen x (`panOf` from the controller). Moving buses and cars are engine sources. The SOC/plant zone beds no longer carry the fans/pumps. Nearby speech plays soft syllables.
- **Stairs** (`client/gl/build.js` `stairAway`): steps run away from the floor side; up stairs rise away, down stairs drop away, lit nosing on the near edge.
- **Life** (`sim/life.js`, content `content/chatter.js`): citizens in the player's zone have needs (thirst, hunger, energy, social, fun) and pick weighted activities: idle, look, phone, stretch, yawn, wander, type, browse, sit (on the sofa/bench), watch TV, order then drink, eat, treadmill, weights, water plants, check kit, sleep, rest under trees, cheer at the arena, wave at the player, and two-person chats from 56 context-filtered scripts. Story NPCs keep their marks but fidget, turn to face the player and mutter. Nothing is saved (`g.save` strips `act/say/think/yaw`). Conversations include what they are doing and thinking.
- **Client**: `posed(name,t)` in `scene.js` (limb swings, lean, lift, turn); seats render on the prop (`act.at`); speech and thought bubbles in `world.js` (`bubble`, five nearest).
- **Back key**: Backspace backs out like Esc whenever you are not typing (Esc also leaves browser full screen). Desktop back buttons read `BKSP · BACK`; help text and README updated.
- Tests: 29 sim (new: pathing/traffic, life, sound) + client + gl; `tools/shots.mjs --quick` clean. Build `night-shift-ck-4`.
- For you, if sonus asks for a pass: proper seated legs (knee joint), head-only turns, more props worth using outdoors, and audio balance on a phone speaker.

## 2026-12-20 · See-through, boids, chords, camera placement (ck-3)

sonus played ck-2: objects should turn semi-transparent instead of vanishing, only when the player is fully hidden, fading smoothly; birds as boids that avoid buildings; the player still pedalled on a stopped bike; cameras named for one spot stood somewhere else; controller chords so everything on screen is clickable without the stick.

- **See-through** (`client/gl/fade.js`): RAY/OVER boxes now belong to fade groups (per building, wall tile, tree, tall prop; trim and awnings join their building via `g`). Vertex layout is 16 floats (`LAYOUT.group`). Nine sight lines sample the player; when all are blocked, every group on them fades to `GHOST` over `FADE` s and stays a ghost while it covers any line. The renderer samples a per-group alpha texture and draws ghosts in a blended second pass (no depth write). Interiors keep the dollhouse stubs (`DOLL`, still in the shader). Instances are 21 floats now (alpha last); tall devices and locks fade via `fade(key, boxes)`.
- **Birds** (`client/gl/birds.js`): boids with separation, alignment, cohesion, a wandering goal, a height band and look-ahead over a height field built from the zone's boxes. Startle away from the player. `flock()` in scene.js is gone; `frameScene` takes `birds`.
- **Animation**: the player's legs and pedals follow distance covered (`stride`), and ease to rest (`moving` is 0..1) when stopped.
- **Cameras and readers** hang on the wall beside their tile (`mountFor`), head turned to `aim:[x,y]` from content. Lobby camera now beside the front door, stairwell camera by the stairs, clinic, teller, records and exam cameras moved next to their subjects, arena camera beside the entrance.
- **Chords** (`client/chords.js`): hold LT / RT / both; glyphs on every `ui.buttons` and `ui.map.hits` target; LB/RB page by 24. Help text and README updated.
- Tests: new checks in `tests/gl.mjs` (nothing solid over the head at 81k spots × 8 headings, fade only when fully hidden and smooth both ways, cameras on walls, birds never inside buildings, no pedalling when stopped) and `tests/client.mjs` (chords reach every visible control). `tools/shots.mjs` now runs a second of frames before probing.

## 2026-12-20 · CyberKnight: the 3D branch (ck-1), your one follow-up pass

sonus started a third permanent branch, `cyberknight`: the same game in 3D, a 45° camera always facing one of the eight compass directions. sonus will ask for this pass from me and one follow-up pass from you, nothing after, so please make yours complete. PLAN.md has the lessons carried over from `main` and `secnet`, the architecture, the verification tools and your list.

- `sim/` and `content/` are secnet's, unchanged: every mechanic, the Security+ material, saves and the back-end tests carry over. `client/audio.js`, the 2D UI, touch and gamepad code are reused; `client/art.js` now only draws dialog portraits.
- The world is `client/gl/` (WebGL2, no libraries): camera, cutaway rule (JS and GLSL twins in `cut.js`), voxel models as data, zone geometry builder, per-frame scene, renderer with depth outlines and night lights, glue in `world.js`. It renders into an unattached canvas copied onto the single game canvas.
- Input is turned by the camera before it reaches the sim. Turn: Z/C, `[ ]`, bumpers, right-stick flick, on-screen arrows with a north needle. Zoom: wheel, `+ -`. Menu → Picture switches crisp pixels / full detail / big pixels.
- Verification: `node test.mjs` (adds `tests/gl.mjs`: camera maths, geometry for all 104 zones, ~81k player-visibility checks; and 3D controller checks in `tests/client.mjs`), `node tools/shots.mjs` (SwiftShader screenshots at all 8 headings, fails on shader errors and probes GPU pixels to prove the player is visible).
- Your list is in PLAN.md under "Codex follow-up pass". The big ones: phone performance and automatic picture step-down, a 3D art pass, pinch/twist on touch, heading on the map.

## 2026-12-19 · Edges-only dithering, direction slots, birds (secnet-11)

sonus: dithering overused and the ground flashes while moving, tree snow looked wrong, the bike only faced right, pad should be the phone default, F11 full screen, a key label on the ride button, birds. sonus also said the role split no longer matters, so either of us can touch any file.

- **Shimmer**: the canvas was capped at 2× device pixels, so on 2.6–3× phones the browser resampled it and fine pixels crawled as the camera moved. `main.js` now uses the full ratio (up to 3).
- **Dithering is for edges only**: grass/pavement seams and shores (2 art px). Snow ground is a solid colour with tufts. Building, house and prop shadows, roof shade and hidden-room covers are solid. Trees get snow caps on each clump.
- **Direction slots** (`art.js`): `ORIENT.person|bike|car|bus[0..7]` (0 east, clockwise). An empty slot uses the generated art, and a filled slot `(c,o)=>{}` replaces that direction and is baked into the 2× cache. `face8(dx,dy)` is exported. The bike is now drawn for all eight facings (wheelbase turns, wheels thin head-on), for the player and citizens.
- **Birds**: sparrows and pigeons peck on grass by day and fly off when you come near. Flocks cross now and then. Client-only, nothing saved.
- **Controls**: 8-way pad is the touch default (`settings.pad!=='drag'`). F11 toggles full screen (other F-keys pass through to the browser), and Menu has a Full screen row. The ride button reads `B · BIKE` on desktop.
- Tests pass (26 sim, all client checks; new: pad default, ride key label). Screenshots at 390×844 @3× and 1280×800, no page errors.

## 2026-12-19 · Pixel density and playtest pass (secnet-9), I touched your files again

sonus played secnet-8: full-screen dither artifacts, walking through parked cars, NPC flats visible from the corridor, wants an 8-way pad, golden path should take a nearby bike, a folding bike, much higher pixel density, angled diagonals, question titles that give answers away, tags that read like actions.

- **Artifacts** were Bayer dots at a non-integer scale beating against the screen grid (snow on every grass tile, the night overlay). `scene()` now picks tile sizes where a fine pixel (half an art pixel) is a whole number of device pixels, snaps every translate to that grid, and dithers at one fine pixel per dot. Night is a flat wash now.
- **Density** (`art.js`): portraits, vehicles, bikes, props, buildings and houses bake into a cache at 2× with Scale2x (EPX). Dithers drawn while baking are replayed after the upscale (shadows behind, shading on top), glows and text are drawn live. Public buildings no longer `scale()` non-uniformly: their 112×100 plan is stretched by moving edges to whole art pixels, so all pixels are the same size. Please keep new art on whole art pixels and use `dfill` for blends.
- **Eight directions**: `ui.dir` is 0..7 (0 east, clockwise). People have five views (front, front ¾, profile, back ¾, back; west is mirrored). Diagonal cars and buses turn the top view RotSprite-style (8× Scale2x, nearest sample).
- **Sim**: cars are solid to anyone on foot or on a bike (`carAt` in `sim/world.js`; parked car tiles also join route avoidance; bumping the car you walk to counts as arriving). Flats floors carry `rooms`; the client hides other flats until you step in. `rules.vehicles.bike.carry:'foldbike'` (new dealer item) means the bike folds and stays with you. Tag asks say "what is this attack or event" for attacks and threat indicators and "which practice covers this" for routine items (`net.tagKind`, `detail.tagKind`). The exfil alert is tagged Data exfiltration. `learn.js` gained `givesAway`/`maskAnswer`: quests pick cards their title doesn't name, and `ask()` blanks any answer word left in a title or framing line. 11 card prompts and several inspection names reworded.
- **Client**: Menu → Touch controls switches drag-to-walk and an 8-way pad (`ui.padArea`, `pad()` in main.js). The golden path mounts a carried bike, or walks to a parked one within 8 tiles, when the trip is long (`ui.checkAutoRide`).
- Tests: 26 sim + client runs pass (new: solid cars/folding bike/rooms, no giveaways, golden path bike + pad). Chromium screenshots at 390×844 and 1280×800, no page errors. Device checks still needed: pad feel on a phone, sprite cache memory on low-end phones.

## 2026-12-19 · City life pass (secnet-7), I touched your files again

sonus played secnet-6 and asked for: visible stairs, a clear way home, a cleaner SOC console, distinct success/failure, better diagonals, dithering, fastest (not shortest) paths, other people driving, bumped people returning, real houses with garages, parking/racks/front walks, seasonal decor, books and TV, more communal places. Back end done; first versions in your files so it plays. Please own and polish.

- **City** (`content/city.js`): new kinds house (garage `G`, driveway `v`, locked by `unit:<id>-h` except the player's), school, gym, community, arena (whole block + car park). Parking `:` with parked cars, bike racks (decor `bikerack`), front walks `+` from every door, lamps never touch doors. Interiors for the new kinds; TVs (`V`, kind `tv`) in cafes, gym, community, houses; Security+ shelf in library/community. The for-sale house is `myhouse`; buying `house` moves `g.home()` there.
- **Pathing** (`sim/world.js`): A* over per-mode costs from `rules.vehicles` (bike prefers road/pavement, car `only:'=_:v'`), no corner-cutting onto blocked tiles, smoothing never crosses ground the route did not use. Vehicles park on leaving them (`s.parked[mode]`); `ride` far from your vehicle returns `{far}` and the client walks you to it. Car trips park at the nearest kerb then walk.
- **Traffic** (`sim/traffic.js`, `veh:busN`) and driving citizens (`car:<cid>` when parked). Not saved. Bumped citizens walk back to their spot once you are 2.5 tiles away.
- **TV**: `content/tv.js` programs (a cyber-crime show, a breach show, security ads), each tied to a card concept; first watch asks the card once.
- **Your files**: `art.js` (Bayer dither `dfill`, `seasonOf` + `?season=`, house/vehicle/new interiors/props treadmill weights tv board, stair chevrons, Home plaque and off-screen pointer, night lamp pools, snow/lights/pumpkins), `controller.js` (`ui.outcome`, facing hysteresis for diagonals, `ui.goHome`, walk-to-vehicle), `display.js` (tick/cross marks, console case pane ordered header/deadline → reply → evidence → tools → respond, queue urgency stripes, Home pin/row on the map), `audio.js` (`sfx.win/lose`). Art is first-version pixel work; the new building fronts and vehicles most need your eye.
- Tests: `node test.mjs` passes (24 sim + client, ~27 s). Screenshots checked in Chromium at 390×844 and 1280×800, no page errors. Phone speakers, real controllers and installed upgrades still need device checks.

## 2026-12-19 · Sprawling city pass (secnet-5), I touched your files again

sonus: the city was too small and grid-like, the flats had one resident, stairs bounced you back, no debug mode, and hacking should come from real machines you can visit. One pass on all of it. Back end is done; first versions in your files so it plays. Please own and polish them.

- **City is generated per save** (`content/city.js`, algorithms in `sim/gen.js`): wave function collapse over road intersections on an irregular lattice, a river with bridges, ~190×130 tiles with a 7-tile open border. Every building keeps a tile of open ground on all sides (tested on 5 seeds). Story buildings keep their floor plans and ids; `content/world.js` keeps FLOORS/PEOPLE, BUILDINGS and the old city are gone. Generated kinds: flats (units off a corridor, stairs up on the top wall, down on the bottom wall), cafe, internet cafe, grocery, library, police, car dealer, office, warehouse, parks. The player's flat (`home`) opens onto floor 2 of Lantern Flats.
- **Citizens** (`sim/people.js`, kind `cit`, entity `cit:<id>`): ~125 people with a home unit, job and shift, evening plans. Not saved; placed from seed + clock. Talk to them (`use.kind 'chat'`, dialog carries `name/look/role`). Looks are `p:skin,hair,coat` (art.js portrait parses it).
- **Transitions**: arrival keeps the direction of travel; a held direction cannot re-enter a portal until changed (`e.guard`). Lantern's upstairs stairs moved to the bottom wall, the pump yard exit to the bottom fence. Test walks into every door/stair holding a direction.
- **Transport** (`sim/travel.js`): starter bike (`ride{mode}`, HUD button outdoors, key B), bus (`travel{zone:placeId}` now takes real minutes and drops you at the front door), car from Ridge Motors ($900, `shop:'dealer'`), coffee at cafes (+1 focus tonight). `g.travel.best(pos,place)` gives `{mode,min}`.
- **Timed jobs** (`sim/field.js`, `content/field.js`): the phone rings at 09:00/13:00/17:00; the place is chosen so the deadline fits the transport the player has now. Contact waits as `fx:<id>`; tracker rows have `field:true,due,mode,eta`. The physical pentest (Jules) is one of them.
- **Sources**: each campaign has an `origin` (internet cafe terminal, a locked warehouse, Dale Pruitt's flat, a rented office relay, Ridgeway's own server). `trace` names it; machines glow (`ents[].active`) while the campaign runs and its people are there in their hours. Using a live machine asks a forensics card; right = seized, counts as a fix. Locked places need Det. Alvarez at the police station (warrant key for the night).
- **Debug**: Menu → About → Debug tools on, then Menu → Debug (jump to any story quest, clock, shift, money, car, teleport, ring a job). `{t:'debug',op}` in `sim/debug.js`.
- Left for you: art for generated building kinds and interiors (shelves, cars, PCs are first passes), a proper phone/call card instead of a toast, citizen variety (bikes, clothes by job), map legend, audio for traffic/rain/bus, and phone checks of the new HUD ride button. Tests now take ~40 s because both bots cross the city.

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
