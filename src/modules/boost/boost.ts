import type { Way } from './bags.ts';

/** Seconds that a bag of kopi lasts, and over how many of them it wears off. */
export const LASTS = 5;
const FADES = 1.2;
/** What a near miss adds, in seconds. */
export const DARING = 2;

/** Where it came from. */
export type From = 'kopi' | 'near miss';
const listeners = new Set<(from: From) => void>();

/** A few seconds of speed, for whoever is out: the bike and the otter read it, and neither knows about the bags. */
export const boost = {
  left: 0,
  /** The bag that the otter is close to. It is drawn there a little. */
  next: null as Readonly<{ x: number; y: number; z: number }> | null,
  /** Where the otter's rows hang, if not over the streets: the mynah's way. */
  way: null as Way | null,
  /** No bags and no speed from them, as in most missions: their medals and a friend's round were won without. */
  rests: false,

  /** From 0 to 1. It wears off gently. */
  get level(): number {
    return this.rests ? 0 : Math.min(1, Math.max(0, this.left / FADES));
  },
  /** A bag gives all of it, and a near miss a part. There is never more than from one bag. */
  start(from: From = 'kopi'): void {
    if (this.rests) return;
    this.give(from === 'kopi' ? LASTS : DARING);
    for (const fn of listeners) fn(from);
  },
  /** So many seconds more, without a word or a sound, for a move that speaks for itself. Nothing while it rests. */
  give(seconds: number): void {
    if (!this.rests) this.left = Math.min(LASTS, this.left + seconds);
  },
  stop(): void {
    this.left = 0;
  },
  update(dt: number): void {
    this.left = this.rests ? 0 : Math.max(0, this.left - dt);
  },
  onStart(fn: (from: From) => void): void {
    listeners.add(fn);
  },
};
