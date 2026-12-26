# Hawker centres

Six hawker centres and wet markets in Toa Payoh: Blocks 75, 210, 74, 22, 127 and 93. `tools/buildings/landmarks/toa-payoh-hawkers.ts` hands them to the building step, so `node tools/buildings/build.ts` draws them. Newton Food Centre comes in through `newton-food-centre.ts` in the same folder.

| File | What it does |
| --- | --- |
| `centres.ts` | One function for each centre: its floor, roof, colours, and where everything stands |
| `newton.ts` | Newton Food Centre: a horseshoe of tiled roofs round a court with flagstones, parasols and flags |
| `lagoon.ts` | The food village by the lagoon in East Coast Park: two long tiled roofs and small pavilions. `landmarks/east-coast-park.ts` hands it over |
| `stall.ts` | Cooked food stalls, and `spine()`, which puts them back to back in a row |
| `market.ts` | Wet market counters: fish, vegetables, fruit, meat, eggs, dried goods, flowers |
| `food.ts` | What the stalls sell, and the dishes in their photos |
| `roof.ts` | Round and pitched roofs, steel frames and gables |
| `small.ts` | Puts pots, jars and fish into the layer that is only loaded right beside the rider |
| `fittings.ts` | Posts, lights, fans, rows of tables, railings, tray racks |
| `hall.ts` | A hall's own directions, paints, and what is already standing on its floor |

Tables, stools, fans, racks and lanterns are ready-made models in `src/modules/hawker`. The tile only lists where they stand, so a hundred tables cost one draw.

## Good to know

- `u` runs along a hall and `v` across it, towards the front. Lengths are metres.
- `take()` marks floor as used and `table()` leaves out any table that doesn't fit, so move things freely.
- A lane of about 1.9 m along the stalls stays free for the bike.
- Anything between 0.45 and 1.2 m high in `site.mesh` stops the bike. For things in `site.details` or ready-made models, use `solid()`.
- `site.seats` and `site.standing` are places for people. `src/modules/people` decides how many are filled.
- Signs come from the painted sheet in `tools/shopfronts`. A trade in `food.ts` that isn't on the sheet yet is left out until it is.

## What is real

Outlines, block numbers and storeys are from HDB's open data. The look follows photos: Block 75's arched front, Block 127's roof on red columns, Block 210's cream boards. Where the stalls, tables and market rows stand, the heights, and most colours are guesses. All stall names are invented.

Newton Food Centre's outline is from OpenStreetMap. Photos show the red tiled roofs, the grey panels and louvres along the road, the brown lattice over the stalls, the paved court, the white tables and parasols, and the red NEWTON signs. Where each stall, table, gable and sign stands, the heights, and the planted beds are guesses. The plants are listed in `data/trees/placed/newton-food-centre.json`; move them if you move `BEDS` in `newton.ts`.

The food village's outlines are from OpenStreetMap. Photos from the road show red tiles behind trees. Everything else about it is a guess.
