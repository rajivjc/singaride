# The music

Three calm pieces, one each for morning, dusk and night, composed for this app. `pieces.ts` holds every note, and `src/modules/music/` decides what is played when.

```
node tools/music/build.ts <MuseScore_General_Full.sf3>
```

This needs Node, `ffmpeg` with MP3 support and `fluidsynth`. It takes about a minute, and writes `public/music/` and `src/modules/music/files.json`.

The instruments are MuseScore General, from Ubuntu's package `musescore-general-soundfont` 0.2.1-1. Its licence is MIT, with parts in the public domain or CC0, so what is played on it may be used anywhere. The instrument file itself is not in this repo.

## How it is put together

- A piece has a start, three middle parts and an end. The app plays the middle parts in a different order each time, and then leaves 18 to 40 seconds of only the city.
- Each file rings on for 5 seconds after its last bar. The next part begins on the beat while it does, so there is no seam, and only one or two parts are in memory at a time.
- A visit fetches a part shortly before it is needed. One whole piece is about 1 to 1.4 MB.
- The build evens out how loud the pieces are, takes some of the sharpness off so that birds and crossing beeps stay clear, and adds the sound of a hall.
- A test checks that no melody note grates against its chord.

How the music sounds was judged from the score, levels and spectrograms, not by ear.

# The launch clip's music

`clip/` holds two tracks of exactly 45 seconds for the launch clip, at 128 beats a minute, so a bar lasts 1.875 seconds. The high point is at 30 seconds and the last chord at 43.125. They are not part of the app.

- **`skyline.ts`:** bright dance music with a kick on every beat. A guzheng's tune, chopped short, is the hook, with bamboo angklung, kompang and tabla around it. The clip uses this one.
- **`market.ts`:** a broken, bouncing beat with a sliding bass. Bronze bars play the hook, and cut-up tabla works with the hats.

```
node tools/music/clip/build.ts <MuseScore_General_Full.sf3> <samples> <where to save>
```

`<samples>` is the folder of samples in Ubuntu's package `sonic-pi-samples` 3.2.2. The tabla strokes come from there. dio_333 recorded them and released them as CC0.

Both tunes were written for this clip and quote no other. The electric piano comes from the instrument file. The angklung, bronze bars, gongs, guzheng, frame drums, other drums, basses and synthesisers are made in `clip/instruments.ts`, so they are likenesses and not recordings of the real instruments.
