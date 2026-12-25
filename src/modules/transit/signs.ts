import { BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { tileId, tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import { lineColour } from './lines.ts';

/** One row of `data.signs` in a `transit-details` tile, as tools/transit/scene.ts writes it. */
export interface SignRow { at: [number, number, number]; yaw: number; width: number; height: number; name: string; codes: string[]; exit: string }

const TALL = 128;
/** Empty rows between two signs in the picture, so that they don't run into each other from far away. */
const GAP = 16;
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

const wide = ({ width, height }: SignRow): number => Math.round((TALL * width) / height);

/** Where each sign stands in the tile's one picture, and the corners of all of them. Equal signs share a place. */
export function layOut(rows: readonly SignRow[]): { places: Map<string, { row: SignRow; top: number }>; width: number; height: number; position: number[]; normal: number[]; uv: number[]; index: number[] } {
  const places = new Map<string, { row: SignRow; top: number }>();
  const key = (r: SignRow): string => JSON.stringify([r.name, r.exit, r.width, r.height]);
  for (const row of rows) if (!places.has(key(row))) places.set(key(row), { row, top: places.size * (TALL + GAP) });
  const width = Math.max(...rows.map(wide));
  const height = places.size * (TALL + GAP);
  const [position, normal, uv, index]: number[][] = [[], [], [], []];
  for (const row of rows) {
    const { top } = places.get(key(row))!;
    const [cos, sin] = [Math.cos(row.yaw), Math.sin(row.yaw)];
    const first = position!.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      const across = (u - 0.5) * (row.width - 0.06);
      position!.push(row.at[0] + across * cos, row.at[1] + (v - 0.5) * row.height, row.at[2] - across * sin);
      normal!.push(sin, 0, cos);
      uv!.push((u * wide(row)) / width, 1 - (top + (1 - v) * TALL) / height);
    }
    index!.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return { places, width, height, position: position!, normal: normal!, uv: uv!, index: index! };
}

/** Line numbers on their colours, the station's name, and the letter of the exit on yellow. */
function paint(c: CanvasRenderingContext2D, row: SignRow): void {
  const { name, codes, exit } = row;
  const full = wide(row);
  c.fillStyle = '#143d33';
  c.fillRect(0, -GAP / 2, c.canvas.width, TALL + GAP);
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  let x = 26;
  c.font = `700 40px ${FONT}`;
  for (const code of codes) {
    const badge = 96;
    c.fillStyle = lineColour(code);
    c.beginPath();
    c.roundRect(x, 34, badge, 60, 12);
    c.fill();
    c.strokeStyle = '#f2f0e8';
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = '#fff';
    c.fillText(code, x + badge / 2, 66, badge - 10);
    x += badge + 8;
  }
  let end = full - 24;
  if (exit) {
    c.fillStyle = '#e8b51c';
    c.fillRect(end - 88, 20, 88, 88);
    c.fillStyle = '#16181a';
    c.font = `700 70px ${FONT}`;
    c.fillText(exit, end - 44, 68, 76);
    end -= 112;
  }
  c.textAlign = 'left';
  c.fillStyle = '#f4f2ea';
  c.font = `700 66px ${FONT}`;
  c.fillText(name, x + 16, 68, end - x - 24);
}

/** The words on station signs. All signs of a tile are one mesh with one picture, so they cost one draw. */
export class Signs {
  readonly group = new Group();
  private readonly tiles = new Map<string, Mesh<BufferGeometry, MeshStandardMaterial>>();

  constructor() {
    this.group.name = 'transit';
  }

  add(tile: Tile): void {
    const rows = (tile.data?.signs ?? []) as SignRow[];
    if (!rows.length) return;
    const { places, width, height, position, normal, uv, index } = layOut(rows);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext('2d')!;
    for (const { row, top } of places.values()) {
      c.setTransform(1, 0, 0, 1, 0, top);
      paint(c, row);
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geometry.setIndex(index);
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ name: 'transit-sign', map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.35 }));
    const o = tileOrigin(tile.tx, tile.ty);
    mesh.position.set(o.x, 0, o.z);
    mesh.receiveShadow = true;
    mesh.updateMatrixWorld(true);
    this.group.add(mesh);
    this.tiles.set(tileId(tile.tx, tile.ty), mesh);
  }

  remove(id: string): void {
    const mesh = this.tiles.get(id);
    if (!mesh) return;
    this.tiles.delete(id);
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.material.map?.dispose();
    mesh.material.dispose();
  }
}
