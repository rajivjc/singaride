# Hills

Works out the shape of a hill from contour lines, and writes it for the app to lift the flat map onto.

```
.venv/bin/python tools/hills/fort_canning.py --picture hill.png   # writes src/world/hills/fort-canning.ts
node tools/buildings/build.ts --tiles 114,118,116,121              # landmarks on the slope take the hill into account
node tools/trees/build.ts 114,118,116,121
npm run robot
```

Run all of it again after the paths of the ground tiles there have changed. It takes about a minute.

| File | What it is |
| --- | --- |
| `fort_canning.py` | For any hill, by `--hill`: fits a smooth surface through the contours, cuts level benches for paths, roads and buildings into it, and flattens it into facets that are cheap to draw |
| `ways.ts` | Reads the paths and the paved ground out of the ground tiles |
| `data/hills/fort-canning.json` | What is set by hand: the hill's foot, the level top, buildings, and heights of single paths |
| `data/hills/fort-canning-contours.json` | The 20 m and 40 m contour lines, from National Map Line |
| `src/world/hills.ts` | Lifts a tile onto the hill in the app. See "Hills" in `docs/interfaces.md` |

Lifts are metres above the flat land of the map, which stands for land about 4.5 m above the sea. So the top, 48 m above the sea, is lifted by 43.5 m.

## Another hill

Copy the two data files under the new hill's name, run the script with `--hill <name>`, then add the hill to `PLACES` in `src/world/hills.ts`. The hill must come down to 0 before the edge of its box, and before any bridge, tunnel mouth or station that is built for flat land. Then build the buildings and trees of its tiles again.

## What is estimated

- The contours are 20 m apart, so the shape between them is a guess: smooth, and no steeper on a path than a park path is likely to be.
- At Old Changi Hospital, the heights of the blocks above each other come from counting storeys in street photos. The land at the foot is taken to be 18 m above the sea.
- The foot of the hill and the storeys that buildings lose in the slope are judged from Copernicus GLO-30, maps and photos.
- Paths rise by at most 13%, roads by 10% and steps by 55%.
