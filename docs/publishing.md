# Publishing

The app is a folder of plain files, `dist/`, served by Cloudflare Workers on its free plan. Nothing runs on a server, except for four lines that answer for files that aren't there.

- [`wrangler.jsonc`](../wrangler.jsonc) says what to publish. [`public/_headers`](../public/_headers) says how long browsers may keep each file.
- The address is <https://singaride.com>. It was added in Cloudflare, on the Worker's Domains tab, and `www` is redirected to it there. The `workers.dev` address serves the same files, for testing.
- Search engines may list `singaride.com`. `public/_headers` keeps the `workers.dev` address out of their results.
- Cloudflare builds and publishes every push to `main`. Its build command is `npm run build` and its deploy command is `npx wrangler deploy`.
- Cloudflare stops a build after 20 minutes, and making all the map's layers takes nearly that long there. So before merging, run `node tools/fresh.ts && node tools/release/shared.ts` on the version to be merged. It puts the finished layers on the branch `claude/built-tiles`, and the build takes those that it would have made in exactly the same way. It makes the others itself.
- `SITE_URL` must be set to the site's address in Cloudflare's build variables. Without it, posts that link to the ride show no picture. Change it when the address changes, then build again.

Ten landmarks have a small page of their own, such as `/merlion-park/`. Posts that link there show a picture of the landmark, and the page leads straight on to the ride. The list is in `src/modules/photo/landmarks.ts`. Never rename one, because posts already link to it.

`index.html`, `packs/index.json` and most other files are checked for changes on every visit, because their names stay the same from one build to the next. Files in `dist/assets/` and the map's packs in `dist/packs/` have a new name whenever they change, so browsers keep them for a year. A page that was open while a new version was published asks for packs that are gone. It then reads `packs/index.json` again and goes on with the new ones.

A new version takes some seconds to reach all of Cloudflare's servers. Someone who opens the page just then may ask a server for a file that it doesn't have yet. Three things keep that from lasting:

- [`tools/release/missing.js`](../tools/release/missing.js) tells browsers not to keep a "not found". Without it, the rules in `public/_headers` would let them keep it for a year.
- The script at the top of `index.html` notices when a script or style sheet is missing. It asks for all of them again, past what the browser remembers, and then loads the page again, once.
- `src/core/download.ts` goes on asking for half a minute for files that must be there.

To try it the way Cloudflare serves it, run `npm run build`, then `npx wrangler dev`.

The free plan allows 20,000 files in one version. `find dist -type f | wc -l` counts them, and the build stops above 19,000. The map is most of them. As it grows, the build joins more tiles into each pack to stay under 12,000. See [`tools/release/README.md`](../tools/release/README.md). No file may be larger than 25 MiB. Cloudflare always sends whole files, even if only a part is asked for.

## If a new version is broken

Going back takes under a minute, and no build:

1. In the [Cloudflare dashboard](https://dash.cloudflare.com/?to=/:account/workers-and-pages), open **Workers & Pages**, then `ride-around-singapore`, then **Deployments**.
2. Find the last version that worked. Press the three dots beside it, then **Rollback**.

Then undo the change on `main` before anything else is pushed, because the next push publishes `main` again. Cloudflare keeps the [100 latest versions](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/). Versions from before 24 December 2026, 13:54 in Singapore, have no packs, so rides that are open during a rollback to one of them have to be loaded again.

## Many visitors

Every request is for a plain file, and those are [free and unlimited](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), on the free plan too. The limit of 100,000 requests a day is only for Workers that run code. This one only runs code for files that aren't there. Never add `run_worker_first`: then every request would count.

## Visitor numbers

- [Traffic](https://dash.cloudflare.com/?to=/:account/:zone/analytics/traffic), for `singaride.com`: requests, data and unique visitors, counted by Cloudflare itself. It includes robots.
- [Web Analytics](https://dash.cloudflare.com/?to=/:account/web-analytics): visits, page views and where people came from, counted by a small script in the page. Ad blockers stop it, so it shows too few.
