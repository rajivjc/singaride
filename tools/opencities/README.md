# Landmarks for OpenCities

[OpenCities](https://github.com/william-wei-zhu/opencities) is an open 3D map of cities. This tool turns a landmark modelled here into the `.glb` file that its `npm run landmark` command reads.

```sh
node tools/opencities/export.ts "Lau Pa Sat" lau-pa-sat.glb
```

- It prints the model's own spot as latitude and longitude, its height and its triangles, as JSON.
- A landmark is added in `landmarks.ts`, with its tile, the middle of the model and how to draw it.
- Materials get the names that OpenCities reads: `roof tile`, `metal`, `glass`, `brick`, `lamp`, `wood`, `paint` and `dull`.
- Columns, balusters and other repeated ornament are written out in full.
- Their viewer draws both sides of a face, so each face goes out once.

Read their `AGENTS.md` and `BUILDING.md` before sending anything: the pull request rules change often. Designs still under copyright don't go there as detailed models.
