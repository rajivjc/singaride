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
| `ground.ts` | Tells whether the ground floor is open, has shops or has homes. |
| `paint.ts` | The guessed colour schemes, and which block gets which. |
| `seen.ts` | Real paint, read from street photos: a street, its block numbers, the colours and a design. Add a row for any block seen in a photo. |
| `odd.ts` | Two buildings in Toa Payoh that HDB counts as blocks but that look like none: a gymnastics hall and an office. |
| `draw.ts` | Draws a block, podium, market or car park. |
| `deck.ts` | Draws an open void deck and what stands in it. |
| `playground.ts` | Draws a playground at each mapped spot within 220 m of a block. In Toa Payoh it also finds a clearing for one near larger blocks that have none within 150 m. |
| `work.ts`, `kit.ts` | What the others share: levels, lift cores, and small shapes. |
| `check.ts` | Draws blocks on flat ground and looks for trouble, for the whole island if asked. |

`tools/buildings/landmarks/hdb.ts` hands the result to the building tiles.

## What a block has

- **Common corridors** that really are open, with a parapet, doors, gates and plants, on slab blocks up to about 1992. Later blocks and point blocks have windows all round.
- **An open void deck** with pillars, beams, lift lobbies with the block number, letterboxes, notice boards, tables, benches, bicycles and pots. White tubes light it after dark. A bike can ride through. A residents' room takes up part of it where HDB lists other uses.
- **Shops** under the block where HDB lists them, from `tools/shopfronts`, with a coffee shop on one of the longest sides.
- **Block numbers** on the end walls and street names over the way in.
- **Washing, air-conditioners and ledges**, drawn only near the rider.

## What is estimated

- **Which ground floors are open.** HDB publishes no list, but it does publish how many homes a block has. If that number only divides over all the storeys, people live on the ground floor. If it divides over one storey fewer, the ground floor is open. Where the count doesn't tell, a block finished from 1971 counts as open and an older one as homes. Every block from 1978 on counts as open. Shops come from HDB's list of uses.
- **Inside the void deck:** where the pillars, lifts, rooms and tables stand.
- **Which side the corridor is on:** the straighter long side.
- **Paint** of blocks that are not in `seen.ts`. Neighbouring block numbers share a scheme, picked at random but always the same.
- **Heights:** 3.9 m for the ground floor and 2.8 m for each floor above.
- **Podiums.** HDB sometimes gives one outline for a shopping podium and the tower on it. The tower's shape then comes from the map.

- **Guessed playgrounds** in Toa Payoh, in clearings between the blocks. The dragon playground is left out here because it has a model of its own.

## Keeping it light

What a rider can't see is not drawn: the backs and tops of corridor walls, and the edge round a roof, which lies level with it. Ceilings, floors, tables and the dark foot of a pillar are in the near layer, so they are gone from 260 m on. Something solid in the near layer needs a circle in `blockers`, because only the far layer is cut into walls for the bike.

Covered linkways between blocks are drawn by the street layer, from LTA's data. Five town centre blocks in `BY_HAND` in `plan.ts` have models of their own.

Buildings of more than 8 storeys without homes, such as HDB Hub, are left to the ordinary builder.
