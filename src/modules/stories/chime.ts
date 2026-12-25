import type { Sound } from '../../core/module.ts';

/** Notes of a gong chime, in cycles a second, and when each is struck. */
const NOTES = [[587.3, 0], [880, 0.13], [1174.7, 0.26]] as const;
/** What rings above each note, how loud, and for how many seconds. */
const RINGS = [[1, 1, 1.5], [2.01, 0.35, 0.8], [2.74, 0.22, 0.45], [5.2, 0.08, 0.15]] as const;

/** Three soft notes for a story found. Returns how to play them. */
export function createChime(sound: Sound): () => void {
  let play = (): void => {};
  sound.onStart((context, output) => {
    const level = new GainNode(context, { gain: 0.05 });
    level.connect(output);
    play = () => {
      if (context.state !== 'running') return;
      for (const [note, after] of NOTES) {
        const at = context.currentTime + after;
        for (const [ratio, loud, lasts] of RINGS) {
          const tone = new OscillatorNode(context, { frequency: note * ratio });
          const gain = new GainNode(context, { gain: 0 });
          gain.gain.setValueAtTime(0, at);
          gain.gain.linearRampToValueAtTime(loud, at + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0005, at + lasts);
          tone.connect(gain).connect(level);
          tone.start(at);
          tone.stop(at + lasts);
        }
      }
    };
  });
  return () => play();
}
