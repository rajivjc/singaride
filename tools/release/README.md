# Making the published files smaller

`npm run build` ends with `node tools/release/tiles.ts`. It rewrites the tiles in `dist/` so that they download faster. The tiles in `public/` stay as they are, so nobody has to rebuild a layer for this, and `npm run dev` uses those.

The app draws the same triangles as before. For each tile this:

- stores each kind of number (all x, all y, and so on) in whichever of six ways gzip packs best, after trying them. `fromWays` in `src/world/tilefile.ts` undoes it
- rounds what stops a bike to 1/64 m, as finely as the buildings are drawn. That moves it by at most 8 mm
- reads the new file back and compares it with the old one. Any other difference stops the build

Files done before are kept in `node_modules/.cache/smaller-tiles`, so only changed tiles take time.

# Joining them into packs

After that, `node tools/release/packs.ts` joins the tiles and the map pictures into packs, `dist/packs/<group>/<hash>.pack`, and takes the single files away. Hosts only allow so many files, and each one takes a while to ask for. `npm run dev` goes on using single tiles.

- A pack has several layers. A host sends it whole, so its layers are ones that are loaded about as far out as each other. `GROUPS` in `packs.ts` lists them. **Add a new layer there**, or it gets packs of its own.
- Neighbouring tiles share a pack for as long as it stays small, up to 4 by 4 of them. A dense tile has one for itself, and a few of them cover a forest.
- Small packs are better for the rider, because less comes along that isn't needed yet. They only get larger once the whole site would be more than 12,000 files.
- `packs/index.json` says which pack has which tile. The name of a pack is a hash of its contents, so browsers can keep it.
- Inside, every tile is the same file as before, and the build reads each one back to check that.

`src/world/packs.ts` reads them. If you change how a pack or a tile is stored, raise `PACKS_VERSION` or `SMALL_VERSION`. Pages that are still open then ask for a reload instead of failing.

# Offering the map data

OpenStreetMap's licence asks us to offer the database we made from it to people who use the ride. So the build ends with `node tools/release/map-data.ts`, which makes a page and a .zip in `dist/map-data/`. The credits in the app link to it, and nothing of it is downloaded during a ride.

- The .zip has everything in `data/`, and the tile layers that are kept in git. The other layers are drawn from those, and the build finds them in `.gitignore`.
- `read-tile.mjs` goes into the .zip, so that people can read our tiles without the app. **If you change how `packTile` stores a tile, change it too.** A test compares the two.
- It is split into several files once it is larger than 20 MB, because Cloudflare takes at most 25 MiB in one.
