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

## What is real and what is guessed

- **Real (LTA):** lane positions, bus lanes, turn arrows, stop lines, yellow no-parking lines, taxi stands.
- **Left out:** Haji Lane, which people fill on foot. The list is `ON_FOOT` in `lanes.py`.
- **Guessed:** lanes on roads with no paint, turns with no arrows, how many vehicles there are, their colours, and who parks where. Vehicles park only on quiet streets with no yellow line, and only where 2.4 m of road stays open beside them.
- **Invented:** number plates, whose last letter is always wrong for the number, so that none belongs to a real car. Vehicle shapes are nobody's model, and there are no company logos.
