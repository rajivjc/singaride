# The city's sounds

Everything in `public/sound/` is made here, about 1 MB in all. The app fetches it after the first view is ready. `src/modules/sound/` decides what is heard where.

```
node tools/sound/build.ts                         # makes the generated sounds
node tools/sound/build.ts --recordings <folder>   # also cuts the recorded ones again
node tools/sound/fountains.ts                     # lists the mapped fountains again
```

Both need Node, and the first needs `ffmpeg` with MP3 support. The generated sounds come out the same every time.

## What is generated and what is recorded

| Sound | Made from |
| --- | --- |
| Koel, Javan myna, oriole, bulbul, sunbird, tailorbird, spotted dove | Code, in `birds.ts` |
| Wings, otters, splashes, cats, egrets | Code, in `animals.ts` |
| Cicadas, leaves, water on a sea wall, engines, crossing beeps, cups, spoons, wok, air brakes | Code, in `city.ts` |
| `city`: distant traffic | [gezortenplotz](https://freesound.org/people/gezortenplotz/sounds/44796/), CC BY 3.0. Horns cut out, made into a loop and evened out |
| `chatter`: talk in a coffee shop | [stephan](https://soundbible.com/1664-Restaurant-Ambiance.html), public domain. Made into a loop |
| `fountain` | [Gluckose](https://freesound.org/people/gluckose/sounds/333987/), CC0 1.0. Made into a loop |

The three recordings were taken from the package of [Blanket](https://github.com/rafaelmardojai/blanket) 0.8.0 in Ubuntu, whose copyright file names their authors and licences. For `--recordings`, the folder must hold its `city.ogg`, `coffee-shop.ogg` and `stream.ogg`.

## Files

- **Loops** hold 0.15 s of extra sound at both ends, because decoders may shift an MP3 slightly. The app repeats only the middle.
- **Birds** and single cicadas in `birds/` have a file for each call, fetched when it is first wanted and unpacked only while it is used, because all of them unpacked would take 15 MB.
- **Calls**, which are all the other short sounds, share one file, `short.mp3`, so that they are there at once.
- `src/modules/sound/files.json` says where each call starts in its file.
- MP3 because every browser reads it.

## What is judged, not measured

- The bird calls, animals and cicadas follow descriptions and general knowledge of each species. They have not been compared with recordings made in Singapore.
- The pitch and speed of the crossing beeps are guesses. LTA says about a fifth of signalled crossings make a sound. Here about half do, so that a ride passes some.
- The talk was not recorded in Singapore. It is a blur of voices with no clear words, but someone listening closely could notice.
- How loud everything is.
