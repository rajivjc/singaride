# 🚲 Ride Around Singapore

**[singaride.com](https://singaride.com)**: a tiny Singapore you can cycle through, in your browser. Nothing to install. It's best on a laptop for now.

[![A cyclist at Merlion Park at dusk, looking across Marina Bay at Marina Bay Sands](public/photo/card.jpg)](https://singaride.com)

Start on Jubilee Bridge and follow the water to the Merlion. Duck into Haji Lane. Ride under the lanterns on Pagoda Street, then switch on the night and do it all again. Stop for a few seconds and a mynah may land on your handlebar.

The first part covers Marina Bay, the Civic District, the Singapore River, Chinatown and Kampong Glam. The aim is the whole island. We have some way to go.

![Four places in the morning, at dusk and at night](docs/images/2026-12-23-morning-dusk-night.jpg)

## Things to try

- **Pick any spot on the map** (`M`) and ride from there.
- **Change the time of day** (`T`): morning, dusk or night.
- **Find the stories.** 61 patterned tiles stand beside the paths, each with a small true story about that spot.
- **Take a photo** (`P`), or copy a link to exactly where you are (`L`).
- **Make it calmer.** If a swaying view makes you feel sick, or a busy city is too loud, open Comfort settings on the start screen. There is a steady view, and softer sounds.

| Keys | |
| --- | --- |
| W A S D or arrows | Pedal, steer, slow down and roll back |
| Shift, Space | Sprint, brake |
| Drag | Look around |
| C | See the bike from behind |
| B | Ring the bell |
| R | Stuck? Go back a little |
| N, U | All sound, or only the music, on or off |
| H | All the keys |

On a phone, the left thumb rides and the right thumb looks around. Game controllers work too.

## What's real and what's guessed

**Real:** the streets, kerbs, road markings, lamp posts, bus stops and most building outlines. They come from open map data. The landmarks were modelled one by one, many of them checked against photos.

**Guessed:** most of the trees and some building heights. The land is flat for now, which real cyclists may envy.

**Made up:** the shop names.

## How it was built

By [Rajiv Cheriyan](https://github.com/rajivjc), with a crew of about 50 Claude Opus 5.6 agents. Most had one small job and a name borrowed from local food:

- **Prata** lays the roads, **Lapis** stacks the buildings and **Chendol** plants the trees.
- **Kicap** only criticises. It's a full-time job.
- **Sambal** built a robot cyclist that rides every street and path, looking for places to get stuck.
- **Rojak** mixes everyone's work together.

A rough bike on a real map took 75 minutes. Then came the long part. Early on, some buildings floated in the sky and the river boats ran aground. The [build log](docs/build-log.md) says what was built, how it was tested and what went wrong.

## Run it yourself

You need [Node](https://nodejs.org/) 22.18 or later.

```sh
npm install
npm run dev
```

The first start takes a few minutes, because it builds the city. To begin somewhere else, add a place and a compass heading to the address, such as `?at=1.2800,103.8495&heading=20`.

[How the parts fit together](docs/interfaces.md) explains the code, and [Publishing](docs/publishing.md) explains the website.

## Credits and licences

The city stands on other people's generous work. The full list, with what each source is used for, is in [Data sources and credits](docs/data-sources.md) and under "Map data and credits" in the app.

| What | From | Licence |
| --- | --- | --- |
| Map | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), through [Overture Maps](https://docs.overturemaps.org/attribution), with some road data from TomTom and building outlines from Microsoft | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| More building outlines | [Google Open Buildings](https://sites.research.google/open-buildings/) and Esri Community Maps contributors | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Kerbs, footpaths, road markings, street objects, stations and bridges | Contains information from [LTA DataMall](https://datamall.lta.gov.sg/content/datamall/en/static-data.html), accessed on 23 December 2026 | [Singapore Open Data Licence 1.0](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html) |
| HDB blocks | Contains information from HDB Existing Building and HDB Property Information on [data.gov.sg](https://data.gov.sg/), accessed on 23 December 2026 | [Singapore Open Data Licence 1.0](https://data.gov.sg/open-data-licence) |
| City traffic sound | [gezortenplotz](https://freesound.org/people/gezortenplotz/sounds/44796/), cut and evened out | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Water and restaurant sounds | [Gluckose](https://freesound.org/people/gluckose/sounds/333987/) and [stephan](https://soundbible.com/1664-Restaurant-Ambiance.html) | CC0 1.0 and public domain |
| Music | Composed for this app, played with the [MuseScore General](https://musescore.org/en/handbook/3/soundfonts-and-sfz-files) instruments | MIT, for the instruments |
| Lettering | Overpass, Noto, Ma Shan Zheng, Baloo Thambi 2, Oswald, Alfa Slab One, Playfair Display and Josefin Sans | SIL Open Font License 1.1 |
| 3D drawing | [three.js](https://threejs.org/) | MIT |

**The map files** in `data/` and `public/tiles/` are a database made from OpenStreetMap and the other map sources above, and so are the map files that singaride.com serves. You may use, change and share them under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keep the credits, and share your version of the data the same way.

**The code** is open source under the [MIT License](LICENSE), © 2026 Rajiv Cheriyan. So is everything else made for this project, such as the 3D models and the music. You may use, change and share it, also in things you sell, if you keep the copyright and licence notice.

**Not covered by MIT:** the map files, anything else in this repo that is taken from the map data, and the sounds and fonts from others. They keep the licences listed above.

This is a personal project. It isn't connected to any of the places, companies or agencies in it.

## Inspiration

[Bike Around NYC](https://bikearoundnyc.com) by [Anmol Tukrel](https://x.com/anmoltukrel), who started this, and [Ride Around SF](https://ridearoundsf.com/) by [@asadbek](https://x.com/asadbek).
