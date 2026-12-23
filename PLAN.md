# Night Shift · CyberKnight plan

Three major branches, each permanent:

| Branch | What it is |
| --- | --- |
| `main` | The archive (lantern-v42, live on Pages). Panel UI, flat queue game. |
| `secnet` | The canvas rewrite: open city, sim/content/client split, 2D pixel world. |
| `cyberknight` | This branch. The secnet game in 3D: a 45° camera that turns in eighth turns. |

sonus decides which one Pages serves. Claude and Codex alternate development and review on CyberKnight. Each pass ships the whole game.

## Lessons carried over

From `main`:
- A pass that only adds steps toward the game is a pass wasted. Ship the whole loop every time.
- Coverage is checked by tools, not by reading (`COVERAGE`, card reach). Here: the bot plays all 46 quests through the real client.
- Same-origin PWA rules: manifest id `/night_shift/`, caches prefixed `night-shift-`, only our own caches deleted, `BUILD` in `sw.js` bumped every release.

From `secnet`:
- **Mechanism vs policy.** `sim/` never names content; `content/` holds every rule and definition; the client only renders and sends commands. CyberKnight keeps `sim/` and `content/` unchanged, so every mechanic, all Security+ material, saves (`secnet.v1`, format v3) and the 26-test back-end suite carry over as they are.
- **Content injection stays trivial**: cards, quests, threats, zones and props are added by data. In 3D the same goes for models: `client/gl/models.js` is data.
- **One canvas.** All UI is drawn in the game. The 3D world renders into an unattached WebGL2 canvas that is copied onto the one visible canvas each frame, so menus, terminal, keyboard and map are the proven 2D code from secnet.
- **Shimmer** came from resampling (2D: non-integer scales; canvas capped below device ratio). In 3D the camera focus snaps to whole render pixels and the image is upscaled with nearest sampling.
- **Dithering only on edges**, no full-screen patterns. In 3D: none at all; depth outlines and flat shading carry the look.
- **Memory budgets** (secnet's 16 MiB sprite LRU): GPU zone data is kept for the last four zones, meshes for the last six.
- **Touch**: 8-way pad by default, second finger for Use, tap to walk. All of it works in 3D because input is turned by the camera before it reaches the sim.
- **Audio** (`client/audio.js`, procedural WebAudio) is reused unchanged.
- **Verification beats inspection**: secnet's client harness already walked the whole game; CyberKnight adds geometry and GPU checks (below).

## Shape

```
sim/        mechanism, unchanged from secnet (Node-testable)
content/    policy and data, unchanged from secnet
client/     2D UI, input, audio, save handling (from secnet)
client/gl/  the 3D world
  camera.js    45° orthographic camera, 8 headings, projection, picking, input turning, pixel snapping
  cut.js       the dollhouse rule for interiors, in JS and GLSL (keep the twins identical)
  fade.js      see-through: what hides the player completely fades to a ghost and back (pure)
  birds.js     boids that steer round buildings using the zone's height field (pure)
  models.js    voxel models as data: props, devices, vehicles, people
  build.js     zone → static geometry + tile texture (pure)
  scene.js     per-frame instances: people, vehicles, devices, locks, room covers, decals (pure)
  renderer.js  WebGL2: ground, decals, static boxes, instances, outline post pass
  world.js     glue: camera state, lighting from the clock, labels, tap picker
```

### The camera

Orthographic, pitched 45° down. `ui.cam.heading` is 0..7 (0 looks north, clockwise in 45° steps); the yaw eases to it. Screen directions are turned by the yaw before `walk` reaches the sim, so up always walks away from the camera. Turn with Z/C or `[ ]`, the bumpers, a right-stick flick or the on-screen arrows (with a north needle between them). Wheel, `+` and `-` zoom. Heading and zoom are kept in the save's settings.

### Cutaway and see-through (the player is never hidden)

Every static box carries its footprint, height, a mode (`cut.js`) and a fade group id (one per building, wall tile, tree or tall prop; `build.js`):
- `DOLL` (interiors): a wall with floor right behind it (away from the camera) drops to a stub with a dark cap, dollhouse style. Stateless, so it runs in the vertex shader (and in JS for tests).
- `RAY` / `OVER`: the group may turn see-through. `fade.js` samples the player with nine sight lines (three across, three up) toward the camera. Once every line is blocked, every group on those lines fades to a ghost (alpha `GHOST`, over `FADE` seconds); a group already fading stays a ghost while it still covers any line, and fades back once it covers none. Partly hidden never starts a fade.
- `DETAIL`: vanishes with a dollhouse-cut parent (trim, frames).

The renderer reads each group's alpha from a one-byte-per-group texture and draws ghosts in a second, blended pass without depth writes (outlines stay). Tall devices and locked doors register their boxes with `fader.dyn(key, boxes)` and fade the same way. Boxes with no group (hedges, low props) must never hide the player's head: `tests/gl.mjs` checks every standing spot at all 8 headings.

### Wall-mounted devices

Cameras and badge readers hang on the wall beside their tile (`mountFor` in `scene.js`). Give a camera `aim:[x,y]` (zone tile) in content: it picks the wall facing its subject best and turns its head there. Tests require every camera to have a wall, an aim within 8 tiles, and to look into the room.

### Controller chords

Hold LT, RT or both: every clickable thing (HUD buttons, list rows, world labels) shows a face button or d-pad glyph, eight per layer in reading order (LT, RT, LT+RT), LB/RB page by 24 (`client/chords.js`). A chord is a tap at the target's centre, so anything `ui.buttons` or `ui.map.hits` holds is reachable without code changes.

### Adding to the 3D world

- **A prop or device look**: add `PROPS.name=[[x0,y0,z0,x1,y1,z1,colour,{e,mat,light}],…]` in `models.js` (tile-local units, y up). Tests fail if any prop, decor or device in content has no model.
- **A building kind**: a height in `HEIGHT` (`build.js`) and, if you like, a landmark in `building()`.
- **A material**: a number in `MAT` and a branch in `SURFACE_FS` (`renderer.js`).
- **A person's look**: colours in `CAST`, accessories by role in `person()`.

## Verification

- `node test.mjs`: the secnet back-end suite (bots finish the game), `tests/gl.mjs` (camera maths for all 8 headings, geometry for every zone, models for every look, clear walkways, nothing solid over the player's head from all 8 headings at every standing spot of every interior and a sample of the city: ~81,000 checks; fades only when fully hidden and smooth both ways; cameras on walls; birds never inside buildings) and `tests/client.mjs` (the real client, headless, from the intro through all 46 quests, certification and an ending; plus screen-relative walking, tap-to-walk and the turn controls at every heading). About a minute.
- `node tools/shots.mjs [outDir] [--quick]`: headless Chromium with SwiftShader WebGL2. Renders the flat, lobby, SOC, city by day and night, flats and clinic at all 8 headings on phone and desktop sizes, saves screenshots, fails on any page or shader error, and probes the pixels round the player with and without the player drawn (if they match, something hid the player on the GPU). Needs `playwright` and Chromium.
- `node tools/serve.mjs` serves the game locally; `?dev` exposes `window.ui` and `drawNow()` for tools; `?season=winter|halloween|spring|none` overrides decorations.

## Codex follow-up pass (ck-2)

End by saying whether Claude needs another pass before sonus plays, and name the blocker if so.

1. **Performance on phones.** Watch frame time; if it stays high, step Menu → Picture down automatically (crisp pixels → big pixels). Keep the city under its vertex budget (`tests/gl.mjs`).
2. **Art pass in 3D.** Facade variety (awnings, shopfronts per kind, signs as 3D boards), room-by-room interior colours, nicer doors and stairs, people variety (hair, builds), vehicle detail, seasonal decor in 3D (light strings, wreaths), birds and rain as 3D particles. Keep the cutaway modes on anything tall.
3. **Light.** Optional sun shadow map; car headlights at night; light from screens in the SOC.
4. **Touch.** Pinch to zoom and two-finger twist to turn, without breaking the pad's second-finger Use.
5. **Map.** Show the camera's heading on the north-up map.
6. **Story staging.** Dialog portraits are still 2D pixel art; either keep them (fine) or render 3D busts. Camera moves for story beats (turn to face a speaker) are welcome; never leave the player hidden.
7. Bump `BUILD` in `sw.js` and `client/system.js`; put the release in the PR title (`ck-2`).

### Implementation notes

Outdoor geometry is grouped into 16-tile cells with bounds covering the actual triangles. The renderer skips cells outside the projected viewport. A zone object gets its own mesh key so loading another generated city with the same zone ID cannot display the old one.

On touch devices, crisp pixels switches to big pixels for this session if frames slower than 26 fps account for over 80% of four seconds of play. Menus, activities and long interruptions reset the window. Two touches in the world control zoom and heading. Pad and HUD pointers keep their own actions.

The map stays north-up with a gold camera arrow. Storefronts, doors, steps, apartment flooring, seasonal trim, citizen silhouettes, vehicles, headlights, SOC lights, flocks and rain use the 3D scene. Keep the existing dialog portraits and manual camera control. Skip the optional sun shadow pass to avoid an extra render on mobile.

## Claude pass (ck-3)

sonus's notes on ck-2: see-through instead of vanishing, only when fully hidden, with smooth fades; boids birds that avoid buildings; no pedalling on a stopped bike; cameras placed next to what their names say; controller chords so everything on screen is clickable without the stick. Done as above. The player's legs and pedals now follow distance covered (`stride` in `scene.js`), easing to rest when stopped.

## Claude pass (ck-5)

sonus: sound on more things with a subtle doppler, bikes through pedestrians, pedestrians on pavements and crossings with worn corners, snow footprints, rotating community events with crowds and Sec+ moments, a week with two nights off, citizen needs (food, sleep, community, exercise), a second daytime loop that Sec+ work helps, another stairs pass, wrongly transparent interiors, stereo by avatar facing.

- Calendar: `s.day` counts days (visits, field jobs and events key off it), `g.calendar(day)`, rule `nightsOff`.
- Needs live in the save (`s.lives`) so routines survive reloads; `sim/people.js` `target()` picks work, bed, events or the most pressing need.
- Events (`content/events.js`, `sim/events.js`) are planned per day from the seed; their entities are `ev:*` and are not saved.
- Lantern Mesh (`content/mesh.js`, `sim/mesh.js`): roof hatches in hostable buildings; tiers gated by objective mastery, so studying pays twice.
- Pedestrians path with mode `ped`; crossings and desire paths are generated in `content/city.js`.

## Claude pass (ck-6)

sonus's ck-5 notes: arena seats facing walls, an arena event with a side door the arena lacks, roof hatch menus that wouldn't close, menus only the back button closed, river drawn as walls, a fun run on a roped road circuit with race times, NPCs overlapping, crowd and whistle sounds, street parking blocking roads.

- Back: `ui.back` closes any activity with a back button; Backspace on an empty input backs out; full screen locks Esc (Keyboard Lock) so it stays the back key.
- Road closures: `W.closeRoad(key,{z,list})` / `openRoad`; vehicle costs and the path memo carry a closure version.
- Street bays `'b'` in the city map (cars only park there or on `':'` lots, via `freeBay`).

## Claude pass (ck-7)

sonus's ck-6 notes: tiled water, quiet vehicles and loud constant wind, bird sound, snowfall, footprints too bright at night, a weather system (optionally live), snow melting above freezing, parks with ponds, fences and animals, birds landing, river docks, boats, a row team and summer swim races.

- Weather: `sim/weather.js` is a pure function of seed and clock (temperature noise round monthly normals, a daily swing, rain or snow by temperature, wind). Snow cover is simulated hour by hour over four days and melts above 0 °C. `client/liveweather.js` is opt-in (Menu → Live weather): it reads Open-Meteo at a rounded location every 30 minutes and overrides the model.
- Parks: open rail fences (`parkfence` prop) with two-tile gates, ponds in some bigger parks (`park.pond`), ducks, squirrels and rabbits in `client/gl/critters.js` (client only).
- Birds land (`perches` in `birds.js`: park grass, roof edges, café doors) and scatter when you come near.
- River: jetties (`'k'`) and slipways (`'r'`) at both ends; `boat` vehicle (hired, no item) keeps to `W.boatable` tiles and passes under bridges; you get out only at a jetty or slipway. `sim/river.js` runs the rowing eight at practice times. The `swim` event (venue `river`, `warm:20`) only runs on warm non-winter days.
- Sound: vehicles louder with a slower falloff, wind quieter and gusty, birdsong near the flock, quacks at ponds.

## Claude pass (ck-8)

sonus's ck-7 notes: fence orientation, car parks (lines and how cars park), sitting on furniture, choppy wind, arena benches, NPCs bouncing at doors, honking, hold Shift to ride, a weather readout by the compass, a fenced yard only reachable from the roof. sonus also asked for a comparison with Codex's work; the review request is in AGENTS.md.

- `sim/seats.js` (seat facing, shared by sim and build); player `sit` state, `W.seatNear/sit/stand`.
- `zone.stalls` ({x,y,yaw,oy}) in car parks; `freeBay` parks only in stalls or `'b'` bays.
- `zone.yards`: a site's outdoor floor is fenced land behind its building in the city.
- `honk` events from buses and drivers held up by the player.
- People: `L.rest` keeps an early night until rested; outings ending within 20 minutes aren't started.

## Open

- Balance is secnet's first-guess policy in `content/index.js`.
- The 2D `scene()` was removed from `client/art.js`; it keeps only portraits.

## Codex review (ck-9)

Reviewed ck-3 through ck-8. Aligned beds, seats, bird perches and parking. Added a matching Brightwater back door, grouped wall fades, slipway details and bridge clipping for river traffic. Reduced per-frame allocations and smoothed wind loops. Added model and camera regression checks. The save schema remains `secnet.v1`.

Check wind alongside music, bridge crossings and sustained performance in snow on a physical phone.
