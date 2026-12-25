# Buildings

Turns the building outlines in `data/map/buildings/` into tiles. Lapis owns this folder.

```sh
npm run buildings                                  # all tiles, then the check, about 15 seconds
node tools/buildings/build.ts --tiles 116,114,120,120   # west, south, east, north
```

Run it again whenever the ground tiles change, because buildings stand on the ground, open up where streets run through them, and turn their fronts to the street.

## How a building gets its look

| Step | File | What it does |
| --- | --- | --- |
| 1 | `city.ts` | Loads outlines, streets and ground. Applies `corrections.json`, limits guessed heights and brings floating pieces down. |
| 2 | `look.ts` | Picks a kind (shophouse, tower, block, temple and so on), wall pattern and colours from the name, class, size and height. The same building always gets the same look. |
| 3 | `generic.ts`, `worship.ts` | Builds the shape: walls, roofs, five-foot ways, canopies, passages. |
| 4 | `details.ts` | Signs, awnings, pots, washing and air-conditioners, in their own layer that loads only near the rider. |
| 5 | `extras.ts`, `entrances.ts`, `rooftops.ts` | Tower tops, ribs that catch the light, front doors, planters and benches at street level, and what shows over the edge of a flat roof. |
| 5 | `street-fronts.ts` | Finishes the ground floors along the big roads listed in it: lobbies, shops, showcases, planted walls, canopies. The other steps leave those walls alone. |
| 5 | `pavilions.ts` | Small single-storey buildings that stand alone, in four designs. Neighbours share one. |
| 6 | `halls.ts` | Tall glass with rooms behind it, for the feet of the downtown towers and the Waterfront Theatre |
| 5 | `huts.ts`, `banners.ts` | Guard posts, switch rooms, pump houses and air shafts beside the road, and invented advertisements on shopping centres. |
| 6 | `landmarks/` | Buildings modelled by hand, one file each. |
| 7 | `blocking.ts` | Works out what stops the bike from what was drawn. |
| 8 | `shade.ts` | Makes a plain copy of the tile for shadows far away: outlines pulled up to the roof, and landmarks simplified. It works by itself for a new landmark. |
| 9 | `settle.ts` | Keeps walls from flickering. Of two surfaces in the same place, the one that belongs in front steps forward and is marked, and the app draws marked surfaces a little nearer to the eye. |
| Check | `flicker.ts` | Lists walls that would still flicker. |
| Check | `check.ts` | Sends every road and path through the finished walls, and lists places where what stops the bike and what is drawn disagree. |
| View | `view.cjs` | Takes pictures of one place from all sides. |

The wall patterns are drawn in the app, in `src/modules/buildings/art.ts`. Their order in `facades.ts` is part of the tile files, so add new ones at the end and rebuild.

## Fixing one building

Add it to `corrections.json` under the first eight characters of its id, with the reason in `why`:

```json
"bd86892e": { "look": { "colour": "#d9b44a" }, "why": "Gedung Kuning means yellow mansion" }
```

To keep one side of a shophouse plain, for a mural, list the direction it faces (x east, z south): `"look": { "bare": [[0.61, 0.79]] }`.

It can also set `height`, `hide`, or `ignoreParts` where the mapped parts are wrong, or `offRoad` where a corner stands on a road.

## Writing down a street

A street can be written down building by building, from photos, and the builder draws it from that. One file in [`surveys/`](surveys) is one street. It is found by itself. The format, with every field explained, is in [`survey-format.ts`](survey-format.ts), and [`surveys/middle-road.json`](surveys/middle-road.json) is an example of a whole road.

1. Find photos whose terms allow looking at them, of both sides of the road. They are for looking only and never go into the repo. Put a link and the month of each in `sources`.
2. Give each building its storeys, height, colours, and a `design`: a list of floors from the ground up, each with a kind (shops, columns, arcade, strip windows, single windows, glass, louvres and so on). `sections` cut a front from left to right, as seen from the street, for a stair shaft, a corner bay or a part that stands out.
3. Say in `known` what was seen and what is a guess. Real names go in `name` only. They are never drawn, because every sign in the ride has an invented name.
4. Run `node tools/buildings/build.ts`. It stops at mistakes in a survey, and names entries that match no building on the map.
5. Compare with the photos from rider height, from both ends of the building.

Good to know:

- If the map cuts a building into parts, the podium around them may be missing. An entry for the whole building with `podium`, its height, draws it. The towers have entries of their own.
- A tower that stands back on a wider base, where the map has only one outline, gets `tower`: `{ "from": 19, "back": 8 }`. `back` can also name sides, as `faces` does: `{ "Hill Street": 8, "north": 3 }`. Sides it doesn't name go straight up. The floors of the design carry on from the base into the tower, so give the ones below `from` heights that add up to it.
- A window or a floor can have any size, but the floors are stretched to the height of the building, so give a good height first.
- A driveway through a front is kept free, with the floors above it drawn as usual.
- Behind `columns` and `arcade` there is a covered walk that bikes can use.
- A front much shorter than the longest one with the same design, such as a cut corner, gets the floors without the sections.
- Hedges down the middle of a road and slim trees on a narrow pavement are in [`tools/trees`](../trees/README.md).

## Making a landmark or a district

Every file in `landmarks/` is found by itself. There is no list to edit, so many people can work at once. One landmark is one file. Take over an existing file by replacing what is in it.

```ts
/** The Merlion. */
import type { Site } from '../generic.ts';
import { circle } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

function merlion(site: Site): void {
  const { mesh, details } = site;
  const [x, z] = [126, 74]; // metres from the tile's north-west corner: x east, z south
  const y = groundAt(site, x, z); // metres above the sea
  mesh.prism(circle(x, z, 2.2, 24), y, y + 1.4, paint('#d8d4c8'));
  details.prism(circle(x, z, 2.3, 24), y + 1.3, y + 1.4, paint('#b9b4a6'));
}

export default {
  models: [{ name: 'Merlion', tile: '118_116', build: merlion }],
  corrections: { c8db6b88: { hide: true, why: 'Modelled by hand' } },
} satisfies Landmark;
```

- **Replace the mapped outline** with `hide: true` in the file's own `corrections`, by the first eight characters of the building's id. Ids are in `data/map/buildings/<tile>.json`. A building can be corrected in one place only, and the build stops if two files claim it. `corrections.json` is for ordinary buildings.
- **Use the mapped outline** in a model with `site.city.outline(tile, id)`. Outlines are in tile metres.
- **Draw a whole group of mapped buildings your way** with `draw(block, site)` in the same export. Return false for every building that isn't yours. Points in a `block` are world metres: add `site.dx` and `site.dz`.
- **Shapes to draw with** are the methods of `Mesh` in `mesh.ts` and the helpers in `kit.ts`. Outer outlines run so that `mesh.wall` faces outwards; if a wall is missing from outside, swap its ends.
- **Paint** is a wall pattern from `facades.ts`, a colour and an accent, all in the one `facade` material, so that a tile is a single draw call. Use real paint colours, never pure white, with no sunlight or shadow painted in. Add a new pattern at the end of the list only when no existing one will do.

### Changing the shophouses of a district

The upper floors of shophouses are not in the mesh. The builder writes one short row for each shop, and `src/modules/fronts` builds the windows, shutters, mouldings, air-conditioners and pipes from it near the rider. The row format is in `src/modules/fronts/format.ts`. To give a district its own look, add `front` to your export:

```ts
export default {
  front: (block, front) => {
    if (!inMyDistrict(block)) return undefined; // someone else's
    if (block.feature.id.startsWith('0a1b2c3d')) return null; // a bare wall, for a mural
    return { ...front, kind: 'early', ornament: 0, shutter: 0x2f6f62 };
  },
} satisfies Landmark;
```

The first file that returns something other than undefined decides. Everything below the first-floor beam, and the name boards, belong to `tools/shopfronts`.

### What stops the bike

Leave it to the builder. It cuts every model at bike height, 0.45 to 1.2 m above the ground, and blocks exactly what is drawn there. This covers `mesh` only, not `details`, so anything solid enough to stop a bike belongs in `mesh`. For a mapped building it uses the outline, with openings where streets run through, and for shophouses the pillars and the shop front, so that people can ride along the five-foot way. Add to `site.blockers` only to stop the bike where nothing is drawn at that height.

### Two levels of detail

| Draw into | Seen from | Use it for | Aim for at most |
| --- | --- | --- | --- |
| `site.mesh` | 1,300 m | The whole shape, including what makes it recognisable on the skyline | 15,000 triangles for a landmark |
| `site.details` | 260 m | Railings, frames, mouldings, lamps, lettering, plants: anything a rider only sees close up | 40,000 triangles for a landmark, 60,000 for a tile |

`site.carved` and `site.carvedDetails` are the same two levels for rounded sculpture, with exact normals and the `carved` material of `src/modules/merlion/surface.ts`: cement, glazed tiles or broken plates. They cost a draw of their own in every picture, so only the Merlion uses them.

`details` is added to `mesh` and does not replace it, so do not draw the same surface twice. Keep each tile under about 300 KB where you can; the build prints the largest.

### Trying it

```sh
node tools/buildings/build.ts --tiles 118,116,118,116   # only your tile, a few seconds
npm run dev                                             # leave this running
node tools/buildings/view.cjs 1.28684,103.85448 shots   # pictures from 25 m and 120 m
node tools/buildings/check.ts                           # everything a bike could run into
```

Then ride past it. `?at=1.28684,103.85448&heading=90` starts the ride at a place.

The finished tiles are not in the repo. `npm run dev` and `npm run build` make them whenever something here has changed, and the same source always gives the same files.

## What is estimated

- Heights marked `guess` in the source, which covers most shophouses.
- Paint colours, unless the map gives one.
- Shop names, which are invented.
- Landmark models follow well-known shapes and sizes from memory, not surveys.
