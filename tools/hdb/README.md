# HDB blocks

Draws Singapore's public housing from HDB's own open data, for any part of the island. Teh owns this folder.

```sh
node tools/hdb/fetch.ts                          # outlines and facts for the tiles in data/map/buildings
.venv/bin/python tools/hdb/playgrounds.py        # mapped playgrounds, using the setup in tools/map/README.md
npm run buildings                                # draws them with the other buildings
```

When the map grows to a new area, run these three again. Nothing else has to change.

## Where things come from

| File | What it does |
| --- | --- |
| `fetch.ts`, `join.ts` | Downloads HDB's 13,509 outlines and its table of storeys, years and uses, and joins them. The outlines name streets by a code that HDB doesn't explain, so `join.ts` works out the street from the block numbers. 13,386 blocks get their facts. |
| `plan.ts` | Decides what stands on each outline: homes, shops, market, car park or pavilion, which podium a tower rises from, and which mapped buildings are replaced. |
| `draw.ts` | Draws it. |
| `playground.ts` | Draws a playground at each mapped spot within 220 m of a block. |
| `check.ts` | Draws blocks on flat ground and looks for trouble, for the whole island if asked. |

`tools/buildings/landmarks/hdb.ts` hands the result to the building tiles.

## What a block has

- **Common corridors** that really are open, with a parapet, doors, gates and plants, on slab blocks up to about 1992. Later blocks and point blocks have windows all round.
- **An open void deck** with pillars, lift lobbies, letterboxes, tables and benches. A bike can ride through. A residents' room takes up part of it where HDB lists other uses.
- **Shops** under the block where HDB lists them, from `tools/shopfronts`, with a coffee shop on one of the longest sides.
- **Block numbers** on the end walls and street names over the way in.
- **Washing, air-conditioners and ledges**, drawn only near the rider.

## What is estimated

- **Which ground floors are open.** HDB publishes no list. A block counts as open if it was finished from 1973, when void decks became standard, and has no shops. Before that it gets homes on the ground floor.
- **Inside the void deck:** where the pillars, lifts, rooms and tables stand.
- **Which side the corridor is on:** the straighter long side.
- **Paint.** Neighbouring block numbers share a scheme, picked at random but always the same.
- **Heights:** 3.9 m for the ground floor and 2.8 m for each floor above.
- **Podiums.** HDB sometimes gives one outline for a shopping podium and the tower on it. The tower's shape then comes from the map.

Buildings of more than 8 storeys without homes, such as HDB Hub, are left to the ordinary builder.
