import { Color, Euler, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, Vector3, type BufferGeometry, type Scene } from 'three';
import type { AppModule } from '../../core/module.ts';
import { MOVING } from '../../look/cast.ts';
import { Crowd } from '../../props/crowd.ts';
import { NO_FAR_SHADOW } from '../../world/build.ts';
import { tileId, tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import type { Person } from '../people/crowd.ts';
import { everyone } from '../people/index.ts';
import { streetClock } from '../street/clock.ts';
import { KINDS, type TrafficData } from './catalogue.ts';
import type { Detail } from './cars.ts';
import { createPatchMaterial, createVehicleMaterial, createVehicleShadowMaterial, pack } from './material.ts';
import { PAINTS, readModels, type ModelName, type Models } from './models.ts';
import { Network } from './network.ts';
import { paintPatch, paintVehiclePictures } from './pictures.ts';
import { Traffic, overlap, randoms, type Giant } from './sim.ts';
import { createSurroundings } from './surroundings.ts';
import type { Vehicle } from './vehicle.ts';
import { workshop } from '../../workshop/index.ts';

const LAYER = 'traffic';
/** Up to these distances each model is drawn. A vehicle further than the last is about 60 pixels long. */
const NEAR = 10;
const MID = 36;
const FAR = 80;
/** Parked vehicles further than this are left out. */
const PARKED_REACH = 280;
/** List parked vehicles again after this many metres. */
const RESORT = 6;
/**
 * Far shadow maps are not redrawn every frame, so a moving car's shadow would
 * stutter there. Only vehicles this near throw one; the others have a soft patch.
 */
const SHADOW_REACH = 10;
const MOST_PATCHES = 700;

interface Parked { x: number; z: number; name: ModelName; matrix: Matrix4; patch: Matrix4; r: number; g: number; b: number; state: number }

const detailAt = (d: number): Detail => (d < NEAR ? 'near' : d < MID ? 'mid' : d < FAR ? 'far' : 'tiny');
const colour = new Color();
const turn = new Quaternion();
const angles = new Euler(0, 0, 0, 'YXZ');
const at = new Vector3();
const size = new Vector3();
const POINT = { length: 0, width: 0 };
const ONE = new Vector3(1, 1, 1);

function stand(x: number, y: number, z: number, heading: number, pitch: number, roll: number, out: Matrix4): Matrix4 {
  return out.compose(at.set(x, y, z), turn.setFromEuler(angles.set(pitch, -heading, roll)), ONE);
}

/** The dark patch lies on the road, a little larger than the vehicle. */
function patchUnder(x: number, y: number, z: number, heading: number, pitch: number, name: ModelName, out: Matrix4): Matrix4 {
  const kind = KINDS[name === 'bike' ? 'motorbike' : name];
  return out.compose(at.set(x, y + 0.012, z), turn.setFromEuler(angles.set(pitch, -heading, 0)), size.set(kind.width * 1.25, 1, kind.length * 1.08));
}

function readParked(tile: Tile): Parked[] {
  const o = tileOrigin(tile.tx, tile.ty);
  return (((tile.data ?? {}) as TrafficData).parked ?? []).map(([lx, y, lz, heading, name, seed]) => {
    const random = randoms(seed + 1);
    const paints = PAINTS[name];
    let left = random() * paints.reduce((n, [, w]) => n + w, 0);
    colour.set((paints.find(([, w]) => (left -= w) < 0) ?? paints[0]!)[0]);
    const shade = 0.93 + random() * 0.14;
    const [x, z] = [lx + o.x, lz + o.z];
    return {
      x, z, name,
      matrix: stand(x, y, z, heading, 0, 0, new Matrix4()),
      patch: patchUnder(x, y, z, heading, 0, name, new Matrix4()),
      r: colour.r * shade, g: colour.g * shade, b: colour.b * shade,
      state: pack({
        rolled: random(), steer: random() < 0.2 ? random() * 1.2 - 0.6 : 0, brake: false, left: false, right: false,
        free: true, awake: name === 'taxi', picture: Math.floor(random() * 64),
      }),
    };
  });
}

/** What drawing a vehicle takes. */
export type Guest = Pick<Vehicle, 'kind' | 'x' | 'y' | 'z' | 'heading' | 'pitch' | 'length' | 'width' | 'height' | 'speed' | 'accel' | 'nod' | 'steer' | 'rolled' | 'signal' | 'free' | 'picture' | 'r' | 'g' | 'b' | 'away'>;

class Vehicles {
  readonly net = new Network();
  readonly traffic = new Traffic(this.net, Math.floor(Math.random() * 1e9));
  readonly surroundings = createSurroundings();
  private readonly material = createVehicleMaterial(paintVehiclePictures(), this.surroundings);
  private readonly scene: Scene;
  private models!: Models;
  private moving!: Crowd;
  private close!: Crowd;
  private still!: Crowd;
  private readonly patches: InstancedMesh;
  private parked = new Map<string, Parked[]>();
  private sortedAt: { x: number; z: number } | null = null;
  /** Drawn like the others, but driven by someone else. */
  guests: readonly Guest[] = [];
  /** The first patches belong to parked vehicles. */
  private stillPatches = 0;
  private relisted = false;
  private readonly matrix = new Matrix4();

  constructor(scene: Scene) {
    this.scene = scene;
    this.patches = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), createPatchMaterial(paintPatch()), MOST_PATCHES);
    this.patches.name = 'traffic-patches';
    this.patches.frustumCulled = false;
    this.patches.matrixAutoUpdate = false;
    this.patches.count = 0;
    scene.add(this.patches);
  }

  /** Nothing can be drawn before this. */
  furnish(models: Models): void {
    this.models = models;
    const all: BufferGeometry[] = Object.values(this.models).flatMap((m) => Object.values(m));
    const driven = Object.entries(this.models).filter(([name]) => name !== 'bike').flatMap(([, m]) => Object.values(m));
    const shadow = createVehicleShadowMaterial();
    this.moving = new Crowd('traffic-moving', driven, this.material, null, 160);
    this.close = new Crowd('traffic-close', driven.filter((g) => !Object.values(this.models).some((m) => m.far === g || m.tiny === g)), this.material, shadow, 40);
    this.still = new Crowd('traffic-parked', all, this.material, shadow, 600);
    this.close.mesh.layers.set(MOVING);
    this.still.mesh.layers.set(NO_FAR_SHADOW);
    this.scene.add(this.moving.mesh, this.close.mesh, this.still.mesh);
  }

  addParked(id: string, tile: Tile): void {
    this.parked.set(id, readParked(tile));
    this.sortedAt = null;
  }

  removeParked(id: string): void {
    if (this.parked.delete(id)) this.sortedAt = null;
  }

  draw(x: number, z: number, eye: Vector3): void {
    if (!this.sortedAt || Math.hypot(x - this.sortedAt.x, z - this.sortedAt.z) > RESORT) {
      this.sortedAt = { x, z };
      this.listParked(x, z);
    }
    this.material.blink.value = streetClock.now % 0.72 < 0.38 ? 1 : 0;
    const { moving, close, patches } = this;
    moving.begin();
    close.begin();
    let n = this.stillPatches;
    for (const v of this.guests.length ? [...this.traffic.vehicles, ...this.guests] : this.traffic.vehicles) {
      // Never look out from inside a vehicle.
      if (eye.y < v.y + v.height + 0.3 && eye.y > v.y && overlap({ x: eye.x, z: eye.z, heading: 0 }, POINT, v, 0.25)) continue;
      this.place(v);
      const crowd = v.away - v.length / 2 < SHADOW_REACH && !close.full ? close : moving;
      crowd.add(this.models[v.kind][crowd === close && v.away > MID ? 'mid' : detailAt(v.away)], this.matrix, v.r, v.g, v.b, pack({
        rolled: v.rolled, steer: v.steer, brake: v.accel < -0.6 || v.speed < 0.2, left: v.signal < 0, right: v.signal > 0, free: v.free, awake: true, picture: v.picture,
      }));
      if (n < MOST_PATCHES && v.away < 200) patches.setMatrixAt(n++, patchUnder(v.x, v.y, v.z, v.heading, v.pitch, v.kind, this.matrix));
    }
    moving.end();
    close.end();
    patches.count = n;
    patches.visible = n > 0;
    patches.instanceMatrix.clearUpdateRanges();
    // Those of parked vehicles only need sending when they are listed again.
    const from = this.relisted ? 0 : this.stillPatches;
    this.relisted = false;
    patches.instanceMatrix.addUpdateRange(from * 16, (n - from) * 16);
    patches.instanceMatrix.needsUpdate = true;
  }

  /** The body tips a little when it brakes, and a motorbike leans into a bend. */
  private place(v: Guest): void {
    const light = v.kind === 'motorbike';
    const lean = light ? Math.max(-0.5, Math.min(0.5, (v.steer * v.speed * v.speed) / 39)) : 0;
    stand(v.x, v.y, v.z, v.heading, v.pitch + (light ? 0 : v.nod * 0.0035), -lean, this.matrix);
  }

  private listParked(x: number, z: number): void {
    const { still, patches } = this;
    still.begin();
    let n = 0;
    for (const list of this.parked.values()) {
      for (const p of list) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d > PARKED_REACH || !still.add(this.models[p.name][detailAt(d)], p.matrix, p.r, p.g, p.b, p.state)) continue;
        if (d < 200 && n < MOST_PATCHES - 160) patches.setMatrixAt(n++, p.patch);
      }
    }
    this.stillPatches = n;
    this.relisted = true;
    still.end();
  }
}

let own: Vehicles | null = null;

/** Every vehicle on the move or waiting now, for sounds and such. Read only. Each stays the same object until it leaves. */
export function vehicles(): readonly Readonly<Vehicle>[] {
  return own?.traffic.vehicles ?? [];
}

/** Has the traffic draw vehicles that another module drives. None takes them away again. */
export function drawGuests(guests: readonly Guest[]): void {
  if (own) own.guests = guests;
}

/** Takes a vehicle off the road, for something that has to get past. */
export function takeAway(vehicle: Readonly<Vehicle>): void {
  own?.traffic.takeAway(own.traffic.vehicles.indexOf(vehicle as Vehicle));
}

/** Something huge walks down the road, and everybody makes way for it. Null once it has gone. Gives those already on its way. */
export function makeWay(giant: Giant | null): Readonly<Vehicle>[] {
  if (!own) return [];
  own.traffic.giant = giant;
  return giant ? own.traffic.vehicles.filter((v) => giant.shut(v.x, v.z)) : [];
}

const facing = new Vector3();
/** People on a crossing now, whom drivers stop for. */
let crossing: readonly Person[] = [];

/** Buses, taxis, cars, vans, lorries and motorbikes, moving and parked. */
export default {
  id: LAYER,
  order: 50,
  layers: [{ name: LAYER, radius: 520 }],
  async init({ scene, events, world }) {
    const made = new Vehicles(scene);
    own = made;
    made.traffic.walkers = () => crossing;
    events.on('tile-loaded', (tile) => {
      const id = tileId(tile.tx, tile.ty);
      if (tile.layer === 'street') made.net.addStreet(tile);
      if (tile.layer !== LAYER) return;
      made.net.addLanes(tile);
      made.addParked(id, tile);
    });
    events.on('tile-unloaded', ({ layer, tx, ty }) => {
      const id = tileId(tx, ty);
      if (layer === 'street') made.net.removeStreet(id);
      if (layer !== LAYER) return;
      made.net.removeLanes(id);
      made.removeParked(id);
    });
    world.addBlockerSource((x, z, radius) => made.traffic.blockers(x, z, radius));
    made.furnish(readModels(await workshop.get('vehicles')));
  },
  update(dt, { rider, camera, world }) {
    if (!own) return;
    crossing = everyone().filter((p) => p.path?.kind === 'crossing');
    camera.getWorldDirection(facing);
    own.traffic.update(dt, rider, streetClock.now, Math.atan2(facing.x, -facing.z));
    own.surroundings.update(world, rider.position.x, rider.position.y, rider.position.z, dt);
    own.draw(rider.position.x, rider.position.z, camera.position);
  },
} satisfies AppModule;
