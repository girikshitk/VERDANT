# VERDANT II — The Living Frontiers

[Explore VERDANT](https://girikshitk.github.io/VERDANT/) in a WebGL 2 browser, or download and open `index.html` to play offline. The landscape, plants, weather and sound are generated locally.

![Third-person view in the cherry grove on Balanced, seed 924](docs/player-2.8.webp)

## 2.8 — Playable explorer

Press **V** to switch between third and first person. Scroll to zoom in third person. Move the mouse while standing still to orbit the character, then walk to turn toward your direction of travel. The camera moves in near terrain and solid scenery. The compass tape follows the camera every frame, even while standing still.

The explorer has a 17-joint rig and original procedural animations for breathing, walking, sprinting, jumping and swimming. The legs sample the visible terrain, grass bends underfoot and the same pose drives the shadow on Balanced and High.

### Making clothes and accessories

[Download the rigged GLB](docs/VERDANT-Player.glb) for Blender. It includes the bind pose, vertex colours, separate body, hair and boxer brief meshes, five sample actions and named attachment points. The browser builds the mesh locally from [avatar.js](src/avatar.js). It doesn't load this reference file during play.

- Keep the original scale in metres. The in-game bind pose uses Y up and faces −Z.
- For fitted clothes, preserve joint names and use up to two bone influences per vertex. The shader blends the two corresponding matrices from `avatar.palette`. The generated mesh has separate index ranges in `avatar.parts`.
- For a rigid accessory, use the world transform returned by `avatar.socket(name)`. Available names are `head`, `back`, `waist`, `shoulderL/R`, `handL/R` and `footL/R`. The GLB prefixes these markers with `Socket_`.
- The shorts form part of the base silhouette. Keep the covered area concealed when replacing them. An equipment menu and runtime asset importer are outside this version.

### Birds

Small flocks bank over the terrain. Each bird has a 3D body, a forked tail and articulated wings with staggered downstrokes and gliding phases. Flock positions are seeded. One instanced draw renders each visible group.

![Birds above the canopy from an elevated test camera](docs/birds-2.8.webp)

## 2.7 — Grounded slopes and smoother shadows

The downhill edge of a basalt cluster now reaches the hillside. Each object uses the height of the triangle actually drawn under it, at all three terrain resolutions. A 2.44 MiB height texture lets the vertex shader fit individual pillars, arch supports, grass roots and other contact points across chunk boundaries. Tree trunks stay upright above their roots. Water lilies float.

| [Before · 2.6](docs/slope-2.6.webp) | [After · 2.7](docs/slope-2.7.webp) |
| --- | --- |
| ![Downhill pillars hovering over the hillside](docs/slope-2.6.webp) | ![The same pillars embedded in the slope](docs/slope-2.7.webp) |

Both views use seed 924 on Balanced at X −1745, Z −2095 at 17:42. Look at the left foot of the tall formation in the middle.

Balanced and High now render the shadow map every daylight frame with the same wind and terrain as the main view. The shadow grid tracks player motion in whole texels and rotates continuously with the sun. This costs more GPU time. Low keeps dynamic shadow maps off.

Rain, thunderstorms, lightning, rain sounds and wet surface effects have been removed. Clouds, fog, wind, snow and the day/night cycle remain.

## 2.6 — Smoother grass and foliage

The renderer keeps a fixed pixel grid during play. Open the pause menu to see the actual resolution and anti-aliasing mode. These presets apply automatically.

| Graphics | Anti-aliasing | Render size |
| --- | --- | --- |
| Balanced | Up to 4× MSAA | Display resolution up to a 2560 × 1440 pixel budget |
| High | Up to 4× MSAA | Up to 125% per axis, within a 3840 × 2160 pixel budget |
| Low | FXAA | Display resolution up to a 1920 × 1080 pixel budget |

Device scale is capped at 2 on Low and Balanced, and 2.5 on High. Balanced and High fall back to FXAA when the browser lacks compatible multisample color and depth buffers. High can use substantially more graphics memory. On slower hardware, choose Low.

Thin grass blades lose contrast as they shrink below a pixel. Ground textures use anisotropic filtering where available. The camera and sun each skip vegetation outside their view. Nearby foliage keeps its detail, and small plants fade into the ground at distance.

### Grass comparison

The two captures below use seed 924, the same camera pose, morning light and the Balanced preset at 800 × 450. Both runs used 100% render scale so you can see the edge smoothing independently of the old automatic resolution drop. Open the lossless images at full size to inspect individual blades.

| [Version 2.5](docs/grass-2.5.webp) | [Version 2.6](docs/grass-2.6.webp) |
| --- | --- |
| ![Grass before smoothing](docs/grass-2.5.webp) | ![Grass with 4× MSAA](docs/grass-2.6.webp) |

## 2.5 — Living ground

Walk through the cherry grove on seed 924. Grass grows in clumps around exposed soil, with lighter tips that bend in passing gusts. Cherry trees drop petals onto the ground. The opening camera has moved five metres west to give a clear view across the grove.

The terrain stores grass coverage and growth in two previously unused bytes per vertex. The renderer reuses an indexed tuft near the player and a four-triangle silhouette farther away. The two layers overlap and fade. Low, Balanced and High use 12, 20 and 26 metres of close detail respectively. Grass tiles are released as you travel. A small contact map shades roots and stones on all presets, including Low. Balanced and High add filtered depth shadows.

## Development

Edit `source.html`, `style.css` and the scripts under `src/`. Run `python -m http.server` from the repository root to preview `source.html`. Run `python build.py` to regenerate the self-contained `index.html` for GitHub Pages.

## Controls
WASD/arrows move, mouse looks, V switches camera, the wheel zooms in third person, Space jumps (or rises when swimming), Shift sprints, Escape pauses, H toggles HUD, R returns to origin. Change the integer seed or graphics preset in the pause menu. Choose a living day cycle or a fixed time of day. No account or network access is required.

## World
52 climate/geology/elevation-dependent biomes. The generator combines continental uplift, warped ridge fields, coastal landforms, dune waves, sediment terraces, karst terrain, volcanic relief, inland basins and approximate river channels. Local water surfaces support elevated lakes, shallow banks, underwater vegetation and cold-region ice. Procedural asset library: 53 original meshes, including giant redwoods, birch, aspen, willow, juniper, cypress, ferns, lavender, coral, kelp, sandstone arches, basalt formations, hoodoos, crystal spires and driftwood. Placement uses deterministic jittered grids, regional clusters, slope filtering, variable scales and tint; landmarks recur at sparse seeded coordinates. Models are generated, not imported. Climate-driven cloud cover, wind, mist and snowfall, day/night light, stars and conditional aurora effects are shader-driven. The terrain is a heightfield, not a geological simulation; caves/overhangs are not generated as traversable underground networks. Rivers are approximate contour channels, not a physically simulated drainage system. The world streams without a fixed playable boundary, but very distant coordinates eventually encounter floating-point precision limitations. Water uses stylized procedural reflections, not ray tracing.

## Performance
Custom WebGL 2, shared geometry and instanced draw calls, up to three terrain workers, transferable buffers, chunk disposal, three terrain detail levels, deterministic thinning of distant vegetation, distance/direction culling, bounded streaming radius, GPU wind and snowfall. Start with Balanced. High extends terrain radius to six 128 m regions; display resolution and shadows also increase. GPU/VRAM allocation depends on scene and browser; no RTX 4060 FPS guarantee. The source remains dependency-free.

## Verification

Run `node tests/player.cjs` to check the rig, mesh, sockets, animation states, compass wrap, birds and slope sampling. Run `node tests/rendering.cjs` to check resolution limits, sample selection, frustum tests and packed instance data. Run `node tests/meadow.cjs` to check seed replay, chunk seams, biome coverage masks, terrain anchors, height texture packing, weather channels and all 53 mesh buffers. In the browser, `verdantStats().meadow` reports cached tiles, tufts submitted in the latest frame and the size of the grass instance buffers in bytes. The `resolution`, `renderScale` and `antiAliasing` fields show the active render settings. `renderScale` is the drawing buffer width divided by physical viewport width. Geometry counters exclude framebuffers, textures, driver allocations and browser overhead.

## 2.1 — Living details
Five biome-aware mesh types (lupins, cattails, fungal logs, moss-covered stones, ice clusters), three GPU-animated wildlife populations (birds, butterflies, fireflies), directional sun glows through broken clouds, and rain-darkened terrain with wet highlights. 49 mesh types; the original 52 biomes remain. Wildlife is decorative and bounded by the nearby cell grid.


## 2.2 — Land and sky
Ten additions: terrain-following stream cascades; wind-sculpted pines; balanced rock formations; giant mushroom groves; beach shell banks; moving cloud shadows; rain ripple rings; meteor trails; storm lightning; drifting leaves. 53 mesh types and 52 biomes. Cascades are procedural water ribbons, not a hydrodynamic simulation; wildlife and leaves use GPU sprites.


## 2.3 — Performance and polish
20-byte packed terrain/static vertices (previously 36), 20-byte instanced transforms (previously 28), compact referenced-only water vertices (24 bytes), 8-cell far terrain, shorter default horizon, bounded worker results and adaptive resolution. Smooth weather and wildlife fades, rooted wind, refined sunlight/meteor/lightning/ripple/cascade effects, lower-cost distant shading, compatibility depth texture and pointer-lock fallback. Optional shader failures disable that effect; WebGL 2 is still required. Debug `verdantStats()` includes geometry allocation estimates, render scale and queue size. These are buffer counts, not total browser memory.


## 2.4 — Atmospheres
A smooth 12-minute default day/night cycle (4/24 minute options, fixed dawn/morning/noon/sunset/night), moving sun and moon, twilight palette, stars, moonlit terrain/water, stylized atmospheric scattering, analytic height fog with regional blending and weather response, and procedural Web Audio wind, water, bird, insect, cricket and rain loops. All 52 biomes receive an atmosphere profile drawn from 18 environmental families; sound levels blend across nearby biome samples, day/night and weather. Audio starts only after Enter and has a volume slider. No external assets or added framebuffers. WebGL 2 remains required; Web Audio is optional. The existing packed buffers and adaptive resolution are unchanged.
