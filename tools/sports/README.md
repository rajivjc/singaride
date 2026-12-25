# Toa Payoh's sports centre

The stadium, the sports hall and the swimming complex as they were before they closed for rebuilding. Everything takes its measures from [`src/modules/sports/layout.ts`](../../src/modules/sports/layout.ts), so change positions there.

| What | Where | After a change |
| --- | --- | --- |
| Track, pitch, pools, seats, lamps, and where people do sport | `build.ts`, drawn by `src/modules/sports/` | `node tools/sports/build.ts` |
| Buildings, stands, diving tower, fences | `tools/buildings/landmarks/toa-payoh-pools.ts` and `toa-payoh-sports-centre.ts`, with `kit.ts` here | `npm run buildings` |
| Grass, paving and the holes for the pools | `GROUND` in `layout.ts` | `node tools/sports/ground.ts`, then a new ground build |
| Trees | `data/trees/placed/` and `clearings/toa-payoh-sports.json` | `npm run trees` |
| What it says about the closing | the story `old-centre` in `src/modules/stories/list.ts` | `node tools/stories/check.ts` |

`npm run dev` and `npm run build` make the tiles by themselves.

## What the tiles list for others

- `data.seats`: x, y, z and yaw of people sitting in the stands.
- `data.sport`: `{ kind, count, points }` for runners, walkers, swimmers and a football game. A lane of the track is a closed ring in the direction of travel, a swimming lane its two ends at the water's surface, the pitch its four corners.
- `data.lamps`: x, y, z, radius and strength of the light on the ground, and the size of the glow. A lamp may have only one of the two.

## To show another time instead

Leave out the two landmark files, the `sports` module and `tools/map/places/toa-payoh-sports.json`, and build the ground again. The mapped buildings then come back.

Outlines are mapped. Colours and shapes follow photographs. Heights, the inside of the stands and everything on the grass are estimates.
