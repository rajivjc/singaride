# Tunnels

A passage under a hill that one can ride through. So far there is one, behind the two doors of the first tunnel in Labrador Nature Reserve.

    node tools/tunnels/build.ts

`npm run dev` and `npm run build` run it when something changed. It stops if the hill is too thin above the passage.

- `labrador.ts` holds the measures. The wall with the doors (`tools/buildings/landmarks/labrador-battery.ts`) and the hole in the hill (`openings` in `data/hills/labrador.json`) go by the same numbers, so change them together and run `.venv/bin/python tools/hills/fort_canning.py --hill labrador`.
- `build.ts` makes the floor, walls, lamps and the room, the lamp light that falls on each corner, and what stops the bike and the camera.
- `src/modules/tunnels` draws it.

## What is known

- Two tunnels here are 46 m and 63 m long and between 2.5 m and 4 m high ([National Library Board](https://www.nlb.gov.sg/main/article-detail?cmsuuid=df3045a2-5d3c-4594-b2a3-f4b7b1549bbd)).
- They are believed to have been for storing ammunition, and can be seen only on tours by the National Parks Board ([NParks](https://www.nparks.gov.sg/visit/parks/labrador-nature-reserve/special-features/war-relics)).
- This one has two doors in one wall, as photos show.

## What is guessed

That one passage joins the two doors, its U shape, width and slopes, the arch, the lamps, and the room behind bars with its crates.
