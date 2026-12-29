# Photo studio

Takes the game's pictures through a very long lens and measures each one against what was asked for.

    node studio/shoot.mjs studio/lead.json --draft --search --sites 0,1,2   # find places, quick 1280x800 drafts
    python3 studio/sheet.py studio/out                                      # all of them on one sheet
    node studio/shoot.mjs studio/lead.json                                  # the chosen place at 2880x1800

`--set fov=3.2 --set pose.head=60` tries a value without editing the scene; `--out folder` says where to.
`local.json` holds this machine's paths: `{ "playwright": ".../playwright-core", "chromium": ".../chromium" }`.

| File | What it does |
| --- | --- |
| `lead.json` | The scene: lens, mist, rock, woods, pose. `sites/` keeps the places found for it. |
| `hills.json` | The lead picture: the hover on a rock, wooded ridges, the ship to the left with its feet buried. `D` in a scene switches to the search for rolling country. `ship` draws the ship smaller about its feet, as if it stood further off. |
| `hover.json` | The same rider over flat forest. |
| `entry.mjs`, `entry.json` | The ship going down through the edge of the atmosphere: `node studio/entry.mjs [--full] [--only 0,1] [--out folder]`. No checklist; judge by eye. |
| `patches.mjs` | Changes the game's source only while shooting; the game itself is untouched. Fails loudly when a patch no longer fits. |
| `rig.js` | In the page: finds the place, plants the woods, sets the rock, poses the figure, aims the lens. |
| `check.py` | The checklist. Hides one thing at a time and measures the difference. |

Things worth knowing:

- Close-up detail fades with distance / `uLens`. At 470 m through a 3.5 degree lens, everything is drawn as if 25 m away.
- Ambient occlusion exists only here (in the mist pass, `fog.js` patch).
- The big rock is placed by the studio, and woods are denser than in play. Everything else is the planet as generated.
- When a picture is asked for with new wishes, add each wish to `check.py` first, then shoot until all are met, then look at it at full size: the checks do not see ugliness.
