import { AdditiveBlending, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three';
import { MOVING } from '../../look/cast.ts';
import { PLACES } from '../screens/places.ts';
import { bigKopi } from './otter.ts';
import { ROOF } from './runs.ts';

export interface Goal { name: string; x: number; z: number; /** The height of its floor, until the ground there has loaded. */ y: number; roof?: true; /** Shows itself, and whoever sends one there says when it is found or caught. It may move. */ own?: true; /** The pin stands right on it, not somewhere above. */ exact?: true; /** Good places to land on it, as x, y and z. */ spots?: readonly number[] }

/** Kopi that waits all over town, and on one roof. */
export const GOALS: readonly Goal[] = [
  ...PLACES.filter(({ name }) => name !== 'Marina Bay Sands').map(({ name, x, z, y }) => ({ name: name.replace(/^The /, 'the '), x, z, y: y ?? 3 })),
  ROOF,
];
/** Metres to its beam, and how far below and above it may be passed. Nobody has to land for it. */
const NEAR = { aside: 60, below: 6, above: 90 };
/** Another one is shown once it is this much closer. */
const CLOSER = 0.6;

/** A big bag of kopi in a beam of light, and the way there. */
export class Goals {
  readonly group = new Group();
  /** Metres to it, and how far round from the way ahead it is, clockwise. */
  away = 0;
  turn = 0;
  /** Just above the bag. */
  readonly top = new Vector3();
  private readonly bag = bigKopi();
  private readonly beam: Mesh<CylinderGeometry, MeshBasicMaterial>;
  private readonly left = new Set(GOALS);
  private next: Goal | undefined;
  private time = 0;
  /** Where a mission goes. Until then no other bag counts. */
  private order: Goal | null = null;
  private readonly floorAt: (x: number, z: number) => number | null;
  private readonly say: (text: string) => void;
  /** Gives whether something else is said about it. */
  private readonly got: (goal: Goal) => boolean;

  constructor(floorAt: (x: number, z: number) => number | null, say: (text: string) => void, got: (goal: Goal) => boolean) {
    this.floorAt = floorAt;
    this.say = say;
    this.got = got;
    this.beam = new Mesh(new CylinderGeometry(3, 3, 1, 24, 1, true), new MeshBasicMaterial({ color: '#ffc26b', transparent: true, opacity: 0.1, blending: AdditiveBlending, side: DoubleSide, depthWrite: false, fog: false }));
    this.group.add(this.bag, this.beam);
    this.group.traverse((o) => {
      o.frustumCulled = false;
      o.layers.set(MOVING);
      if (o instanceof Mesh && o.material instanceof MeshStandardMaterial) o.material.fog = false;
    });
    this.group.visible = false;
  }

  get shown(): boolean {
    return this.group.visible;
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
    this.show(this.shown);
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
  }

  update(dt: number, p: Readonly<Vector3>, yaw: number): void {
    if (!this.group.visible) return;
    this.choose(p, yaw);
    const goal = this.next;
    if (!goal) return;
    this.time += dt;
    const away = this.away = Math.hypot(goal.x - p.x, goal.z - p.z);
    // Big enough to see from the other side of the bay, and not in the way close by.
    const size = Math.min(60, Math.max(14, away * 0.07));
    // Some wait on a hill. A deck is higher than the ground, a roof isn't ground at all.
    const floor = goal.roof ? goal.y : Math.max(goal.y, this.floorAt(goal.x, goal.z) ?? 0);
    this.bag.visible = this.beam.visible = !goal.own;
    if (goal.own) {
      // Above it or below it isn't there yet.
      this.away = Math.hypot(away, goal.y - p.y);
      this.top.set(goal.x, goal.y + (goal.exact ? 2 : Math.min(9, Math.max(1.8, away * 0.16)) + away * 0.03), goal.z);
      this.turn = Math.atan2(goal.x - p.x, p.z - goal.z) - yaw;
      return;
    }
    const y = floor + 7 + Math.sin(this.time * 1.6) * 0.8;
    this.bag.position.set(goal.x, y + size * 0.36, goal.z);
    this.bag.rotation.y = this.time * 0.9;
    this.bag.scale.setScalar(size);
    this.top.set(goal.x, y + size * 0.75, goal.z);
    this.beam.position.set(goal.x, floor + 200, goal.z);
    const wide = Math.max(0.5, away * 0.0022);
    this.beam.scale.set(wide, 400, wide);
    this.turn = Math.atan2(goal.x - p.x, p.z - goal.z) - yaw;
    if (away > NEAR.aside || p.y < floor - NEAR.below || p.y > floor + NEAR.above) return;
    const ordered = goal === this.order;
    if (!ordered) this.left.delete(goal);
    this.next = undefined;
    if (this.got(goal)) return this.show(true);
    this.choose(p, yaw);
    const next = this.current;
    this.say(next ? next === ROOF ? 'Got it! Now up to a roof.' : `Got it! ${this.found} kopi.` : 'Every kopi in town. Shiok!');
    this.show(true);
  }
}
