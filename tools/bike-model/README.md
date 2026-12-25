# The bike and rider

`npm run bike:model` sculpts the bike, the rider and their gloves, and writes
`src/modules/bike/bike.model` (about 550 kB) and `photo.model` (about 1 MB, only
downloaded for photos). It takes about two minutes. Name parts
to rebuild only those: `npm run bike:model steering hand`.

Nothing here is downloaded or traced from another app. Every shape is code.

| File | What it makes |
| --- | --- |
| `sdf.ts` | Soft shapes that melt into each other, and the step that turns them into triangles |
| `part.ts` | Collects shapes, colours and bone weights, and thins them out |
| `finishes.ts` | Every colour and surface |
| `bicycle.ts` | Frame, wheels, cranks, handlebar, bell, lamp, and the kopi hanging from the bar |
| `hand.ts` | A hand in a fingerless glove. The left one is a mirror image |
| `rider.ts` | Body, clothes, backpack, shoes, helmet |
| `seat.ts` | Finds what the rider can see from the saddle, however they steer, pedal or look around |
| `build.ts` | Runs it all, works out which corners get little light, and packs the file |

Joints and sizes are in `src/modules/bike/rig.ts`, shared with the code that
animates the rider. Fine texture such as knitting, leather grain and skin is
drawn by the shader in `src/modules/bike/material.ts`, so it costs no download.

Each part has three levels: `seat` for the rider's own view, with only what can
be seen from there; a whole one for the camera behind; and every detail for
photos. The app joins all parts into one jointed shape, so that the bike and
rider are a single thing to draw. The shadow comes from one more shape, `shade`:
a coarse copy of everything, on the same joints.

After changing anything in `seat.ts`, look down, back and to both sides from the
rider's view. What it wrongly leaves out shows up there as holes.
