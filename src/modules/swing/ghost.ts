import { Group, Mesh, MeshStandardMaterial, Vector3, type PerspectiveCamera } from 'three';
import { element } from '../screens/element.ts';
import { Otter } from './otter.ts';
import type { SwingPhysics } from './physics.ts';
import { Ribbon } from './ribbon.ts';
import { RopeView } from './rope.ts';
import { cloth, type TowelLook } from './towels.ts';
import type { Trail } from './trail.ts';

/** Metres from the camera within which it fades away, so that it never hides the way or the player's own otter. */
const FADES = { from: 9, to: 18 };
/**
 * Nothing else in the city has this colour: red and orange get lost among roofs and lamps.
 * Its name and its dot on the line have it too (style.css).
 */
const COLOUR = '#9445ff';
const CAPE: TowelLook = {
  id: 'friend', name: 'Friend', stars: 0,
  paint: (c) => {
    cloth(c, COLOUR);
    c.fillStyle = '#ffffff';
    for (const y of [380, 440]) c.fillRect(0, y, 256, 26);
  },
};
/** Its string goes up here, ahead of it and to one side in turn. Where it really hung isn't written down. */
const HANGS = { up: 24, ahead: 10, aside: 7 };
/** Metres from which on it is drawn larger, so that it can still be told from afar, and how much at most. */
const LARGER = { from: 12, most: 5 };
/**
 * How many metres above the player it is drawn at most. The view goes down the street, so whoever is ahead
 * and high up couldn't be seen. Only how far it has come counts.
 */
const ABOVE = 1;
/** Pixels that its name stays clear of: the card above, the thumbs below, the sides. */
const EDGE = { top: 118, flat: 84, bottom: 0.38, side: 70 };

/** Pixels that its name is high. */
const NAME = 20;

/** A smooth way through four points. */
const between = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** Someone's way through a mission, flown again beside the player: a friend's from a link, or one's own best. */
export class Ghost {
  readonly group = new Group();
  /** Who it is, written right above its head. */
  readonly name = element('p', 'swing-ghost', { hidden: true });
  readonly position = new Vector3();
  /** Where it and its name are on the screen, in pixels, for whatever has to stay clear of them. Null while out of view. */
  screen: { x: number; top: number; bottom: number } | null = null;
  private readonly otter = new Otter();
  /** Around the otter, to draw it larger. */
  private readonly big = new Group();
  private readonly rope = new RopeView();
  private readonly ribbon = new Ribbon(COLOUR);
  /** What it is made of, and how much of that can be seen at all. They fade together. */
  private readonly looks = new Map<MeshStandardMaterial, number>();
  private trail: Trail | null = null;
  private side = 1;
  private who = '';
  private readonly before = new Vector3();
  private readonly on = new Vector3();
  private readonly now = {
    position: this.position, velocity: new Vector3(), wall: new Vector3(0, 0, 1), heading: 0, mode: 'air' as SwingPhysics['mode'], gliding: false, boost: 0,
    rope: null as { anchor: Vector3; pivot: Vector3; length: number; age: number } | null,
  };

  constructor() {
    this.otter.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.castShadow = o.receiveShadow = false;
      const look = o.material as MeshStandardMaterial;
      this.looks.set(look, look.transparent ? look.opacity : 1);
      // A little light of its own, so that it isn't lost against a dark tower or at night.
      if (look.map) look.emissiveMap = look.map;
      look.emissive.set(look.map ? '#ffffff' : '#7a4a2c');
      look.emissiveIntensity = look.map ? 0.5 : 0.28;
    });
    this.otter.wear(CAPE);
    const string = new MeshStandardMaterial({ color: COLOUR, emissive: COLOUR, emissiveIntensity: 0.35, roughness: 0.4 });
    this.looks.set(string, 1);
    // Else each would need another shader to fade away.
    for (const look of this.looks.keys()) look.transparent = true;
    // There is no telling what it was tied to, so no bow either.
    for (const o of this.rope.group.children) {
      if (!(o instanceof Mesh)) continue;
      o.material = string;
      o.castShadow = false;
    }
    this.name.setAttribute('aria-hidden', 'true');
    this.big.add(this.otter.group);
    this.group.add(this.big, this.rope.group, this.ribbon.mesh);
    this.group.visible = false;
  }

  get flies(): boolean {
    return this.trail !== null;
  }

  start(trail: Trail, name: string): void {
    this.trail = trail;
    this.who = name;
    this.now.rope = null;
    const [first] = trail;
    this.position.set(first!.x, first!.y, first!.z);
    this.otter.reset();
    this.ribbon.reset();
  }

  stop(): void {
    this.trail = null;
    this.screen = null;
    this.group.visible = false;
    this.name.hidden = true;
  }

  /** `time` is that of the mission, `player` where the real one is. */
  update(dt: number, time: number, player: Readonly<Vector3>, camera: PerspectiveCamera): void {
    const { trail, now, position: p, before } = this;
    if (!trail) return;
    camera.updateMatrixWorld();
    const t = Math.max(0, time);
    const i = Math.min(trail.length - 2, Math.floor(t));
    const part = t - i;
    // It has arrived. Whoever is still on the way sees where, but nobody waits there.
    if (part > 1.5) return this.stop();
    const at = (k: number): Trail[number] => trail[Math.min(trail.length - 1, Math.max(0, k))]!;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    before.copy(p);
    const u = Math.min(1, part);
    p.set(between(a.x, b.x, c.x, d.x, u), between(a.y, b.y, c.y, d.y, u), between(a.z, b.z, c.z, d.z, u));
    p.y = Math.min(p.y, player.y + ABOVE);
    if (dt > 0 && time > 0) now.velocity.subVectors(p, before).divideScalar(dt).clampLength(0, 60);
    else now.velocity.set(0, 0, 0);
    const doing = u < 0.5 ? b.doing : c.doing;
    now.gliding = doing === 'glide';
    now.mode = doing === 'glide' ? 'air' : doing;
    const { x, z } = now.velocity;
    const flat = Math.hypot(x, z);
    if (flat > 1.5) now.heading = Math.atan2(x, -z);
    else if (time <= 0) now.heading = Math.atan2(c.x - b.x, b.z - c.z);
    const forward = [Math.sin(now.heading), -Math.cos(now.heading)] as const;
    if (now.mode === 'wall') now.wall.set(-forward[0], 0, -forward[1]);
    if (now.mode !== 'rope') now.rope = null;
    else if (now.rope) now.rope.age += dt;
    else {
      this.side = -this.side;
      const anchor = new Vector3(p.x + forward[0] * HANGS.ahead - forward[1] * HANGS.aside * this.side, p.y + HANGS.up, p.z + forward[1] * HANGS.ahead + forward[0] * HANGS.aside * this.side);
      now.rope = { anchor, pivot: anchor, length: HANGS.up, age: 0 };
    }
    const { big, otter: { grip } } = this;
    big.scale.setScalar(1);
    big.position.set(0, 0, 0);
    big.updateMatrixWorld(true);
    this.otter.update(dt, now as unknown as SwingPhysics);
    const far = camera.position.distanceTo(p);
    const size = Math.min(LARGER.most, Math.max(1, far / LARGER.from));
    big.scale.setScalar(size);
    big.position.copy(p).multiplyScalar(1 - size);
    grip.sub(p).multiplyScalar(size).add(p);
    this.rope.update(dt, grip, now.rope?.anchor ?? null, now.rope?.age ?? 1, camera.position);
    this.rope.group.children[1]!.visible = false;

    const seen = Math.min(1, Math.max(0, (far - FADES.from) / (FADES.to - FADES.from)));
    for (const [look, most] of this.looks) look.opacity = most * seen;
    this.ribbon.update(dt, p, 0.24 * size, seen, camera.position);
    this.group.visible = seen > 0.02;
    const { on } = this;
    on.set(p.x, p.y + 0.95 * size, p.z).applyMatrix4(camera.matrixWorldInverse);
    const ahead = on.z < -camera.near;
    on.applyMatrix4(camera.projectionMatrix);
    // Behind the player nobody looks for it, and the line in the card shows it anyway.
    this.screen = null;
    this.name.hidden = !ahead || seen < 0.5;
    if (this.name.hidden) return;
    const [w, h] = [innerWidth, innerHeight];
    const top = h < 480 ? EDGE.flat : EDGE.top;
    const [sx, sy] = [(on.x * 0.5 + 0.5) * w, (0.5 - on.y * 0.5) * h];
    const left = Math.min(w - EDGE.side, Math.max(EDGE.side, sx));
    const down = Math.min(h * (1 - EDGE.bottom), Math.max(top, sy));
    // Out of view it says how far away it is.
    const out = Math.abs(left - sx) + Math.abs(down - sy) > 20;
    const words = out ? `${sy < down ? '↑ ' : sx < left ? '← ' : sx > left ? '→ ' : ''}${this.who} ${Math.max(5, Math.round(far / 5) * 5)} m` : this.who;
    // Its feet are about two metres below its name.
    if (!out) this.screen = { x: left, top: down - NAME, bottom: down + (2 * size * camera.projectionMatrix.elements[5]! * h) / (2 * far) };
    if (words !== this.name.textContent) this.name.textContent = words;
    this.name.style.transform = `translate(${left.toFixed(1)}px, ${down.toFixed(1)}px) translate(-50%, ${out ? 0 : -100}%)`;
  }
}
