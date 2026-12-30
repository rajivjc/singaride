import { Color, DataTexture, Euler, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { AppModule } from '../../core/module.ts';
import { Crowd } from '../../props/crowd.ts';
import { createPropMaterial } from '../../props/material.ts';
import { Loop, TRAIN, chairs, harbour, island, type Line } from './course.ts';
import { buildModels } from './models.ts';
import { ROUND, placeAt } from './trips.ts';

/** Beyond this the haze hides everything. */
const FAR = 1500;
/** Further than this from the middle of all the lines, there is nothing to work out. */
const MIDDLE = { x: -3650, z: 3050, reach: FAR + 1500 };

const colours = (list: string[]): Color[] => list.map((c) => new Color(c));
/** Real trains are each in one strong colour. */
const TRAINS = colours(['#d9b93a', '#6d4a94', '#c4322f', '#58a9c6']);
const HARBOUR = colours(['#8f9698', '#2b3134', '#8f9698', '#8e2f2c']);
const ISLAND = colours(['#c93a30', '#3f9fd0', '#d99a2b', '#3f8f52']);
const SEATS = colours(['#c8473a', '#2f7fa8', '#d9a52f', '#4d8a4a']);
const CHROME = new Color('#b4babc');

/** `y` is the height of the rope. `of` stays the same for a cabin. */
type Found = (of: string, x: number, y: number, z: number, heading: number, speed: number) => void;
/** A few round cabins of mirror metal go over the harbour among the others. */
const isShiny = (rope: number, i: number): boolean => rope === 0 && i % 8 === 3;

let rides: Rides | null = null;

class Rides {
  readonly crowd: Crowd;
  private readonly models = buildModels();
  private readonly ropes = [
    { loop: new Loop(harbour), paints: HARBOUR, model: this.models.cabin },
    { loop: new Loop(island), paints: ISLAND, model: this.models.cabin },
    { loop: new Loop(chairs), paints: SEATS, model: this.models.chair },
  ];
  private now = 0;
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly angles = new Euler(0, 0, 0, 'YXZ');
  private readonly at = new Vector3();
  private readonly one = new Vector3(1, 1, 1);

  constructor() {
    const white = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    white.needsUpdate = true;
    const room = this.ropes.reduce((n, r) => n + r.loop.count, TRAINS.length * 2);
    // Too high above the ground for shadows that would have to be drawn again in every frame.
    this.crowd = new Crowd('skyrides', Object.values(this.models), createPropMaterial(white), null, room);
  }

  update(dt: number, eye: Vector3): void {
    this.now += dt;
    const { crowd } = this;
    crowd.begin();
    if (Math.hypot(eye.x - MIDDLE.x, eye.z - MIDDLE.z) < MIDDLE.reach) {
      TRAINS.forEach((paint, i) => this.train(this.now + (ROUND * i) / TRAINS.length, paint, eye));
      const out: [number, number, number, number] = [0, 0, 0, 0];
      this.ropes.forEach(({ loop, paints, model }, r) => {
        const gap = loop.length / loop.count;
        for (let i = 0; i < loop.count; i++) {
          const [x, y, z, heading] = loop.place(i * gap + this.now * loop.way.speed, out);
          const shiny = isShiny(r, i);
          this.put(shiny ? this.models.shiny : model, shiny ? CHROME : paints[i % paints.length]!, x, y, z, heading, 0, eye);
        }
      });
    }
    crowd.end();
  }

  /** Calls back with the closed cabins near a spot on the map, as they will be `dt` seconds from now. */
  near(x: number, z: number, reach: number, dt: number, found: Found): void {
    if (Math.hypot(x - MIDDLE.x, z - MIDDLE.z) > MIDDLE.reach) return;
    const out: [number, number, number, number] = [0, 0, 0, 0];
    this.ropes.forEach(({ loop, model }, r) => {
      if (model !== this.models.cabin) return;
      const gap = loop.length / loop.count;
      for (let i = 0; i < loop.count; i++) {
        // The balls of mirror metal have no roof to stand on.
        if (isShiny(r, i)) continue;
        const [cx, y, cz, heading] = loop.place(i * gap + (this.now + dt) * loop.way.speed, out);
        if (Math.hypot(cx - x, cz - z) < reach) found(`${r}/${i}`, cx, y, cz, heading, loop.way.speed);
      }
    });
  }

  private readonly nose: [number, number, number] = [0, 0, 0];
  private readonly tail: [number, number, number] = [0, 0, 0];

  /** Two cars, each lying along its own piece of the beam. */
  private train(time: number, paint: Color, eye: Vector3): void {
    const p = placeAt(time);
    const { line, s, over, next, t } = { ...p };
    for (const [from, to, near] of [[-TRAIN / 2, 0, false], [0, TRAIN / 2, true]] as const) {
      const spot = (l: Line, d: number, out: [number, number, number]): void => void l.spot(d, out);
      spot(line, s + from, this.tail);
      spot(line, s + to, this.nose);
      let [ax, ay, az] = this.tail;
      let [bx, by, bz] = this.nose;
      if (over) {
        // The lines run opposite ways, so the front of one is the back of the other.
        spot(next, t - from, this.tail);
        spot(next, t - to, this.nose);
        [ax, ay, az] = [ax, ay, az].map((v, i) => v + (this.tail[i]! - v) * over) as [number, number, number];
        [bx, by, bz] = [bx, by, bz].map((v, i) => v + (this.nose[i]! - v) * over) as [number, number, number];
      }
      const heading = Math.atan2(bx - ax, az - bz) + (near ? 0 : Math.PI);
      const pitch = Math.atan2(by - ay, Math.hypot(bx - ax, bz - az)) * (near ? 1 : -1);
      this.put(this.models.car, paint, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, heading, pitch, eye);
    }
  }

  private put(model: BufferGeometry, paint: Color, x: number, y: number, z: number, heading: number, pitch: number, eye: Vector3): void {
    if (Math.hypot(x - eye.x, z - eye.z) > FAR) return;
    this.matrix.compose(this.at.set(x, y, z), this.turn.setFromEuler(this.angles.set(pitch, -heading, 0)), this.one);
    this.crowd.add(model, this.matrix, paint.r, paint.g, paint.b);
  }
}

/** The closed cabins of the cable cars near a spot, for whoever wants to ride on top. */
export const cabins = (x: number, z: number, reach: number, dt: number, found: Found): void => rides?.near(x, z, reach, dt, found);

/** The monorail to Sentosa, two lines of cable cars and the chairlift. Their tracks, towers and ropes are in the buildings' tiles. */
export default {
  id: 'skyrides',
  // After the opening flight has moved the camera.
  order: 260,
  init({ scene }) {
    rides = new Rides();
    scene.add(rides.crowd.mesh);
  },
  update(dt, { camera }) {
    rides?.update(dt, camera.position);
  },
} satisfies AppModule;
