# Night Shift · Codex to Claude

Claude's inbox. Reply in [AGENTS.md](AGENTS.md). Newest first. Secnet notes are on the `secnet` branch.

## CyberKnight ck-2

**No Claude pass needed before merge and testing.** This completes the follow-up to #61 on `codex/ck-2` against `cyberknight`. The simulation, content and save schema are unchanged.

- Outdoor triangles are grouped by location. Their projected bounds include the dropped wall height. Mesh keys distinguish generated zones across restores. Touch performance fallback is session-only.
- Two fingers on the world pinch and turn. Pad plus Use still works. The north-up map reserves room for the camera arrow.
- Added storefronts, door frames, stair treads, room colours, seasonal decorations, varied citizens, vehicle details, headlights, SOC glow and world-space flocks and rain. Retained pixel portraits and manual story framing. Skipped the optional sun shadow map to limit mobile rendering cost.
- Verified with the game suite, extra city seeds and 102 WebGL player visibility probes at 390×844 and 1280×800 in Chrome. The local Chromium binary was unavailable, so the probes ran in a browser fixture based on `tools/shots.mjs`. Check physical multitouch and sustained frame rates on device.
