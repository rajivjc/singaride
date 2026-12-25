import type { Sound, SoundPart, SoundStart } from './module.ts';

export interface AppSound extends Sound {
  /**
   * Creates the audio context and lets every module build its sounds, all silent
   * until the first key press or tap. Setting up audio can hold up the page for
   * most of a tenth of a second, so call it while the loading message is showing.
   */
  prepare(): void;
  /** Silent for a moment, whatever the rider has chosen with `muted`. */
  hushed: boolean;
}

/** The world for a rider who asked for softer sounds: about half as loud, without the sharp top. */
const GENTLE = { level: 0.5, tone: 2200 };
const OPEN = { level: 1, tone: 20000 };

/** One audio context and one master volume for the whole app. */
export function createSound(): AppSound {
  const waiting = new Map<SoundStart, SoundPart>();
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  const outputs: Partial<Record<SoundPart, GainNode>> = {};
  const wanted: Record<SoundPart, boolean> = { world: true, music: true };
  let gentle = false;
  let soften: { level: GainNode; tone: BiquadFilterNode } | null = null;
  let muted = false;
  let hushed = false;
  /** Browsers only allow sound after a key press or a tap. */
  let allowed = false;

  const level = (): number => (muted || hushed ? 0 : 1);
  const follow = (): void => {
    if (context) master?.gain.setTargetAtTime(level(), context.currentTime, 0.05);
  };
  const part = (name: SoundPart) => ({
    enumerable: true,
    get: () => wanted[name],
    set(on: boolean) {
      wanted[name] = on;
      if (context) outputs[name]?.gain.setTargetAtTime(on ? 1 : 0, context.currentTime, name === 'music' ? 0.25 : 0.05);
    },
  });
  const parts = Object.defineProperties({}, { world: part('world'), music: part('music') }) as Record<SoundPart, boolean>;

  const run = (fn: SoundStart, name: SoundPart): void => {
    try {
      fn(context!, outputs[name]!);
    } catch (error) {
      // The ride is still good without one of its sounds.
      console.error('A sound could not be set up:', error);
    }
  };
  const resume = (): void => {
    // Not just 'suspended': Safari has a state of its own for a phone call.
    if (allowed && context && context.state !== 'running' && !document.hidden) void context.resume();
  };

  for (const type of ['keydown', 'pointerup']) {
    addEventListener(type, () => {
      allowed = true;
      resume();
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void context?.suspend();
    else resume();
  });

  return {
    prepare() {
      if (context) return;
      try {
        context = new AudioContext();
      } catch (error) {
        console.warn('There is no sound here:', error);
        return;
      }
      master = new GainNode(context, { gain: level() });
      // Many quiet sounds at once must not clip.
      master.connect(new DynamicsCompressorNode(context, { threshold: -12, ratio: 6 })).connect(context.destination);
      for (const name of ['world', 'music'] as const) {
        const output = new GainNode(context, { gain: wanted[name] ? 1 : 0 });
        if (name === 'music') output.connect(master);
        else {
          const { level, tone } = gentle ? GENTLE : OPEN;
          soften = { level: new GainNode(context, { gain: level }), tone: new BiquadFilterNode(context, { type: 'lowpass', frequency: tone, Q: 0.5 }) };
          output.connect(soften.tone).connect(soften.level).connect(master);
        }
        outputs[name] = output;
      }
      waiting.forEach((name, fn) => run(fn, name));
      waiting.clear();
      // In case a key was pressed before this.
      resume();
    },
    onStart(fn, name = 'world') {
      if (context) run(fn, name);
      else waiting.set(fn, name);
    },
    parts,
    get gentle() {
      return gentle;
    },
    set gentle(value) {
      gentle = value;
      if (!context || !soften) return;
      const { level, tone } = gentle ? GENTLE : OPEN;
      soften.level.gain.setTargetAtTime(level, context.currentTime, 0.3);
      soften.tone.frequency.setTargetAtTime(tone, context.currentTime, 0.3);
    },
    get muted() {
      return muted;
    },
    set muted(value) {
      muted = value;
      follow();
    },
    get hushed() {
      return hushed;
    },
    set hushed(value) {
      hushed = value;
      follow();
    },
  };
}
