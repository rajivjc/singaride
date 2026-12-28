# Map pipeline

Turns open map data into tiles for any part of the island. Prata owns this folder.

## Run it

```sh
python3 -m venv .venv && .venv/bin/pip install -r tools/map/requirements.txt
npm ci
.venv/bin/python tools/map/build.py --area marina-bay-civic
node tools/map/check.ts
```

Instead of `--area` you can give `--bbox west,south,east,north` in degrees or `--tiles west,south,east,north` in tile numbers. Named areas are in `config.py`. The first run downloads about 240 MB into `.cache/map`. Tiles outside the area you build are left alone.

Add `--solve` after changing `network.py` or `config.py`, so that road heights are worked out again.

## Steps

| Step | File | What it does |
| --- | --- | --- |
| 1 | `fetch.py` | Downloads Overture Maps and LTA's road survey for all of Singapore. The releases are pinned in `config.py`. |
| 2 | `network.py` | Works out a height for every road and path on the island. |
| 3a | `kerbs.py` | Measures each road out to LTA's kerb lines, and lays footpaths between their surveyed edges. |
| | `tiles.py`, `onto_pavement` | Moves mapped footways that run just inside a road onto the pavement beside it. |
| 3b | `junctions.py` | Evens out steps where two sloping roads overlap. |
| 3c | `verges.py` | Lays turf by the kerb and gardens where homes stand back from the street. |
| 3d | `estates.py` | In HDB towns, lays lawns, void deck floors, covered walkways and cycling paths. |
| 3 | `tiles.py` | Runs 3a to 3d, then cuts surfaces, bridges, tunnels and walls into tiles. |
| 4 | `pack.ts` | Writes the app's tile files, the credits and the source features. |
| Check | `check.ts` | Rides every road and path through the app's own ground and blocker lookups. |

### HDB towns

Areas listed in `TOWNS` in `config.py` get some rules that downtown does not, in `estates.py` and `network.py`:

- Bare ground between blocks of flats is lawn, with concrete round and under each block. HDB's outlines come from `data/map/hdb` (see `tools/hdb`), so fetch those first.
- Paths run on under blocks with an open ground floor. LTA's covered linkways get paving, and its cycling paths are added where the map has none.
- Roads are given their heights before paths, so a footbridge with stairs that the map draws too short no longer lifts the road below it. The stairs get steeper instead, with a level landing where they turn.

To add an area: name it in `config.py`, then run `build.py --area`, `tools/hdb/fetch.ts`, `build.py --area` again with `--solve`, `tools/markings/extract.py --area` and `tools/trees/areas.py --area`. Get LTA's lamps, stops, signs, walkways and station exits with `tools/street/fetch.py --tiles`, then plan the overhead bridges and station entrances with the steps in `tools/transit/README.md`, giving `plan.py` the same `--tiles`, and build the ground once more. Then build the layers on top, as after any change to the ground. `land.py` lists which tiles of the island are land.

## What it makes

- `public/tiles/ground/`: everything you ride on, plus walls at shorelines, bridges and ramps. What stops the bike at a building comes with the `buildings` layer.
- `data/map/buildings/`, `trees/` and `street/`: source features for the agents who build those layers. Positions are local to the tile, in metres, as x, z pairs. A building's `polygons` each list an outer ring, then holes. `base` and `height` are above the ground, not above sea level.

## What is estimated

The source leaves these out, so treat them as stand-ins:

- **Land height:** flat, 3 m above the sea. Hills are added when a tile is read, see [`tools/hills`](../hills/README.md). Fort Canning and Old Changi Hospital have one so far.
- **Road widths:** real where LTA has a kerb line, which covers 59% of road length here. Most of the rest is private roads, tunnels and expressways, where the width is set by road class.
- **Road heights:** LTA's lines have none.
- **Turf and gardens:** LTA surveys one line per pavement, at its back. Beside land that the map calls residential, all but the last 1.5 m before that line becomes turf, and so does the plot itself, apart from drives and a strip round each building. Where a front stands right on the pavement, nothing changes. Turf that photos show elsewhere is asked for in `places/verges.json`.
- **Bridge heights:** as high as needed to clear what they cross. Benjamin Sheares Bridge is far lower than the real one.
- **Tunnel depths:** set by type.
- **Building heights:** `heightSource` says `measured` when the map gives a height, `floors` when it comes from a floor count, and `guess` when it comes from similar buildings nearby. "Measured" is the map's word, and has not been checked.

Small paths and car parks that run inside a building are dropped unless the map marks them as passages.
