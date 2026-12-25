import { Color } from 'three';
import type { AppContext, AppModule } from '../../core/module.ts';
import { Halos, type Halo } from '../../look/halos.ts';
import { lamps, type Pool } from '../../look/lamps.ts';
import { tileId, tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import type { TiledWorld } from '../../world/world.ts';
import { helixLights } from '../flyer-helix/helix.ts';
import { FLYER } from '../flyer-helix/places.ts';
import { KINDS } from '../traffic/catalogue.ts';
import { vehicles } from '../traffic/index.ts';
import { beacons, floods, light } from './places.ts';
import skypark from './skypark.json' with { type: 'json' };
import tops from './tops.json' with { type: 'json' };

/** Newer white lamps on the main roads, older amber ones in the small streets. */
const MAIN = '#ffead0';
const SMALL = '#ffd7a4';
const PARK = '#ffdfb8';
const SHOP = '#ffe8cb';
const STATION = '#f6f3ea';
const FLOODLIGHT = '#eef3ff';

interface Lamp {
  /** Height of the lamp and how far it stands out in front of its pole. */
  height: number;
  out: number;
  both?: boolean;
  radius: number;
  pool: Color;
  halo: Color;
  size: number;
}
const LAMPS: Record<string, Lamp> = {
  'lamp-main': { height: 10, out: 2.2, radius: 11, pool: light(MAIN, 1.5), halo: light(MAIN, 3.4), size: 5 },
  'lamp-main-double': { height: 10, out: 2.2, both: true, radius: 11, pool: light(MAIN, 1.5), halo: light(MAIN, 3.4), size: 5 },
  'lamp-street': { height: 8, out: 1.7, radius: 8.5, pool: light(SMALL, 1.5), halo: light(SMALL, 3), size: 4 },
  'lamp-park': { height: 3.85, out: 0, radius: 5.5, pool: light(PARK, 1.2), halo: light(PARK, 2.4), size: 2.6 },
  'bus-shelter': { height: 2.7, out: 0.5, radius: 3.2, pool: light('#f4f6ff', 1.7), halo: light('#000000', 0), size: 0 },
};
LAMPS['bus-shelter-green'] = LAMPS['bus-shelter']!;

/** Along the bay: tall lamps, and low lights by the railing. */
const PROMENADE = {
  tall: { radius: 7, colour: light(PARK, 1.2), halo: light(PARK, 2.6), size: 3 },
  low: { radius: 2.4, colour: light(PARK, 0.7), halo: light(PARK, 1.2), size: 0.9 },
};
/** Metres above the sea. The promenade itself is about 3. */
const TALL = 5;

const SHOP_POOL = light(SHOP, 1.15);
/** White tubes under blocks of flats burn all night. */
const TUBE = light('#f2f0e4', 0.9);
const TABLE = light('#ffcf96', 0.7);
/** Low lamps by the paths. Their posts are too small to matter, but walking there in the dark would feel wrong. */
const WALK = light('#ffdcb4', 0.48);
const WALK_GAP = 14;
const WALKS = new Set(['footpath', 'plaza', 'cyclepath', 'path']);
const HEAD = light('#fff3dd', 3.2);
const TAIL = light('#ff1a10', 1.3);
const BRAKE = light('#ff1a10', 3);
const BEAM = light('#fff0d6', 1.0);
const TAIL_POOL = light('#ff2a18', 0.22);
const OWN_BEAM = light('#fff1d8', 2.4);
const SKYPARK = light('#ffe6c4', 0.8);
const WARNING = light('#ff2015', 1.6);

/** Vehicles further off than this have no lamps of their own. */
const VEHICLE_REACH = 420;
const BEAM_REACH = 200;

interface Found { pools: Pool[]; halos: Halo[] }

/** The lamps in a tile of street objects, shops or riverside tables. */
export function lampsIn(tile: Pick<Tile, 'layer' | 'tx' | 'ty' | 'instances' | 'data'>): Found | null {
  const o = tileOrigin(tile.tx, tile.ty);
  const pools: Pool[] = [];
  const halos: Halo[] = [];
  if (tile.layer === 'street') {
    for (const { model, transform: t } of tile.instances ?? []) {
      const lamp = LAMPS[model];
      if (!lamp) continue;
      for (let i = 0; i < t.length; i += 5) {
        const [x, y, z, yaw] = [t[i]! + o.x, t[i + 1]!, t[i + 2]! + o.z, t[i + 3]!];
        for (const way of lamp.both ? [1, -1] : [1]) {
          const at = { x: x - Math.sin(yaw) * lamp.out * way, z: z - Math.cos(yaw) * lamp.out * way };
          pools.push({ ...at, radius: lamp.radius, top: y + lamp.height, colour: lamp.pool });
          if (lamp.size) halos.push({ ...at, y: y + lamp.height - 0.05, size: lamp.size, colour: lamp.halo });
        }
      }
    }
  } else if (tile.layer === 'shopfronts') {
    const shops = (tile.data?.['shops'] ?? []) as [number, number, number][];
    for (const [x, y, z] of shops) pools.push({ x: x + o.x, z: z + o.z, radius: 3.4, top: y + 3.6, colour: SHOP_POOL });
  } else if (tile.layer === 'building-details') {
    // Tubes on the ceilings of void decks, as x, y and z.
    const glow = (tile.data?.['glow'] ?? []) as number[];
    for (let i = 0; i < glow.length; i += 3) pools.push({ x: glow[i]! + o.x, z: glow[i + 2]! + o.z, radius: 4.6, top: glow[i + 1]! + 0.3, colour: TUBE });
  } else if (tile.layer === 'promenade') {
    const list = (tile.data?.['lamps'] ?? []) as (number | number[])[];
    const at = list.flat();
    for (let i = 0; i + 2 < at.length; i += 3) {
      const [x, y, z] = [at[i]! + o.x, at[i + 1]!, at[i + 2]! + o.z];
      const { radius, colour, halo, size } = PROMENADE[y > TALL ? 'tall' : 'low'];
      pools.push({ x, z, radius, top: y + 0.3, colour });
      halos.push({ x, y, z, size, colour: halo });
    }
  } else if (tile.layer === 'transit') {
    // Under the roofs of station entrances and overhead bridges: x, y, z, radius and strength.
    for (const [x, y, z, radius, strength] of (tile.data?.['lamps'] ?? []) as [number, number, number, number, number][]) {
      pools.push({ x: x + o.x, z: z + o.z, radius, top: y + 0.3, colour: light(STATION, strength) });
    }
  } else if (tile.layer === 'sports') {
    // Floodlights: x, y, z, radius and strength of the light on the ground, and size of the glow. Either may be 0.
    for (const [x, y, z, radius, strength, size] of (tile.data?.['lamps'] ?? []) as [number, number, number, number, number, number][]) {
      if (radius) pools.push({ x: x + o.x, z: z + o.z, radius, top: y, colour: light(FLOODLIGHT, strength) });
      if (size) halos.push({ x: x + o.x, y, z: z + o.z, size, colour: light(FLOODLIGHT, 3.2) });
    }
  } else if (tile.layer === 'river-details') {
    // Lanterns and bulbs hang over the tables on the quays. Four numbers a seat, about four seats a table.
    const seats = (tile.data?.['seats'] ?? []) as number[];
    for (let i = 0; i < seats.length; i += 32) {
      pools.push({ x: seats[i]! + o.x, z: seats[i + 2]! + o.z, radius: 3.6, top: seats[i + 1]! + 3.4, colour: TABLE });
    }
  } else if (tile.layer === 'ground') {
    for (const { kind, level = 0, points: p } of (tile.data?.['lines'] ?? []) as { kind: string; level?: number; points: number[] }[]) {
      if (level < 0 || !WALKS.has(kind)) continue;
      let owed = WALK_GAP / 2;
      for (let i = 3; i < p.length; i += 3) {
        const [ax, ay, az, bx, bz] = [p[i - 3]!, p[i - 2]!, p[i - 1]!, p[i]!, p[i + 2]!];
        const long = Math.hypot(bx - ax, bz - az);
        for (; owed < long; owed += WALK_GAP) {
          const t = owed / long;
          pools.push({ x: ax + (bx - ax) * t + o.x, z: az + (bz - az) * t + o.z, radius: 5, top: ay + 3.5, colour: WALK });
        }
        owed -= long;
      }
    }
  } else return null;
  return pools.length ? { pools, halos } : null;
}

const tiles = new Map<string, Found>();
let listed = false;
let listedAt = { x: 0, z: 0 };
let still: Halos;
let moving: Halos;
const helix: Halo[] = [];
const hue = new Color();

/** Path lamps are many, and only those close by can be told apart. */
const near = (pool: Pool, x: number, z: number): boolean => Math.hypot(pool.x - x, pool.z - z) < 420;

function listStill(at: { x: number; z: number }, world: TiledWorld): void {
  // Until a tower is there, its lamp would hang in the sky.
  const stands = (x: number, z: number): boolean => world.streamer.status('buildings', x, z) !== 'loading';
  listed = true;
  listedAt = { x: at.x, z: at.z };
  lamps.still.begin();
  still.begin();
  for (const pool of floods) lamps.still.add(pool);
  for (const [x, y, z] of tops as [number, number, number][]) {
    if (stands(x, z)) still.add({ x, y: y + 1, z, size: 9, colour: WARNING });
  }
  for (const halo of beacons) still.add(halo);
  for (const halo of helix) still.add(halo);
  for (const [x, y, z] of skypark as [number, number, number][]) {
    if (stands(x, z)) still.add({ x, y, z, size: 4, colour: SKYPARK });
  }
  const { x, z } = listedAt;
  for (const { pools, halos } of tiles.values()) {
    for (const pool of pools) {
      if (pool.colour !== WALK || near(pool, x, z)) lamps.still.add(pool);
    }
    for (const halo of halos) still.add(halo);
  }
  lamps.still.end();
  still.end();
}

function listVehicles({ rider, camera }: AppContext): void {
  for (const v of vehicles()) {
    const away = Math.hypot(v.x - camera.position.x, v.z - camera.position.z);
    if (away > VEHICLE_REACH) continue;
    const [sin, cos] = [Math.sin(v.heading), Math.cos(v.heading)];
    const { length, width } = KINDS[v.kind];
    const single = v.kind === 'motorbike';
    const high = v.kind === 'bus' || v.kind === 'decker' ? 0.85 : 0.72;
    for (const side of single ? [0] : [-0.38, 0.38]) {
      const [rx, rz] = [cos * side * width, sin * side * width];
      const f = length / 2;
      moving.add({ x: v.x + sin * f + rx, y: v.y + high, z: v.z - cos * f + rz, size: 2.6, colour: HEAD, heading: v.heading });
      moving.add({ x: v.x - sin * f + rx, y: v.y + high + 0.15, z: v.z + cos * f + rz, size: 1.5, colour: v.accel < -0.6 || v.speed < 0.2 ? BRAKE : TAIL, heading: v.heading + Math.PI });
    }
    if (away > BEAM_REACH) continue;
    const front = length / 2 - 0.6;
    lamps.moving.add({ x: v.x + sin * front, z: v.z - cos * front, heading: v.heading, radius: 4.2, top: v.y + 1.4, colour: BEAM });
    lamps.moving.add({ x: v.x - sin * (length / 2 + 0.8), z: v.z + cos * (length / 2 + 0.8), radius: 1.6, top: v.y + 1.3, colour: TAIL_POOL });
  }
  const { position: p, heading } = rider;
  lamps.moving.add({ x: p.x + Math.sin(heading) * 0.9, z: p.z - Math.cos(heading) * 0.9, heading, radius: 3, top: p.y + 1.5, colour: OWN_BEAM });
}

/** Lamps round the Flyer's rim. The whole wheel drifts through blues, violets and pinks. */
function listFlyer(seconds: number): void {
  const n = FLYER.capsules * 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const wave = 0.5 + 0.5 * Math.sin(a * 2 - seconds * 0.35);
    hue.setHSL(0.62 + 0.24 * (0.5 + 0.5 * Math.sin(seconds * 0.045 + a * 0.5)), 1, 0.56).multiplyScalar(0.7 + 1.1 * wave);
    moving.add({
      x: FLYER.x + FLYER.ux * Math.cos(a) * FLYER.rim, y: FLYER.hub + Math.sin(a) * FLYER.rim, z: FLYER.z + FLYER.uz * Math.cos(a) * FLYER.rim,
      size: 6, colour: hue,
    });
  }
}

let seconds = 0;

/** Every lamp in the city after dark. By day it only remembers where they are. */
export default {
  id: 'night',
  // After the traffic, the bike and the cameras.
  order: 320,
  init(app) {
    still = new Halos('still', 6000);
    moving = new Halos('moving', 2400);
    app.scene.add(still.points, moving.points);
    helix.push(...helixLights().map(([x, y, z, share]) => ({ x, y, z, size: 1.5, colour: new Color().setHSL(0.74 + 0.12 * share, 0.85, 0.62).multiplyScalar(0.9) })));
    app.events.on('tile-loaded', (tile) => {
      if (tile.layer === 'buildings') listed = false;
      const found = lampsIn(tile);
      if (!found) return;
      tiles.set(`${tile.layer}/${tileId(tile.tx, tile.ty)}`, found);
      listed = false;
    });
    app.events.on('tile-unloaded', ({ layer, tx, ty }) => {
      if (layer === 'buildings') listed = false;
      if (tiles.delete(`${layer}/${tileId(tx, ty)}`)) listed = false;
    });
  },
  update(dt, app) {
    const evening = app.time.now !== 'morning';
    still.points.visible = moving.points.visible = evening;
    if (!evening) return;
    seconds = (seconds + dt) % 3600;
    const { position } = app.rider;
    if (!listed || Math.hypot(position.x - listedAt.x, position.z - listedAt.z) > 120) listStill(position, app.world as TiledWorld);
    lamps.moving.begin();
    moving.begin();
    listVehicles(app);
    listFlyer(seconds);
    moving.end();
    lamps.moving.end();
  },
} satisfies AppModule;
