import type { Sound } from '../../core/module.ts';

/** A rubber stamp on paper: a soft, low knock. Left out for riders who want softer sounds. */
export function createThump(sound: Sound): () => void {
  let play = (): void => {};
  sound.onStart((context, output) => {
    play = () => {
      if (context.state !== 'running' || sound.gentle) return;
      const at = context.currentTime + 0.05;
      const tone = new OscillatorNode(context, { frequency: 170 });
      tone.frequency.exponentialRampToValueAtTime(75, at + 0.12);
      const level = new GainNode(context, { gain: 0 });
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(0.09, at + 0.012);
      level.gain.exponentialRampToValueAtTime(0.0005, at + 0.22);
      tone.connect(level).connect(output);
      tone.start(at);
      tone.stop(at + 0.25);
    };
  });
  return () => play();
}
