# Data sources and credits

Only sources whose licence allows a public app are used. Credits shown in the app come from each layer's `index.json`, which the map pipeline writes.

## In use

LTA's data comes straight from its [static data page](https://datamall.lta.gov.sg/content/datamall/en/static-data.html). The rest comes through [Overture Maps](https://docs.overturemaps.org/attribution), release 2026-12-16.0.

| Source | Used for | Licence | Credit |
| --- | --- | --- | --- |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Roads, paths, water, parks, trees, most buildings, street features | ODbL 1.0 | © OpenStreetMap contributors |
| [LTA DataMall](https://datamall.lta.gov.sg/content/datamall/en/static-data.html): Lamp Post, Traffic Light, Traffic Sign, Bus Stop, Taxi Stand, Bollard, Control Box, Convex Mirror, Gantry, Covered Linkway, Railing, Guard Rail, Train Station Exit | Where street objects stand | [Singapore Open Data Licence 1.0](https://data.gov.sg/open-data-licence) | Contains information on street objects from LTA DataMall, accessed on 23 December 2026 |
| [LTA DataMall](https://datamall.lta.gov.sg/content/datamall/en/static-data.html): Lane Marking, Arrow Marking and Kerb Line, September 2026 | Where traffic drives, turns, stops and parks | [Singapore Open Data Licence 1.0](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html) | Contains information from Lane Marking, Arrow Marking and Kerb Line accessed on 23 December 2026 from LTA DataMall, which is made available under the terms of the Singapore Open Data Licence version 1.0 |
| [LTA DataMall](https://datamall.lta.gov.sg/content/datamall/en/static-data.html): Pedestrian Overhead Bridge and Underpass, Train Station Exit, Train Station Codes | Overhead bridges, station entrances and their signs | [Singapore Open Data Licence 1.0](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html) | Contains information on pedestrian bridges and train stations from LTA DataMall, accessed on 23 December 2026 |
| [Copernicus Sentinel-2](https://sentinels.copernicus.eu/), 12 December 2026 | Looked at to see how far the building sites at NS Square and Marina Bay Sands have come. No picture is in the app | [Free, full and open](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice) | Contains modified Copernicus Sentinel data 2026 |
| TomTom | A few road attributes | ODbL 1.0, through Overture | Data from TomTom |
| [Google Open Buildings](https://sites.research.google/open-buildings/) | Some building outlines | CC BY 4.0 (ODbL 1.0 in Overture) | Google Open Buildings |
| [Microsoft ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) | Some building outlines | ODbL 1.0 | Microsoft |
| Esri Community Maps | Some building outlines | CC BY 4.0 | Esri Community Maps contributors |
| [LTA DataMall](https://datamall.lta.gov.sg/content/datamall/en/static-data.html): Kerb Line, Footpath and Lane Marking, September 2026 | Road edges, traffic islands and footpaths | [Singapore Open Data Licence 1.0](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html) | Contains information from Kerb Line, Footpath and Lane Marking accessed on 23 December 2026 from LTA DataMall, which is made available under the terms of the Singapore Open Data Licence version 1.0 |

HDB blocks come straight from [data.gov.sg](https://data.gov.sg/), accessed on 23 December 2026, through `tools/hdb`.

| Source | Used for | Licence | Credit |
| --- | --- | --- | --- |
| [HDB Existing Building](https://data.gov.sg/datasets/d_16b157c52ed637edd6ba1232e026258d/view) | Block outlines and numbers | [Singapore Open Data Licence](https://data.gov.sg/open-data-licence) | Housing & Development Board, data.gov.sg |
| [HDB Property Information](https://data.gov.sg/datasets/d_17f5382f26140b1fdae0ba2ef6239d2f/view) | Storeys, year finished, homes and uses | Singapore Open Data Licence | Housing & Development Board, data.gov.sg |
| [LTA DataMall](https://datamall.lta.gov.sg/content/datamall/en/static-data.html): Lane Marking, Arrow Marking, Word Marking, Road Crossing and Traffic Light, September 2026 | Paint on the roads | [Singapore Open Data Licence 1.0](https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html) | Contains information from Lane Marking, Arrow Marking, Word Marking, Road Crossing and Traffic Light accessed on 23 December 2026 from LTA DataMall, which is made available under the terms of the Singapore Open Data Licence version 1.0 |

The characters on the name boards of Shuang Lin Monastery are outlines from [Noto Serif TC](https://fonts.google.com/noto/specimen/Noto+Serif+TC), under the [SIL Open Font License 1.1](https://openfontlicense.org/).

Building heights are worked out by [`tools/heights`](../tools/heights/README.md), accessed on 24 December 2026.

| Source | Used for | Licence | Credit |
| --- | --- | --- | --- |
| [Google Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal/) | Heights of buildings the map has none for | CC BY 4.0 | Google Open Buildings 2.5D Temporal |
| Master Plan 2025 on [data.gov.sg](https://data.gov.sg/): Landed Housing Area, Building Height Control, Conserved Building, Land Use, Planning Area Boundary | How tall a building may be where it stands | [Singapore Open Data Licence](https://data.gov.sg/open-data-licence) | Urban Redevelopment Authority, data.gov.sg |

Hills are worked out by [`tools/hills`](../tools/hills/README.md), accessed on 27 and 28 December 2026.

| Source | Used for | Licence | Credit |
| --- | --- | --- | --- |
| [National Map Line](https://data.gov.sg/datasets/d_10480c0b59e65663dfae1028ff4aa8bb/view) | The contour lines of Fort Canning Hill, of the hill of Old Changi Hospital and of the hill in Labrador Park | [Singapore Open Data Licence](https://data.gov.sg/open-data-licence) | Singapore Land Authority, data.gov.sg |
| [Copernicus GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) | Looked at to judge where the hill begins. None of it is in the app | [Free, full and open](https://dataspace.copernicus.eu/terms-and-conditions) | © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under Copernicus by the European Union and ESA |

**What ODbL asks for:** show the credit in the app, and offer any database made from the data under ODbL too. The files in `data/` and `public/tiles/` are such a database, so they are ODbL 1.0, and so are the map files that the website serves. The code is a separate work, under the [MIT License](../LICENSE), which does not cover the map data. The credits in the app link to a page that offers them as a download. The build makes it, see [`tools/release/README.md`](../tools/release/README.md).

## Wanted, not in use yet

| Source | What it would add | Licence | Why not yet |
| --- | --- | --- | --- |
| LTA DataMall: Cycling Path | Real cycling paths | Singapore Open Data Licence | Not built yet |

## Ruled out

| Source | Why |
| --- | --- |
| OneMap3D | View only |
| GlobalBuildingAtlas heights | CC BY-NC, so no commercial use |
| 3D-GloBFP | Licence not confirmed |
| TreesSG, and copies of it | No download, and the data belongs to NParks |
