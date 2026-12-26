# The robot cyclist

It rides the finished map by itself and lists the places that need fixing.

```
npm run robot -- --out robot-report.json
npm run robot -- --against robot-report.json     # after a fix: what is gone, what is new
node tools/robot/pictures.cjs robot-report.json shots --what stuck,hollow --count 12
```

Run `npm run dev` or `npm run build` first, so that the building tiles exist. A run takes about a minute. The pictures need `npm run dev` open and Playwright; each has a red post on the spot.

| File | What it does |
| --- | --- |
| `ride.ts` | Rides every road and path there, back and keeping left, with the app's own bike physics. It brakes for corners, and backs up and goes round when something is in the way. When keeping left, or on a footpath that the map draws on the road, it rides round parked vehicles, which belong at the kerb. Steps are left out. |
| `touch.ts` | Spreads out from the streets over all the ground a bike can reach, and compares what stops the bike with what is drawn. |
| `city.ts` | Reads every layer in `public/tiles`, so a new layer is checked without any change here. |
| `run.ts` | Shares the work between processor cores, gathers the reports and compares them. |

## What it reports

| Word | Meaning |
| --- | --- |
| stuck, start | The robot could not get past, or there is no room for a bike. These make the command fail. |
| snag, knock | It got past after going round, or bumped into something while on the line. |
| fall | The bike dropped or jumped between levels. |
| invisible | Something stops the bike and nothing is drawn within 1 m of it. |
| hollow | A bike can get inside a building that is drawn only from outside. It never starts inside one, so a sealed building doesn't count. |
| low | What is drawn is much lower than what stops the bike. |
| ghost | Something is drawn and the bike goes through it. |
| floor | The wheels are not on the drawn ground. |
| shore | A water's edge or drop that stops the bike without a railing. Often fine. |

## What it cannot see

- Models placed as copies, such as trees and street objects, have no triangles in the tiles. It only checks that a copy stands near what stops the bike, so it cannot tell whether a bike rides through one, or whether a long one such as a bus shelter blocks the right spot.
- Some layers, such as parked vehicles and the Helix Bridge, are drawn by their module, so what is seen is not in their tiles. The robot rides into them, but doesn't ask whether they are drawn. Add such a layer to `DRAWN_BY_MODULE` in `city.ts`.
- It reads tiles, not the running app, so it does not test loading, the camera or speed.
