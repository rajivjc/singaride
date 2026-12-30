import type { Sound } from '../../core/module.ts';

/** Two notes of the otter's tune, so that they never clash with it. */
const NOTES = [440, 587.33];
/** It stays behind the music. */
const LOUD = 0.075;

/** What one hears when a bag is taken: two soft notes up. */
export class Sip {
  private at: { context: AudioContext; output: AudioNode } | null = null;
  private readonly sound: Sound;

  constructor(sound: Sound) {
    this.sound = sound;
    sound.onStart((context, output) => { this.at = { context, output }; });
  }

  play(share: number): void {
    if (this.at?.context.state !== 'running') return;
    const { context, output } = this.at;
    NOTES.forEach((frequency, i) => {
      const t = context.currentTime + i * 0.12;
      const tone = new OscillatorNode(context, { type: 'sine', frequency });
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(share * (this.sound.gentle ? LOUD * 0.6 : LOUD), t + (this.sound.gentle ? 0.06 : 0.015));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      tone.connect(gain).connect(output);
      tone.start(t);
      tone.stop(t + 0.5);
    });
  }
}
