# Road markings

Paints the roads: lane lines, arrows, words, crossings, kerb stones, drain channels, covers and wear. Dosai owns this folder and `src/modules/markings/`.

## Run it

```sh
node tools/markings/build.ts
```

`npm run dev` and `npm run build` do this by themselves when something it reads has changed, which includes the ground tiles. The result, `public/tiles/markings/`, is not committed. For a new area or newer LTA data, run this first. It needs the Python packages of `tools/map/`:

```sh
.venv/bin/python tools/markings/extract.py --area marina-bay-civic
```

| File | What it does |
| --- | --- |
| `extract.py` | Cuts LTA's files into `data/markings/`. |
| `road.ts` | Finds the drawn road, picks the right one where roads are stacked, and lays shapes on it. |
| `lanes.ts` | Finds the lanes between the lines, to know where wheels run. |
| `paint.ts`, `glyphs.ts` | Lines, arrows, words and zebra bars. `STROKES` holds the width, dashes and colour of every LTA code. |
| `kerbs.ts` | The concrete channel and its grates, along the edge of the drawn road, and a coat for the kerb stones: joints, stains, black and white paint. The stones themselves come from `tools/map/`. |
| `kerb-paint.ts` | Which kerbs are black and white: a rule by size of road, and the roads that break it. |
| `wear.ts` | Resurfaced strips, trenches, wheel tracks, repairs, cracks and covers. |
| `sheet.ts`, `build.ts` | Write the tiles: three materials, drawn in the order kerb, wear, paint. |

The materials are in `src/modules/markings/materials.ts`. Worn paint, chipped edges and cracks are worked out there for each pixel, so they cost no triangles or textures. Nothing here changes how the bike rides.

## What is real and what is guessed

- **Real (LTA):** where every line, arrow, word and crossing is, its type, and which of several stacked roads it is on. Line widths, dash lengths and colours are LTA's too, from the type names in its data on [data.gov.sg](https://data.gov.sg/).
- **Judged from photos:** letter and arrow shapes, the size of zigzags and zebra bars, colours, and the width of channels.
- **Worked out:** a crossing is a zebra if it has no green man in LTA's signal data and no pair of lines along its sides. A few arrows whose surveyed direction points across their lane are turned to follow it.
- **Judged from street photos of 2022 and 2023:** which kerbs are black and white. Around Bugis, Bras Basah and Beach Road the photos show them on big roads, on both sides and along islands, and hardly ever on quiet streets. Elsewhere the same rule is a guess.
- **Guessed:** the place, kind and wear of every grate, cover, repair, resurfaced strip and crack, and how dark the wheel tracks are.
- **Left out:** `PYRAMIDSTRIPS` and `STRIPS`, which LTA lists as words but does not explain, and paint where no road is drawn.
