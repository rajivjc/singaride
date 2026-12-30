import {
  BufferAttribute, BufferGeometry, type CatmullRomCurve3, Euler, Group, Matrix4, MeshLambertMaterial, Quaternion, Vector3,
  type Material, type PerspectiveCamera,
} from 'three';
import { Crowd } from '../../props/crowd.ts';
import { WATER } from './course.ts';
import type { Pen } from './pen.ts';
import { View } from '../../world/view.ts';

/** Metres from the camera within which a boat has its ropes, rails and faces. */
const CLOSE = 110;
/** Boats further off than this are left out. */
const REACH = 1500;
/** Paddles and foam patterns are too fine to see beyond this. */
const FINE = 220;

/** The moving part of a rowed boat, placed `turn` radians into its stroke. */
export interface Stroke {
  draw: Pen;
  /** Strokes a second. */
  rate: number;
  place(turn: number, out: Matrix4): Matrix4;
}

export interface Craft {
  full: Pen;
  plain: Pen;
  length: number;
  beam: number;
  /** How strongly it rocks, 1 for a boat of fourteen metres. */
  rock: number;
  stroke?: Stroke;
}

export interface Trip {
  craft: string;
  route: CatmullRomCurve3;
  /** Metres per second. 0 for a boat tied up where it starts. */
  speed: number;
  /** How far round the route it starts, from 0 to 1. */
  start: number;
  /** Metres to the right of the route. */
  aside?: number;
}

/** A boat tied up along a quay, from the river's tiles. */
export interface Tied {
  x: number;
  z: number;
  yaw: number;
}

/** A boat under way, for modules that go along with it, such as sound. */
export interface MovingBoat {
  readonly kind: string;
  /** World metres. */
  x: number;
  y: number;
  z: number;
  /** Which way the bow points, in radians clockwise from north. */
  heading: number;
  /** Metres per second. */
  readonly speed: number;
  /** Strokes paddled so far. The blades go in at each whole number. Stays 0 with an engine. */
  strokes: number;
}

type Row = [u: number, inner: number, outer: number, strength: number];

/** Strips on both sides of a boat 14 m long and 4 m wide, each strongest down its middle. */
function strips(groups: Row[][], shade: number): BufferGeometry {
  const position: number[] = [];
  const colour: number[] = [];
  const index: number[] = [];
  for (const rows of groups) for (const side of [-1, 1]) {
    const first = position.length / 3;
    for (const [u, a, b, k] of rows) {
      position.push(u, 0, side * a, u, 0, (side * (a + b)) / 2, u, 0, side * b);
      for (const s of [0, k, 0]) colour.push(shade, shade, shade, s);
    }
    for (let i = 0; i + 1 < rows.length; i++) for (const j of [0, 1]) {
      const p = first + i * 3 + j;
      if (side < 0) index.push(p, p + 1, p + 4, p, p + 4, p + 3);
      else index.push(p, p + 4, p + 1, p, p + 3, p + 4);
    }
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  out.setAttribute('normal', new BufferAttribute(new Float32Array(position.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  out.setAttribute('color', new BufferAttribute(new Float32Array(colour), 4));
  out.setIndex(index);
  return out;
}

/** Two arms from the bow and a churned strip behind, fading out at the edges. */
const wake = (): BufferGeometry => strips([
  [[6.6, 0.1, 0.7, 0], [4.5, 1.2, 2.2, 0.6], [0, 1.8, 3.2, 0.4], [-7, 2.6, 4.6, 0.22], [-20, 4.6, 7.4, 0.09], [-36, 7.4, 10.8, 0]],
  [[-6.6, -0.4, 1.5, 0], [-8, -0.6, 1.7, 0.6], [-12, -0.4, 2.0, 0.32], [-24, -0.2, 2.4, 0.13], [-44, 0, 3, 0]],
], 1);

/** The dark water close around a hull. */
const shade = (): BufferGeometry => strips([[[6.9, -0.4, 0.4, 0], [5, -1.4, 2, 0.5], [0, -2.2, 3.3, 0.6], [-6, -1.8, 2.9, 0.55], [-8, -1, 1.6, 0]]], 0);

interface Stock {
  craft: Craft;
  full: BufferGeometry;
  plain: BufferGeometry;
  stroke: BufferGeometry | null;
}

/** Boats going round their routes. All of them are one draw, and the water around them another. */
export class Fleet {
  readonly group = new Group();
  /** Every boat that isn't tied up, near or far. Each keeps its own object. */
  readonly moving: MovingBoat[];
  private stock = new Map<string, Stock>();
  private boats: { trip: Trip; stock: Stock; length: number; start: number; phase: number; moving: MovingBoat }[];
  private readonly hulls: Crowd;
  private readonly foam: Crowd;
  private readonly wake = wake();
  private readonly shade = shade();
  /** Wakes to add once every shade is in, because they lie on top. */
  private readonly wakes: Matrix4[] = [];
  private behind = 0;
  private time = 0;
  private view = new View();
  private tied = new Map<string, Tied[]>();
  private readonly berth: string;

  constructor(material: Material, crafts: Record<string, Craft>, trips: Trip[], berths: { craft: string; most: number }) {
    this.berth = berths.craft;
    // The water mirrors groups whose names begin like this.
    this.group.name = 'river/boats';
    for (const [name, craft] of Object.entries(crafts)) {
      if (name !== berths.craft && !trips.some((t) => t.craft === name)) continue;
      this.stock.set(name, {
        craft,
        full: craft.full.geometry(),
        plain: craft.plain.geometry(),
        stroke: craft.stroke?.draw.geometry() ?? null,
      });
    }
    const spray = new MeshLambertMaterial({ name: 'wake', vertexColors: true, transparent: true, depthWrite: false, color: '#c9d2cc' });
    const most = trips.length + berths.most;
    const shapes = [...this.stock.values()].flatMap(({ full, plain, stroke }) => (stroke ? [full, plain, stroke] : [full, plain]));
    // Every boat may have its paddles as well.
    this.hulls = new Crowd('boats', shapes, material, null, most + trips.length);
    this.foam = new Crowd('boat-foam', [this.shade, this.wake], spray, null, most + trips.length);
    this.foam.mesh.renderOrder = 1;
    for (const { mesh } of [this.hulls, this.foam]) {
      mesh.receiveShadow = false;
      this.group.add(mesh);
    }
    this.boats = trips.map((trip, i) => {
      trip.route.arcLengthDivisions = 1000;
      return { trip, stock: this.stock.get(trip.craft)!, length: trip.route.getLength(), start: trip.start, phase: i * 1.7, moving: { kind: trip.craft, x: 0, y: WATER, z: 0, heading: 0, speed: trip.speed, strokes: 0 } };
    });
    this.moving = this.boats.filter((b) => b.trip.speed).map((b) => b.moving);
  }

  tie(tile: string, boats: Tied[]): void {
    this.tied.set(tile, boats);
  }

  untie(tile: string): void {
    this.tied.delete(tile);
  }

  update(dt: number, camera: PerspectiveCamera): void {
    this.time += dt;
    this.hulls.begin();
    this.foam.begin();
    this.behind = 0;
    // Room for the longest wake.
    this.view.aim(camera, 45);
    for (const { trip, stock, length, phase, moving, start } of this.boats) {
      const along = (start + (trip.speed * this.time) / length) % 1;
      trip.route.getPointAt(along, here);
      trip.route.getTangentAt(along, ahead);
      const heading = Math.atan2(-ahead.z, ahead.x);
      here.x += Math.sin(heading) * (trip.aside ?? 0);
      here.z += Math.cos(heading) * (trip.aside ?? 0);
      moving.x = here.x;
      moving.z = here.z;
      moving.y = WATER + this.bob(phase, stock.craft.rock);
      moving.heading = Math.atan2(ahead.x, -ahead.z);
      if (stock.craft.stroke) moving.strokes = (this.time + phase) * stock.craft.stroke.rate;
      this.draw(camera.position, stock, heading, phase, trip.speed > 0, moving.strokes);
    }
    const berthed = this.stock.get(this.berth)!;
    for (const boats of this.tied.values()) {
      for (const { x, z, yaw } of boats) {
        here.set(x, 0, z);
        this.draw(camera.position, berthed, yaw, x + z, false, 0);
      }
    }
    for (let i = 0; i < this.behind; i++) this.foam.add(this.wake, this.wakes[i]!, 1, 1, 1, 1);
    this.hulls.end();
    this.foam.end();
  }

  /** Metres up and down on the water. */
  private bob(phase: number, rock: number): number {
    return Math.sin((this.time + phase) * 1.1) * 0.035 * rock;
  }

  /** Draws one boat at `here`, if it is in view. */
  private draw(eye: Vector3, { craft, full, plain, stroke }: Stock, heading: number, phase: number, underWay: boolean, strokes: number): void {
    const away = eye.distanceTo(here);
    if (away > REACH || !this.view.has(here.x, here.z)) return;
    const t = this.time + phase;
    const { rock } = craft;
    // Bow up a little when under way.
    facing.setFromEuler(turned.set(Math.sin(t * 0.9) * 0.014 * rock, heading, (Math.sin(t * 0.7 + 1) * 0.006 + (underWay ? 0.008 : 0)) * rock, 'YXZ'));
    placed.compose(here.setY(WATER + this.bob(phase, rock)), facing, ONE);
    this.hulls.add(away < CLOSE ? full : plain, placed);
    if (stroke && craft.stroke && away < FINE) this.hulls.add(stroke, part.multiplyMatrices(placed, craft.stroke.place(strokes * Math.PI * 2, moved)));
    // Further off, a little higher, or the water shows through.
    here.y = WATER + 0.03 + away * 0.0006;
    facing.setFromEuler(turned.set(0, heading, 0));
    size.set(craft.length / 14, 1, craft.beam / 4);
    this.foam.add(this.shade, placed.compose(here, facing, size), 1, 1, 1, 1);
    if (!underWay) return;
    here.y += 0.01;
    (this.wakes[this.behind++] ??= new Matrix4()).compose(here, facing, size);
  }
}

const [here, ahead, size] = [new Vector3(), new Vector3(), new Vector3()];
const [placed, moved, part] = [new Matrix4(), new Matrix4(), new Matrix4()];
const facing = new Quaternion();
const turned = new Euler();
const ONE = new Vector3(1, 1, 1);
