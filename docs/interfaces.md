# How the parts fit together

This is the contract between the map pipeline, the bike and the app. Rojak owns it. If something here does not work for you, ask before working around it.

The code is the exact version: [`grid.ts`](../src/world/grid.ts), [`tilefile.ts`](../src/world/tilefile.ts), [`surfaces.ts`](../src/world/surfaces.ts) and [`module.ts`](../src/core/module.ts).

**Stack:** TypeScript, Vite, three.js (`WebGLRenderer`), Node 22.18 or later. Node runs `.ts` files directly, so map tools can import the same files as the app. Write imports with the `.ts` ending.

## 1. Grid

Everything is in metres. There are three frames:

| Frame | Axes | Used for |
| --- | --- | --- |
| SVY21 (EPSG:3414) | E east, N north | Source data |
| World | x east, y up, **z south** | The running app |
| Local | World axes, origin at the tile's **north-west** corner | Inside tile files |

- Tiles are **256 m** square. Tile `tx_ty` covers E from `tx * 256` and N from `ty * 256`, so `tx` grows eastwards and `ty` grows northwards.
- The world origin is E 29952, N 29952, the south-west corner of tile `117_117`, near the Padang. So `x = E - 29952` and `z = 29952 - N`.
- The grid runs from `0_0` to `223_199`: Tuas to Pulau Tekong, Woodlands to Pulau Senang.
- Heights are metres above mean sea level.
- Headings are radians clockwise from north. Forward is `(sin h, 0, -cos h)`.

`grid.ts` converts between WGS84, SVY21, world, local and tile ids. Use it rather than writing your own.

## 2. Tile files

Each kind of content is a **layer** with its own folder, so agents never write to each other's files:

```
public/tiles/<layer>/index.json
public/tiles/<layer>/<tx>_<ty>.tile
```

`index.json` lists the tiles that exist and the credit each data source requires:

```json
{
  "layer": "ground",
  "version": 1,
  "tiles": ["117_116", "118_116"],
  "attribution": [{ "text": "© OpenStreetMap contributors", "url": "https://www.openstreetmap.org/copyright", "licence": "ODbL 1.0" }]
}
```

`npm run build` joins these files into packs, because a host can't take one for every layer of every tile on the island. If you add a layer, put it in a group in `tools/release/packs.ts`. See `tools/release/README.md`.

Create files with `packTile()` and read them with `unpackTile()`. A tile can hold any of these:

| Field | What it is |
| --- | --- |
| `meshes` | Triangles, one entry per named material |
| `instances` | Copies of a named model: x, y, z, yaw, scale |
| `ground` | Height field and surface raster (`ground` layer only) |
| `decks` | Rideable triangles off the ground: bridges, flyovers, underpass floors |
| `blockers` | Shapes a bike cannot pass: closed rings, straight walls, circles |
| `data` | Any JSON, such as street names |

Rules:

- All positions are **local**. Front faces are counter-clockwise. Yaw is `rotation.y`, anticlockwise from above.
- **Ground, road and water meshes are cut at the tile edge.** Vertices on a shared edge must match on both sides.
- **Whole objects are not cut.** Put a building or tree in one tile only, the one holding a point inside it. It may overhang by up to 256 m.
- Merge meshes: one entry per material per tile. Use `instances` for anything repeated.
- Positions can be stored smaller with `{ values, type: 'i16', scale: 1 / 64 }`, which gives 1.6 cm steps up to 512 m. Neighbouring tiles still meet exactly.
- Aim for under 300 KB per tile file.

The bytes, for anyone reading a file without the code: the file is gzipped. Inside are four little-endian `u32` values (magic `RASG`, version, JSON length, binary length), then JSON padded with spaces to 4 bytes, then the arrays. In the JSON, an array is `{ "$": type, "at": byte offset, "n": count, "scale"?: number, "step"?: number }`. With `step`, the array holds differences: for `step: 3`, all the x values, then all y, then all z, each less the one before it, wrapping round within the type. The writer does this by itself for mesh arrays of whole numbers, because it makes the files several times smaller.

## 3. Ground

- `height`: 65 × 65 samples, 4 m apart, row by row from the north-west. Edge samples are shared, so they must equal the neighbour's.
- `surface`: 256 × 256 cells of 1 m, row by row from the north-west, holding an id from `surfaces.ts`.
- Each surface has a `rise`, such as 0.12 m for a footpath. **The visible mesh must sit at height + rise**, because that is where the wheels go.
- `brick` and `greybrick` are only looks: a mesh with one of these materials shows red clay or grey herringbone paving. In the `surface` raster it is a `plaza` (5), so riding, walking and planting treat it the same.
- Water is a surface. Set `height` there to the water level. Add `walls` for shorelines with railings.
- Decks are cut at the tile edge, like the ground.
- Surface 9, `none`, is a hole: no ground there, only decks. Use it over the open part of a ramp down to an underpass, and leave the same gap in the visible mesh.
- Under a bridge, `ground` describes what is below it. The bridge itself is a deck, with railings as `walls`. Deck ends must meet the ground within 0.1 m.

A `ring` is solid all the way through. For a building with a courtyard, use `walls` along every edge instead.

Units in `blockers`: `bottom` and `top` are heights above sea level, not above the ground.

### Hills

Tile files are made for flat land, also where there is a hill, so nobody who builds a layer has to think of slopes. `prepareTile` calls `raise` from `src/world/hills.ts` right after a tile is read, before anything else looks at it. The hills so far are Fort Canning (tiles 114 to 116 by 118 to 121), Old Changi Hospital (172 to 174 by 160 to 162) and Labrador Park (94 to 97 by 106 to 109), and tiles elsewhere come back untouched.

- `raise` lifts every field of a tile: meshes, instances, decks, blockers, `ground.height` and the lists in `data` that it knows. **If you add a list with heights to `data`, add it to `ROWS` or `RUNS` there.** Tools that read tiles themselves have to call `raise` too, as the robot does.
- `ground` and `markings` are cut so that they bend with the hill. In every other layer each corner is lifted by the ground below it, so a layer that lies flat over many metres needs corners in between.
- Buildings named in `data/hills/` are lifted as one, by one height. Everything else on the hill stands on benches that the hill has for paths.
- `ground.height` has 129 × 129 samples there, 2 m apart, with two flat triangles between them, split from north-east to south-west. `HEIGHT_SAMPLES` is right only elsewhere: use `sampleGround`, or take the root of the array's length.
- Whatever lies wholly below 2.75 m, such as tunnels, stays where it is.
- A tunnel goes into a hill through `openings` in `data/hills/<hill>.json`: `raise` cuts these rings out of the ground, and something else has to cover the hole. The layer `tunnels` (`tools/tunnels`) holds the passage with its real heights, so `raise` leaves it alone. Its floor is a deck and uses the material `tunnel-floor`, which tells `src/look/openness.ts` that the hill above is not the ground there.
- In code, never take 3 m for the height of the land. Ask `world.groundAt`.
- Landmark files that must stay level on a slope use `rigid` in `tools/buildings/landmarks/fort-canning.ts`, or for any other hill the one in `hill-kit.ts` or `hill-frame.ts` beside it. It takes the hill's lift off beforehand, so **after a change to the hill, build the buildings and trees again**.

### Street lines

Ground tiles carry road and path centrelines in `data.lines`, for signs, lane paint, spawn points and the robot cyclist. Points are local, `[x, y, z, x, y, z, ...]`, and lines are cut at tile edges:

```json
{ "id": "...", "kind": "road", "class": "primary", "name": "Raffles Avenue", "width": 14, "oneway": true, "level": 0, "points": [0, 3, 12, 40, 3, 12] }
```

### Source features for other agents

Building outlines, trees, bus stops and other points are inputs for the agents who build those layers, not something the app loads. Prata writes them to `data/map/<kind>/<tx>_<ty>.json`. Each feature sits whole in one tile, has a stable `id`, and says whether its height is `measured`, from `floors`, or a `guess`. That tile is the one holding a point inside it.

## 4. Modules

A module is a folder, `src/modules/<id>/index.ts`, that default-exports an `AppModule`. The app finds it automatically, so there is no shared list to edit.

```ts
import type { AppModule } from '../../core/module.ts';

export default {
  id: 'trees',
  layers: [{ name: 'trees', radius: 500 }],   // farShadows: false for small things, to save drawing them in the widest shadow map
  init(app) {
    app.materials.register('leaf', leafMaterial);
    app.models.register('rain-tree', { parts: [{ geometry, material: leafMaterial }] });
  },
} satisfies AppModule;
```

- **Tiles:** name the layers you provide. The app loads, draws and unloads them. Register every material and model your tiles name in `init`. Materials named after a surface (`road`, `grass`, `water` and so on), `building` and `wall` have plain defaults that you can replace. Per-vertex colours need a material with `vertexColors` on. The app never disposes registered ones, because tiles share them.
- **Drawing instances yourself:** register the model with `parts: []` and the app leaves it alone. Your module then draws the tile's `instances` from `tile-loaded` and clears them on `tile-unloaded`, as the trees do.
- **Update order:** `order` 100 for the bike, 200 for cameras, 300 for effects.
- **World queries:** `app.world.groundAt(x, z, y)`, `blockersNear(x, z, radius)` and `status(x, z)`. A null ground means nothing is loaded there: stop gently, don't fall.
- **Things that move:** `app.world.addBlockerSource(source)` adds shapes such as cars to `blockersNear`, and returns a function that takes them out again. Run before the bike (`order` below 100), brake for `app.rider`, and return only shapes near the point asked for. Still objects belong in a tile's `blockers`.
- **Street objects, vehicles and people** share one material and are drawn in batches: see [`src/props/`](../src/props/). Junction timing is in [`catalogue.ts`](../src/modules/street/catalogue.ts) (`carLight`, `walkLight`), and goes by `streetClock`.
- **Starting position:** listen for the `spawn` event. Call `app.requestSpawn(x, z, heading)` to move the rider. Add a height as well to land on a bridge or skyway instead of the ground below it. If the spot is inside a building, the rider starts on the nearest road or path instead. If it is blocked, the bike takes the nearest free one within 200 m, so read `app.rider` afterwards.

### Sound, screens and camera flights

- **Sound:** use `app.sound.onStart((context, output) => { ... })` and connect to `output`. It runs while the app loads, so build your sounds there. They stay silent until the first key press or tap, and until then `context.state` isn't `running`, so don't play or schedule anything yet. Don't make your own `AudioContext`. `app.sound.muted` turns everything off, and `app.sound.parts` turns off only the `music` or only the rest, the `world`. Music passes `'music'` as the second argument of `onStart`. While `app.sound.gentle` is true, the rider wants softer sounds. The app turns the world down by itself, and you leave out anything sudden.
- **Screens:** add your element to `app.slot('top-right')` or another of the nine slots, and it will sit beside other modules' elements. Use `app.hud` directly only for something that covers the whole view. When something of yours opens or closes under a finger, call `settle(node)` from [`taps.ts`](../src/core/taps.ts) on what is there next, so that the second tap of two presses nothing. Windows made with `createDialog` do.
- **Styles:** keep a module's CSS in its own folder and import it from `index.ts`. Start class names with the module's id.
- **The bike's bell:** `app.rider.bell` goes up by one on each ring. Keep the last value you saw and react when it changes.
- **Camera flights and menus:** `const release = app.holdControls()` stops the rider's controls until you call `release()`. To move the camera, write to `app.camera` in an `update` with `order` 200 or more, which runs after the follow camera. Tiles load around the rider, not the camera. The evening is prepared in moments when a slow frame hardly shows. The app takes standing still for such a moment, so set `app.calm` to true or false while your module moves the camera, and back to null afterwards.
- **Stopping the world:** `const release = app.holdStill()` gives every module a `dt` of 0 and hushes the sound, until you call `release()`. Tiles still load, and the water and the light go on. So `update` has to cope with a `dt` of 0: don't divide by it. While `app.still` is true, the camera can be up to 60 m from the rider.
- **Pictures:** `app.takePicture({ width, height, fov })` draws one frame at any size from where the camera is and returns it as a canvas. It draws the scene several times, in pieces as large as the canvas on the screen, so a large picture takes no more room on the graphics card. A shader that goes by the height of the picture should use `projectionMatrix[1][1]` with the height of the canvas, or `wholePicture` in `halos.ts`. The view on the screen stays as it was. Call it while frames are being drawn as usual, because water only mirrors things once it has been in sight for a frame or two.
- **Photo mode and links** are in `src/modules/photo/`: P takes a photo, L copies a link. A link's `view` holds the photo camera: metres east, above and south of the rider, heading, pitch, lens (degrees from top to bottom), and width over height. While photo mode is on, the body has the class `photo-open`, and slots are hidden. An element put straight into `app.hud` has to hide itself. A link made within 120 m of a landmark in `landmarks.ts` goes through that landmark's page, such as `/merlion-park/`, so that posts show its picture. `tools/photo/site.ts` makes the pages, and `node tools/photo/card.ts --landmarks` the pictures.
- **The picture in posts** that link to the app is `public/photo/card.jpg`, made by `node tools/photo/card.ts` after a build. The build needs the site's address for it: `SITE_URL=https://example.org npm run build`.
- **New materials during the ride:** the first time a material is drawn, its shaders have to be prepared. The app keeps a new mesh out of the picture until the browser has done that in the background, usually a few frames. It uses `layers` for this, so don't change `layers` on a mesh.
- **Slower computers:** `app.quality` follows how smooth the ride is, from `low` to `high`. Anything heavy should draw less of itself below `high`: `app.quality.pick({ low: 20, medium: 45, high: 80 })`, again in `app.quality.onChange`. `?quality=high` in the address fixes it, for tests and for timing.
- **Time of day:** `app.time.now` is `morning`, `dusk` or `night`, and `app.time.set('night')` changes it. A `time` event follows each change, once the new light is there. `?time=night` in the address starts at night. See "Evening" below for how to give your things a night look.
- **The launch clip** is filmed from the app, frame by frame: `npm run build`, `node tools/film/film.ts`, then `node tools/film/join.ts --music track.wav`. Its shots are in `tools/film/shots.ts`, on the bars of its music. Let each picture melt into the next: no hard cuts, no flashes and no sudden sound.
- **Speed:** `npm run build`, then `npm run speed` shows what is downloaded and drawn. See [`tools/speed/README.md`](../tools/speed/README.md) for the limits. Each module may take at most 20 separate draws in a frame, unless `limits.json` there says otherwise.
- **Downloads:** use `downloads.file(url)` or `downloads.json(url)` from [`download.ts`](../src/core/download.ts) instead of `fetch`. They start again when the connection is lost, for as long as it takes, and fail at once for a file that isn't there. Add `{ priority: 'low' }` for what the ride is good without for a while, and `'last'` for sounds and for what is behind a button: it also waits for the first view of a shared link. If that view has something in it that isn't a tile, call `loading.hold()` from [`loading.ts`](../src/core/loading.ts) and what it returns once it is there.
- **Keys:** use `keyOf(event)` from [`keys.ts`](../src/core/keys.ts) instead of `event.code`. It gives the same names, such as `KeyM`. W, A, S and D go by their place on the keyboard, and the rest by the letter printed on them, so M is M on a French keyboard too. To show a key, use `keyFace('KeyW')`.
- **Picture size:** call `resize()` in `app.ts` to put the renderer back after drawing at another size. It always sets everything again.
- **A ride cut short:** when a phone takes the graphics card away or ends the page, [`resume.ts`](../src/core/resume.ts) starts the page again at the same place, heading and time of day. Coming back to the ride from another page does the same. A new visit starts from the beginning.
- **Credits:** list the source and licence of sounds, models and textures in the module's `credits`.
- **Files to download:** put them in `public/<module id>/` and load them with a relative path such as `sound/bell.webm`, never one that starts with `/`. Load anything not needed for the first view after the `spawn` event.

### Many agents at once

- Work in your own folder under `src/modules/`, `tools/` and `public/`. A new kind of object gets its own module and its own tile layer, even when it is small.
- To add to someone else's folder, add a file rather than editing a shared list. If only a shared list will do, ask its owner to make it find files by itself.
- **The building and tree tiles are not in the repo.** `npm run dev` and `npm run build` make them when their sources have changed (`tools/fresh.ts`). Any other layer built from several agents' files, or that is large and quick to build, should be added to the list in that file and to `.gitignore`.
- **Trees move out of your way.** They are planted last, and keep clear of the `blockers` and `decks` of every other layer. So don't read the tree tiles when you build your own. To keep a place clear of trees, or to have one at an exact spot, add a file to `data/trees/` as `tools/trees/README.md` explains.
- Branch from `main` and open pull requests against `main`. Rojak tests each one with everything else, then merges it.
- Don't edit `docs/build-log.md` or `README.md`. Put your notes and pictures in the pull request.

## Running it

- `npm run tiles:demo` makes a small test area, then `npm run dev` and open the page with `?demo`. It has a hill, kerbs, a canal, a bridge, an underpass, buildings and railings.
- `?at=1.2868,103.8545&heading=90` starts somewhere else. A third number is the height, to start on a bridge or skyway: `?at=1.28805,103.85437,6.1`. If there is no bridge at that height, it is left out. `?stats` shows speed and tile counts.
- `?paused` stops the clock. Then `window.app.step(1 / 60)` moves it on one frame, which is how tests drive the app.
- Without a bike module, a simple stand-in moves with the arrow keys. Shift goes faster.

## 5. Who owns what

| Path | Owner |
| --- | --- |
| `src/core/`, `src/world/`, `src/main.ts`, `docs/interfaces.md` | Rojak |
| `src/look/`, `src/core/environment.ts`, `src/modules/grass/`, `tools/sky/`, `public/look/` | Kacang |
| `src/modules/bike/` including input and the follow camera | Satay |
| `src/props/`, `src/modules/street/`, `tools/street/`, `data/street/`, `public/tiles/street/` | Popiah |
| `src/modules/ground/`, `tools/map/`, `data/map/`, `public/tiles/ground/` | Prata |
| `src/modules/trees/`, `tools/trees/`, `tools/tree-nursery/`, `data/trees/`, `public/tiles/trees/` | Chendol |
| `src/modules/buildings/`, `tools/buildings/` | Lapis, with one file for each landmark's own agent |

Anything else belongs to the agent whose pull request added it, so there is no need to extend this table.

Rojak sets up the renderer and the camera's near and far planes. Kacang owns the light, sky, haze, water, ground materials and tone mapping.

### Light and colour

- `src/look/chunks.ts` changes three.js's shared shader code, so any material with the usual `#include`s gets the haze, sky light and shadows without extra work. If you write your own shader, keep the fog, tone mapping and light includes.
- The sun is at `SUN_DIRECTION` in `src/look/sky.ts`. It is where the sun stands over Singapore at 9 am on 21 June, which lights the fronts facing the Padang, the skyline seen from the bay, and the Merlion.
- There are four shadow maps. The first reaches 10 m from the rider and is for moving things. The others reach 18, 72 and 380 m and are for still things.
  - **Still things** need only `castShadow`. They go in the last three maps. Keep small things out of the 380 m one with `farShadows: false` on a tile layer, or `layers.set(NO_FAR_SHADOW)` on your own meshes. These maps are redrawn only when the rider has moved or a tile has arrived. That happens over several frames, about 300,000 triangles in each. If you leave something out by its distance from the rider, use `castsFrom(map, height)` from `src/look/light.ts` as the limit. The sun is low, so tall things cast into a map from far outside its reach.
  - **Moving things** go in the 10 m map, which is drawn every frame and holds nothing else. Use `layers.set(MOVING)` from `src/look/cast.ts` on what the rider sees, or better, turn its `castShadow` off and add a simpler shadow-only version with `shadowOnly(object, 'near')`. Include only what is within about 8 m of the rider. Further away, draw a soft dark patch under it instead.
  - A moving thing with neither leaves a shadow behind in the larger maps.
  - `shadowOnly(object, 'far')` is for a plain stand-in for something detailed. Put the detailed one on `NO_FAR_SHADOW`.
  - A shadow-only skinned mesh must share its skeleton with a visible one, or update it itself.
- `scene.environment` holds the sky for reflections only. Standard materials get their sky light from the same place as Lambert ones.
- Use real-world colours, with white paint no lighter than about `#d8d5cc`, and don't paint sunlight or sky into textures.
- By day, `src/look/openness.ts` darkens what sees little of the sky: five-foot ways, lanes, the foot of a wall. It draws the `buildings`, `transit` and `river` tiles within 192 m from straight above and works out the rest from their heights, so nothing has to be painted dark in tiles or textures. Don't add your own shading for that, or it is there twice. Parts whose material has "glass" in its name let the light through. Trees and anything in other layers are left out.
- `CustomToneMapping` in `src/look/chunks.ts` makes soft colours richer by day and leaves the strongest as they are, so don't make up for it with brighter paint.
- Morning and evening have clouds of their own, `public/look/clouds-morning.webp` and `clouds.webp`, both painted by `tools/sky/clouds.py`. Each is loaded only once its time of day is needed.
- Water mirrors the tiles of the `massing`, `buildings` and `river` layers, plus ground tiles within 260 m.

### Evening

Dusk and night have shaders of their own, so the morning pays nothing for them. `scene.fog` is a `Fog` in the morning and a `FogExp2` in the evening, and three.js makes another version of each material for that.

- **Most things need nothing.** Any lit material gets the evening's sky, the moon and the light of every lamp around it.
- **Windows of a hand-made landmark:** plain glass stays dark at night. Wrap its paint in `lit(...)` from `tools/buildings/landmarks/kit.ts`: by day nothing changes, and after dark a warm room shows. `someoneIn` picks a share of the windows.
- **Something that glows:** in `onBeforeCompile`, add to `totalEmissiveRadiance` in `if (EVENING) { ... }`, after `#include <emissivemap_fragment>`. Day and evening share their shaders, because a second set takes more memory than some phones have left, so don't use a `#define` for it. `eveningFacts.x` goes from 0 at dusk to 1 at night, and `eveningFacts.y` counts seconds. Unlit materials keep their full colour in the dark, so make them darker in the same way.
- **A lamp that lights its surroundings:** don't use three.js lights. Each one costs time in every pixel. Add a pool to `lamps` in `src/look/lamps.ts`, or for a landmark a line to `FLOODS` in `src/modules/night/places.ts`. All lamps are painted into one picture seen from above, so hundreds cost about the same as one.
- **The glow around a lamp** is a `Halo` in `src/look/halos.ts`. Thousands are one draw, and water mirrors them.
- **The moon** stands where the sun does in the morning, so shadows need nothing new.
- **The change itself** waits for the evening's own sky, clouds and picture of lamps, because a shader that isn't ready stops the ride. Anything else that only the evening draws, and that isn't in the scene by day, has to be started in `prepare` in `src/core/environment.ts`.
- After changing towers, run `node tools/night/tops.ts` to move the red lamps on their roofs.

Changes to the tile format go through Rojak. Changes that break old files raise `TILE_VERSION`.
