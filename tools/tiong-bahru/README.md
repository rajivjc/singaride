# Tiong Bahru

The flats of 1937 to 1949 and Tiong Bahru Market. `tools/buildings/landmarks/tiong-bahru.ts` hands them to the building step, so `node tools/buildings/build.ts --tiles 108,115,109,116` draws them.

| File | What it does |
| --- | --- |
| `blocks.ts` | Finds the old flats in HDB's records and the tile each one belongs to |
| `shape.ts` | Decides which walls of a 1930s block are fronts, backs or ends, and where its yard is |
| `prewar.ts` | The 1930s blocks: curved corners, long ledges, covered walks, balconies, yards, and the lane through Block 78 |
| `postwar.ts` | The four-storey blocks of 1949, with their round stair towers |
| `stairs.ts` | The back stairs: spiral ones, and ones in a zigzag |
| `market.ts` | Tiong Bahru Market: the round entrance, stalls, food floor, garden court and car ramp |
| `characters.ts` | Strokes for the Chinese name on the market |
| `parts.ts`, `line.ts`, `paint.ts` | Windows, doors and other shared parts; walls that follow a curve; the colours |
| `district.ts` | Draws every old flat that stands in one tile, and knows the court inside the horseshoe |

The murals in the back lanes are painted in `src/modules/murals/tiong-bahru.ts`, and `src/modules/murals/list.ts` says which wall each one is on. After moving one, run `node tools/murals/build.ts`. They are our own designs. Don't copy the real murals of the neighbourhood.

Paved lanes and lane widths are asked for in `tools/map/places/tiong-bahru.json`.

## Good to know

- Without the map and HDB data for the area, no flats are drawn. The market needs neither.
- `isOldFlat` also tells `tools/hdb/plan.ts` which blocks to leave alone.
- A mural takes the place of the yard doors on its stretch of wall.
- Pots, bicycles and planters go in the layer that is only loaded right beside the rider.
- Whole tiles of flats are one model, so the build says they are heavier than a landmark should be. The limits that matter are those for a tile.

## What is real

Outlines, block numbers, years and storeys are from HDB's open data. The white walls, maroon tops, brick balconies and the look of the market follow photos of 2022 and 2025. These are guesses:

- which rooms have brick balconies, what is dried or parked where, and every shop and its name
- the entrances of Blocks 43, 44, 47 and 48, because HDB's outlines show no stair towers there
- the market's stall plan, garden, stair towers, roofs and car ramp
- the places of the spiral stairs
