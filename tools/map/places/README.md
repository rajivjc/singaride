# Asking for changes to the ground

Building a landmark that needs the road, path or water beside it to change? Add a file here named after your layer, with a list of requests. The map build finds it by itself. Prata rebuilds the ground tiles.

Points are latitude, longitude. Lengths are metres.

| Request | What it does |
| --- | --- |
| `{"ways": ["OCBC Skyway"], "do": "remove"}` | Leaves the ways out altogether, lines included |
| `{"ways": ["The Helix"], "raised": true, "do": "leave to layer"}` | Leaves out decks, sides and railings, because your layer has them. The street lines stay |
| `{"ways": ["1a2b3c4d"], "do": "flatten"}` | Lays the ways at ground level |
| `{"ways": ["The Helix"], "slope": [1.28, 103.85, 25, 84, 6.8]}` | Sets the height of the ways near a point: level for the first 25 m around it, then up to 6.8 m over the next 84 m |
| `{"ways": ["1a2b3c4d"], "points": [[1.28, 103.85, 0.6], [1.29, 103.85, 5.3, 1.29001, 103.85]]}` | Sets the height above the land of single points on the ways, and moves a point that gives a second place |
| `{"ways": ["1a2b3c4d"], "width": 9.4}` | Sets the full width. Use `[left, right]` if it is not centred |
| `{"ways": ["1a2b3c4d"], "railing": false}` | Keeps the wall that stops the bike, but draws no railing, because your layer does |
| `{"area": [[1.28, 103.85], ...], "from": ["land"], "to": "plaza"}` | Changes the surface inside an outline |
| `{"circle": [1.28, 103.85, 9], "from": ["plaza"], "to": "water"}` | The same, for a circle with a radius |
| `{"ways": ["f8217011"], "do": "stay"}` | Leaves a footway on the road's edge, where the pavement beside it has posts or a hedge in the way |
| `{"look": "brick", "area": [...]}` | Footpaths and plazas in the outline, or `along` a street, look like red brick (`brick`), grey herringbone brick (`greybrick`) or asphalt (`road`). For riding they stay what they are. Where two looks meet, the one listed first wins |
| `{"along": ["Haji Lane"], "within": 9, "from": ["land"], "to": "plaza"}` | The same, for everything near the named ways. With `"road"` in `from`, the lane gets no kerb across its mouth |
| `"to": "water", "level": 2.5` | Fills a pond to a height of its own. Land is at 3, and the sea and the rivers at 0.8 |
| `"near": "water", "within": 30` | Added to an `area`, limits it to what is near another surface |
| `"from": ["footpath"], "to": "grass"` | Lays turf after everything else is paved. With `"near": "road"` it keeps to the kerb. Bus stops and crossings stay paved |
| `{"gap": [1.28, 103.85, 4]}` | Opens shoreline walls within a radius, where a ramp or steps land |
| `{"open": ["1a2b3c4d"]}` | Keeps streets that run through a building |
| `{"closed": ["cbe79fd4"]}` | Removes the paths mapped inside a building that has no way through |
| `{"solid": [[1.28, 103.85], ...]}` | Stops paths at an outline, where stairs or walls of your layer stand on them |

`ways` takes names, or at least the first six characters of an id. `"raised": true` picks only the parts on bridges. Add `"why"` to say what it is for.
