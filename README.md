# 1.000.000 Light Years
A 3D universe at true scale in the browser, with real special relativity (Three.js + custom GLSL, no image assets). `npm install`, `npm run dev`, press `?` in flight for controls.

Play: https://million-light-years.wbg.gg (deployed from `main` by GitHub Actions)

![Touchdown on an ice moon](public/shots/landing.webp)

## Gallery

All captured in the game (headless Chromium, Quality preset); nothing painted over. The same shots are on the landing page.

|   |   |   |
|---|---|---|
| <a href="public/shots/ship-mist.webp"><img src="public/shots/thumbs/ship-mist.webp" alt="She stands taller than the mist"></a><br><sub>She stands taller than the mist</sub> | <a href="public/shots/split-charge.webp"><img src="public/shots/thumbs/split-charge.webp" alt="A splitting charge opens an asteroid"></a><br><sub>A splitting charge opens an asteroid</sub> | <a href="public/shots/black-hole.webp"><img src="public/shots/thumbs/black-hole.webp" alt="At the edge of a black hole"></a><br><sub>At the edge of a black hole</sub> |
| <a href="public/shots/relief.webp"><img src="public/shots/thumbs/relief.webp" alt="Under the ship on a painted world"></a><br><sub>Under the ship on a painted world</sub> | <a href="public/shots/orbit.webp"><img src="public/shots/thumbs/orbit.webp" alt="Above a temperate world"></a><br><sub>Above a temperate world</sub> | <a href="public/shots/rover.webp"><img src="public/shots/thumbs/rover.webp" alt="The hover rover, heading out"></a><br><sub>The hover rover, heading out</sub> |
| <a href="public/shots/split-flythrough.webp"><img src="public/shots/thumbs/split-flythrough.webp" alt="Between two halves, still molten"></a><br><sub>Between two halves, still molten</sub> | <a href="public/shots/launch.webp"><img src="public/shots/thumbs/launch.webp" alt="Lift-off"></a><br><sub>Lift-off</sub> | <a href="public/shots/reactor.webp"><img src="public/shots/thumbs/reactor.webp" alt="The antimatter hall"></a><br><sub>The antimatter hall</sub> |
| <a href="public/shots/black-hole-2.webp"><img src="public/shots/thumbs/black-hole-2.webp" alt="Falling light"></a><br><sub>Falling light</sub> | <a href="public/shots/descent.webp"><img src="public/shots/thumbs/descent.webp" alt="Coming down behind the trees"></a><br><sub>Coming down behind the trees</sub> | <a href="public/shots/split-seam.webp"><img src="public/shots/thumbs/split-seam.webp" alt="Parted along the seam"></a><br><sub>Parted along the seam</sub> |
| <a href="public/shots/painted.webp"><img src="public/shots/thumbs/painted.webp" alt="A walk before sundown"></a><br><sub>A walk before sundown</sub> | <a href="public/shots/exotic-landed.webp"><img src="public/shots/thumbs/exotic-landed.webp" alt="Landed among violet palms"></a><br><sub>Landed among violet palms</sub> | <a href="public/shots/cockpit.webp"><img src="public/shots/thumbs/cockpit.webp" alt="In the pilot capsule"></a><br><sub>In the pilot capsule</sub> |

- `core.js` units, relativity (aberration, Doppler, contraction), logarithmic depth
- `stars.js` infinite procedural stars; `sky.js` galaxy and nebulae ray-marched from your real position
- `system.js` contents of a star system; `bodies.js` stars, gas giants, black holes, pulsars
- `height.js` terrain function (shared with `worker.js`); `terrain.js` LOD ground, atmosphere, clouds, props
- `main.js` flight, landing, walking, weather, interface

Positions are metres (64-bit) relative to the nearest star, and the camera is always at the origin.

Board computer voice: lines generated with [Piper](https://github.com/rhasspy/piper) using the `en_US-ljspeech-high` voice (LJ Speech dataset, public domain), then filtered with ffmpeg. Files in `public/voice/`.
