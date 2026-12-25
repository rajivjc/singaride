/** Air rushing past the rider's ears: gusty, and different in each ear. It adds body to the bike's own hiss. */
export class Wind {
  private readonly context: AudioContext;
  private readonly ears: { gain: GainNode; tone: BiquadFilterNode; gust: number }[];

  constructor(context: AudioContext, output: AudioNode) {
    this.context = context;
    const length = context.sampleRate * 5;
    this.ears = [-0.9, 0.9].map((pan) => {
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const samples = buffer.getChannelData(0);
      let low = 0;
      for (let i = 0; i < length; i++) {
        low += ((Math.random() * 2 - 1) - low) * 0.09;
        samples[i] = low * 2.2;
      }
      // Fade the end into the start, so the repeat has no click.
      for (let i = 0; i < 2000; i++) samples[length - 2000 + i] = samples[length - 2000 + i]! * (1 - i / 2000) + samples[i]! * (i / 2000);
      const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: 2000 / context.sampleRate, loopEnd: buffer.duration });
      const tone = new BiquadFilterNode(context, { type: 'lowpass', frequency: 300, Q: 0.5 });
      const gain = new GainNode(context, { gain: 0 });
      source.connect(tone).connect(gain).connect(new StereoPannerNode(context, { pan })).connect(output);
      source.start();
      return { gain, tone, gust: 0.5 };
    });
  }

  /** `speed` in m/s. `open` is wind from height, 0 to 1. */
  update(dt: number, speed: number, open: number): void {
    const now = this.context.currentTime;
    const rush = Math.min(1.3, (Math.abs(speed) / 13) ** 2) + open * 0.3;
    for (const ear of this.ears) {
      ear.gust += (Math.random() - ear.gust) * Math.min(1, dt * 2.5);
      const v = rush * (0.55 + 0.9 * ear.gust);
      ear.gain.gain.setTargetAtTime(v * 0.11, now, 0.15);
      ear.tone.frequency.setTargetAtTime(220 + 600 * v, now, 0.15);
    }
  }
}
