# Trees and parks

Decides where trees, palms and shrubs go. Chendol owns this folder. The app draws them in `src/modules/trees/`.

## Run it

```sh
npm run trees                 # plant every ground tile there is
npm run trees -- 113,111,127,123   # or some: west, south, east, north
node tools/trees/check.ts     # look for trunks in anyone's way
```

The tree tiles are not in the repo. `npm run dev` and `npm run build` make them, and make them again when the ground, a building or any other tile layer has changed. Trees then move to the new kerbs.

For a new part of the island, first run the map pipeline, then `.venv/bin/python tools/trees/areas.py` with the same area options, then `npm run trees`. A park that is a building site on today's map, but that we show as it was before, is named in `SHOWN_AS_BEFORE` there.

## Changing what grows where

Everything about taste is in [`plan.ts`](plan.ts): the mix of trees for each class of road and kind of park, spacing, and changes for single streets and parks by name. To see every plant side by side, run `npm run dev` and open `/tools/tree-nursery/`.

**A canopy over a road:** give the street an `arching` list in `STREET_CHANGES`. Its trees then lean out over the road and spread wider, so that crowns from both sides meet. They use the same models and cost nothing extra to draw. Do this only where photos show it: many big roads here have large trees and open sky.

**A narrow pavement with slim trees:** give the street `tight` in `STREET_CHANGES`, with the kind of tree. Trees then stand right behind the kerb and stay small.

**Planting right behind the kerb:** give the street `edge`: a clipped `hedge`, a `doubleHedge` with a low pale row in front, or a `deepBed` of dark shrubs. `beds` is the share of the kerb that has it, and `bedsTowards` keeps it to one side of the street.

**Front gardens:** hedges, loose shrubs and small trees stand behind the footpath wherever land of homes is grass. `FRONTS` in `plan.ts` sets how often each comes. They keep clear of walls, railings and drives.

**A hedge down the middle of a road:** `node tools/trees/middle.ts "Middle Road"` lists the strips between its two sides. Add the numbers of those that have a hedge in photos, such as `1,2,5`, and it writes `data/trees/placed/middle-road-middle.json`. For a deep bed, or for trees in the strip, add what grows there: `3=deepBed+rain/15` puts rain trees 15 m apart in a deep bed on strip 3. Run it again when the kerbs change.

## Keeping trees out of your way

Every tile layer except `massing` is read, so a new layer needs no change here. Trunks stay about 2 m, and shrubs about 1 m, from its `blockers` and `decks`. Leaves stay out of anything solid that is more than 4 m tall, and may hang over the rest. Bus shelters also keep their floor and the way to the kerb free.

For anything else, add a JSON file for your place. Positions are SVY21 metres, east then north. From world metres, east is `29952 + x` and north is `29952 - z`.

**No trees here:** `data/trees/clearings/<place>.json`. Leaves stay out too. Trees that are on the map stay, unless `mappedToo` is true.

```json
[
  { "name": "Merlion", "circle": [30361.2, 29914.7, 14], "mappedToo": true },
  { "name": "F1 pit strip", "polygon": [31394, 30612, 31459, 30612, 31504, 30227, 31439, 30227] }
]
```

**A hedge taller than a car:** place `tallHedge` pieces every 2 m, as `cluny-road.json` does.

**A tree exactly here:** `data/trees/placed/<place>.json`. `kind` is a name from `src/modules/trees/catalogue.ts`, and `scale` is 1 if left out. These are planted without any checks, and other trees make room for them. For a raised bed, add `"lift": 0.64`, the metres from the ground up to the soil. For a `kerbBed`, `hedge` or `tallHedge`, add `"heading": 131`, the compass direction its long side runs in. For the yellow-green leaves of some rain trees, add `"yellow": true`, which costs nothing extra to draw. A tree on paving without a lift gets an opening with soil around its trunk.

```json
[{ "name": "Bussorah Street", "kind": "royalPalm", "scale": 1.1, "at": [[30898.9, 31584.8], [30904.3, 31577.6]] }]
```

For an old forest, give the place `tall`, which makes its trees larger, and `undergrowth`, which fills the space under them where riders can see it.

Some kinds are only for places like the Botanic Gardens and are planted by chance only where `plan.ts` names them: `datePalm` (low and stout), `wildDatePalm`, `fanPalm` and `lowFanPalm` (Livistona), `waxPalm` (clumps with red stems), `palmClump` (tall palms out of a mound of lower ones) and `tembusu`. Each kind in view takes up to three more draws, and as many again for its shadows, so use few kinds together. A `palmClump` has 5,000 triangles close up: plant single ones, not rows.

## Where each tree comes from

1. **Mapped trees and tree rows** in OpenStreetMap, with their species where the map names one.
2. **Street trees**, at even steps along both kerbs, one kind for each street.
3. **Palms** along open water.
4. **Parks and green areas**, in clumps with open lawn between. Pitches, building sites and the Padang stay clear.
5. **Shrubs** along kerbs, in runs with gaps.
   **Front gardens** of homes: a hedge or shrubs along most of them.
6. **Beds of clipped shrubs** on wide pavements beside main roads, and an opening with soil under each tree that stands in paving.

Only the first kind is real. The rest are plausible guesses from open data. NParks' tree map is not used, because its data may not be copied without permission.

A tree is dropped when it would stand on a road or path, too near a building or something in another layer, or under a bridge. A street tree that does not fit is tried up to 4 m along the kerb, then at the edge of a wide footpath, then behind the footpath, up to 8 m from the kerb. A narrower kind is chosen where a wide crown would not fit. A tile comes out the same whichever area is built, so the island can be planted piece by piece.
