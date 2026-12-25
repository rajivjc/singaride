import { Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import { CAST_LAYERS } from '../../look/cast.ts';
import { tileId, tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import { Merge, type Placed } from './merge.ts';
import { MODELS } from './models.ts';

/** Metres within which tables have legs, plates and glasses. */
const CLOSE = 38;
const REACH = 240;
/** Joining the detailed version starts this much sooner, to be done in time. */
const AHEAD = 30;
/** Detailed versions further off than this are given up. */
const FORGET = 130;
/** Metres along a cell. Everything in one is joined into one shape, or two: detailed and plain. */
const CELL = 64;
/** Corners to join in one frame. */
const CORNERS = 3000;
/** Look again at what is near once the rider has gone this far. */
const STEP = 6;
const UP = new Vector3(0, 1, 0);
const LEAN = new Vector3(1, 0, 0);

interface Copy {
  model: string;
  x: number;
  z: number;
  matrix: Matrix4;
}

/** One version of a cell: not asked for yet, being joined, or done. */
interface Version {
  work: Merge | null;
  mesh: Mesh | null;
}

interface Cell {
  /** The low corner on the map. */
  x: number;
  z: number;
  copies: Copy[];
  full: Version;
  plain: Version;
  away: number;
}

interface Shape {
  full: BufferGeometry;
  plain: BufferGeometry | null;
  /** Copies that only cast shadows, close by and further off. Shadows are seldom redrawn, so these aren't joined. */
  fullShadow: InstancedMesh | null;
  plainShadow: InstancedMesh | null;
}

/** Tables, parasols and plants along the quays. */
export class Furniture {
  readonly group = new Group();
  private readonly shapes = new Map<string, Shape>();
  private readonly tiles = new Map<string, Cell[]>();
  private at = { x: Infinity, z: Infinity };

  private readonly material: Material;

  constructor(material: Material) {
    this.material = material;
    this.group.name = 'river-furniture';
    const shadow = (geometry: BufferGeometry, room: number): InstancedMesh => {
      const mesh = new InstancedMesh(geometry, material, room);
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.layers.set(CAST_LAYERS.close);
      mesh.layers.enable(CAST_LAYERS.middle);
      mesh.layers.enable(CAST_LAYERS.far);
      this.group.add(mesh);
      return mesh;
    };
    for (const [name, model] of Object.entries(MODELS)) {
      const [full, plain] = [model.full().geometry(), model.plain?.().geometry() ?? null];
      this.shapes.set(name, {
        full,
        plain,
        fullShadow: plain ? shadow(full, 160) : null,
        plainShadow: plain && name.includes('parasol') ? shadow(plain, 700) : null,
      });
    }
  }

  add(tile: Tile): void {
    const o = tileOrigin(tile.tx, tile.ty);
    const cells = new Map<string, Cell>();
    for (const { model, transform: t } of tile.instances ?? []) {
      if (!this.shapes.has(model)) continue;
      for (let i = 0; i < t.length; i += 5) {
        const [x, z] = [t[i]! + o.x, t[i + 2]! + o.z];
        const scale = t[i + 4]!;
        const turned = new Quaternion().setFromAxisAngle(UP, t[i + 3]!);
        // Parasols lean a little, each its own way. The yaw is already different for each.
        if (model.includes('parasol')) turned.multiply(new Quaternion().setFromAxisAngle(LEAN, 0.015 + 0.055 * Math.abs(Math.sin(x * 5.1 + z * 3.7))));
        const [cx, cz] = [Math.floor(x / CELL) * CELL, Math.floor(z / CELL) * CELL];
        const key = `${cx} ${cz}`;
        let cell = cells.get(key);
        if (!cell) cells.set(key, (cell = { x: cx, z: cz, copies: [], full: { work: null, mesh: null }, plain: { work: null, mesh: null }, away: Infinity }));
        cell.copies.push({ model, x, z, matrix: new Matrix4().compose(new Vector3(x, t[i + 1]!, z), turned, new Vector3(scale, scale, scale)) });
      }
    }
    this.tiles.set(tileId(tile.tx, tile.ty), [...cells.values()]);
    this.at.x = Infinity;
  }

  remove(id: string): void {
    for (const { full, plain } of this.tiles.get(id) ?? []) for (const version of [full, plain]) this.forget(version);
    this.tiles.delete(id);
    this.at.x = Infinity;
  }

  update(x: number, z: number): void {
    if (Math.hypot(x - this.at.x, z - this.at.z) >= STEP) {
      this.at = { x, z };
      for (const cell of this.cells()) {
        cell.away = Math.hypot(Math.max(cell.x - x, 0, x - cell.x - CELL), Math.max(cell.z - z, 0, z - cell.z - CELL));
        if (cell.away > FORGET) this.forget(cell.full);
      }
      this.castShadows();
      this.choose();
    }
    this.join();
  }

  private *cells(): Iterable<Cell> {
    for (const cells of this.tiles.values()) yield* cells;
  }

  /** Does a little of the most urgent joining. */
  private join(): void {
    let first: { cell: Cell; version: Version; level: 'full' | 'plain'; wait: number } | null = null;
    for (const cell of this.cells()) {
      if (!cell.plain.mesh && cell.away < REACH && !(first && first.wait <= cell.away)) first = { cell, version: cell.plain, level: 'plain', wait: cell.away };
      // Something plain everywhere comes before something detailed further off than it matters.
      const wait = cell.away < CLOSE ? cell.away - CLOSE : cell.away + REACH;
      if (!cell.full.mesh && cell.away < CLOSE + AHEAD && !(first && first.wait <= wait)) first = { cell, version: cell.full, level: 'full', wait };
    }
    if (!first) return;
    const { cell, version, level } = first;
    version.work ??= new Merge(this.things(cell, level));
    const geometry = version.work.step(CORNERS);
    if (!geometry) return;
    const mesh = new Mesh(geometry, this.material);
    mesh.name = `river-furniture ${level}`;
    mesh.position.set(cell.x + CELL / 2, 0, cell.z + CELL / 2);
    mesh.receiveShadow = true;
    mesh.updateMatrixWorld();
    mesh.matrixAutoUpdate = false;
    version.work = null;
    version.mesh = mesh;
    this.group.add(mesh);
    this.choose();
  }

  private things(cell: Cell, level: 'full' | 'plain'): Placed[] {
    const back = new Matrix4().makeTranslation(-cell.x - CELL / 2, 0, -cell.z - CELL / 2);
    return cell.copies.flatMap(({ model, matrix }) => {
      const shape = this.shapes.get(model)![level];
      return shape ? [{ shape, matrix: back.clone().multiply(matrix) }] : [];
    });
  }

  /** Shows the right version of each cell, or the other one until that is ready. */
  private choose(): void {
    for (const { away, full, plain } of this.cells()) {
      const near = away < CLOSE && full.mesh !== null;
      if (full.mesh) full.mesh.visible = near;
      if (plain.mesh) plain.mesh.visible = !near && away < REACH;
    }
  }

  private forget(version: Version): void {
    version.mesh?.geometry.dispose();
    version.mesh?.removeFromParent();
    version.mesh = version.work = null;
  }

  private castShadows(): void {
    const meshes = [...this.shapes.values()].flatMap((s) => [s.fullShadow, s.plainShadow]).filter((mesh) => mesh !== null);
    for (const mesh of meshes) mesh.count = 0;
    for (const { copies } of this.cells()) {
      for (const { model, x, z, matrix } of copies) {
        const away = Math.hypot(x - this.at.x, z - this.at.z);
        const { fullShadow, plainShadow } = this.shapes.get(model)!;
        const mesh = away < CLOSE ? fullShadow : away < REACH ? plainShadow : null;
        if (mesh && mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, matrix);
      }
    }
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = mesh.visible;
    }
  }
}
