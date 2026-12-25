import type { Around, Spot } from './places.ts';
import { CALLS, type CallName, type Player } from './player.ts';

interface Species {
  /** Start of the names of its calls. */
  calls: string;
  level: number;
  /** How far it can be heard, in metres. Koels call from far away. */
  reach: number;
  /** Closest it comes to a rider. */
  shy: number;
  /** Seconds before the same kind calls again. */
  rest: number;
  /** How likely it is here, compared with the others. */
  likes(around: Around): number;
}

export const SPECIES: readonly Species[] = [
  { calls: 'koel-', level: 0.34, reach: 260, shy: 35, rest: 50, likes: (a) => 0.25 + a.green },
  // Mynas are everywhere people eat, and noisiest late in the day.
  { calls: 'myna-', level: 0.26, reach: 90, shy: 6, rest: 7, likes: (a) => 1.3 + (a.eateries.length ? 1 : 0) },
  { calls: 'oriole-', level: 0.32, reach: 130, shy: 15, rest: 10, likes: (a) => a.green * 0.9 },
  { calls: 'bulbul-', level: 0.24, reach: 80, shy: 8, rest: 6, likes: (a) => a.green * 0.7 },
  { calls: 'sunbird-', level: 0.16, reach: 60, shy: 5, rest: 9, likes: (a) => a.green * 0.6 },
  { calls: 'tailorbird-', level: 0.17, reach: 80, shy: 8, rest: 20, likes: (a) => a.green * 0.45 },
  { calls: 'dove-', level: 0.36, reach: 80, shy: 8, rest: 16, likes: (a) => a.green * (1 - a.road) * 0.7 },
  { calls: 'cicada-', level: 0.12, reach: 60, shy: 6, rest: 14, likes: (a) => Math.max(0, a.green - 0.4) * 0.8 },
];

/** Decides which bird calls next, and from which tree. */
export class Birds {
  private wait = 1.5;
  private readonly heard = new Map<Species, number>();
  private last: CallName | null = null;
  private now = 0;
  private readonly random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  /** `mynas` are the ones that can be seen. They call instead of a tree. `behind`
   * is 1 while the birds should stay in the background, because there is music. */
  update(dt: number, ear: Spot, around: Around, player: Pick<Player, 'call'>, mynas: readonly Spot[] = [], behind = 0): void {
    this.now += dt;
    this.wait -= dt;
    if (this.wait > 0 || !around.trees.length) return;
    const { random } = this;
    // Every four or five seconds in a park, and now and then beside a big road.
    const gap = (4.5 + 8 * (1 - around.green) + 3 * around.road) * (1 + 0.7 * behind);
    this.wait = gap * (0.4 + 1.2 * random());

    const ready = SPECIES.map((s) => ({ s, chance: this.now - (this.heard.get(s) ?? -Infinity) < s.rest ? 0 : s.likes(around) }));
    let roll = random() * ready.reduce((sum, r) => sum + r.chance, 0);
    const species = ready.find((r) => r.chance > 0 && (roll -= r.chance) <= 0)?.s;
    if (!species) return;
    const seen = species.calls === 'myna-' && mynas.length > 0;
    const tree = this.perch(species, ear, seen ? mynas : around.trees);
    if (!tree) return;
    const calls = CALLS.filter((c) => c.startsWith(species.calls) && c !== this.last);
    const call = calls[Math.floor(random() * calls.length)]!;
    this.last = call;
    this.heard.set(species, this.now);
    player.call(call, tree.at, { away: tree.away, level: species.level * (1 - 0.3 * behind), swell: 0.05, reach: species.reach, rate: 0.96 + random() * 0.08 });
  }

  private perch(species: Species, ear: Spot, trees: readonly Spot[]): { at: Spot; away: number } | null {
    for (let tries = 0; tries < 8; tries++) {
      const t = trees[Math.floor(this.random() * trees.length)]!;
      const away = Math.hypot(t.x - ear.x, t.y - ear.y, t.z - ear.z);
      if (away > species.shy) {
        // A koel is usually a street or two off, further than the trees we list.
        const further = species.shy > 30 ? 1 + this.random() * 1.2 : 1;
        return { at: { x: ear.x + (t.x - ear.x) * further, y: t.y, z: ear.z + (t.z - ear.z) * further }, away: away * further };
      }
    }
    return null;
  }
}
