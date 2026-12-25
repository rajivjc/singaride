# The animals

`npm run animals:model` sculpts a Javan mynah, a pigeon, a little egret, an otter
and a cat, and writes `src/modules/animals/animals.model` (about 370 KB). It takes
about 10 seconds. Name one to rebuild only that: `npm run animals:model cat`.

Nothing here is downloaded or traced from another app. Every shape is code, and
photos were only looked at.

| File | What it does |
| --- | --- |
| `sculpt.ts` | Melts soft shapes together, colours them, shares the skin out between the bones and thins it |
| `birds.ts`, `otter.ts`, `cat.ts` | The shapes of each animal, feathers included |
| `build.ts` | Runs them all and packs the file |
| `spots.ts` | Prints where each home chosen by hand lands on today's map: `node tools/animals/spots.ts` |

It shares the soft shapes and the packing with `tools/bike-model`. Bones and joints
are in `src/modules/animals/rigs.ts`, used here and in the ride. Fur, down,
feather edges, cat coats and eyes are drawn by the shader in `material.ts`, so
eight kinds of cat cost one download.

To see them side by side, run `npm run dev` and open `/tools/menagerie/`. Its
options are at the top of `tools/menagerie/main.ts`.

## In the ride

| File in `src/modules/animals` | What it does |
| --- | --- |
| `homes.ts` | Where everyone lives. The list at the top is chosen by hand. Mynahs and shophouse cats fill the rest of the map, always in the same places |
| `spots.ts` | Finds the exact place: beside a wall, on open paving or at the water's edge |
| `life.ts` | Wakes the homes near the rider and forgets the ones far behind |
| `perch.ts` | The mynah that lands on the handlebar when you stop |
| `flocks.ts` | Pigeons, mynahs on the ground, and egrets |
| `cats.ts`, `otters.ts` | Cats and otter families |
| `bird.ts`, `walker.ts`, `flight.ts` | How any bird or four-legged animal moves |
| `twolegs.ts`, `fourlegs.ts`, `pose.ts` | From numbers such as "wings half open" to bones |
| `draw.ts`, `material.ts`, `splashes.ts` | One draw for each kind and level of detail, soft shade, wakes and splashes |

`index.ts` has two functions for other modules: `animalSounds()` gives what has
been heard since the last call, and `animals()` gives everyone who is out.

If the ground or the buildings change, run `spots.ts` again: a line that says
NOTHING is a home that nobody can live in any more.
