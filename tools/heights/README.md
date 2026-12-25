# Building heights

Most of Singapore's private and commercial buildings have no height in open data. This works one out for each, for the building layer to use instead of a guess from the neighbours.

```sh
python3 -m venv .venv && .venv/bin/pip install -r tools/heights/requirements.txt
.venv/bin/python tools/heights/download.py    # 13 GB into .cache
node tools/heights/hdb.ts
.venv/bin/python tools/heights/satellite.py   # 2 minutes, 9 GB of memory
.venv/bin/python tools/heights/estimate.py    # 90 seconds, writes the tiles in data/map/buildings
```

Run the last step again when the map grows. `--out <folder>` writes the whole island. `--check` measures how far off the numbers are. If it is slow on a machine with few cores, set `OMP_WAIT_POLICY=PASSIVE` and run one at a time.

## What it writes

`data/heights/<tx>_<ty>.json`, one file per map tile, by the first eight characters of the building's id:

```json
"6b440033":{"height":62.5,"floors":15,"source":"looked-up","confidence":"high"}
```

- `height`: metres from the ground to the main roof.
- `source`: `looked-up` (`looked-up.json`, with the reason), `hdb` (HDB's storeys), `map-floors` (the map's floors at a storey height that fits the type of building), `satellite`, or `plans` (the satellite shows nothing there, so only planning rules, type and size count).
- `confidence`: `high` is a fact somebody published. `medium` and `low` are how close the high and the low estimate are.

Only outlines get an entry, not their parts. Missing entries: buildings with a believable height in the map, open shelters, outlines under 25 m², and outlines that have parts.

`credits.json` has the credits to show wherever these heights are used.

## How it works

A model learns floors and metres from about 35,000 buildings with a known floor count. It sees Google's satellite height map (Open Buildings 2.5D, 2022 and 2023), the outline's size and shape, the building type, its neighbours, and what the Master Plan 2025 allows there.

Google's heights can't be used as they are: they run about 40% high for flats and stop at 100 m.

## How good it is

Tested on buildings the model had not seen, 24 December 2026. Close means within one floor or a quarter.

| Buildings with a floor count, HDB left out | Number | Close |
| --- | --- | --- |
| Before, from five neighbours | 24,749 | 69% |
| All | 24,793 | 85% |
| `medium` | 15,570 | 93% |
| `low` | 9,223 | 73% |
| 1 floor | 2,299 | 89% |
| 2 or 3 floors | 12,385 | 98% |
| 4 to 10 floors | 5,837 | 71% |
| 11 to 20 floors | 3,285 | 73% |
| Over 20 floors | 987 | 49%, usually too low |

- **Metres are weaker than floors.** Against 858 mapped heights that aren't round numbers, the middle error fell from 5.0 to 3.6 m and the average from 16 to 12 m, but only 51% are within a quarter, the same as before. Below 15 m the middle error rose from 1.0 to 2.4 m.
- **Single storeys** often come out as two.
- **Buildings finished after 2023** aren't in the pictures. They get `plans`, `low`.
- **The map's own floor counts** are what it is tested against, and some of those are wrong. Buildings that nobody has counted may also differ from those somebody has.

## Not used

| Source | Why |
| --- | --- |
| GlobalBuildingAtlas | Its heights are CC BY-NC, which rules out commercial use |
| 3D-GloBFP | Its licence couldn't be confirmed |
| Copernicus GLO-30 | Tried: it doesn't show Singapore's towers. The highest point in Raffles Place is 35 m |
| OneMap 3D | View only |
