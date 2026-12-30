import type { Sound } from '../../core/module.ts';
import type { BikePose } from './physics.ts';

/** Metres a second. With kopi the bike is faster than this, and the wind only sounds higher, not louder. */
const LOUDEST = 12.5;

/** Tyres, wind, freewheel clicks and a bell, all synthesised: no files to load. */
export class BikeAudio {
  private context: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private rolling!: { gain: GainNode; filter: BiquadFilterNode };
  private wind!: { gain: GainNode; filter: BiquadFilterNode };
  private clickDistance = 0;

  constructor(sound: Sound) {
    sound.onStart((context, output) => this.start(context, output));
  }

  /** Null until sound is allowed. Anything scheduled before that would all play at once when it is. */
  private get running(): AudioContext | null {
    return this.context?.state === 'running' ? this.context : null;
  }

  update(dt: number, pose: Readonly<BikePose>, coasting: boolean, rough: boolean): void {
    const ctx = this.running;
    if (!ctx) return;
    const fast = Math.abs(pose.speed);
    const speed = Math.min(LOUDEST, fast);
    const now = ctx.currentTime;
    this.rolling.gain.gain.setTargetAtTime(Math.min(speed / 12, 1) * (rough ? 0.3 : 0.12), now, 0.08);
    this.rolling.filter.frequency.setTargetAtTime((rough ? 240 : 420) + speed * 45, now, 0.08);
    this.wind.gain.gain.setTargetAtTime(Math.min((speed / 14) ** 2, 1) * 0.1, now, 0.2);
    this.wind.filter.frequency.setTargetAtTime(500 + fast * 60 + Math.max(0, fast - LOUDEST) * 140, now, 0.2);

    if (!coasting || speed < 0.6) return;
    this.clickDistance += fast * dt;
    // About 24 clicks for every turn of the wheel.
    if (this.clickDistance > 0.09) {
      this.clickDistance %= 0.09;
      this.burst(2600, 0.012, 0.05);
    }
  }

  bell(): void {
    const ctx = this.context;
    if (!ctx) return;
    for (const delay of [0, 0.14]) {
      for (const [frequency, level] of [[2093, 0.16], [4310, 0.07], [6480, 0.03]] as const) {
        const at = ctx.currentTime + delay;
        const osc = new OscillatorNode(ctx, { frequency });
        const gain = new GainNode(ctx, { gain: 0 });
        gain.gain.setValueAtTime(level, at);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
        osc.connect(gain).connect(this.master);
        osc.start(at);
        osc.stop(at + 1);
      }
    }
  }

  knock(strength: number): void {
    if (strength > 0.8) this.burst(170, 0.12, Math.min(strength / 10, 1) * 0.9);
  }

  private start(ctx: AudioContext, output: AudioNode): void {
    this.context = ctx;
    this.master = new GainNode(ctx, { gain: 0.5 });
    this.master.connect(output);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.rolling = this.noiseLoop('lowpass');
    this.wind = this.noiseLoop('bandpass');
  }

  private noiseLoop(type: BiquadFilterType) {
    const ctx = this.context!;
    const source = new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true });
    const filter = new BiquadFilterNode(ctx, { type, frequency: 400, Q: 0.6 });
    const gain = new GainNode(ctx, { gain: 0 });
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return { gain, filter };
  }

  private burst(frequency: number, length: number, level: number): void {
    const ctx = this.running;
    if (!ctx) return;
    const source = new AudioBufferSourceNode(ctx, { buffer: this.noise });
    const filter = new BiquadFilterNode(ctx, { type: 'bandpass', frequency, Q: 1.5 });
    const gain = new GainNode(ctx, { gain: level });
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + length);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(0, Math.random(), length);
  }
}
