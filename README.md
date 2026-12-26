# VERDANT II — The Living Frontiers

[Explore VERDANT](https://girikshitk.github.io/VERDANT/) in a WebGL 2 browser, or download and open `index.html` to play offline. The landscape, plants, weather and sound are generated locally.

## 3.7 — Sunlight and shadows

The same stretch of the Rocky Coast at 08:48 on Balanced, with the camera and wind held fixed. Look at the cattails on the right and the sand beneath the scout’s boots.

| 3.6 | 3.7 |
| --- | --- |
| [![Soft silhouettes and unshadowed reeds](docs/coast-3.6.webp)](docs/coast-3.6.webp) | [![Individual reed shadows and contact under each boot](docs/coast-3.7.webp)](docs/coast-3.7.webp) |

Balanced and High blend a detailed 24 m shadow map around the player into a 128 m map for the landscape. Each grid follows the player in whole texel steps, independently of camera orbit and zoom. Close plants cast shadows and water, foam and ice receive them. The shadows under each boot follow the animated feet on every preset.

The second depth pass costs GPU time. The two maps together use 8 MiB on Balanced and up to 32 MiB on High. The renderer caps resolution on devices reporting 4 GB of RAM or less. Low skips the sun maps and retains contact shading.

Run `node tests/rendering.cjs` for the allocation checks. After `python build.py`, run `python tests/shadows.py` with Playwright and Chromium for a WebGL check of grid alignment, camera stability, time of day and preset changes.

## 3.6 — Trail scout and attack animations

[Watch the punch, sword cut and wand cast](docs/attacks-3.6.mp4)

This silent preview shows the game rig from three angles at a fixed 30 simulation steps per second. The landscape is held still for the recording.

**E** is the only desktop gather command. **Left-click** attacks, including when a mushroom is in reach. **X** cycles between an empty hand, sword and mage wand. Choose the same three options directly in the **I** inventory. The loadout is separate from the ten collection slots. Mobile players can open it from the hotbar and use the separate Attack and Interact buttons.

The empty hand throws a quick punch, the sword cuts diagonally and the wand charges a crystal and releases a rotating ring. Each works in first and third person. A second press during the last 150 ms queues one follow-up. These are animations and visual effects only. There are no damage or enemy systems.

The scout has layered hair, a new face, an embroidered scarf, a compass clasp, a potion flask, shoulder armour, bracers and fingerless gloves. Attacks blend over the existing 17-joint rig, leaving foot placement to the terrain solver. The older GLB references below describe version 3.1.

## 3.5 — Touch controls and third-person gathering

On phones and tablets, drag the **left joystick** to move and drag the landscape with a second finger to look around. Use **− / +** to zoom and the **camera** button to switch between first and third person. In first person, zoom adjusts the field of view. In third person, it changes the camera distance. Tap a hotbar slot to open the inventory. On desktop the touch controls stay hidden even in a narrow window.

Walk within **3.1 m** of a mushroom in third person. The nearest unobstructed mushroom can be gathered from any angle. Press **E** or tap **Pick up** on a touch screen. Ordinary mushrooms give one and giant clusters give five. For other vegetation, switch to first person and aim at the plant, then use **E** or the hand button.

Run `python build.py` and `python tests/controls.py` with Python Playwright and Chromium to exercise the bundled game. Set `CHROME` to the executable path if needed. The tests cover simultaneous touch input, cancellation, camera and zoom, inventory, desktop pickup and portrait and landscape layouts.

## 3.4 — Foraging

Aim at small vegetation in first person and press E. Bushes always yield two Fiber and have a deterministic 20% chance per bush of one Wild Berry. Select berries using 1–0 and press F, or use Eat berry in the inventory. Eating consumes an item; health, hunger and potion/spell mechanics are not implemented yet. Named botanical ingredients are reserved for future crafting and magic: Duskspike, Veilblossom, Moonfern, Sunpetal, Emberbloom, Thornleaf, Mistlily, Tidekelp, Starheath and Glowmoss. Item stacks are typed and capped at 50, with atomic pickup and slot swapping. Background grass carpet and trees remain decorative. Idle ground pose settles without continuous weight shifts or head turning.

## 3.3 — Local navigation

The north-up minimap shows 256 metres of actual seeded terrain, including water, biome colours and elevation shading. The player arrow follows camera heading. A bounded 64 m tile cache incrementally samples terrain at 4 m intervals; it uses Canvas 2D, not another WebGL scene. Landscape details, time, FPS, region count and distance are grouped at the top left. Compass and inventory controls are unchanged.

## 3.2 — Field collection

Press **V** to switch to first person, approach an ordinary mushroom or giant mushroom cluster, and aim at it within 3.1 m. The crosshair becomes a small circular E prompt. Press **E** to collect one mushroom (five for a giant cluster). Fungal logs remain decorative. Press **I** to open/close the ten-slot inventory; 1–0 selects the matching hotbar slot, and inventory stacks can be moved by clicking or dragging. Stacks hold up to 50 mushrooms. A full inventory prevents pickup. Collected objects stay absent across chunk reloads and detail changes in the current world session; changing seed or reloading resets collection. The inventory pauses movement and frees the mouse.

## 3.1 — Player movement

[Watch the run, jump and dive](docs/motion-3.1.mp4) · [Try the coast](https://girikshitk.github.io/VERDANT/?coast)

Hold **W** to wade in and start swimming. Stop moving to tread water. Hold **Q** to dive, then keep moving for a two-arm underwater stroke. Release **Q** to float up or hold **Space** to rise faster. Use **V** to watch the explorer in third person.

On land, the explorer shifts weight at rest, rolls from heel to toe, leans into turns and lifts the knees higher in the shallows. Jump posture follows vertical speed and the knees absorb the landing. In water, the hips now pitch along the direction of travel. A shoulder roll and alternating kicks drive the surface crawl. The camera eases between walking and swimming heights.

The [Trail scout](docs/VERDANT-Trail-Scout.glb) and [base character](docs/VERDANT-Player.glb) share a 17-joint skeleton, attachment points and ten sample clips. Both files include Idle, Walk, Sprint, Jump, Wade, Tread, Swim, Dive, Underwater and Ascend. The game computes each pose from movement, water depth and ground height. The GLBs are editable references and do not load during play.

The clip follows a scripted camera at fixed simulation steps in Chromium. Run `node tests/player.cjs` to check pose orientation, sockets and transitions, and `node tests/water.cjs` to check buoyancy and diving.

## 3.0 — Kelp Coast

[Start on the beach](https://girikshitk.github.io/VERDANT/?coast) · [Watch a dive](docs/coast-3.0.mp4)

Walk straight into the sea with **W**. The explorer slows in the shallows and starts swimming when the water gets deep enough. Hold **Q** to dive, release to float up, or hold **Space** to rise faster. Try **V** for a first-person view of the reef. **R** returns you to the beach when you use the coast link with seed 924. The regular link keeps the original inland start.

![The trail scout diving with a school of fish and a ray off Kelp Coast](docs/reef-3.0.webp)

The swimmer and camera sample the animated triangles beneath them. A damped buoyancy model follows the waves, limits upward speed and keeps the swimmer above the seabed. Ice supports walking and jumping. The water uses procedural waves and sky reflections, with foam, splash droplets and expanding wakes. Underwater, moving light patterns sweep across the sand, bubbles rise and the outdoor sounds fade.

Fish circle in schools above swaying kelp, while rays glide in deeper coastal water. Warm reefs grow branching corals and tube sponges. A depth check across each orbit keeps schools out of dry, shallow and frozen terrain. The renderer reuses two animal meshes and limits schools to a 22 m viewing radius. Near water regions keep an extra 49 × 49 grid of water levels and temperatures (about 19 KiB each). Run `node tests/water.cjs` to check movement, wave sampling and habitats. `verdantStats().water` reports swimmer state, camera immersion and the fish and rays submitted for drawing.

The preview uses fixed simulation steps captured in Chromium with software WebGL. It shows the animation at game speed and does not measure real-time GPU performance.

![Trail scout in the cherry grove on Balanced, seed 924](docs/scout-2.9.webp)

## 2.9 — Trail scout and landscape update

Choose **Outfit** in the pause menu to switch between Trail scout and the original base character. The jacket, scarf, leather satchel, trousers and boots follow the same skeleton. Switching outfits reuses the two mesh buffers. The [Trail scout GLB](docs/VERDANT-Trail-Scout.glb) includes seven editable mesh groups and ten animation clips.

Trees vary in twist, lean, spread and taper. The seed fixes each shape across detail levels and shadow passes. Distant trees retain their main branch and crown positions with fewer polygons. The terrain shader projects brush marks onto cliffs, layers rock seams and adds wind ridges to sand and snow. Fine relief fades into the distance.

| [Sand Sea in 2.8](docs/sand-2.8.webp) | [Sand Sea in 2.9](docs/sand-2.9.webp) |
| --- | --- |
| ![Original sand](docs/sand-2.8.webp) | ![Wind-carved ripples](docs/sand-2.9.webp) |

### Profiling on your computer

Press **F3** during play. The panel updates once a second with median and 95th-percentile frame intervals, the latest available GPU timer reading, estimated graphics allocations and the anti-aliasing mode. Lower frame times are better. For 60 FPS the frame budget is about 16.7 ms. GPU timing requires a browser and driver that expose the WebGL timer extension.

The displayed graphics estimate counts live mesh buffers, terrain textures, anti-aliasing targets, the drawing surface and shadow map. It excludes driver overhead, browser compositing, queued work, worker memory and JavaScript. The budget uses a coarse device RAM hint. Resizing or switching presets recalculates the budget, falling back to FXAA before reducing resolution. Hiding the tab releases the scene targets, shadow map and grass buffers. Returning rebuilds them.

### Chromium profile

Values run from 2.8 to 2.9. The last column estimates 2.9 graphics allocations. JavaScript heap is the main page after forced collection. Both builds used seed 924, the same short walking route and camera movement, three warm-up frames and 12 measured frames per preset. Chromium 158 ran at 640 × 360 with High internally at 800 × 450. This environment used SwiftShader on a shared CPU. Each frame includes a synchronous pixel readback. These timings are sensitive to host load and cannot predict desktop GPU performance.

| Preset | Mean triangles | Draw calls | Median ms | Slowest ms | JS heap MiB | Graphics MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Balanced | 1,625,260 → 709,861 | 157 → 166 | 1497 → 1239 | 1812 → 3740 | 2.00 → 2.04 | 20.01 |
| High | 2,622,029 → 1,131,877 | 208 → 217 | 2607 → 2103 | 3596 → 9464 | 2.17 → 2.22 | 38.45 |
| Low | 605,302 → 274,667 | 93 → 99 | 481 → 397 | 582 → 595 | 1.96 → 2.01 | 9.75 |
| Balanced again | 1,625,260 → 709,861 | 157 → 166 | 1760 → 1244 | 2942 → 2144 | 2.06 → 2.12 | 20.01 |

One High frame took 9,464 ms. A separate High-only repeat with the same workload measured a 2,297 ms median and 3,360 ms maximum. The cause of the outlier remains unconfirmed.

The extra detail levels trade a few draw calls and some static mesh storage for fewer transformed vertices. The short run is useful for checking the workload and repeatability. It cannot establish long-session memory stability or rule out stalls. A separate visibility test at 440 × 247 on Balanced reduced estimated graphics allocations from 15.36 MiB to 7.46 MiB and restored them on return.

To reproduce, install Python Playwright and use a Chromium binary. Run `python tests/profile.py` from the repository. Set `CHROME` to the executable path if needed. Set `SOFTWARE=1` for the SwiftShader comparison. Pass a second build directory as the script's first argument to exercise that build with the same harness. The game itself has no runtime dependencies.

## 2.8 — Playable explorer

Press **V** to switch between third and first person. Scroll to zoom in third person. Move the mouse while standing still to orbit the character, then walk to turn toward your direction of travel. The camera moves in near terrain and solid scenery. The compass tape follows the camera every frame, even while standing still.

The explorer has a 17-joint rig and original procedural animations for breathing, walking, sprinting, jumping and swimming. The legs sample the visible terrain, grass bends underfoot and the same pose drives the shadow on Balanced and High.

### Making clothes and accessories

[Download the rigged GLB](docs/VERDANT-Player.glb) for Blender. It includes the bind pose, vertex colours, separate body, hair and boxer brief meshes, ten sample actions and named attachment points. The browser builds the mesh locally from [avatar.js](src/avatar.js). It doesn't load this reference file during play.

- Keep the original scale in metres. The in-game bind pose uses Y up and faces −Z.
- For fitted clothes, preserve joint names and use up to two bone influences per vertex. The shader blends the two corresponding matrices from `avatar.palette`. The generated mesh has separate index ranges in `avatar.parts`.
- For a rigid accessory, use the world transform returned by `avatar.socket(name)`. Available names are `head`, `back`, `waist`, `shoulderL/R`, `handL/R` and `footL/R`. The GLB prefixes these markers with `Socket_`.
- The shorts form part of the base silhouette. Keep the covered area concealed when replacing them. The outfit selector swaps complete looks. A runtime asset importer is outside this version.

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
On desktop, WASD/arrows move, mouse looks, E gathers, left-click attacks, X cycles weapons, I opens inventory, V switches camera, the wheel zooms in third person, Space jumps or rises, Q dives, Shift sprints, Escape pauses, H toggles HUD, R returns to origin. Change the integer seed or graphics preset in the pause menu. Choose a living day cycle or a fixed time of day. No account or network access is required.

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
