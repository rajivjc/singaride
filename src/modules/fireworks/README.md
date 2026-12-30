# Light up the bay

A game for the otter, in the Play window: six roofs round Marina Bay to land on. Each one lights up, and after the last there are fireworks over the water to fly through.

- `index.ts` is all that a ride loads: one line for the Play window. The rest comes when the game begins, and what it puts into the scene leaves with it.
- `game.ts` is one round. It plays through `modules/swing/outing.ts`: the otter's own game shows the card, the arrow and the pin, and this one says what is on them. Nothing in the otter's movement knows about it.
- `roofs.ts` has the roofs, in the order that the arrow leads. Any order counts. The whole roof counts, with terraces and lower parts that hang together with it (`TOPS`). The pin and the beam stand on the nearest place where one lands well, so the metres are those that are left to fly. From below or above the pin says "40 m up" or "20 m down".
- After a change to those buildings run `node tools/fireworks/roofs.ts`: it looks at the roofs from above for what counts (`tops.json`) and for the lamps along their edges (`edges.json`), and tells whether the simplest flight still reaches all of them (121 seconds in all).
- It begins at dusk if it was morning, and night falls after the fourth roof (`NIGHTFALL`), so that it is dark for the show.
- `lights.ts` draws the lamps, with the city's own glow, and the beams. A beam fades close to the camera.
- `show.ts` says what goes up when: 42 seconds with a greeting, a long middle, an otter's face and everything at once. For whoever flies, some open right ahead, only over the bay. On a narrow screen it all goes up closer together (`broad`).
- `shells.ts` has the shapes and `face.ts` the picture of the otter. `sparks.ts` draws every spark in one draw. The graphics card works out their way from the time, so nothing is calculated for each one in a frame, and older ones make room for new ones. Their number goes by the quality level (`SPARKS`, `SHARES` in `game.ts`).
- Water mirrors everything that is called `halos`, and so the sparks and the lamps too.
- Bursts glow up softly and never flash the whole screen. With Steady view or softer sounds they are fewer, none opens close by, and with softer sounds they are silent.
- How often the bay has been lit stays in the browser (`keep.ts`).

Not done: frame times on a real phone and graphics card, and the sound by ear.
