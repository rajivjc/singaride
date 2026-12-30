import type { Sound } from '../../core/module.ts';
import { downloads } from '../../core/download.ts';
import { THROW, type Happening, type SwingPhysics } from './physics.ts';

/** The five notes of D major that never clash with the music. Each string takes the next, so that a run of swings makes a tune. */
const NOTES = [293.66, 369.99, 440, 493.88, 440, 587.33, 493.88, 369.99];
/** Seconds in public/swing/music.mp3 at which the tune comes round. Before that is a lead-in. */
const ROUND = { from: 3.75, to: 33.75 };
const LEVEL = 0.2;
/** The wind at full speed. It stays behind the music, or it sounds like waves that never end. */
const WIND = 0.13;
/** Everything else, and what is left of it and of the music for whoever asked for softer sounds. */
const EFFECTS = 0.75;
const SOFTER = { effects: 0.3, music: 0.6 };
/** How open the music is, in hertz. On the ground it is softer, but a phone's speaker plays next to nothing below 700. */
const OPEN = { air: 15_000, gentle: 3000, ground: 2400 };
/** Seconds after which a tune that didn't come is asked for again, and how often. */
const AGAIN = 6;
const CHANCES = 4;
/** Half notes up for each trick in a row, on the same five notes. */
const LADDER = [0, 3, 5, 8, 10, 12, 15, 17, 20, 22];

/** The wind, the string, the water and the music that goes with them. */
export class SwingSound {
  private context: AudioContext | null = null;
  private output: AudioNode | null = null;
  private wind: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private noise: AudioBuffer | null = null;
  private echo: AudioNode | null = null;
  private note = 0;
  private stage: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  /** What the stage was last told, so that it is told again only when that changes. */
  private told = '';
  private playing: AudioBufferSourceNode | null = null;
  /** When the tune was last asked for, by the context's clock, and how often. */
  private asked = -Infinity;
  private times = 0;
  private active = false;
  private readonly sound: Sound;

  constructor(sound: Sound) {
    this.sound = sound;
    sound.onStart((context, output) => {
      this.context = context;
      this.output = output;
      const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noise = noise;
      const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
      const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: 300, Q: 0.7 });
      const gain = new GainNode(context, { gain: 0 });
      source.connect(filter).connect(gain).connect(output);
      source.start();
      this.wind = { gain, filter };
      // The towers answer.
      const send = new GainNode(context, { gain: 0.3 });
      const delay = new DelayNode(context, { delayTime: 0.234 });
      const dull = new BiquadFilterNode(context, { type: 'lowpass', frequency: 2400 });
      const again = new GainNode(context, { gain: 0.32 });
      send.connect(delay).connect(dull).connect(output);
      dull.connect(again).connect(delay);
      this.echo = send;
    });
    sound.onStart((context, output) => {
      const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 700, Q: 0.4 });
      const gain = new GainNode(context, { gain: 0 });
      filter.connect(gain).connect(output);
      this.stage = { gain, filter };
    }, 'music');
  }

  /** `flying` is whether there is something going on that the music should open up for. With kopi the wind sounds higher, but no louder. */
  update(speed: number, dt: number, flying: boolean, boost = 0): void {
    this.active = true;
    this.playMusic(flying);
    if (!this.wind || !this.context) return;
    const { currentTime } = this.context;
    const much = Math.min(1, speed / (1 + 0.3 * boost) / 40);
    this.wind.gain.gain.setTargetAtTime(dt > 0 ? much * much * WIND : 0, currentTime, 0.12);
    this.wind.filter.frequency.setTargetAtTime(260 + much * 900 * (1 + 0.45 * boost), currentTime, 0.12);
  }

  /** Silent, and without the tune, which takes 12 MB while it is ready to play. */
  rest(): void {
    this.active = false;
    this.playing?.stop();
    this.playing?.disconnect();
    this.playing = null;
    this.asked = -Infinity;
    this.times = 0;
    this.told = '';
    if (!this.context) return;
    this.wind?.gain.gain.setTargetAtTime(0, this.context.currentTime, 0.12);
    this.stage?.gain.gain.setTargetAtTime(0, this.context.currentTime, 0.05);
  }

  happening(what: Happening, { impact, rope }: Readonly<SwingPhysics>): void {
    if (what === 'tie') {
      const side = (rope?.side ?? 0) * 0.45;
      // It whips out, then taps the wall and rings.
      this.swish(900, 5200, 0.15, 0.26, side * 0.4);
      this.swish(3200, 7000, 0.11, 0.07, side);
      this.tap(THROW, side);
      this.ring(NOTES[this.note++ % NOTES.length]!, THROW, 0.13, side);
    } else if (what === 'let-go') this.swish(2600, 500, 0.24, 0.12, 0);
    else if (what === 'jump') this.swish(300, 900, 0.16, 0.12, 0);
    else if (what === 'off-ride') this.swish(400, 2100, 0.3, 0.15, 0);
    else if (what === 'land') this.burst(170, 0.16, Math.min(0.7, 0.12 + impact * 0.02));
    else if (what === 'splash') {
      this.burst(700, 0.45, Math.min(0.5, 0.18 + impact * 0.02));
      this.swish(2400, 600, 0.5, 0.12, 0);
    } else if (what === 'leap') this.swish(500, 1900, 0.28, 0.16, 0);
  }

  /** Something learned: two quick notes up. */
  cheer(): void {
    this.ring(NOTES[2]!, 0, 0.11, 0);
    this.ring(NOTES[5]!, 0.11, 0.13, 0);
  }

  /** All of it once more, for a film. Null while there is no sound at all. */
  film(): { track: MediaStreamTrack; stop: () => void } | null {
    const { context, output, stage } = this;
    if (!context || !output || context.state !== 'running' || this.sound.muted) return null;
    const to = new MediaStreamAudioDestinationNode(context);
    const from = [output, ...(stage ? [stage.gain] : [])];
    for (const node of from) node.connect(to);
    return {
      track: to.stream.getAudioTracks()[0]!,
      stop: () => {
        for (const node of from) node.disconnect(to);
      },
    };
  }

  /** A pup that calls, from its side and louder the nearer it is. */
  squeak(near: number, side: number): void {
    const at = this.ready;
    if (!at) return;
    const { context, output, soft } = at;
    const pan = new StereoPannerNode(context, { pan: side });
    pan.connect(output);
    for (const after of [0, 0.13]) {
      const t = context.currentTime + after;
      const tone = new OscillatorNode(context, { type: 'sine', frequency: 1150 });
      tone.frequency.exponentialRampToValueAtTime(1750 + near * 250, t + 0.05);
      tone.frequency.exponentialRampToValueAtTime(1300, t + 0.1);
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime((0.025 + 0.06 * near) * soft, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      tone.connect(gain).connect(pan);
      tone.start(t);
      tone.stop(t + 0.14);
    }
  }

  /** A mynah that complains: two short whistles that slide. */
  chirp(): void {
    const at = this.ready;
    if (!at) return;
    const { context, output, soft } = at;
    [[1700, 2500, 0], [2300, 1500, 0.12]].forEach(([from, to, after]) => {
      const t = context.currentTime + after!;
      const tone = new OscillatorNode(context, { type: 'sine', frequency: from });
      tone.frequency.exponentialRampToValueAtTime(to!, t + 0.1);
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.07 * soft, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      tone.connect(gain).connect(output);
      tone.start(t);
      tone.stop(t + 0.15);
    });
  }

  /** A very large animal that laughs in its throat: soft, low, and a little lower each time. */
  chuckle(): void {
    const at = this.ready;
    if (!at) return;
    const { context, output, soft } = at;
    const throat = new BiquadFilterNode(context, { type: 'lowpass', frequency: 620, Q: 2 });
    throat.connect(output);
    for (let i = 0; i < 6; i++) {
      const t = context.currentTime + i * 0.155;
      const tone = new OscillatorNode(context, { type: 'sawtooth', frequency: 150 - i * 6 });
      tone.frequency.exponentialRampToValueAtTime(96 - i * 4, t + 0.12);
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime((0.13 - i * 0.012) * soft, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.135);
      tone.connect(gain).connect(throat);
      tone.start(t);
      tone.stop(t + 0.15);
    }
  }

  /** Three, two, one, go. */
  count(go: boolean): void {
    this.ring(NOTES[go ? 5 : 2]!, 0, go ? 0.2 : 0.14, 0);
  }

  /** A medal: up the scale, and a ring at the top. */
  fanfare(): void {
    [0, 1, 2, 5].forEach((note, i) => this.ring(NOTES[note]!, i * 0.12, 0.16, 0));
    this.ring(NOTES[5]! * 1.5, 0.5, 0.12, 0);
  }

  /** A trick: the longer the streak, the higher it rings. */
  trick(streak: number): void {
    this.swish(700, 3400, 0.3, 0.12, 0);
    this.ring(NOTES[1]! * 2 ** (LADDER[Math.min(LADDER.length, streak) - 1]! / 12), 0.02, 0.13, 0);
  }

  private playMusic(flying: boolean): void {
    const { context, stage, sound } = this;
    if (!context || !stage || context.state !== 'running') return;
    const wanted = !sound.muted && sound.parts.music;
    const { currentTime } = context;
    // Phones may let a tune fail once, or never say what became of it.
    if (wanted && !this.playing && this.times < CHANCES && currentTime - this.asked > AGAIN) {
      this.asked = currentTime;
      this.times++;
      downloads.file('swing/music.mp3', { priority: 'last' })
        .then((bytes) => context.decodeAudioData(bytes))
        .then((buffer) => {
          // Back on the bike before it came, or it came twice.
          if (!this.active || this.playing) return;
          this.playing = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: ROUND.from, loopEnd: ROUND.to });
          this.playing.connect(stage.filter);
          this.playing.start();
        })
        .catch((error: unknown) => console.warn('No music for swinging:', error));
    }
    const told = `${wanted} ${flying} ${sound.gentle}`;
    if (told === this.told) return;
    this.told = told;
    stage.gain.gain.setTargetAtTime(wanted ? LEVEL * (flying ? 1 : 0.8) * (sound.gentle ? SOFTER.music : 1) : 0, currentTime, 0.4);
    stage.filter.frequency.setTargetAtTime(flying ? (sound.gentle ? OPEN.gentle : OPEN.air) : OPEN.ground, currentTime, flying ? 0.25 : 0.7);
  }

  private get ready(): { context: AudioContext; output: AudioNode; noise: AudioBuffer; soft: number } | null {
    const { context, output, noise } = this;
    return context?.state === 'running' && output && noise ? { context, output, noise, soft: this.sound.gentle ? SOFTER.effects : EFFECTS } : null;
  }

  /** Air: noise whose pitch slides from one to the other. */
  private swish(from: number, to: number, seconds: number, loud: number, side: number): void {
    const at = this.ready;
    if (!at) return;
    const { context, output, noise, soft } = at;
    const t = context.currentTime;
    // Never twice quite the same.
    const vary = 0.9 + Math.random() * 0.2;
    const source = new AudioBufferSourceNode(context, { buffer: noise });
    const filter = new BiquadFilterNode(context, { type: 'bandpass', Q: 1.4 });
    filter.frequency.setValueAtTime(from * vary, t);
    filter.frequency.exponentialRampToValueAtTime(to * vary, t + seconds);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(loud * soft, t + seconds * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds * 1.3);
    source.connect(filter).connect(gain).connect(new StereoPannerNode(context, { pan: side })).connect(output);
    source.start(t, Math.random());
    source.stop(t + seconds * 1.4);
  }

  /** The knot on the wall: a small wooden knock. */
  private tap(after: number, side: number): void {
    const at = this.ready;
    if (!at) return;
    const { context, output, soft } = at;
    const t = context.currentTime + after;
    const pan = new StereoPannerNode(context, { pan: side });
    pan.connect(output);
    for (const [frequency, seconds, loud] of [[760, 0.05, 0.12], [178, 0.09, 0.2]] as const) {
      const tone = new OscillatorNode(context, { type: 'sine', frequency });
      tone.frequency.setValueAtTime(frequency * 1.35, t);
      tone.frequency.exponentialRampToValueAtTime(frequency, t + 0.02);
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(loud * soft, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      tone.connect(gain).connect(pan);
      tone.start(t);
      tone.stop(t + seconds);
    }
  }

  /** The string as an instrument: a soft mallet note with an echo. */
  private ring(frequency: number, after: number, loud: number, side: number): void {
    const at = this.ready;
    if (!at) return;
    const { context, output, soft } = at;
    const t = context.currentTime + after;
    const pan = new StereoPannerNode(context, { pan: side });
    pan.connect(output);
    if (this.echo) pan.connect(this.echo);
    for (const [times, share, seconds] of [[1, 1, 0.7], [2, 0.18, 0.4], [3.93, 0.22, 0.12]] as const) {
      const tone = new OscillatorNode(context, { type: 'sine', frequency: frequency * times });
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(loud * share * soft, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      tone.connect(gain).connect(pan);
      tone.start(t);
      tone.stop(t + seconds);
    }
  }

  private burst(frequency: number, seconds: number, loud: number): void {
    const at = this.ready;
    if (!at) return;
    const { context, output, noise, soft } = at;
    const t = context.currentTime;
    const source = new AudioBufferSourceNode(context, { buffer: noise });
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency, Q: 0.8 });
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(loud * soft, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    source.connect(filter).connect(gain).connect(output);
    source.start(t, Math.random());
    source.stop(t + seconds);
  }
}
