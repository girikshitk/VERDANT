# VERDANT II — The Living Frontiers

[Explore VERDANT](https://girikshitk.github.io/VERDANT/) in a WebGL 2 browser, or download and open `index.html` to play offline. The landscape, plants, weather and sound are generated locally.

![Morning light across the cherry grove, seed 924, Balanced preset](docs/cherry-grove.webp)

## 2.5 — Living ground

Walk through the cherry grove on seed 924. Grass grows in clumps around exposed soil, with lighter tips that bend in passing gusts. Cherry trees drop petals onto the ground. The opening camera has moved five metres west to give a clear view across the grove.

The terrain stores grass coverage and growth in two previously unused bytes per vertex. The renderer reuses an indexed tuft near the player and a four-triangle silhouette farther away. The two layers overlap and fade. Low, Balanced and High use 12, 20 and 26 metres of close detail respectively. Grass tiles are released as you travel. A small contact map shades roots and stones on all presets, including Low. Balanced and High add filtered depth shadows.

## Development

Edit `source.html`, `style.css` and the scripts under `src/`. Run `python -m http.server` from the repository root to preview `source.html`. Run `python build.py` to regenerate the self-contained `index.html` for GitHub Pages.

## Controls
WASD/arrows move, mouse looks, Space jumps (or rises when swimming), Shift sprints, Escape pauses, H toggles HUD, R returns to origin. Change the integer seed or graphics preset in the pause menu. Choose a living day cycle or a fixed time of day. No account or network access is required.

## World
52 climate/geology/elevation-dependent biomes. The generator combines continental uplift, warped ridge fields, coastal landforms, dune waves, sediment terraces, karst terrain, volcanic relief, inland basins and approximate river channels. Local water surfaces support elevated lakes, shallow banks, underwater vegetation and cold-region ice. Procedural asset library: 53 original meshes, including giant redwoods, birch, aspen, willow, juniper, cypress, ferns, lavender, coral, kelp, sandstone arches, basalt formations, hoodoos, crystal spires and driftwood. Placement uses deterministic jittered grids, regional clusters, slope filtering, variable scales and tint; landmarks recur at sparse seeded coordinates. Models are generated, not imported. Climate-driven cloud cover, wind, mist, rain and snowfall, day/night light, stars and conditional aurora effects are shader-driven. The terrain is a heightfield, not a geological simulation; caves/overhangs are not generated as traversable underground networks. Rivers are approximate contour channels, not a physically simulated drainage system. The world streams without a fixed playable boundary, but very distant coordinates eventually encounter floating-point precision limitations. Water uses stylized procedural reflections, not ray tracing.

## Performance
Custom WebGL 2, shared geometry and instanced draw calls, up to three terrain workers, transferable buffers, chunk disposal, three terrain detail levels, deterministic thinning of distant vegetation, distance/direction culling, bounded streaming radius, GPU wind and precipitation. Start at RTX 4060 Balanced, reduce to Low if needed. High extends terrain radius to six 128 m regions; display resolution and shadows also increase. GPU/VRAM allocation depends on scene and browser; no RTX 4060 FPS guarantee. The source remains dependency-free.

## Verification

Run `node tests/meadow.cjs` to check seed replay, chunk seams, biome coverage masks and all 53 mesh buffers. In the browser, `verdantStats().meadow` reports cached tiles, tufts submitted in the latest frame and the size of the grass instance buffers in bytes. Geometry counters exclude textures, driver allocations and browser overhead.

## 2.1 — Living details
Five biome-aware mesh types (lupins, cattails, fungal logs, moss-covered stones, ice clusters), three GPU-animated wildlife populations (birds, butterflies, fireflies), directional sun glows through broken clouds, and rain-darkened terrain with wet highlights. 49 mesh types; the original 52 biomes remain. Wildlife is decorative and bounded by the nearby cell grid.


## 2.2 — Land and sky
Ten additions: terrain-following stream cascades; wind-sculpted pines; balanced rock formations; giant mushroom groves; beach shell banks; moving cloud shadows; rain ripple rings; meteor trails; storm lightning; drifting leaves. 53 mesh types and 52 biomes. Cascades are procedural water ribbons, not a hydrodynamic simulation; wildlife and leaves use GPU sprites.


## 2.3 — Performance and polish
20-byte packed terrain/static vertices (previously 36), 20-byte instanced transforms (previously 28), compact referenced-only water vertices (24 bytes), 8-cell far terrain, shorter default horizon, bounded worker results and adaptive resolution. Smooth weather and wildlife fades, rooted wind, refined sunlight/meteor/lightning/ripple/cascade effects, lower-cost distant shading, compatibility depth texture and pointer-lock fallback. Optional shader failures disable that effect; WebGL 2 is still required. Debug `verdantStats()` includes geometry allocation estimates, render scale and queue size. These are buffer counts, not total browser memory.


## 2.4 — Atmospheres
A smooth 12-minute default day/night cycle (4/24 minute options, fixed dawn/morning/noon/sunset/night), moving sun and moon, twilight palette, stars, moonlit terrain/water, stylized atmospheric scattering, analytic height fog with regional blending and weather response, and procedural Web Audio wind, water, bird, insect, cricket and rain loops. All 52 biomes receive an atmosphere profile drawn from 18 environmental families; sound levels blend across nearby biome samples, day/night and weather. Audio starts only after Enter and has a volume slider. No external assets or added framebuffers. WebGL 2 remains required; Web Audio is optional. The existing packed buffers and adaptive resolution are unchanged.
