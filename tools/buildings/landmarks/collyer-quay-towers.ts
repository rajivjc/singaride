/** The towers along Collyer Quay, which stand in front of Raffles Place when seen from the bay. */
import type { Site } from '../generic.ts';
import { circle, inset, orient, type Ring } from '../shape.ts';
import { ROOF, belt, belts, fins, lobby, lowest, roof, screen, sides, spot, tower } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, STEEL, paint } from './kit.ts';

/** Singapore Land Tower: turned to the street, with glass corners and a tall lit crown. */
function land(site: Site): void {
  const ring = site.city.outline('117_115', 'b61fb07a');
  const { ground } = tower(site, {
    tile: '117_115', id: 'b61fb07a', ring, top: 190, skin: paint('#8199a5', 'mullions', 'aluminium', 111), round: 4,
    lobby: { height: 15, back: 3, stone: '#d6cdbb', gap: 10, radius: 0.8 }, fins: { gap: 3, deep: 0.5, colour: '#d6dada', wide: 0.2 }, crown: 'screen', crownTall: 13,
  });
  for (const y of [62, 118]) belt(site.mesh, rounded4(ring), ground + y, 3.2, 0.1, paint('#4c5a62'));
}
const rounded4 = (ring: Ring): Ring => inset(ring, 0.6);

/** 30 Raffles Place: a long drum with white bands. */
function chevron(site: Site): void {
  tower(site, {
    tile: '117_115', id: 'f48251f5', top: 152, skin: paint('#d2d4cf', 'ribbon', 'aluminium', 112),
    lobby: { height: 16, back: 2.6, stone: '#d8cdb8', gap: 8, radius: 0.7 }, belts: { step: 4, tall: 1.1, out: 0.35, colour: '#d9dbd6' }, crown: 'step', crownTall: 9,
  });
}

/** 16 Collyer Quay: a round shaft with two lower steps behind it. */
function collyer(site: Site): void {
  const { mesh, details } = site;
  const whole = site.city.outline('117_115', '77f704c9');
  const ground = lowest(site, whole);
  const foot = lobby(site, whole, { height: 14, back: 2.4, stone: '#cfc3ae', gap: 8, radius: 0.6 });
  const skin = paint('#b9b6ad', 'grid', 'aluminium', 113);
  const drum = orient(circle(188.5, 81.5, 11.6, 20));
  mesh.walls(drum, foot, ground + 171, skin);
  belt(mesh, drum, ground + 169, 2, 0.4, paint('#c9c6bd'));
  roof(mesh, drum, ground + 171, paint('#c9c6bd'), { parapet: 1.5, plant: 0 });
  const cap = circle(188.5, 81.5, 8.4, 20);
  mesh.walls(cap, ground + 171, ground + 178, paint('#77858c', 'curtain', 'aluminium', 3));
  mesh.floor(cap, ground + 178, ROOF);
  for (const [part, top] of [[1, 100], [2, 70]] as const) {
    const ring = site.city.outline('117_115', 'a2d048d7', part);
    mesh.walls(ring, foot, ground + top, skin);
    roof(mesh, ring, ground + top, paint('#c9c6bd'), { plant: 0 });
  }
  belts(details, drum, foot, ground + 168, 3.8, 0.35, 0.35, paint('#c9c6bd'));
}

/** OUE Bayfront: clear blue-green glass over a lifted garden floor. */
function bayfront(site: Site): void {
  tower(site, {
    tile: '117_115', id: '91d6aee7', top: 82, skin: paint('#88a9ad', 'sheer', 'aluminium', 114), round: 3,
    lobby: { height: 12, back: 3.4, stone: '#c9b998', gap: 9, radius: 0.6, doors: 3 }, fins: { gap: 1.5, deep: 0.35, colour: '#d8dddb', wide: 0.1 }, crown: 'screen', crownTall: 8,
  });
}

/** OUE Tower: a stem carrying a round room that once turned. */
function revolving(site: Site): void {
  const { mesh, details } = site;
  const [x, z] = [242.5, 150];
  const ground = lowest(site, circle(x, z, 8, 8));
  const pale = paint('#d9d8d0');
  const glass = paint('#6f8893', 'curtain', 'aluminium', 115);
  mesh.turned(x, z, [[5, ground], [4.2, ground + 21]], 20, pale);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    mesh.box(x + Math.cos(a) * 4.8, z + Math.sin(a) * 4.8, Math.cos(a), Math.sin(a), 1.4, 0.4, ground, ground + 21, pale);
  }
  mesh.turned(x, z, [[4.2, ground + 18], [14, ground + 21.6], [15.8, ground + 22.2], [15.8, ground + 23.1]], 32, pale);
  mesh.turned(x, z, [[15.3, ground + 23.1], [15.3, ground + 26.4]], 32, glass, [14, 0.5]);
  mesh.turned(x, z, [[16.2, ground + 26.4], [16.2, ground + 27.2], [6, ground + 28.6], [6, ground + 31], [0, ground + 31.4]], 32, pale);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    details.box(x + Math.cos(a) * 15.35, z + Math.sin(a) * 15.35, 1, 0, 0.12, 0.12, ground + 23.1, ground + 26.4, STEEL);
  }
}

/** 21 Collyer Quay: a low glass block with a grid of white frames. */
function twentyOne(site: Site): void {
  const { mesh, details } = site;
  const ring = site.city.outline('117_116', '359a0b95');
  const ground = lowest(site, ring);
  const foot = lobby(site, ring, { height: 12, back: 3, stone: '#cdbb9b', gap: 9, radius: 0.7, square: true });
  const skin = paint('#d3d4cf', 'grid', 'aluminium', 116);
  mesh.walls(ring, foot, ground + 86, skin);
  roof(mesh, ring, ground + 86, paint('#d3d4cf'), { parapet: 1.2, plant: 0 });
  screen(mesh, inset(ring, 4), ground + 86, ground + 94, paint('#87999f', 'curtain', 'aluminium', 9));
  mesh.prism(inset(ring, 9), ground + 86, ground + 91, DARK, ROOF);
  fins(details, ring, foot, ground + 86, 3.6, 0.5, paint('#dcddd8'), 0.4);
  belts(details, ring, foot, ground + 85, 7.6, 0.6, 0.45, paint('#dcddd8'));
}

/** Maybank Tower: white bands curving round to a rounded prow beside the river. */
function maybank(site: Site): void {
  const { ring, ground } = tower(site, {
    tile: '117_116', id: 'af3c81e3', part: 0, top: 160.4, skin: paint('#d4d6d2', 'ribbon', 'aluminium', 117), round: 2,
    lobby: { height: 14, back: 2.4, stone: '#d8cdb8', gap: 8, radius: 0.6 }, belts: { step: 4, tall: 0.9, out: 0.3, colour: '#dadcd7' }, crown: 'none',
  });
  // The top four floors are plain dark glass, flush with the bands below.
  const dark = paint('#4d5a62', 'curtain', 'aluminium', 4);
  screen(site.mesh, ring, ground + 159, ground + 175, dark);
  // A dark glass spine up the longest side.
  const s = sides(ring).reduce((a, b) => (a.length > b.length ? a : b));
  const p = [spot(s, s.length * 0.4, 0.4), spot(s, s.length * 0.6, 0.4)] as const;
  site.mesh.box((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2, s.t[0], s.t[1], s.length * 0.2, 0.7, ground + 14, ground + 175, paint('#56707f', 'curtain', 'aluminium', 4));
}

const HIDE = (name: string): { hide: true; why: string } => ({ hide: true, why: `${name} is modelled by hand` });
export default {
  models: [
    { name: 'Singapore Land Tower', tile: '117_115', build: land },
    { name: '30 Raffles Place', tile: '117_115', build: chevron },
    { name: '16 Collyer Quay', tile: '117_115', build: collyer },
    { name: 'OUE Bayfront', tile: '117_115', build: bayfront },
    { name: 'OUE Tower', tile: '117_115', build: revolving },
    { name: 'Maybank Tower', tile: '117_116', build: maybank },
    { name: '21 Collyer Quay', tile: '117_116', build: twentyOne },
  ],
  corrections: {
    b61fb07a: HIDE('Singapore Land Tower'),
    f48251f5: HIDE('30 Raffles Place'),
    '77f704c9': HIDE('16 Collyer Quay'),
    '24949059': HIDE('16 Collyer Quay'),
    f0232b20: HIDE('16 Collyer Quay'),
    '43afdaea': HIDE('16 Collyer Quay'),
    '91d6aee7': HIDE('OUE Bayfront'),
    d6c84b55: HIDE('OUE Tower'),
    af3c81e3: HIDE('Maybank Tower'),
    '359a0b95': HIDE('21 Collyer Quay'),
    '399e57dd': { look: { kind: 'tower', wall: 'curtain', street: 'lobby', colour: '#42595e', roof: 'flat' }, why: '20 Collyer Quay is dark blue-green glass in the 2023 street photos' },
  },
} satisfies Landmark;
