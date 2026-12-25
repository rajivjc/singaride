# The bay promenade

Railings, paving, lights, seats, planters and the boardwalk around Marina Bay, from Esplanade Park round to the Fullerton. Nasi owns this folder and `src/modules/promenade/`.

```sh
node tools/promenade/build.ts   # a few seconds
```

`npm run dev` and `npm run build` run it by themselves when something it depends on has changed, so its tiles are not in git. It measures the shoreline in the ground tiles, so a new map needs no moving by hand. If a stretch can no longer be found, the build says so and leaves it out, and the tests fail.

| File | What it does |
| --- | --- |
| `stretches.ts` | Each part of the edge and what it looks like. Change taste here. |
| `pieces.ts` | The things that repeat: posts, lights, lamps, benches, planters, white frames, flower troughs |
| `edge.ts` | Finds the shoreline, and says how far a spot is from paths and from what other layers built |
| `build.ts` | Puts it all down, clear of paths, and writes `promenade` (seen from 900 m) and `promenade-details` (180 m, with the paving) |

It also writes `data/trees/clearings/promenade.json`, which keeps the walks free of trunks, and `data/trees/placed/promenade.json`, the row of palms at Marina Bay Sands. Commit both after a change. The ground it needs is asked for in `tools/map/places/promenade.json`.

The railings add nothing that stops the bike: the map's own wall runs along the same line. Seats, planters, benches and lamps bring their own.

## For other modules

- `data.seats` in `promenade-details`: `x, y, z, yaw` for every free seat, as in the river's tiles.
- `data.lamps` in `promenade`: `x, y, z` of every light, for the evening. Metres from the tile's corner.

## What is known and what is judged by eye

- **From photos:** Marina Bay Sands' boardwalk on round piles, its leaning railing with thin wires and low lights, seats and planters behind, white frames and the row of palms; and a dark railing with bougainvillea outside it, seen facing the hotel.
- **From photos, but small ones:** Clifford Pier's white posts and crosses, and its pairs of landing stairs with a chain across the top. The number of steps and all sizes are guessed. The stairs on the north side are in a recent photo, those on the south side in one from when boats still landed there.
- **From descriptions:** timber at the water and granite behind it at Bayfront, and seats along the sea wall.
- **Guessed:** everything at Esplanade Park, by NS Square and north of the Helix, where no photo of the edge was found; which stretch the flowers are on; all sizes and spacings.
- **Building site:** NS Square opens in 2027, so its edge has no railing. The steel wall there is part of the building site in `tools/buildings/landmarks/ns-square.ts`. Bring the walk, lamps and seats back in `stretches.ts` when it opens.
- **Two rows of palms at Bayfront:** photos show them dense. The number of rows and the spacing are guessed.
- **Left out:** the boardwalk at Bayfront is really about a metre lower than the granite walk. Here both are level, because the land in the map is flat.

Railings at the Esplanade, One Fullerton and the Merlion belong to those landmarks, and so do the steps beside the Merlion. No photo showed steps down to the water at the Promontory, Marina Boulevard, the Event Plaza or the Esplanade theatre, so there are none.
