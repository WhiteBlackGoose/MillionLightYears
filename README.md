# 1.000.000 Light Years
A 3D universe at true scale in the browser, with real special relativity (Three.js + custom GLSL, no image assets). `npm install`, `npm run dev`, press `?` in flight for controls.

Play: https://million-light-years.wbg.gg (deployed from `main` by GitHub Actions)

![Flying through a split asteroid](public/shots/split-flythrough.jpg)

## Gallery

All captured in the game (headless Chromium, Quality preset); nothing painted over. The same shots are on the landing page.

|   |   |   |
|---|---|---|
| <a href="public/shots/pov-ship.jpg"><img src="public/shots/thumbs/pov-ship.jpg" alt="First person, looking up at the ship from the grass"></a><br><sub>First person, looking up at the ship from the grass</sub> | <a href="public/shots/walk-chase.jpg"><img src="public/shots/thumbs/walk-chase.jpg" alt="On foot under the landing legs"></a><br><sub>On foot under the landing legs</sub> | <a href="public/shots/lift-ground.jpg"><img src="public/shots/thumbs/lift-ground.jpg" alt="The glass lift from the ground"></a><br><sub>The glass lift from the ground</sub> |
| <a href="public/shots/lift-ride.jpg"><img src="public/shots/thumbs/lift-ride.jpg" alt="Riding the capsule down the glass tube"></a><br><sub>Riding the capsule down the glass tube</sub> | <a href="public/shots/lift-station.jpg"><img src="public/shots/thumbs/lift-station.jpg" alt="Arriving at the ground station"></a><br><sub>Arriving at the ground station</sub> | <a href="public/shots/launch.jpg"><img src="public/shots/thumbs/launch.jpg" alt="Lift-off on the blue drive"></a><br><sub>Lift-off on the blue drive</sub> |
| <a href="public/shots/exotic-landed.jpg"><img src="public/shots/thumbs/exotic-landed.jpg" alt="Landed on an exotic world"></a><br><sub>Landed on an exotic world</sub> | <a href="public/shots/lava.jpg"><img src="public/shots/thumbs/lava.jpg" alt="A lava world"></a><br><sub>A lava world</sub> | <a href="public/shots/canyon.jpg"><img src="public/shots/thumbs/canyon.jpg" alt="Canyon world, the ship on the ridge"></a><br><sub>Canyon world, the ship on the ridge</sub> |
| <a href="public/shots/rover-fire.jpg"><img src="public/shots/thumbs/rover-fire.jpg" alt="Hover rover firing over the sea"></a><br><sub>Hover rover firing over the sea</sub> | <a href="public/shots/orbit.jpg"><img src="public/shots/thumbs/orbit.jpg" alt="One radius above a temperate world"></a><br><sub>One radius above a temperate world</sub> | <a href="public/shots/black-hole.jpg"><img src="public/shots/thumbs/black-hole.jpg" alt="A black hole and its disc"></a><br><sub>A black hole and its disc</sub> |
| <a href="public/shots/black-hole-2.jpg"><img src="public/shots/thumbs/black-hole-2.jpg" alt="Turning away from the event horizon"></a><br><sub>Turning away from the event horizon</sub> | <a href="public/shots/pulsar.jpg"><img src="public/shots/thumbs/pulsar.jpg" alt="Pulsar beams sweeping past a nebula"></a><br><sub>Pulsar beams sweeping past a nebula</sub> | <a href="public/shots/galaxy-map.jpg"><img src="public/shots/thumbs/galaxy-map.jpg" alt="The galaxy map"></a><br><sub>The galaxy map</sub> |
| <a href="public/shots/asteroid-blast.jpg"><img src="public/shots/thumbs/asteroid-blast.jpg" alt="A missile hits an asteroid"></a><br><sub>A missile hits an asteroid</sub> | <a href="public/shots/asteroid-debris.jpg"><img src="public/shots/thumbs/asteroid-debris.jpg" alt="Molten core in the debris"></a><br><sub>Molten core in the debris</sub> | <a href="public/shots/split-charge.jpg"><img src="public/shots/thumbs/split-charge.jpg" alt="Splitting charge: the blast disc"></a><br><sub>Splitting charge: the blast disc</sub> |
| <a href="public/shots/split-seam.jpg"><img src="public/shots/thumbs/split-seam.jpg" alt="The asteroid parts along a molten seam"></a><br><sub>The asteroid parts along a molten seam</sub> | <a href="public/shots/split-flythrough.jpg"><img src="public/shots/thumbs/split-flythrough.jpg" alt="Flying through the split asteroid"></a><br><sub>Flying through the split asteroid</sub> | <a href="public/shots/cockpit.jpg"><img src="public/shots/thumbs/cockpit.jpg" alt="In the pilot capsule"></a><br><sub>In the pilot capsule</sub> |
| <a href="public/shots/lift-shaft.jpg"><img src="public/shots/thumbs/lift-shaft.jpg" alt="The glass lift inside the ship"></a><br><sub>The glass lift inside the ship</sub> | <a href="public/shots/title.jpg"><img src="public/shots/thumbs/title.jpg" alt="The landing page"></a><br><sub>The landing page</sub> |

- `core.js` units, relativity (aberration, Doppler, contraction), logarithmic depth
- `stars.js` infinite procedural stars; `sky.js` galaxy and nebulae ray-marched from your real position
- `system.js` contents of a star system; `bodies.js` stars, gas giants, black holes, pulsars
- `height.js` terrain function (shared with `worker.js`); `terrain.js` LOD ground, atmosphere, clouds, props
- `main.js` flight, landing, walking, weather, interface

Positions are metres (64-bit) relative to the nearest star, and the camera is always at the origin.

Board computer voice: lines generated with [Piper](https://github.com/rhasspy/piper) using the `en_US-ljspeech-high` voice (LJ Speech dataset, public domain), then filtered with ffmpeg. Files in `public/voice/`.
