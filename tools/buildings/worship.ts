/** Places of worship, from their outline and name. Shared by the whole island. */
import type { Block } from './city.ts';
import { solid, type Site } from './generic.ts';
import type { Mesh, Paint } from './mesh.ts';
import { boundingBox, circle, rectangle, type P } from './shape.ts';

const WHITE: Paint = { facade: 'plain', colour: '#f3eee0' };

/** An onion-shaped dome sitting at height y. */
export function onion(mesh: Mesh, x: number, z: number, y: number, radius: number, paint: Paint, sides = 16): void {
  const profile: P[] = [
    [0.86, 0], [0.98, 0.2], [1.03, 0.45], [0.98, 0.72], [0.8, 1.02], [0.52, 1.3], [0.24, 1.52], [0.07, 1.72], [0.03, 2.05], [0, 2.1],
  ].map(([r, h]) => [r! * radius, y + h! * radius]);
  mesh.turned(x, z, profile, sides, paint);
}

export function minaret(mesh: Mesh, x: number, z: number, y: number, height: number, radius: number, paint: Paint, dome: Paint): void {
  mesh.walls(circle(x, z, radius, 8), y, y + height * 0.72, paint);
  mesh.prism(circle(x, z, radius * 1.45, 8), y + height * 0.72, y + height * 0.76, WHITE, WHITE, true);
  mesh.prism(circle(x, z, radius * 0.75, 8), y + height * 0.76, y + height * 0.88, paint, WHITE);
  onion(mesh, x, z, y + height * 0.88, radius * 0.8, dome, 10);
}

const local = (block: Block, site: Site) => {
  const box = boundingBox(block.ring);
  return { ...box, cx: box.cx + site.dx, cz: box.cz + site.dz };
};

export function mosque(block: Block, site: Site): void {
  const height = Math.min(block.top - block.ground, 13);
  const b: Block = { ...block, top: block.ground + height, look: { ...block.look, roof: 'flat' } };
  solid(b, site);
  if (block.area < 90 || block.area < 0.5 * Math.max(...site.city.blocks(...ids(block)).filter((o) => o.owner === block.owner).map((o) => o.area))) return;
  const box = local(block, site);
  const radius = Math.min(6, box.across * 0.4);
  const gold: Paint = { facade: 'plain', colour: '#c9a23c' };
  const { mesh } = site;
  mesh.prism(circle(box.cx, box.cz, radius * 0.9, 12), b.top - 1, b.top + radius * 0.5, WHITE);
  onion(mesh, box.cx, box.cz, b.top + radius * 0.5, radius, { facade: 'plain', colour: block.look.seed % 2 ? '#4f8a72' : gold.colour });
  const corner = rectangle(box.cx, box.cz, box.ux, box.uz, box.along * 0.8, box.across * 0.8)[0]!;
  minaret(mesh, corner[0], corner[1], block.ground, height + 12, 1.3, WHITE, gold);
}

const ids = (block: Block): [number, number] => block.tile.split('_').map(Number) as [number, number];

export function church(block: Block, site: Site): void {
  const height = Math.min(block.top - block.ground, 17);
  solid({ ...block, top: block.ground + height }, site);
  if (block.area < 300 || block.feature.id !== block.owner.id) return;
  const box = local(block, site);
  const { mesh } = site;
  const stone: Paint = { facade: 'church', colour: block.look.colour };
  const x = box.cx - box.ux * box.along * 0.86;
  const z = box.cz - box.uz * box.along * 0.86;
  const top = block.ground + height + 7;
  mesh.box(x, z, box.ux, box.uz, 5, 5, block.ground, top, stone, WHITE);
  mesh.pyramid(rectangle(x, z, box.ux, box.uz, 2.7, 2.7), top, [x, top + 9, z], { facade: 'metal', colour: '#7d8a8c' });
  mesh.box(x, z, box.ux, box.uz, 0.18, 0.18, top + 8.6, top + 11, WHITE);
  mesh.box(x, z, box.ux, box.uz, 1.1, 0.18, top + 9.9, top + 10.1, WHITE, WHITE, true);
}

/** Red pillars and roof ridges that sweep up at the ends. */
export function chineseTemple(block: Block, site: Site): void {
  const height = Math.max(5, Math.min(block.top - block.ground, 9));
  const eaves = block.ground + height * 0.62;
  solid({ ...block, top: eaves, look: { ...block.look, roof: 'flat', wall: 'shopfront', street: null } }, site);
  if (block.area < 40) return;
  const box = local(block, site);
  const { mesh } = site;
  // One roof for each hall, one behind another.
  const halls = Math.max(1, Math.round((box.along * 2) / 14));
  for (let i = 0; i < halls; i++) {
    const depth = (box.along * 2) / halls;
    const t = -box.along + depth * (i + 0.5);
    sweptRoof(mesh, box.cx + box.ux * t, box.cz + box.uz * t, -box.uz, box.ux, box.across * 2 + 1.2, depth * 0.92, eaves, height * 0.42, '#7a4a34');
  }
}

/** A roof whose ridge and eaves curve upwards. Its ridge runs along (ux, uz). */
export function sweptRoof(mesh: Mesh, cx: number, cz: number, ux: number, uz: number, long: number, deep: number, y: number, rise: number, colour: string): void {
  const tiles: Paint = { facade: 'tiles', colour };
  const n = 8;
  const at = (s: number, d: number, h: number): [number, number, number] => [cx + (ux * s * long) / 2 - (uz * d * deep) / 2, h, cz + (uz * s * long) / 2 + (ux * d * deep) / 2];
  const lift = (s: number): number => s ** 4 * rise * 0.35;
  for (const side of [1, -1]) {
    const rows = [0, 0.35, 0.7, 1].map((t) => Array.from({ length: n + 1 }, (_, i) => {
      const s = ((i / n) * 2 - 1) * side;
      const sag = Math.sin(t * Math.PI) * rise * 0.16;
      return at(s, (1 - t) * side, y + rise * t - sag + lift(s));
    }));
    mesh.sheet(rows, tiles, [long / 2.4, deep / 4.8], true);
  }
  const ridge = Array.from({ length: n + 1 }, (_, i) => {
    const s = (i / n) * 2 - 1;
    return at(s, 0, y + rise + lift(s) * 1.5 + 0.2);
  });
  mesh.tube(ridge, 0.28, 5, { facade: 'plain', colour: '#c4583a' });
  for (const s of [-0.97, 0.97]) {
    const [a, b, c] = [at(s, -1, y), at(s, 1, y), at(s, 0, y + rise)];
    for (const [p, q] of [[a, b], [b, a]] as const) {
      const i = mesh.vertex(p, [0, 0], { facade: 'plain', colour: '#e8dcc2' });
      mesh.vertex(q, [1, 0], { facade: 'plain', colour: '#e8dcc2' });
      mesh.vertex(c, [0.5, 1], { facade: 'plain', colour: '#e8dcc2' });
      mesh.triangle(i, i + 1, i + 2);
    }
  }
}

const GODS = ['#d8694f', '#5aa0a8', '#e6b84c', '#7d9a55', '#d58aa0', '#efe3c6', '#6f7fb5'];

interface GopuramLook { base: string; tier: string; roof: string; ledge: string; figures: string[] }

/** The stepped gate tower, covered in small painted figures. */
export function gopuram(mesh: Mesh, cx: number, cz: number, ux: number, uz: number, wide: number, deep: number, y: number, height: number, tiers = 5, look: Partial<GopuramLook> = {}): void {
  const colours = { base: '#ead9b4', tier: '#e2cfa2', roof: '#c98f5c', ledge: '#6f9d94', figures: GODS, ...look };
  const base = height * 0.3;
  mesh.box(cx, cz, ux, uz, wide, deep, y, y + base, { facade: 'plain', colour: colours.base });
  mesh.box(cx, cz, ux, uz, wide * 0.3, deep + 0.1, y, y + base * 0.75, { facade: 'plain', colour: '#5d3b2a' });
  const step = (height * 0.6) / tiers;
  for (let t = 0; t < tiers; t++) {
    const k = 1 - t * (0.62 / tiers);
    const w = wide * k * 0.94;
    const d = deep * k * 0.94;
    const y0 = y + base + t * step;
    mesh.box(cx, cz, ux, uz, w, d, y0, y0 + step, { facade: 'plain', colour: colours.tier }, { facade: 'plain', colour: colours.roof });
    mesh.box(cx, cz, ux, uz, w + 0.5, d + 0.5, y0 + step * 0.88, y0 + step, { facade: 'plain', colour: colours.ledge });
    const n = Math.max(3, Math.round(w / 0.85));
    for (let i = 0; i < n; i++) {
      for (const side of [-1, 1]) {
        const u = ((i + 0.5) / n - 0.5) * w;
        const v = (side * d) / 2;
        const tall = step * (0.55 + ((i * 7 + t * 3) % 4) * 0.07);
        mesh.box(cx + ux * u - uz * v, cz + uz * u + ux * v, ux, uz, 0.42, 0.45, y0, y0 + tall, { facade: 'plain', colour: colours.figures[(i * 3 + t * 2 + (side > 0 ? 1 : 0)) % colours.figures.length]! });
      }
    }
  }
  const top = y + base + step * tiers;
  const w = wide * 0.36;
  const barrel = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const a = (i / 6) * Math.PI;
    const v = Math.cos(a) * deep * 0.2;
    return [-0.5, 0.5].map((s): [number, number, number] => [cx + ux * s * w - uz * v, top + Math.sin(a) * height * 0.09, cz + uz * s * w + ux * v]);
  });
  mesh.sheet(barrel, { facade: 'plain', colour: '#c99a3f' }, [1, 1], true);
  for (let i = 0; i < 5; i++) {
    const u = (i / 4 - 0.5) * w * 0.9;
    mesh.pyramid(circle(cx + ux * u, cz + uz * u, 0.14, 4), top + height * 0.085, [cx + ux * u, top + height * 0.13, cz + uz * u], { facade: 'plain', colour: '#d9b23f' });
  }
}

export function hinduTemple(block: Block, site: Site): void {
  const height = Math.min(block.top - block.ground, 6);
  solid({ ...block, top: block.ground + height, look: { ...block.look, roof: 'flat' } }, site);
  if (block.area < 170) return;
  const box = local(block, site);
  gopuram(site.mesh, box.cx + box.ux * box.along * 0.75, box.cz + box.uz * box.along * 0.75, -box.uz, box.ux, Math.min(8, box.across), 5, block.ground, 13);
}
