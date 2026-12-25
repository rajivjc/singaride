# What the app costs

```
npm run build
npm run speed -- --save before.json       on the version without your change
npm run speed -- --against before.json    on the version with it, built again
```

It takes under a minute. It reports:

- what is downloaded before the ride can start, and about how long that takes on a laptop and a phone connection
- what is downloaded once everything around the rider is there, by folder
- all the music for one time of day, kept apart, because it comes in a part at a time during the ride and nothing waits for it. Music that arrives before the ride can start still counts as part of the start
- triangles and draws in the heaviest frame at ten places, looking four ways, with shadows and reflections included
- `still-shadows` among those is the heaviest part of a redraw of the shadows of still things. The app redraws them in parts while riding, so only some frames have one
- which layers and modules those come from. Give the groups you add to the scene a name, or they are counted as `unnamed`
- how many separate draws each part takes where it takes the most

It ends with an error if something is over the limits in `limits.json`. `app` holds the limits for the whole app, `parts` the most separate draws each part may take in one frame (`other` is for every part not named there), and `change` the limits for one pull request.

Nothing is really drawn, so it runs without a graphics card and gives nearly the same counts on every computer. Seconds do depend on the computer: compare them only between runs on the same one. **It can't tell you the frame rate.** That has to be measured on a real computer.

Playwright and a Chromium have to be installed separately, because the app itself doesn't need them.

## The drawing budget

```
npm run budget                                                    every tile
npm run budget -- --tiles 119_136,120_136                         some tiles
npm run budget -- --at 1.3343,103.8495                            a place, looking four ways
npm run budget -- --at 1.3343,103.8495 --heading 20 --time night
```

This checks a new place or model against `budget.json`, in a few seconds, on any computer. `npm run buildings` names the landmarks that have more triangles than the budget gives one. Each limit is a pair: what to aim for, and the most there may be. It ends with an error above the most, and where it can't count: without the packs that the whole of `npm run build` makes, at a place or tile that isn't in them, or if part of the map doesn't load.

The limits for a view come from places that were timed on a MacBook Pro in December 2026. The most is about what Boat Quay and Mosque Street draw by day, the fullest views timed so far within the 8.3 ms that 120 frames a second leave for each. The limits for tiles and landmarks are the sizes of the larger ones in the first area. The limit on pictures is a judgement: they already take 211 MB everywhere.

**The counts can't say how many milliseconds a view takes.** Mosque Street and Boat Quay draw the same amount, yet one took 6.8 ms and the other 8.0, because the work for each pixel isn't counted. So:

- Within the aim, and only with materials the app already has: no need for a real computer.
- A new or changed material, light, shadow, glass, water or reflection, anything that fills much of the picture close up, such as leaves or crowds, and the first ride through a new area: have it timed, by day and at night, whatever the counts say.

## Staying within the limits

- Use `instances` or one `InstancedMesh` for repeated objects, and share materials.
- Watch the number of draws as much as the number of triangles. Every mesh and every extra material on it is a draw of its own, and costs time even with no triangles in it. Join still things that share a material into one mesh for each tile.
- Give anything detailed a simpler version for further away, and leave small things out past the distance where they can be seen.
- Small things should cast no shadow in the far shadow map.
- Download what the first view doesn't need after the `spawn` event.
- Build large shapes in a worker.
