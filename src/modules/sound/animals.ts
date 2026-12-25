import type { SoundKind } from '../animals/scene.ts';
import type { Spot } from './places.ts';
import { CALLS, type CallName, type Player } from './player.ts';

/** Something an animal has just done that can be heard. */
export interface AnimalSound extends Spot { kind: SoundKind }

interface Voice { calls: string; level: number; reach: number }
const VOICES: Record<SoundKind, Voice> = {
  'myna-call': { calls: 'myna-', level: 0.22, reach: 70 },
  // On the handlebar, so nothing but quiet will do.
  'myna-chirp': { calls: 'tame-myna-', level: 0.12, reach: 15 },
  'wings-small': { calls: 'wings-small-', level: 0.12, reach: 25 },
  'wings-flock': { calls: 'wings-flock-', level: 0.28, reach: 60 },
  'otter-squeak': { calls: 'otter-squeak-', level: 0.28, reach: 80 },
  splash: { calls: 'splash-', level: 0.25, reach: 50 },
  'cat-meow': { calls: 'cat-meow-', level: 0.25, reach: 35 },
  'cat-purr': { calls: 'cat-purr-', level: 0.3, reach: 6 },
  'egret-croak': { calls: 'egret-croak-', level: 0.24, reach: 80 },
};
/** More than this at one moment is only noise. */
const AT_ONCE = 4;

/** Plays what the animals did since the last frame, nearest first. */
export function playAnimals(list: readonly AnimalSound[], ear: Spot, player: Pick<Player, 'call'>, random: () => number = Math.random): void {
  const near = list
    .map((s) => ({ s, voice: VOICES[s.kind], away: Math.hypot(s.x - ear.x, s.y - ear.y, s.z - ear.z) }))
    .filter((n) => n.away < n.voice.reach)
    .sort((a, b) => a.away - b.away)
    .slice(0, AT_ONCE);
  for (const { s, voice, away } of near) {
    const calls = CALLS.filter((c): c is CallName => c.startsWith(voice.calls));
    player.call(calls[Math.floor(random() * calls.length)]!, s, { away, level: voice.level, reach: voice.reach, rate: 0.94 + random() * 0.12 });
  }
}
