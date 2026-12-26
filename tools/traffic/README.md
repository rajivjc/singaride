# Traffic

Works out where vehicles drive, stop and park, and tests that they behave. The vehicles are in `src/modules/traffic/`. Goreng owns both.

## Run it

```sh
python3 -m venv .venv && .venv/bin/pip install -r tools/traffic/requirements.txt
.venv/bin/python tools/traffic/lanes.py
npm run traffic
```

Run all of it again when the ground tiles change, because lanes come from the road lines in them. If only heights, kerbs or street objects changed, `npm run traffic` is enough.

| Step | File | What it does |
| --- | --- | --- |
| 1 | `lanes.py` | Finds every lane, turn and stop line from LTA's kerbs, lane paint and arrows, and writes `.cache/traffic/lanes.json`. |
| 2 | `pack.ts` | Sets heights, parks vehicles and writes `public/tiles/traffic/`. Vehicles in `places.json` are put down by hand: kind, world x and z, heading. |
| 3 | `ride.ts` | A robot cyclist rides among the traffic in eight places and stops dead in the road now and then. Also rides past every parked vehicle. Reports jams, red lights run, vehicles that overlap or turn on the spot, and whether the bike was hit or trapped. `SHOW=1` lists each case. |

To see each model up close, run `npm run dev` and open `/tools/vehicles/`. It takes `?detail=near`, `mid` or `far`, `&brake`, `&lamps=off` and `&steer=0.5`.

## How it drives

- Drivers keep left, hold a safe gap, slow for bends, and stop at the painted line on amber and red. Lights come from the street layer.
- At junctions without lights, turning traffic gives way. Nobody enters a junction without room to leave it.
- Buses use bus lanes and stop at real bus stops.
- The bike always comes first. Drivers wait 4.6 m behind it, or pass with at least 1 m to spare. No vehicle ever moves into it.
- On a narrow street, a driver who meets a bike coming the other way pulls to one side and waits, clear of parked cars. If the bike is still held against a vehicle after 4 seconds, it can ride through.
- Drivers stop for people on crossings, whom the people module lists.

## Where a building stands on the road

Outlines of buildings and LTA's kerbs don't always agree. `pack.ts` bends a lane by up to 0.9 m to pass a wall, or up to 2.4 m if it is the road's only lane. A lane or turn that still goes through a wall is closed, with the lanes that lead only there. If that would close more than 480 m of other lanes it stays open, and `pack.ts` prints the spot, because then the building has to give way. Everything opens again by itself once the building is fixed.

## Where vehicles park

`lanes.py` finds the kerbs and `pack.ts` fills them. A kerb gets a row when:

- the street is quiet (residential, unclassified or living street in the map) and at ground level,
- LTA has no yellow line there and no arrow painted in the lane beside it, and it is not close to a corner,
- traffic still fits beside a 2.1 m bay. A one-way street must also be at least 7.4 m wide: photos from 2022 and 2023 show no parked cars on narrower ones, such as Duxton Road.

Where shophouses line the street, 95 of 100 spaces are taken, as in photos of Amoy Street, Purvis Street, Circular Road and Hongkong Street. Elsewhere it is 30 of 100. One-way streets with a row have one lane if less than 6.6 m is left.

A vehicle is left out if it would stand on a pavement or against a pillar, at the mouth of a lane or driveway, on a crossing, or less than 1.2 m from the middle of a lane, or if less than 2.4 m of road stays open beside it. A bike also has to fit past it on every footpath and road line of the map (0.6 m from the line to its side), because riders and the robot cyclist follow those. Where the pavement is the covered walkway inside the shophouses, as on Purvis Street, the map draws the footpath on the road along the kerb. Such a line doesn't count, and the robot steers round the cars there. So a row has gaps where pillars or walls stand past LTA's kerb. They fill by themselves on the next `npm run traffic` once the building or the line is fixed.

## What is real and what is guessed

- **Real (LTA):** lane positions, bus lanes, turn arrows, stop lines, yellow no-parking lines, taxi stands.
- **Left out:** Haji Lane, which people fill on foot. The list is `ON_FOOT` in `lanes.py`.
- **Guessed:** lanes on roads with no paint, turns with no arrows, how many vehicles there are, their colours, and who parks where.
- **Invented:** number plates, whose last letter is always wrong for the number, so that none belongs to a real car. Vehicle shapes are nobody's model, and there are no company logos.
