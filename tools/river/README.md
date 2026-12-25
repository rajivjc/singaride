# The Singapore River

Builds the river from Cavenagh Bridge to Clarke Quay: bridges, river walls, steps, riverside dining, canopies and moored boats. Crab owns this folder and `src/modules/river/`.

```sh
npm run river               # both layers, about 10 seconds
node tools/river/check.ts   # rides every mapped path past what was put down
```

`npm run dev` and `npm run build` run it by themselves when something it depends on has changed, so its tiles are not in git.

It measures the ground tiles: how wide and high each bridge deck is, where the water starts and where paths are. When the map changes, the river follows, so nothing here needs moving by hand.

| File | What it makes |
| --- | --- |
| `bridges.ts` | Cavenagh, Anderson, Elgin, Coleman, Read and Ord. The decks themselves come from the map. |
| `shore.ts` | Stone facing, copings, railings, Boat Quay's bollards and chains, steps, mooring rings, drains, life-rings |
| `dining.ts` | Boat Quay's shelters, tables under parasols, strings of lights |
| `clarke.ts` | Clarke Quay's round decks with bell canopies, the tall canopies over its streets, the riverside pavilion |
| `trees.json` | Not drawn: places along the banks where tables leave room for a tree. The trees are planted after the river is built, clear of what stands here. |
| `build.ts` | Writes `river` (seen from 1 km) and `river-details` (within 160 m) |

`tools/buildings/landmarks/river-quays.ts` hides the plain outlines that these replace.

In the app, `src/modules/river/` draws it all with one material. Tables are copies of a few models, simple beyond 38 m. Nine bumboats go round on their own; their course is in `course.ts`.

## For other modules

`river-details` tiles carry `data.seats`, a flat list of `x, y, z, yaw` for every free seat: metres from the tile's corner, the height of the seat's top, and a sitter who faces local -z.

## What is known and what is judged by eye

The bridges were checked by eye against photos: Cavenagh's stone towers, stays and iron back links, Anderson's crossed trusses, latticed hoops, kerbs, archways and lamp pillars, Elgin's white arches, cross beams and lion plaques, Coleman's flower troughs and lanterns, and Read's cream walls and hedge. Ord Bridge is only from descriptions. Nothing was measured from the photos, so exact sizes, the canopies' shapes and the furniture are judged by eye. Which restaurant has which parasol is made up, and there are no real names or logos.
