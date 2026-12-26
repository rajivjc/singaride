import {
  CanvasTexture, Matrix4, MeshStandardMaterial, RepeatWrapping, type BufferGeometry, type Scene,
} from 'three';
import type { AppModule } from '../../core/module.ts';
import { Crowd } from '../../props/crowd.ts';
import { createPropMaterial, createPropShadowMaterial } from '../../props/material.ts';
import { NO_FAR_SHADOW } from '../../world/build.ts';
import { tileId, tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import { KINDS, carLight, walkLight, type Kind, type KindName, type SignalRow, type StreetData, type TextRow } from './catalogue.ts';
import { streetClock } from './clock.ts';
import { FACES, HEADS, MODELS, VARIANTS } from './models.ts';
import { paintPictures } from './pictures.ts';
import { WordSheet, blankPlates } from './words.ts';

const LAYER = 'street';
/** List what is near again after this many metres. */
const RESORT = 8;
const FACE_REACH = 130;
const TEXT_REACH = 150;
const SIGNAL_NEAR = 45;
const SIGNAL_REACH = 260;

interface Copy { x: number; z: number; matrix: Matrix4; near: BufferGeometry; far: BufferGeometry; nearTo: number; reach: number }
interface TileObjects { copies: Copy[]; signals: { row: SignalRow; x: number; z: number; matrix: Matrix4 }[]; texts: { row: TextRow; x: number; z: number; matrix: Matrix4 }[] }

const turned = (x: number, y: number, z: number, yaw: number): Matrix4 => new Matrix4().makeRotationY(yaw).setPosition(x, y, z);

function readTile(tile: Tile): TileObjects {
  const o = tileOrigin(tile.tx, tile.ty);
  const out: TileObjects = { copies: [], signals: [], texts: [] };
  for (const { model, transform: t } of tile.instances ?? []) {
    const kind: Kind | undefined = KINDS[model as KindName];
    if (!kind) continue;
    const [plain, far] = MODELS[model as KindName];
    const variants = VARIANTS[model as KindName] ?? [plain];
    for (let i = 0; i < t.length; i += 5) {
      const [x, z] = [t[i]! + o.x, t[i + 2]! + o.z];
      // The same pole always gets the same number and stickers.
      const near = variants[Math.abs(Math.round(x * 7 + z * 13)) % variants.length]!;
      out.copies.push({ x, z, matrix: turned(x, t[i + 1]!, z, t[i + 3]!), near, far, nearTo: kind.near, reach: kind.reach });
    }
  }
  const data = (tile.data ?? {}) as StreetData;
  for (const [lx, y, lz, yaw, name] of data.faces ?? []) {
    const face = FACES[name];
    if (!face) continue;
    const [x, z] = [lx + o.x, lz + o.z];
    out.copies.push({ x, z, matrix: turned(x, y, z, yaw), near: face, far: face, nearTo: 0, reach: FACE_REACH });
  }
  for (const row of data.signals ?? []) {
    const [x, z] = [row[0] + o.x, row[2] + o.z];
    out.signals.push({ row, x, z, matrix: turned(x, row[1], z, row[3]) });
  }
  for (const row of data.texts ?? []) {
    const [x, z] = [row[0] + o.x, row[2] + o.z];
    out.texts.push({ row, x, z, matrix: turned(x, row[1], z, row[3]) });
  }
  return out;
}

class Street {
  private tiles = new Map<string, TileObjects>();
  private sortedAt: { x: number; z: number } | null = null;
  private signalsAt = -1;
  private readonly sheet = new WordSheet();
  private readonly plates = blankPlates();
  private readonly things: Crowd;
  private readonly signals: Crowd;
  private readonly texts: Crowd;

  constructor(scene: Scene) {
    const material = createPropMaterial(paintPictures());
    const shadow = createPropShadowMaterial();
    this.things = new Crowd('street-things', [...Object.values(MODELS).flat(), ...Object.values(VARIANTS).flat(), ...Object.values(FACES)], material, shadow, 6000);
    this.things.mesh.layers.set(NO_FAR_SHADOW);
    this.signals = new Crowd('street-signals', [HEADS.near, HEADS.far, HEADS.walk].flatMap((h) => Object.values(h)), material, null, 600);
    this.texts = new Crowd('street-texts', this.plates, createPropMaterial(this.sheet.texture), null, 600);
    scene.add(this.things.mesh, this.signals.mesh, this.texts.mesh);
  }

  add(id: string, tile: Tile): void {
    this.tiles.set(id, readTile(tile));
    this.sortedAt = null;
  }

  remove(id: string): void {
    if (this.tiles.delete(id)) this.sortedAt = null;
  }

  update(x: number, z: number): void {
    if (!this.sortedAt || Math.hypot(x - this.sortedAt.x, z - this.sortedAt.z) > RESORT) {
      this.sortedAt = { x, z };
      this.signalsAt = -1;
      this.listThings(x, z);
      this.listTexts(x, z);
    }
    // Four times a second is often enough for lights, and lets the green man flash.
    const tick = Math.floor(streetClock.now * 4);
    if (tick === this.signalsAt) return;
    this.signalsAt = tick;
    this.listSignals(x, z);
  }

  private listThings(x: number, z: number): void {
    const { things } = this;
    things.begin();
    for (const { copies } of this.tiles.values()) {
      for (const c of copies) {
        const d = Math.hypot(c.x - x, c.z - z);
        if (d < c.reach) things.add(d < c.nearTo ? c.near : c.far, c.matrix);
      }
    }
    things.end();
  }

  private listTexts(x: number, z: number): void {
    const { texts, sheet } = this;
    sheet.next();
    const near = [...this.tiles.values()].flatMap((t) => t.texts)
      .map((t) => ({ ...t, d: Math.hypot(t.x - x, t.z - z) }))
      .filter((t) => t.d < TEXT_REACH)
      .sort((a, b) => a.d - b.d);
    texts.begin();
    for (const { row, matrix } of near) {
      const place = sheet.write(row[4], row[5]);
      if (!place) continue;
      const plate = this.plates[place.slot]!;
      if (place.model) texts.replace(plate, place.model);
      texts.add(plate, matrix);
    }
    texts.end();
  }

  private listSignals(x: number, z: number): void {
    const { signals } = this;
    const { now } = streetClock;
    signals.begin();
    for (const t of this.tiles.values()) {
      for (const { row, matrix, x: sx, z: sz } of t.signals) {
        const d = Math.hypot(sx - x, sz - z);
        if (d > SIGNAL_REACH) continue;
        const [, , , , kind, start, street] = row;
        if (kind === 'walk') {
          if (d > 120) continue;
          const light = walkLight(start, street, now);
          const flash = light === 'hurry' && Math.floor(now * 2) % 2 === 1;
          signals.add(HEADS.walk[light === 'wait' ? 'wait' : flash ? 'off' : 'walk'], matrix);
        } else {
          signals.add(HEADS[d < SIGNAL_NEAR ? 'near' : 'far'][carLight(start, street, now)], matrix);
        }
      }
    }
    signals.end();
  }
}

/**
 * Upright bars, 12.5 cm apart. Bars thinner than a pixel can't be drawn one by
 * one without speckles, so they blend into an even, half-clear grey. The top
 * rail and the posts are solid shapes of their own.
 */
function railingMaterial(name: string, color: string): MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(24, 0, 14, 64);
  c.fillRect(0, 58, 64, 6);
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(8, 1 / 0.86);
  map.anisotropy = 8;
  // The hard edge at `alphaTest` is only for the shadow.
  const material = new MeshStandardMaterial({
    name, color, map, alphaTest: 0.3, transparent: true, depthWrite: false, roughness: 0.5, metalness: 0.3,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', 'diffuseColor.a *= texture2D(map, vMapUv).a;')
      .replace('#include <alphatest_fragment>', 'if (diffuseColor.a < 0.01) discard;');
  };
  return material;
}

let street: Street | null = null;

/** Lamp posts, signals, signs, bus stops, railings and other still things on the street. */
export default {
  id: LAYER,
  order: 20,
  layers: [{ name: LAYER, radius: 520 }],
  init({ scene, materials, models, events }) {
    materials.register('street-metal', new MeshStandardMaterial({ name: 'street-metal', vertexColors: true, roughness: 0.5, metalness: 0.3 }));
    materials.register('street-railing', railingMaterial('street-railing', '#7f8a86'));
    materials.register('street-railing-green', railingMaterial('street-railing-green', '#2f7a55'));
    // This module draws them itself, so the app gets empty models.
    for (const kind of Object.keys(KINDS)) models.register(kind, { parts: [] });
    const own = new Street(scene);
    street = own;
    events.on('tile-loaded', (tile) => {
      if (tile.layer === LAYER) own.add(tileId(tile.tx, tile.ty), tile);
    });
    events.on('tile-unloaded', ({ layer, tx, ty }) => {
      if (layer === LAYER) own.remove(tileId(tx, ty));
    });
  },
  update(dt, { rider }) {
    streetClock.now += dt;
    street?.update(rider.position.x, rider.position.z);
  },
} satisfies AppModule;
