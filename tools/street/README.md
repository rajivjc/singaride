# Street objects

Puts lamp posts, signals, signs, bus stops, covered walkways, railings and gantries where they stand in real life. Popiah owns this folder.

## Run it

```sh
python3 -m venv .venv && .venv/bin/pip install -r tools/street/requirements.txt
.venv/bin/python tools/street/fetch.py
npm run street
```

`fetch.py` is only needed for a new area or newer LTA data. Run `npm run street` again whenever the ground, `transit`, `flyer-helix` or `gardens` tiles change: objects move to the new kerbs and keep off the new decks. For part of the map, give `--tiles west,south,east,north` to `fetch.py`, and the same four numbers to `build.ts`.

| Step | File | What it does |
| --- | --- | --- |
| 1 | `fetch.py` | Downloads LTA's files and sorts them into `data/street/`. |
| 2 | `build.ts`, `place.ts` | Finds the ground, the kerb and the direction of traffic for each object, and writes `public/tiles/street/`. |
| 3 | `check.ts` | Rides every road and path, and fails if an object, bridge or station is in the way. |

The models are in `src/modules/street/models.ts` and the sign pictures in `pictures.ts`. Both are drawn in code, with no logos.

## What is real and what is guessed

- **Real (LTA):** the position of everything above, the way signs and signals face, sign types, bus stop names and numbers, station names and exit letters.
- **Real (OpenStreetMap):** benches, hydrants, bike racks and some bins.
- **Placed by hand:** the benches, lamps and bins in `courts.json`, in courts that no map furnishes. `facing` is where someone on the bench looks, in degrees clockwise from north. Keep them 2.5 m from the trees in `data/trees/placed`.
- **Guessed:** pole heights and shapes, which way a lamp's arm points (at the nearest road), the shelter's exact spot beside its bus stop pole, which shelters have planted roofs, a bin at each shelter, the words on direction signs (the next street ahead), bus arrival times, and signal timing.
- **Added by rule:** park lamps along the cycling paths named in `LIT_PATHS` in `place.ts`, because LTA's lamps stand along roads only. Their spacing is a guess.
- **Moved:** an object that would stand on a road or in a building moves to the nearest free spot within a few metres, or is left out.
- **Left out:** sign types with no picture yet, anything in a tunnel, signs on walls and bridges, and signal types that LTA does not explain.

LTA is taking the ERP gantries down, with the last due to go by June 2027. They are kept here on purpose, as they were in September 2026.
