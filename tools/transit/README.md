# Station entrances and overhead bridges

Puts MRT entrances and overhead pedestrian bridges where they stand in real life, with their roofs, stairs, lifts, bougainvillea and signs. Mee owns this folder and `src/modules/transit`.

## Run it

```sh
npm run transit
```

That is enough after a change to the drawing, or when the ground tiles change. For a new area, or newer LTA data, run the steps before it too:

```sh
python3 -m venv .venv && .venv/bin/pip install -r tools/transit/requirements.txt
.venv/bin/python tools/transit/fetch.py
.venv/bin/python tools/transit/plan.py
.venv/bin/python tools/transit/entrances.py
.venv/bin/python tools/transit/replaced.py     # needs the map build's cache
```

When you add an area, give `plan.py` its `--tiles`, so that the bridges already planned stay as they are. A bridge that the plan gets wrong can be fixed in `fixes.json`, or skipped there, and then the ground tiles keep the mapped bridge.

Then rebuild the ground (`tools/map`), `npm run transit`, `npm run street` and `npm run traffic`, in that order. Nothing here is written for one place: every step works on whatever ground tiles there are.

| Step | File | What it does |
| --- | --- | --- |
| 1 | `fetch.py` | Downloads LTA's bridge outlines and station codes into `data/transit/`. |
| 2 | `plan.py` | Splits each outline into a deck, stairs and lifts, and writes `plan.json`. |
| 3 | `entrances.py` | Matches station exits to mapped buildings, finds the open side and the way down, and writes `entrances.json`. |
| 4 | `replaced.py` | Asks the ground for changes in `tools/map/places/transit.json`: no second bridge, holes for the stairs down, and paths that end where something stands on them. |
| 5 | `build.ts` | Draws everything into the `transit` and `transit-details` tiles. `bridges.ts`, `stairs.ts` and `planting.ts` make the bridges, `entrances.ts` the entrances. |

`tools/buildings/landmarks/station-entrances.ts` hides the mapped boxes that these entrances replace.

## Fix one place

Add it to `data/transit/fixes.json` by its id, which is in `bridges.json`, and say why. Points are SVY21.

| Key | What it does |
| --- | --- |
| `skip` | Leaves the bridge out, because another layer draws it |
| `hidden` | Takes the mapped bridge away and draws nothing |
| `plain` | Takes the whole outline as deck, with no stairs or lifts |
| `stairs` | The flights, each a `path` from the top down with a `width`. Corners are landings. `"ramp": true` makes it a slope |
| `lifts` | Lift towers, each with where it stands (`at`) and the point of the deck it opens to (`toward`) |
| `height` | Height of the deck in the app, where flat land is 3 m |

Station buildings to leave alone are in `SKIP` in `entrances.py`.

## Plants on a bridge that is a landmark

Add its planters to `data/transit/planters.json`: a line in SVY21 with the outside of the bridge on its right, and the height of the soil above the sea. `plants` is `bougainvillea` or `cordyline`.

## What is real and what is guessed

- **Real (LTA):** where the bridges are and their outlines, which have a roof or a lift, exit letters and numbers, station names and codes.
- **Real (OpenStreetMap):** the outline of each entrance.
- **Guessed:** how high a deck is (5.4 m above the road, or level with the bridge it joins), which way stairs run where the outline does not show it, columns, which bridges have flowers, the style of each entrance, and what is inside it.
- **Left out:** logos of any operator, bridges inside buildings, underpasses, and entrances that are part of a larger building.

A bike can ride up the stairs of a bridge and across it. At a station it can roll in under the roof, and the posts at the top of the stairs stop it there.
