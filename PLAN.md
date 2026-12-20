# Night Shift · CyberKnight plan

Three major branches, each permanent:

| Branch | What it is |
| --- | --- |
| `main` | The archive (lantern-v42, live on Pages). Panel UI, flat queue game. |
| `secnet` | The canvas rewrite: open city, sim/content/client split, 2D pixel world. |
| `cyberknight` | This branch. The secnet game in 3D: a 45° camera that turns in eighth turns. |

sonus decides which one Pages serves. CyberKnight gets one Claude pass (this one) and one Codex follow-up pass. Each pass ships the whole game.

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
  cut.js       the cutaway rule, in JS and GLSL (one file, keep the twins identical)
  models.js    voxel models as data: props, devices, vehicles, people
  build.js     zone → static geometry + tile texture (pure)
  scene.js     per-frame instances: people, vehicles, devices, locks, room covers, decals (pure)
  renderer.js  WebGL2: ground, decals, static boxes, instances, outline post pass
  world.js     glue: camera state, lighting from the clock, labels, tap picker
```

### The camera

Orthographic, pitched 45° down. `ui.cam.heading` is 0..7 (0 looks north, clockwise in 45° steps); the yaw eases to it. Screen directions are turned by the yaw before `walk` reaches the sim, so up always walks away from the camera. Turn with Z/C or `[ ]`, the bumpers, a right-stick flick or the on-screen arrows (with a north needle between them). Wheel, `+` and `-` zoom. Heading and zoom are kept in the save's settings.

### Cutaway (the player is never hidden)

Every static box carries its footprint, height and a mode (`cut.js`):
- `RAY`: five parallel sight lines from the player toward the camera; a box they enter below its top is cut.
- `DOLL` (interiors): a wall with floor right behind it (away from the camera) drops, so near walls are stubs and far walls stand, dollhouse style.
- `DETAIL`: vanishes with its parent (trim, signs, masts).
- `OVER`: cut while you stand under it (doorway lintels).

Cut boxes drop to a stub with a dark cap. Tall devices and locked doors (dynamic) follow the same rule on the CPU. Thick masonry cores are filled in at stub height.

### Adding to the 3D world

- **A prop or device look**: add `PROPS.name=[[x0,y0,z0,x1,y1,z1,colour,{e,mat,light}],…]` in `models.js` (tile-local units, y up). Tests fail if any prop, decor or device in content has no model.
- **A building kind**: a height in `HEIGHT` (`build.js`) and, if you like, a landmark in `building()`.
- **A material**: a number in `MAT` and a branch in `SURFACE_FS` (`renderer.js`).
- **A person's look**: colours in `CAST`, accessories by role in `person()`.

## Verification

- `node test.mjs`: the secnet back-end suite (bots finish the game), `tests/gl.mjs` (camera maths for all 8 headings, geometry for every zone, models for every look, clear walkways, the player visible from all 8 headings at every standing spot of every interior and a sample of the city: ~81,000 checks) and `tests/client.mjs` (the real client, headless, from the intro through all 46 quests, certification and an ending; plus screen-relative walking, tap-to-walk and the turn controls at every heading). About a minute.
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

## Open

- Balance is secnet's first-guess policy in `content/index.js`.
- The 2D `scene()` was removed from `client/art.js`; it keeps only portraits.
