/** Metres on the map from where the picture was taken within which it is found, however high up. */
export const FOUND = 22;

export interface Level {
  name: string;
  colour: string;
}
/** From this many metres on. */
const LEVELS: readonly [from: number, level: Level][] = [
  [1000, { name: 'Freezing', colour: '#5aa9e6' }],
  [500, { name: 'Cold', colour: '#7cc4de' }],
  [250, { name: 'Cool', colour: '#9ed9b8' }],
  [120, { name: 'Warm', colour: '#ffc72c' }],
  [55, { name: 'Hot', colour: '#ff8a3c' }],
  [0, { name: 'Boiling', colour: '#ef4b4b' }],
];
export const levelAt = (metres: number): Level => LEVELS.find(([from]) => metres >= from)![1];

/** Metres nearer or further before it is worth a word. Close by, less counts. */
const step = (metres: number): number => Math.min(25, Math.max(6, metres * 0.08));

/** Says whether one gets nearer. A little to and fro doesn't count. */
export class Trend {
  private mark: number | null = null;

  /** 1 for warmer, -1 for colder, 0 for nothing new. */
  look(metres: number): -1 | 0 | 1 {
    this.mark ??= metres;
    const nearer = this.mark - metres;
    if (Math.abs(nearer) < step(metres)) return 0;
    this.mark = metres;
    return nearer > 0 ? 1 : -1;
  }

  reset(): void {
    this.mark = null;
  }
}

const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** Which way it is, in words. x grows to the east and z to the south. */
export const wayInWords = (dx: number, dz: number): string => POINTS[(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8]!;
export const metresInWords = (metres: number): string => (metres >= 950 ? `${(metres / 1000).toFixed(1)} km` : `${Math.max(10, Math.round(metres / 10) * 10)} m`);
export const timeInWords = (seconds: number): string => {
  const whole = Math.round(seconds);
  return whole < 60 ? `${whole} s` : `${Math.floor(whole / 60)} min ${whole % 60} s`;
};
