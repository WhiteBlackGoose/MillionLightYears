# 1.000.000 Light Years
A 3D universe at true scale in the browser, with real special relativity (Three.js + custom GLSL, no image assets). `npm install`, `npm run dev`, press `?` in flight for controls.

Play: https://million-light-years.wbg.gg (deployed from `main` by GitHub Actions)

![She stands taller than the forest](public/shots/ship-mist.webp)

## Play together in one local network
One person runs `npx github:WhiteBlackGoose/MillionLightYears` (Node 20 or newer; in this repository `npm run lan`) and opens http://localhost:19456. The others open the address it prints, or http://million-light-years.local:19456.

It serves the newest published version, keeps it for playing offline and changes over by itself. `npm run lan -- --local` serves the working copy instead and builds it again when it changes; `--port` and `--name` set the port and the name others see. A firewall must let in TCP and UDP 19456. Only computers of the local network are served.

## Up close

Metal, light and reflections aboard your own space station. Every part is modelled in code, down to the bolts.

| | |
| --- | --- |
| ![The reactor, mirrored in the dark floor](public/shots/detail-reactor.webp)<br><sub>The reactor, mirrored in the dark floor</sub> | ![Tanks of enamel and brushed copper](public/shots/detail-copper.webp)<br><sub>Tanks of enamel and brushed copper</sub> |
| ![Air scrubbers behind their grilles](public/shots/detail-fans.webp)<br><sub>Air scrubbers behind their grilles</sub> | ![A valve on a copper pipe](public/shots/detail-valve.webp)<br><sub>A valve on a copper pipe</sub> |

## Gallery

All captured in the game (headless Chromium, Quality preset); nothing painted over. The lead picture and the atmosphere entry are staged in the [photo studio](studio/README.md): same engine, with a placed rock, denser woods and a stronger entry glow than in play. The same shots are on the landing page.

|   |   |   |
|---|---|---|
| <a href="public/shots/entry.webp"><img src="public/shots/thumbs/entry.webp" alt="Down through the first blue air"></a><br><sub>Down through the first blue air</sub> | <a href="public/shots/landing.webp"><img src="public/shots/thumbs/landing.webp" alt="Touchdown on an ice moon"></a><br><sub>Touchdown on an ice moon</sub> | <a href="public/shots/split-cut.webp"><img src="public/shots/thumbs/split-cut.webp" alt="A splitting charge cuts in"></a><br><sub>A splitting charge cuts in</sub> |
| <a href="public/shots/split-charge.webp"><img src="public/shots/thumbs/split-charge.webp" alt="And the asteroid comes apart"></a><br><sub>And the asteroid comes apart</sub> | <a href="public/shots/split-flythrough.webp"><img src="public/shots/thumbs/split-flythrough.webp" alt="Into the gap, still molten"></a><br><sub>Into the gap, still molten</sub> | <a href="public/shots/black-hole.webp"><img src="public/shots/thumbs/black-hole.webp" alt="At the edge of a black hole"></a><br><sub>At the edge of a black hole</sub> |
| <a href="public/shots/relief.webp"><img src="public/shots/thumbs/relief.webp" alt="Under the ship on a painted world"></a><br><sub>Under the ship on a painted world</sub> | <a href="public/shots/orbit.webp"><img src="public/shots/thumbs/orbit.webp" alt="Above a temperate world"></a><br><sub>Above a temperate world</sub> | <a href="public/shots/rover.webp"><img src="public/shots/thumbs/rover.webp" alt="The hover rover, heading out"></a><br><sub>The hover rover, heading out</sub> |
| <a href="public/shots/launch.webp"><img src="public/shots/thumbs/launch.webp" alt="Lift-off"></a><br><sub>Lift-off</sub> | <a href="public/shots/black-hole-2.webp"><img src="public/shots/thumbs/black-hole-2.webp" alt="Falling light"></a><br><sub>Falling light</sub> | <a href="public/shots/reactor.webp"><img src="public/shots/thumbs/reactor.webp" alt="The antimatter hall"></a><br><sub>The antimatter hall</sub> |
| <a href="public/shots/split-seam.webp"><img src="public/shots/thumbs/split-seam.webp" alt="Parted along the seam"></a><br><sub>Parted along the seam</sub> | <a href="public/shots/painted.webp"><img src="public/shots/thumbs/painted.webp" alt="A walk before sundown"></a><br><sub>A walk before sundown</sub> | <a href="public/shots/exotic-landed.webp"><img src="public/shots/thumbs/exotic-landed.webp" alt="Landed on an exotic world"></a><br><sub>Landed on an exotic world</sub> |
| <a href="public/shots/cockpit.webp"><img src="public/shots/thumbs/cockpit.webp" alt="In the pilot capsule"></a><br><sub>In the pilot capsule</sub> |  |  |

- `core.js` units, relativity (aberration, Doppler, contraction), logarithmic depth
- `stars.js` infinite procedural stars; `sky.js` galaxy and nebulae ray-marched from your real position
- `system.js` contents of a star system; `bodies.js` stars, gas giants, black holes, pulsars
- `height.js` terrain function (shared with `worker.js`); `terrain.js` LOD ground, atmosphere, clouds, props
- `main.js` flight, landing, walking, weather, interface

Positions are metres (64-bit) relative to the nearest star, and the camera is always at the origin.

Board computer voice: lines generated with [Piper](https://github.com/rhasspy/piper) using the `en_US-ljspeech-high` voice (LJ Speech dataset, public domain), then filtered with ffmpeg. Files in `public/voice/`.
