/** The Supreme Court: long stone-and-glass blocks, with a disc hovering over the roof. */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { circle } from '../shape.ts';
import { Face, Frame, around, shade } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

/** Rose marble laminated between sheets of glass. */
const MARBLE = paint('#cdbcac', 'slots', 'white', 9);
const PLAIN = paint('#cdbcac');
const GLASS = paint('#8ea2a6', 'curtain');
const STEEL = paint('#b9bdbc');

function supremeCourt(site: Site): void {
  const { mesh, details } = site;
  // Along Supreme Court Lane, facing the old court.
  const f = new Frame([241.9, 222.4], [298.1, 121.4]);
  const L = 115.6;
  const y = groundAt(site, 244, 135);
  const block = (u0: number, u1: number, n0: number, n1: number, top: number): void => {
    const ring = f.rect(u0, u1, n0, n1);
    around(site, ring, (face) => {
      // A glass ground floor, set back under the stone.
      face.quad(0, face.length, y + 5.2, y + top, 0, MARBLE);
      face.box(0, face.length, y + 5, y + 5.3, 0, 0.25, STEEL);
      for (let k = 1; k * 4.2 + 5.2 < top; k++) face.box(0, face.length, y + 5.2 + k * 4.2, y + 5.35 + k * 4.2, 0, 0.16, STEEL, details);
      const bays = Math.round(face.length / 7.2);
      for (let i = 0; i <= bays; i++) face.box((face.length * i) / bays - 0.12, (face.length * i) / bays + 0.12, y + 5.2, y + top, 0, 0.35, shade(PLAIN, 0.92), i % bays ? details : mesh, false);
      for (let i = 0; i < bays; i++) face.slab((face.length * (i + 0.5)) / bays - 0.35, (face.length * (i + 0.5)) / bays + 0.35, y, y + 5, -0.5, 0.7, PLAIN);
    });
    const inner = f.rect(u0 + 2.2, u1 - 2.2, n0 + 2.2, n1 - 2.2);
    mesh.walls(inner, y, y + 5, paint('#7f9094', 'lobby'));
    mesh.floor(ring, y + 5.1, shade(PLAIN, 0.6), [], true);
    mesh.prism(f.rect(u0 - 0.4, u1 + 0.4, n0 - 0.4, n1 + 0.4), y + top, y + top + 0.6, STEEL, paint('#a9aaa5', 'roof'), true);
  };
  // Three rows of courts, cut in half by a covered street that lines up with the old court.
  for (const [n0, n1, top, start] of [[-20, 0, 26.2, 2], [-50, -28, 30.4, 6], [-76, -57, 26.2, 12]] as const) {
    block(start, 52, n0, n1, top);
    block(63, L - 1, n0, n1, top);
  }
  // Glass halls between them, with lifts and bridges behind.
  for (const [n0, n1] of [[-28, -20], [-57, -50]] as const) {
    mesh.prism(f.rect(10, L - 4, n0, n1), y, y + 24, GLASS, paint('#9fb2b6', 'greenhouse'));
  }
  mesh.prism(f.rect(52, 63, -74, -2), y, y + 25, GLASS, paint('#9fb2b6', 'greenhouse'));

  const [cx, cz] = [245, 135.6];
  mesh.turned(cx, cz, [[13, y + 30.8], [13, y + 34.8]], 32, GLASS, [10, 1]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    mesh.tube([[cx + Math.cos(a) * 14, y + 30.8, cz + Math.sin(a) * 14], [cx + Math.cos(a) * 19, y + 35.9, cz + Math.sin(a) * 19]], 0.35, 6, STEEL);
  }
  const under = paint('#aeb3b3', 'metal');
  const rim: Paint = paint('#c3c7c6');
  mesh.turned(cx, cz, [[12, y + 34.8], [21, y + 35.7], [29, y + 37.3], [33.2, y + 39.1]], 72, under, [72, 7]);
  mesh.turned(cx, cz, [[33.2, y + 39.1], [33.9, y + 39.7], [33.9, y + 40.3], [33, y + 40.7]], 72, rim);
  mesh.turned(cx, cz, [[32.6, y + 40.7], [32.6, y + 43.6]], 72, GLASS, [34, 0.7]);
  mesh.turned(cx, cz, [[32.6, y + 43.6], [34, y + 43.6], [34, y + 44.2], [27, y + 45.6], [14, y + 46.5], [0.1, y + 46.8]], 72, rim);
  mesh.floor(circle(cx, cz, 33.2, 48), y + 40.7, rim);
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const at = (r: number, h: number): V3 => [cx + Math.cos(a) * r, y + h, cz + Math.sin(a) * r];
    details.tube([at(33, 40.6), at(33, 43.7)], 0.07, 4, STEEL);
    details.tube([at(12, 34.7), at(21, 35.6), at(29, 37.2), at(33.2, 39)], 0.08, 4, shade(STEEL, 0.8));
  }
  // The covered entrance on the lane.
  const front = new Face(site, f.p(50, 0), f.p(65, 0));
  front.slab(0, 15, y + 6, y + 6.4, 1.5, 8, STEEL);
}

export default {
  models: [{ name: 'Supreme Court', tile: '116_118', build: supremeCourt }],
  corrections: {
    '0986a82a': { hide: true, ignoreParts: true, why: 'The Supreme Court is modelled by hand' },
    '98f0d204': { hide: true, why: "The Supreme Court's disc, modelled by hand" },
  },
} satisfies Landmark;
