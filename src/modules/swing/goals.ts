import { AdditiveBlending, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Vector3 } from 'three';
import { MOVING } from '../../look/cast.ts';
import { element, icon } from '../screens/element.ts';
import { PLACES } from '../screens/places.ts';
import { bigKopi } from './otter.ts';

export interface Goal { name: string; x: number; z: number; /** The height of its floor, until the ground there has loaded. */ y: number; roof?: true }

const ROOF: Goal = { name: 'the roof of Marina Bay Sands', x: 1118, z: 285, y: 204, roof: true };
/** Kopi that waits all over town, and on one roof. */
export const GOALS: readonly Goal[] = [
  ...PLACES.filter(({ name }) => name !== 'Marina Bay Sands').map(({ name, x, z, y }) => ({ name: name.replace(/^The /, 'the '), x, z, y: y ?? 3 })),
  ROOF,
];
/** Metres to its beam, and how far below and above it may be passed. Nobody has to land for it. */
const NEAR = { aside: 60, below: 6, above: 90 };
/** Another one is shown once it is this much closer. */
const CLOSER = 0.6;

/** A big bag of kopi in a beam of light, and a sign with the way there. */
export class Goals {
  readonly group = new Group();
  readonly sign: HTMLElement;
  private readonly arrow: HTMLElement;
  private readonly words = element('span', '');
  private readonly metres = element('span', '');
  private readonly bag = bigKopi();
  private readonly beam: Mesh<CylinderGeometry, MeshBasicMaterial>;
  private readonly left = new Set(GOALS);
  private next: Goal | undefined;
  private time = 0;
  private said = '';
  /** Where a mission goes. Until then no other bag counts. */
  private order: Goal | null = null;
  private readonly badge = element('b', 'swing-badge', { hidden: true });
  private readonly floorAt: (x: number, z: number) => number | null;
  private readonly say: (text: string) => void;
  /** Gives whether something else is said about it. */
  private readonly got: (goal: Goal) => boolean;

  constructor(floorAt: (x: number, z: number) => number | null, say: (text: string) => void, got: (goal: Goal) => boolean) {
    this.floorAt = floorAt;
    this.say = say;
    this.got = got;
    this.arrow = element('i', 'swing-arrow', {}, icon('up'));
    this.sign = element('p', 'swing-goal', { hidden: true }, this.arrow, this.words, this.metres, this.badge);
    this.beam = new Mesh(new CylinderGeometry(3, 3, 1, 24, 1, true), new MeshBasicMaterial({ color: '#ffc26b', transparent: true, opacity: 0.1, blending: AdditiveBlending, side: DoubleSide, depthWrite: false, fog: false }));
    this.group.add(this.bag, this.beam);
    this.group.traverse((o) => {
      o.frustumCulled = false;
      o.layers.set(MOVING);
      if (o instanceof Mesh && o.material instanceof MeshStandardMaterial) o.material.fog = false;
    });
    this.group.visible = false;
  }

  get found(): number {
    return GOALS.length - this.left.size;
  }

  get current(): Goal | undefined {
    return this.next;
  }

  /** Points there and nowhere else, or to any bag again. */
  send(to: Goal | null): void {
    this.order = to;
    this.next = to ?? undefined;
    this.show(!this.sign.hidden);
  }

  /** How a mission is going, next to the way there. */
  tell(text: string, low: boolean): void {
    if (this.badge.textContent !== text) this.badge.textContent = text;
    this.badge.hidden = text === '';
    this.badge.classList.toggle('swing-low', low);
  }

  private choose(p: Readonly<Vector3>, yaw: number): void {
    if (this.order) return;
    const fresh = !this.next;
    // Better one ahead than one to turn back for.
    const away = ({ x, z }: Goal): number => {
      const far = Math.hypot(x - p.x, z - p.z);
      return fresh ? far * 2.2 - 1.2 * ((x - p.x) * Math.sin(yaw) - (z - p.z) * Math.cos(yaw)) : far;
    };
    let least = this.next ? away(this.next) * CLOSER : Infinity;
    for (const goal of this.left) {
      if (away(goal) >= least) continue;
      least = away(goal);
      this.next = goal;
    }
  }

  show(on: boolean): void {
    this.group.visible = on && (this.left.size > 0 || this.order !== null);
    this.sign.hidden = !this.group.visible;
  }

  update(dt: number, p: Readonly<Vector3>, yaw: number): void {
    if (!this.group.visible) return;
    this.choose(p, yaw);
    const goal = this.next;
    if (!goal) return;
    this.time += dt;
    const away = Math.hypot(goal.x - p.x, goal.z - p.z);
    // Big enough to see from the other side of the bay, and not in the way close by.
    const size = Math.min(60, Math.max(14, away * 0.07));
    // Some wait on a hill. A deck is higher than the ground, a roof isn't ground at all.
    const floor = goal.roof ? goal.y : Math.max(goal.y, this.floorAt(goal.x, goal.z) ?? 0);
    const y = floor + 7 + Math.sin(this.time * 1.6) * 0.8;
    this.bag.position.set(goal.x, y + size * 0.36, goal.z);
    this.bag.rotation.y = this.time * 0.9;
    this.bag.scale.setScalar(size);
    this.beam.position.set(goal.x, floor + 200, goal.z);
    const wide = Math.max(0.5, away * 0.0022);
    this.beam.scale.set(wide, 400, wide);
    const turn = Math.atan2(goal.x - p.x, p.z - goal.z) - yaw;
    this.arrow.style.rotate = `${turn.toFixed(2)}rad`;
    if (goal.name !== this.said) {
      this.said = goal.name;
      this.words.textContent = `${goal.name[0]!.toUpperCase()}${goal.name.slice(1)}`;
    }
    const metres = away < 1000 ? `${Math.round(away / 10) * 10} m` : `${(away / 1000).toFixed(1)} km`;
    if (metres !== this.metres.textContent) this.metres.textContent = metres;
    if (away > NEAR.aside || p.y < floor - NEAR.below || p.y > floor + NEAR.above) return;
    const ordered = goal === this.order;
    if (!ordered) this.left.delete(goal);
    this.next = undefined;
    if (this.got(goal)) return this.show(true);
    this.choose(p, yaw);
    const next = this.current;
    this.say(next ? `Got it! That is ${this.found} kopi. Next: ${next.name}${next === ROOF ? '. Swing over and climb up' : ''}.` : 'Every kopi in town. Shiok!');
    this.show(true);
  }
}
