# Shopfronts

Shops, kopitiams and signs for the ground floor of any building. Tutu owns this folder and `src/modules/shopfronts/`.

## Using it on a building

A `Site` from `tools/buildings` already has what the kit needs. Give it a stretch of wall, left to right as seen from the street:

```ts
import { shop, shopRow } from '../shopfronts/kit.ts';

shopRow(site, {
  key: `${block.feature.id}/front`,   // the same key always gives the same shops
  a, b,                               // the line of the doors, in tile metres
  floor, head,                        // heights: floor, and underside of the beam
  street: { a: pillarA, b: pillarB }, // the pillar line, if there is a covered walk
  quarter: 'chinatown',               // the mix of trades; worked out from the place if left out
});
```

- `shop` makes one unit, 2.2 to 14 m wide. `shopRow` splits a wall into units of about 5.6 m.
- `shop: 'tea'` picks a trade from `catalogue.ts`, and `shop: 'lotus/tea'` a name as well. `wood` and `wall` set colours.
- `closed: true` makes a house that isn't a shop: a plain wall with a door and small barred windows, now and then with a small sign, bar tables or a dark awning. Away from the streets of shops most shophouses downtown are like this. `ground: 'shop'` or `'closed'` in the `look` of a building's entry decides it for one house. With `arched: true`, for a walk behind a round arch, a closed front has tall dark glass and nothing hangs in the arch. Surveyed shophouses get arches when their ground floor is `arcade`.
- `flush: true` leaves out hanging signs, awnings and blinds. `board: false` leaves out the name over the door.
- `pillars: { wide }` puts a weathered skin on square pillars at the left end of each unit's pillar line. Add `last: true` for the last unit of a row; `shopRow` does that by itself.
- About one shop in eight is shut, and others have a shutter half down or old doors closed. A shop chosen with `shop` is always open.
- The name board stands on the beam, up to 0.7 m high, with lamps a little above it on some. About one in four hangs between the pillars instead, just below the beam. Hanging signs are 0.3 m from the left end, from 0.95 to 2.5 m above the beam. Awnings reach 1.15 m out.
- `mall: '#2b2e30'` makes a shop in a mall: glass from floor to ceiling, never shut, no awning or hanging sign, and flat letters on a band of that colour that runs on from shop to shop. The band takes 0.7 m above `head`.
- Goods are only put between the doors and the pillars, inside the building's own outline. Tables, crates, sacks, cloth, flowers, baskets and books stop the bike, through `site.blockers`. Potted plants, bicycles, menus and what lies by the pillars don't. Without `street` there are no goods.

For an office building or a hotel, use `lobby` instead:

```ts
lobby(site, { key, a, b, floor, head }); // floor: the ground; head: the underside of the wall above, 2.7 m or more up
```

It fills the whole stretch with tall glass, stone piers about every 10 m, a lobby or a lounge behind each, and one way in at the middle with the building's name over it. Everything stays within 0.4 m of the wall. Canopies and columns are up to the building. Names are made of two of the words in `HOUSE_FIRSTS` and `HOUSE_KINDS` (`catalogue.ts`), and no two buildings near each other share the first. `houseName` gives the name for a key and `nameBoard` draws it anywhere else. `named: false` leaves out the name, and `metal` sets the colour of the frames.

## Names

Every sign is a name and a trade side by side: 102 names and 54 trades, in five families that share a language and lettering. A sign takes the trade first, from the list for its district, then a name that hasn't been used within 320 m. On long streets the names run out. Then it takes one of those last seen furthest away, together with a trade it doesn't have nearby. `site.placed` keeps every sign of the whole build for this.

The halves are painted in grey, and the tile gives the board and the lettering their colours, so one picture makes signs in any colour.

## How it works

| File | What it does |
| --- | --- |
| `catalogue.ts` | The invented names, the trades of each district, and the colours of the boards |
| `widths.ts` | How long each name and trade is, so that boards fit their lettering. Written by the painter |
| `kit.ts` | Fronts (open, old timber, glazed or shut), lobbies, the covered walk and its pillars, boards, hanging signs, awnings, bamboo blinds |
| `closed.ts` | The front of a house that isn't a shop |
| `goods.ts` | Tables, crates, sacks, cloth, flowers and menus, and what is left by the pillars: boxes, bins, bicycles, pails |
| `stalls.ts` | Market stalls. `landmarks/pagoda-street-market.ts` in `tools/buildings` puts them along Pagoda Street |
| `mesh.ts` | Collects triangles and writes them for the tile |
| `art/` | Paints `public/shopfronts/art.webp` and its half-size copy, the sheet with every sign, menu and interior |
| `src/modules/shopfronts/atlas.ts` | Where each picture is on the sheet, and what the tile's colours mean |
| `src/modules/shopfronts/material.ts` | One shader for all of it, with rooms you can look into |
| `src/modules/shopfronts/upload.ts` | Sends the sheet to the graphics card in strips, so that the ride doesn't stop for it |

The rooms are not built. The shader works out where each line of sight meets the back wall, sides, floor and furniture, so a room costs two triangles.

There are two tile layers, written by `tools/buildings/build.ts`: `shopfronts`, seen from about 200 m, and `shop-goods`, only near the rider. Where there are market stalls, the tile also has `data.standing`, the places for customers and sellers (see `ShopSite` in `kit.ts`). Each `shopfronts` tile also lists the shops that are open, for sounds and people: `data.shops` has a row `[x, y, z, room, front]` for each, with the middle of the door in tile metres. Further away, the buildings' own `shopfront` and `mall` patterns stand in.

## Changing the signs

```sh
npm install --prefix tools/shopfronts/art
node tools/shopfronts/art/bake.ts
```

This needs Playwright with Chromium, because Tamil letters must be shaped by a browser. Commit the new `art.webp`, `art-half.webp` (the same at half the size, which phones download) and `widths.ts`. The sheet has room for `HALVES` names and trades together, and all of those places are used. The two rows for upright boards are full too: they also hold the pictures for market stalls and words for building names. The last 15 places are a little smaller, and lie where the rooms leave space. Trades after the first `UPRIGHTS` have no upright board, so only the housing estates use them.

All names are invented, with no real brands. The fonts are under the SIL Open Font License 1.1. The interiors, menus and goods are drawn by the code in `art/paint.js`.

The picture sheet reaches the graphics card one strip a frame. Until all 64 strips are there, a
stand-in an eighth of its size is shown, and signs and shelves look blurred. A script that steps
the app for pictures must let the browser work between frames (await a timer), for at least 200.

## Housing estates

Shops of the quarter `heartland`, which is everywhere in Toa Payoh and under every HDB block, look different from those downtown. Every board is a lit plastic box as long as its shop (`ESTATE_LOOKS`), frames are aluminium or painted steel, and nothing hangs out over the road but an awning here and there. A trade with an empty `in` is never picked by chance: ask for it by name, as the hawker stalls do.

## What stops the bike

Goods outside a shop are solid, except for the stools at tables, which would close the walk. Loose things, such as boxes, bins, menu stands, plants and parked bicycles, are left out where fewer than 0.9 m would stay free beside them, or where they would stand on a mapped road or in the way on a mapped path.
