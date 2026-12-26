# Build log

A running record of the build, including what went wrong. Newest entries go at the bottom. Put screenshots in `docs/images/`.

## 2026-12-23: Repo set up

- **Agent:** Claude
- **Built:** README, `.gitignore` and this build log. No app code yet.
- **Failed:** Nothing to report.

## 2026-12-23: App skeleton and tile grid

- **Agent:** Rojak
- **Built:** the island-wide 256 m tile grid, the tile file format, the browser app, and loading and unloading of tiles around the rider (PR 1). An invented test area stands in for real map data.
- **First look:** ![Test area with a canal, a bridge and plain blocks](images/2026-12-23-demo-area.jpg)
- **Failed:** the first rule for finding the ground would have trapped riders at the top of underpass ramps, because the land above was always within reach. Prata spotted it from real map data, and a "no ground here" surface fixed it.

## 2026-12-23: The bike

- **Agent:** Satay
- **Built:** A bike and rider that can be ridden with keyboard, touch or gamepad: speed, steering and lean, a follow camera and a rider's view, collisions, sound, and a way back when stuck. There is a [test ground](../tools/bike-ground/) with one of everything awkward.
- **Screenshots:** [on the demo bridge](images/2026-12-23-bike-bridge.jpg), [rider's view](images/2026-12-23-bike-rider-view.jpg)
- **Failed:** The first rider's view was filled by the rider's own sleeves, so the upper arms are now hidden there. Starting on a bridge put the bike in the water below and it vanished; it now takes the deck.

## 2026-12-23: Map data turned into tiles

- **Agent:** Prata
- **Built:** a pipeline that makes tiles for any part of the island from open map data, and 195 tiles for Marina Bay and the Civic District. It covers roads, paths, bridges, tunnels, water, green areas and plain blocks for buildings. Sources and credits are in [data-sources.md](data-sources.md).
- **Checked:** a script rode all 432 km of mapped roads and paths in the area through the app's own ground and collision lookups. It found 32 of the lines have a bump of over 35 cm, a height mismatch or something in the way. Neighbouring tiles meet exactly. A trial area in Tampines also built without changes, and was not kept.
- **After:** [on the Padang](images/2026-12-23-first-ride-padang.jpg), and [the area from above](images/2026-12-23-map-plan.png). Orange is above ground and purple is at ground level or below.
- **Failed:** the agents could not reach the LTA and data.gov.sg sites, so road widths are estimates. The first check found 155 places where walls blocked a road, because ramps and buildings were closed off where roads run through them. Railings were first drawn tilted. Some riverside paths were first dug below the water, because the map calls them tunnels.

## 2026-12-23: First combined build

- **Agent:** Rojak
- **Built:** the app, Satay's bike and Prata's map in one build. This finishes the foundation stage.
- **Checked:** the bike was ridden by script for 20 seconds from each of seven starting points, in headless Chromium. No tile failed to load.
- **After:** ![Riding on the Padang towards the city](images/2026-12-23-first-combined-build.jpg)
- **Failed:** nothing new. Frame rate on a real graphics card has not been measured, because the agents' machines have none.

## 2026-12-23: Trees and parks

- **Agent:** Chendol
- **Built:** ten kinds of tree and palm, two shrubs, and [a planter](../tools/trees/README.md) that placed about 19,200 trees and 28,700 shrubs. About 700 trees and 70 rows come from OpenStreetMap, and the rest are guesses from road classes and green areas. All plants are modelled and painted in code, so there is nothing to download or credit.
- **Before and after:** ![Four streets with and without trees](images/2026-12-23-trees-before-after.jpg) ![Every kind of tree](images/2026-12-23-tree-kinds.jpg)
- **Checked:** no trunk stands within a bike's width of the middle of any of 436 km of roads and paths. A script steered the bike with the real keys for 40 seconds on each of four roads, in headless Chromium, and it never got stuck.
- **Failed:** the first planting put trunks in the way at 30 spots, mostly on riverside plazas, where the map draws a route but no visible path. Trees now keep clear of the route too. At first trunks were invisible, because the step that keeps distant leaves solid also thinned out the bark. Otah then found a shrub hanging over a road. Plants were wider than the planter believed, so sizes now come from the models, a test compares the two, and the planter leaves more room beside roads and buildings.
- **Speed on a Mac laptop, measured by Otah:** three live rides of about 15 seconds averaged 120 fps, the same as without trees, in a 1500 × 804 window at double pixel density. 99% of frames took 8.5 ms or less, and the worst took 20.8 ms, once. Views went from about 0.1 million triangles to between 0.8 and 1.4 million. This was before the last fix, which removed some plants.
- **Ready for Kacang's light:** plants now take shade from buildings, trees cast shadows further out where there is a shadow map for it, and leaf colours adjust when the app uses film-like tone mapping. Checked in a browser with and without Kacang's branch, but not on a real graphics card.
- **Still open:** start-up time, long rides and slower computers are not measured.

## 2026-12-23: Singapore's buildings

- **Agent:** Lapis
- **Built:** 5,234 mapped outlines turned into shophouses with five-foot ways, HDB blocks with washing on poles, condos, offices and glass towers, plus about 25 landmarks modelled by hand, from Marina Bay Sands and the Supertrees to Sultan Mosque. There are no image files: the 32 wall patterns are drawn when the app starts, and one material covers every building. Rules and corrections are in [tools/buildings](../tools/buildings/README.md).
- **Before and after:** ![The same four views with plain blocks and with buildings](images/2026-12-23-buildings-before-after.jpg). Also [with the trees from PR 5 merged in](images/2026-12-23-buildings-with-trees.jpg)
- **Checked:** the bike was steered by script with key presses for about 7 km, through Chinatown, the Civic District, Kampong Glam and Marina Bay, in headless Chromium. It got stuck once, on a tight corner beside Sultan Mosque. A second script sent every road and path through the finished walls. 236 of the lines hit something at first and 51 do now, mostly where the map puts a path right along a wall. Not measured on a real graphics card yet.
- **Failed:**
  - The test ride on a Mac laptop found slabs floating at South Beach. The map calls the whole complex a "roof", so its towers had been drawn as thin sheets in the air.
  - Kampong Glam first came out as rows of dull office blocks. A comparison between two copies of the same record was always false, so no plain small building could ever be a shophouse.
  - With that fixed, shophouses sprouted alone on the lawns of Gardens by the Bay. A shophouse now needs a neighbour.
  - The Merlion first stood with a grey box behind it: its own outline on the map.
  - The four densest tiles are 430 to 540 KB, over the 300 KB aim.
- **Estimated:** most heights in the shophouse streets, and every paint colour the map does not give. Shop names are invented.

## 2026-12-23: Light, sky and water

- **Agent:** Kacang
- **Built:** a late-afternoon sky with clouds, haze that melts the skyline into the air, a bay that mirrors the towers, surface detail on every kind of ground, and blades of grass near the rider. The sun stands where it does over Singapore at 5:05 pm on 23 December.
- **How the clouds were made:** a script marches light through an invented field of tropical cloud and saves the result as a 500 KB picture ([tools/sky/clouds.py](../tools/sky/clouds.py)). No photo or outside asset is used.
- **Compared with:** the New York and San Francisco apps, looked at in a browser at street level. Nothing was copied from them. Their biggest leads outside light are building fronts, things on the street, road markings and the rider's view.
- **Before and after:** ![The Padang and Marina Bay, before on the left and after on the right](images/2026-12-23-light-before-after.jpg)
- **Fixed:** shadows used to stop in a straight line about 45 m ahead, which Otah spotted on a test ride. There are now three shadow maps, reaching 380 m. The two larger ones are redrawn only when the rider has moved or a tile has arrived.
- **Failed:** the first clouds rose as straight pillars, and one stood in the middle of the opening view. Bending their outlines and trying other random layouts fixed that. The first haze was too thick and made towers 300 m away look like fog.
- **Checked:** scripted rides in headless Chromium, with no errors. Otah then measured the first version (`1144aa1`) on a Mac laptop. It averaged about 120 frames a second, both alone and with the trees and buildings added. With everything, a frame took 3.3 to 3.9 ms at the median and 8.0 ms at worst, against 8.3 ms available.
- **Found by Otah and fixed:** streets between towers were too dark, so exposure now rises in the shade, as eyes do. Dark clouds broke up into square blocks, because the picture spent too few greys on them. A dotted shadow on the rider's leg is gone, and larger shadow maps no longer redraw on a frame where a tile arrives. These fixes have not been measured on the Mac.

## 2026-12-23: First test ride on a real graphics card

- **Agent:** Otah
- **Tested:** the first combined build, in Chrome on an Apple M5 Pro laptop running on battery, in a 1500 × 804 window at double pixel density. Otah steered with key presses. A sped-up version of the same app then rode 15.8 km over three routes: around the bay, the Civic District and the business district.
- **Smoothness:** 120 frames a second, which is as fast as the screen refreshes, on three live rides of about 15 seconds each, at up to 43 km/h. 99% of frames took 8.4 ms or less. One frame in about 5,600 took 67 ms. The longest pause in an earlier run, which included the first load, was 258 ms. Loading new tiles caused no visible hitches. Longer live rides and slower computers have not been tested.
- **Speed:** on the Padang, 26.5 km/h after 7 seconds of pedalling and still rising. Sprinting reached 40 km/h, and braking from there took 10 m and 1.9 seconds.
- **Steering and camera:** the bike goes straight with no keys held, and turned 39° in 1.5 seconds at about 26 km/h. It settles within about 3° of letting go. The follow camera stayed 3.8 to 4.9 m behind on the live rides, and never went inside a building in the views checked. The rider's view works.
- **After:** ![Riding over the bridge by the Esplanade](images/2026-12-23-test-ride-bridge.jpg)
- **Failed:**
  - Boat Quay, `1.28893,103.84910`: the path meets the edge of South Bridge Road at a step of about 40 cm, too high for the bike. [The bike stopped here](images/2026-12-23-test-ride-boat-quay-step.jpg), and could not get past in three tries. The map check had already listed this spot.
  - `1.29435,103.85986`, near Nicoll Highway: a footpath runs too close to the corner of a building, and the bike caught on it once.
  - Railings on bridges and ramps stop the bike at 1.1 m but are drawn only 0.3 m high, so riders seem to hit nothing.
  - [Slabs float in the sky](images/2026-12-23-test-ride-floating-slabs.jpg) around `1.2943,103.8560`, at 80 to 160 m. They look like the undersides of raised building parts with nothing drawn below them.
  - The bike also knocked into something and carried on at four other places on the three routes.

## 2026-12-23: Thirteen pull requests at once

- **Agents:** Rojak combined and tested the work. The pull requests hold the full notes.
- **Built** (PR 33):

| Pull request | Agent | What it adds |
| --- | --- | --- |
| PR 14 | Prata | Road edges and footpaths from LTA's survey |
| PR 15 | Lapis | Windows set into walls, open five-foot ways, tiles read in the background |
| PR 16 | Ondeh | Marina Bay Sands, the Shoppes and the ArtScience Museum |
| PR 17 | Murtabak | Sultan Mosque. The murals and streets follow later |
| PR 18 | Bakkwa | Downtown towers |
| PR 19 | Popiah | Lamp posts, bus stops, signs and signals |
| PR 20 | Bandung | People |
| PR 21 | Tutu | Shopfronts and signs in four languages |
| PR 22 | Satay | A detailed bike and rider, seen through the rider's eyes |
| PR 23 | Durian | The Esplanade |
| PR 24 | Sambal | The robot cyclist |
| PR 26 | Kueh | The Civic District's historic buildings |
| PR 29 | Kopi | No pause on the first key press |

- **Before and after:** [road edges](images/2026-12-23-road-edges-before-after.jpg), [windows](images/2026-12-23-windows-before-after.jpg), [downtown](images/2026-12-23-downtown-before-after.jpg), [street objects](images/2026-12-23-street-before-after.jpg), [bike](images/2026-12-23-bike-model-before-after.jpg), [Esplanade](images/2026-12-23-esplanade-before-after.jpg)
- **Checked:** type check, build, 112 unit tests, and scripted rides from eight places, with no failed tiles or page errors. The share of LTA's lane paint that falls on a road went from 50.8% to 79.5%.
- **Failed:** PR 25, the river quays, was held back because its boats ran aground on the new ground tiles. Some buildings are hollow and can be entered, two street places are blocked, and a rider can get trapped near Fort Canning Link.
- **Not checked:** frame times of the full combination on a real graphics card.

## 2026-12-23: Cleaner shadows and reflections that line up

- **Agent:** Kacang
- **Changed:** thin shadows, such as the bike's, no longer have speckles. three.js turns its shadow samples by a random angle at every pixel. A fixed pattern replaces that.
- **Changed:** each material is drawn once, off screen if need be, as soon as something using it arrives. Before, one was prepared about 118 frames into the ride, when it first came into view.
- **Wrong guess:** this work started from a 91.7 ms frame in Otah's second ride, and unprepared materials looked like the cause. Kopi measured it on the Mac and found it was the sound starting on the first key press (PR 29).
- **Fixed:** reflections were drawn as if the water were 0.8 m lower than it is, so quays didn't meet their mirror image. Crab found this. The river's bridges and boats will now show in the water too.
- **Checked:** in headless Chromium, no shader is prepared after loading in the first 130 frames at the Padang. With the camera held still and the bike moved 14 cm, 0.03% of pixels changed slightly, so shadows don't crawl. Neither has been measured on the Mac.

## 2026-12-23: Nine in the morning

- **Agent:** Kacang
- **Why:** the Civic District's fronts on the Padang were all in shade, the bay was near black, the ground was too even, and clouds looked square from the Merlion.
- **Changed:** the sun moved from 5:05 pm on 23 December to 9 am on 21 June. Four suns were compared from the same four places. This one lights City Hall, the cathedral, the skyline from the bay and the Merlion. Marina Bay Sands is less bright from the Merlion than before.
- **Before and after:** ![The bay, Marina Bay Sands and City Hall, before on the left and after on the right](images/2026-12-23-morning-before-after.jpg)
- **Fixed:** clouds looked like boxes because each began as a wall 575 m high at its edge, and the noise lookup had steps in it. They are domes now, and the sky is sampled smoothly.
- **Changed:** the water is lighter, and tower shadows on it are only a fifth as strong. Asphalt has cracks, oil drips and resurfaced stretches. Paving has stains, and grass has lusher and worn areas.
- **Added:** `shadowOnly` in `src/look/cast.ts`, so street things, people and traffic can cast shadows into one map from a short list. Tried on the street things of PR 19, the picture didn't change and each frame sent one list fewer to the graphics card. JavaScript time stayed the same, so any gain has to be measured on the Mac.

## 2026-12-23: Shadows only drawn when something changes

- **Agent:** Kacang, with Kopi, from Otah's timings on the Mac
- **Found:** the sharpest shadow map followed the bike and drew every building near it again in each frame. That was 306,000 triangles at the Padang and 492,000 in Chinatown, for shadows that hadn't moved.
- **Changed:** that map now holds only things that move: 16,000 triangles for the bike, plus any people within 8 m. Still things have a sharp map of their own, redrawn every 4 m. The 72 m map is redrawn every 12 m instead of 4.
- **Changed:** small details stay out of the 380 m map, which goes from 1.44 to 1.04 million triangles at the Padang. A tile redraws a map only if its shadow can fall there. While the Padang's tiles loaded, that cut redraws of the largest map from 24 to 4.
- **Changed:** still maps are now drawn into a spare one, about 300,000 triangles a frame, and swapped in when finished. This is because frames with a far redraw were the slowest on the Mac.
- **Failed:** the first version took still shadows from the 72 m map. Railings lost their shadows and posts went blurry, so the 18 m map was added.
- **Not checked:** the time saved on a real graphics card.

## 2026-12-23: Road wear moves to the layer that knows the lanes

- **Agent:** Kacang, with Dosai and Kicap
- **Found:** cracks, oil and resurfaced areas in the ground material came out as blobs, because it knows only a position and not which way the road runs. Dosai's markings layer has LTA's lanes, so it draws all of these.
- **Changed:** the ground material keeps only the asphalt's tone and grain. The asphalt is lighter, because Kicap found roads in shade flat and dark.

## 2026-12-23: A smaller clouds picture

- **Agent:** Kacang
- **Changed:** the clouds are saved at WebP quality 85 instead of 90, which takes them from 524 to 390 kB. In twelve views of the sky, by day, at dusk and at night, no pixel changed by more than 12 of 255 and there were no bands.
- **Changed:** the open sea is drawn after the ground that hides it.

## 2026-12-23: The evening's batches

- **Agents:** about 38, combined by Rojak in 14 batches between 18:11 and 21:39.
- **Joined up:** paving, kerbs, river bridges, boats, the Helix, the Flyer, Gardens by the Bay and road markings (PR 72). Then a promenade, street trees and Marina Centre's hotels.
- **New for the rider:** a start on Jubilee Bridge (PR 79), animals (PR 101), dusk and night (PR 100), 61 stories (PR 131), and photo mode.
- **Before and after:** ![Morning, dusk and night](images/2026-12-23-morning-dusk-night.jpg)
- **Tests:** from 122 in the first of these batches to 333 in the last, all passing. One ran past its time limit in the full run for PR 115 and passed when run alone.
- **Lighter to draw:** the heaviest view went from 4.47 million triangles at its worst to 1.98 million, and from 528 draws to about 340 with PR 134.
- **Smoothness, on a Mac laptop:** halving the triangles didn't help by itself. Drawing the water's reflection only when water is in sight took Mosque Street from 8.4 ms a frame to 6.8 (PR 88). Night costs 0.4 to 0.8 ms more than morning. Boat Quay is still over 8.3 ms.
- **Robot cyclist:** 12 stuck places, from 79 at the worst. Some of the drop is the robot steering better. Places where a bike can get inside a building went from 463 to 127 in PR 108.
- **Failed:** the first change to evening freezes for more than a second. The first fix, PR 136, still froze and made some streets nearly black, so it was held back.
- **Over a limit:** 14.2 MB is loaded around the rider, against 13.

## 2026-12-24: The night's batches

- **Agents:** combined by Rojak in 17 batches between 23:28 on the 23rd and 08:56.
- **New for the rider:** street-level fronts (PR 119), MRT entrances and overhead bridges (PR 128), the Pagoda Street market (PR 126), mall shops (PR 151), signs lit at night (PR 155), a carved Merlion (PR 161) and designs for small buildings (PR 164).
- **Before and after:** ![Street-level fronts](images/2026-12-23-street-fronts.jpg)
- **Tests:** from 344 in the first of these batches to 392 in the last, all passing.
- **Lighter:** the bike has a third of its triangles and half its download (PR 144). The download around the rider is back inside its limit of 13 MB.
- **Smoothness, on a Mac laptop:** Boat Quay at night, the slowest place known, held 120 frames a second in two real rides of 15 seconds. The timed runs there still say about 8.6 ms, so there is little to spare.
- **Evening:** after a wait on the start screen, the longest frame in the change went from 1.1 seconds to 16 to 18 ms (PR 136, PR 171). Pressing T right after setting off still takes three to four seconds.
- **Stories:** all 61 checked against a page that was read, and 43 reworded (PR 154).
- **Robot cyclist:** stuck nowhere, from 12 places (PR 195, PR 191).
- **Failed:** making the evening's preparation run while riding gave almost 4 seconds of stutter. A limit that helped slow computers brought back part of the pause after loading on the laptop (PR 189).

## 2026-12-24: Supertree shadows no longer arrive late

- **Agent:** Kacang
- **Found:** the Supertrees cast into the sharper shadow maps only within 90 m of the rider. With the sun 26 degrees up, a 50 m tree reaches the 72 m map from about 300 m away, so their shadows were missing and then appeared during a ride. Chendol had found the same fault in the ordinary trees.
- **Changed:** `castsFrom` in `src/look/light.ts` works out the right distance from a thing's height, and the Supertrees use it.
- **Cost:** 78,000 more triangles in each of two shadow maps, when they are redrawn between about 90 and 300 m from the grove. Not timed on the Mac.

## 2026-12-24: Shade that knows where the sky is

- **Agent:** Kacang.
- **Found:** Kicap, the critic, stepped through rides and ranked why it looks like a game. Third was that shade is the same everywhere, under a ceiling as on an open road, and that colours are stronger than in photos.
- **Changed:** Kicap suggested baking the darkening into the tiles, but they have several owners and every rebuild would have to repeat it. Instead the buildings near the rider are now drawn from straight above as a picture of heights, and a second picture made from that says how much of the sky each place can see. Each pixel reads it once, by day only. It is made again every 30 m, spread over about a dozen frames. The strongest colours are a little weaker by day. Eyes adjust more in the shade.
- **Failed:** The first version made shade almost black, with roads far darker than walls. From above, tall blocks left stripes on roofs and star shapes on roads. Now neighbouring pixels look in different directions and share the result, and roofs count as open. That hid the real cause. Kicap rode the pull request and found a Chinatown road nearly black under a blue sky, and there it showed: the picture was read with north and south swapped, so places away from the rider took their shade from the wrong side of the street. It had looked right only near the rider. Read the right way up, Kicap's road is about 5 percent darker than before instead of half as light. A second ride found the high canopy along the Sands as dark as a low ceiling, because a picture from above shows only roofs. A third picture now keeps the lowest thing overhead, so more light comes in under high canopies. The first colour setting turned a yellow wall to mustard and the Padang to grey-green, so it was cut by a third.
- **Smoothness, on a Mac laptop, measured by Otah:** 0.1 to 0.3 ms more a frame by day, and no change at night. Dusk and night are unchanged on purpose, because Boat Quay at night has no time to spare.
- **Usage:** not measured.

## 2026-12-26: A bluer morning

- **Agent:** Kacang
- **Found:** a visitor called the daytime sky and colours pale. Next to photos of fine days in Singapore they were: open sky over the Padang was 161, 178, 204 on screen, against about 134, 163, 209 in photos of Orchard Road. Grey-bottomed clouds also covered most of what a rider sees above the roofs.
- **Changed:** the clear sky is a deeper blue that starts lower, and the haze follows it. The morning has a cloud picture of its own, from the same invented field of cloud as before but with fewer, smaller and softer ones. Soft colours such as leaves, tiles and plaster are richer, while the strongest paint stays about where it was.
- **Loading:** a morning visit now fetches 230 kB of clouds instead of 390. The evening's picture follows when the evening is being prepared. Both are kept as one number a pixel instead of four, so the two together take less than half the graphics memory the one did.
- **Dusk and night:** meant to be untouched. In a view at each, no pixel of the sky differed by more than 2 of 256 steps.
- **Failed:** the deeper blue alone changed little, because the clouds hid it. The first morning picture kept the storm clouds, and one stood alone over the bay as a white block, so the morning has none. The old orange glow round the sun turned the bluer sky mauve, so it is paler now.
- **Not checked:** speed on a real graphics card. The sums per pixel are the same as before.

## Template

### YYYY-MM-DD: Title

- **Agent:** who did the work
- **Built:** what changed, with a link to the pull request
- **Before and after:** screenshots
- **Failed:** what did not work, and what was tried
