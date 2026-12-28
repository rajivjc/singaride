/**
 * Sembawang's port and shipyard, which are closed to the public: only plain sheds behind a plain fence. The small
 * buildings and everything of the foreign defence unit in the port are left out on purpose, and so are the roads inside
 * (tools/map/places/sembawang.json). Nothing here is meant to show how the place is laid out: please keep it so.
 *
 * And Masjid Petempatan Melayu Sembawang, the mosque of 1963. Known from a drawing on the map sheet of the
 * National Heritage Board's trail guide: cream walls, green roofs and a minaret with a green dome. The rest is guessed.
 */
import type { Site } from '../generic.ts';
import { Face, band } from '../relief.ts';
import type { P, Ring } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, paint } from './kit.ts';
import { hipped, inTile, rooms, turnedWith } from './sembawang-kit.ts';

const SHEDS = new Set(`
  2cae6f2e 2782e948 68a3f67c aef0cc43 b81c7f7e c44327be d83e1843 f9de4762 3f8aa572 4c76b1f6 bd5033ce e597718e 0e53c082 3553ed80 510dc651 9223c379
  a8e85d00 ae4d9206 01cc3752 2b34a697 13d5712e 6d0fa33a
`.trim().split(/\s+/));
const LEFT_OUT = `
  37e0fd3f 394ec594 8febf3ee 92873d9d 9f61338b e71c1046 fde27383 06179e7d 157b17ff 218826b5 29792ab0 2c047027 2cfcbf13 33f1f4fb 3de9104a 40c01669
  419f076a 42f64e8f 44ec81e7 54edeb85 5a81797d 6d0ee238 81fc05e8 86411bfa 8ccf2dec a69f4457 aab55c11 ae4f992b b1650b8c e3952c8b e397b2d7 f2cb512c
  f70337e9 fc5196a4 1c23e48a 3a15a30c 47a50127 4c290029 68406349 6c9e1638 6e30a0c8 7c42a11b 8e13c307 90721eb9 9dbf6e78 9e3ddc3c ae185688 b982b525
  ba177543 da691bc2 e3a119aa f72ec00e f9787d66 faa82203 fc9afd69 fd041988 fe78483f 03e2934a 0ea421c2 5c271bc3 5c633e22 7a1964cf 8dfe6cc6 901c17ba
  a9c41a65 c47edb17 12a82774 1e2b07fb 62b67c03 69075ce5 71dbbefb 7ffeb19e 81e30ece 86eddc8a 9bd542d3 a4ba3b2a ab25ebbf b2c72d0c e935d821 f284946d
  05745209 08bcd8f5 0e79f2da 0f8bc35d 186f65fa 1e1ca063 29202155 3830a927 852f0709 aad3e0ed afaf12ed b9d14749 f45d91e8 f9cb23ad 059b5302 09b448bc
  14cfe0e1 15dd57d7 1abd0245 2733288a 386bfc93 4a515211 4fed18b7 5d69a5fa 63f82c37 6642827e 6b25fd88 6ec52095 742f353a 762d8be3 77ad36d9 78e78634
  83019679 8659afda 86a4d4bb 87ff67e8 8ccdada8 95b5a1d7 99803a47 afba4927 bb261d84 bcf63fcd cc83e434 d80b8dbf da518967 dc1c33aa e039e91f e0bb6683
  f0882dbc f13e8345 f1db0175 fbc7b401 fc928898 fcaf6904 010f735e 12ffc6f1 1c354cc2 23f3ebbd 656d1b21 8ae1a2f6 8f9e7645 ad7b1121 b182e092 b405068d
  c796d022 cac9d232 dbcae1af e1967bda 05ddb895 07ddd91f 117f0685 19e337d4 1d46704d 1f2fd3a1 30601afb 44c2396e 50f3a095 64475f48 68fcc208 7b9f3d90
  7c5bd290 7fb52708 8085fc3c 86bb7632 8a1a5cee 8cd8e4e2 8ed3db65 9a96369e a12ac58b a91bac26 a985bee8 b9236c86 c27ff934 c401b0d6 c7030251 c88c904a
  d31afc36 d7d28bef dbda2d0a de867982 e237065c f8489b50 043e5b48 12135858 1480e2ac 15960b75 1f547d05 22c28ebb 286254b5 28e5b426 323e494e 3cd141bb
  3cde4ac0 3f6586dd 484f899f 5a545b47 6e5fac74 76d82c5a 7b43785d 81965f23 8a79f024 8dd535c5 93bbf9ac a5ed7932 afbc1d6a b2b24d96 bb4a8349 bdf0d87f
  c0cc804c c7531fa0 d5c5d3b5 e0e4a44d e5b85ac3 efeb1728 f6ea38d2 ff3b56e6 0d1e3a14 409e17ce 565ba4f4 65185ea7 818d17a3 822b3a5e 8b7d7f47 aaebef64
  bb0d4da8 c4f3bea0 c7c227fa d1f8fd5a d3e0fb15 d68a6715 fc0665c8 234d2455 2540f4a0 3414906b 58178c4a
`.trim().split(/\s+/);

const WALL = paint('#bfc3c0', 'metal');
const ROOF = paint('#a9afae', 'metal');
const FOOT = paint('#a5a198');
const SHEET = paint('#8d9a90', 'metal');
const POST = paint('#7c857f');

function shed(ring: Ring, site: Site): boolean {
  const { mesh } = site;
  const y = lowest(site, ring);
  mesh.walls(ring, y - 0.3, y + 1.2, FOOT);
  mesh.walls(ring, y + 1.2, y + 10, WALL);
  mesh.floor(ring, y + 10, ROOF);
  const t = turnedWith(ring);
  for (const room of rooms(ring, t, 10).slice(0, 2)) hipped(mesh, t, room, y + 10.1, { eave: 0.4, pitch: 0.12, tiles: ROOF, trim: ROOF, under: ROOF, gable: WALL });
  return true;
}

/** Along the land side of the port, from the west edge of the area to the sea beside Sembawang Park. */
const FENCE: P[] = [[27136, 49204], [27227, 49366], [27508, 49198], [27576, 49148], [27598, 49166], [27677, 49130], [27686, 49118], [27688, 49097], [27664, 49059], [27684, 49047], [27717, 49104], [28009, 48944], [28080, 49043], [28102, 49088], [28347, 49522]];
const HIGH = 2.7;

/** The part of the fence in one tile: sheets with a post every six metres, seen from both sides. */
function fence(tile: string): (site: Site) => void {
  return (site) => {
    const { mesh, blockers } = site;
    const here = inTile(tile);
    for (let i = 0; i + 1 < FENCE.length; i++) {
      const [a, b] = [here(FENCE[i]!), here(FENCE[i + 1]!)];
      const f = new Face(mesh, a, b);
      const n = Math.max(1, Math.round(f.length / 6));
      for (let k = 0; k < n; k++) {
        const [u0, u1] = [(k * f.length) / n, ((k + 1) * f.length) / n];
        const [x, z] = f.spot((u0 + u1) / 2);
        if (x < 0 || x >= 256 || z < 0 || z >= 256) continue;
        const y = groundAt(site, x, z);
        f.block(u0, u1, y - 0.3, y + HIGH, -0.04, 0.04, SHEET, true);
        mesh.box(...f.spot(u0), f.ux, f.uz, 0.14, 0.18, y - 0.3, y + HIGH + 0.12, POST);
        blockers.walls.push([...f.spot(u0), ...f.spot(u1), y - 1, y + HIGH]);
      }
    }
  };
}
const FENCED = [...new Set(FENCE.slice(1).flatMap(([e, n], i) => {
  const [e0, n0] = FENCE[i]!;
  return Array.from({ length: 200 }, (_, k) => `${Math.floor((e0 + ((e - e0) * (k + 0.5)) / 200) / 256)}_${Math.floor((n0 + ((n - n0) * (k + 0.5)) / 200) / 256)}`);
}))];

const CREAM = paint('#e6dcc0');
const GREEN = paint('#4f8a64', 'tiles');
const DOME = paint('#3f8a5f', 'gold');
const TRIM = paint('#6fa27c');
const PANES = paint('#4d6a58', 'colonial');

function mosque(ring: Ring, site: Site): boolean {
  const { mesh } = site;
  const y = lowest(site, ring);
  const eave = y + 4.4;
  ring.forEach((a, i) => {
    const f = new Face(mesh, a, ring[(i + 1) % ring.length]!);
    f.flat(0, f.length, y - 0.4, y + 0.4, 0.04, TRIM);
    f.storey(y + 0.4, eave, { bays: Math.max(1, Math.round(f.length / 3)), wide: 1.7, low: y + 0.9, high: y + 3.7, deep: 0.25, wall: CREAM, glass: PANES, panes: [2, 3], arch: true, side: TRIM });
  });
  band(mesh, ring, eave - 0.3, eave, 0.15, TRIM);
  const t = turnedWith(ring);
  const [main, ...rest] = rooms(ring, t, 4);
  if (!main) return false;
  const [d0, d1, o0, o1] = main;
  hipped(mesh, t, main, eave, { eave: 0.9, pitch: 0.34, tiles: GREEN, trim: CREAM });
  for (const room of rest) hipped(mesh, t, room, eave - 0.05, { eave: 0.7, pitch: 0.34, tiles: GREEN, trim: CREAM });
  // A second, smaller roof stands above the first, with a band of light between them.
  const [m, n] = [(d0 + d1) / 2, (o0 + o1) / 2];
  const [w, h] = [Math.min(6, (d1 - d0) * 0.3), Math.min(6, (o1 - o0) * 0.3)];
  const lantern = [t.p(m - w, n + h), t.p(m + w, n + h), t.p(m + w, n - h), t.p(m - w, n - h)];
  mesh.walls(lantern, eave, eave + 4.4, CREAM);
  band(mesh, lantern, eave + 3.4, eave + 4.1, 0.05, PANES);
  const peak = hipped(mesh, t, [m - w, m + w, n - h, n + h], eave + 4.4, { eave: 0.9, pitch: 0.5, tiles: GREEN, trim: CREAM });
  ball(mesh, [...t.p(m, n)].flatMap((v, i) => (i ? [peak + 0.25, v] : [v])) as [number, number, number], [0.35, 0.4, 0.35], DOME, 0, 10);
  // The minaret, at the corner nearest the road.
  const [x, z] = t.p(d1 - 2.2, o1 - 2.2);
  mesh.box(x, z, ...t.u, 2.6, 2.6, y, y + 11, CREAM);
  for (const k of [6, 11]) mesh.box(x, z, ...t.u, 3.5, 3.5, y + k, y + k + 0.35, TRIM, TRIM, true);
  mesh.turned(x, z, [[1, y + 11.3], [1, y + 14]], 8, CREAM);
  mesh.turned(x, z, [[1.3, y + 14], [1.3, y + 14.25], [1.12, y + 14.3], [1.2, y + 14.9], [0.95, y + 15.6], [0.45, y + 16.1], [0.05, y + 16.6], [0.03, y + 17.5]], 12, DOME);
  return true;
}

export default {
  models: FENCED.map((tile) => ({ name: `Fence of Sembawang's port in ${tile}`, tile, build: fence(tile) })),
  corrections: Object.fromEntries(LEFT_OUT.map((id) => [id, { hide: true, why: 'Inside the port at Sembawang, which is closed to the public' }])),
  draw(block, site) {
    const id = block.feature.id.slice(0, 8);
    const ring = block.ring.map(([x, z]): P => [x + site.dx, z + site.dz]);
    if (SHEDS.has(id)) return shed(ring, site);
    return id === '35ceefef' && mosque(ring, site);
  },
} satisfies Landmark;
