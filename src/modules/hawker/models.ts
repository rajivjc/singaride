import type { BufferGeometry } from 'three';
import { SPIN, Shape } from '../../props/shape.ts';
import { LONG, STOOL, STOOLS, TABLE, fixtureModel, stoolTurn, tableModel, PAIRS, type FixtureName, type Pair, type TableName } from './kinds.ts';

/** The picture sheet is one white dot, so any place on it will do. */
const BLANK = [0.5, 0.5] as const;
const STEEL = { color: '#b9bcbb', rough: 0.35, metal: 0.6 };
const DARK = { color: '#3a3d3f', rough: 0.7 };
const PLATE = { color: '#dcd8cc', rough: 0.35 };
const TRAY = ['#8a4a34', '#3f6a58', '#a8452f', '#4a4f54'] as const;

type V3 = readonly [number, number, number];

/** An upright drum. */
const drum = (s: Shape, x: number, z: number, y0: number, y1: number, r: number, sides: number, r1 = r): Shape =>
  s.tube([[x, y0, z], [x, y1, z]], [r, r1], sides);

function stool(s: Shape, x: number, z: number, colour: string, plain: boolean): void {
  if (!plain) {
    s.use({ color: '#5b5550', rough: 0.9 });
    drum(s, x, z, 0, 0.012, 0.15, 7);
  }
  s.use(STEEL).tube([[x, 0, z], [x, STOOL.high - 0.03, z]], 0.028, plain ? 3 : 5, false);
  s.use({ color: colour, rough: 0.4 });
  if (plain) drum(s, x, z, STOOL.high - 0.045, STOOL.high, STOOL.radius, 5);
  // A rounded rim catches the light.
  else s.tube([[x, STOOL.high - 0.045, z], [x, STOOL.high - 0.012, z], [x, STOOL.high, z]], [STOOL.radius - 0.012, STOOL.radius, STOOL.radius - 0.02], 10);
}

/** A tray with what somebody is eating. `turn` is the side they sit on. */
function meal(s: Shape, turn: number, kind: 'rice' | 'noodles' | 'satay' | 'ice', tray: string): void {
  const [c, z] = [Math.cos(turn), Math.sin(turn)];
  const y = TABLE.high;
  const p = (out: number, side: number, up: number): V3 => [c * out - z * side, y + up, z * out + c * side];
  const at = (out: number, side: number): [number, number] => [c * out - z * side, z * out + c * side];
  s.use({ color: tray, rough: 0.5 });
  const [a, b, d, e] = [p(0.18, 0.2, 0.012), p(0.47, 0.17, 0.012), p(0.47, -0.17, 0.012), p(0.18, -0.2, 0.012)];
  s.quad(a, b, d, e);
  if (kind === 'rice' || kind === 'satay') {
    s.use(PLATE);
    drum(s, ...at(0.34, 0.03), y + 0.012, y + 0.035, 0.085, 10, 0.125);
    s.use({ color: kind === 'rice' ? '#e3dcc4' : '#b5733a', rough: 0.9 }).ball([...p(0.34, 0.06, 0.035)], [0.065, 0.035, 0.065], 7, 3, 0.5, 1);
    s.use({ color: kind === 'rice' ? '#b9793f' : '#8c4a26', rough: 0.6 }).ball([...p(0.35, -0.02, 0.035)], [0.05, 0.022, 0.07], 6, 2, 0.5, 1);
    s.use({ color: '#5f8a45', rough: 0.8 }).ball([...p(0.28, 0.0, 0.035)], [0.035, 0.018, 0.03], 5, 2, 0.5, 1);
  } else {
    s.use(kind === 'ice' ? PLATE : { color: '#c8563a', rough: 0.35 });
    drum(s, ...at(0.34, 0.03), y + 0.012, y + 0.075, 0.055, 10, 0.1);
    s.use({ color: kind === 'ice' ? '#c96a7a' : '#d9a95a', rough: 0.6 }).ball([...p(0.34, 0.03, 0.068)], [0.09, kind === 'ice' ? 0.11 : 0.018, 0.09], 8, 3, 0.5, 1);
    if (kind === 'noodles') s.use({ color: '#6f9a4a', rough: 0.8 }).ball([...p(0.31, 0.05, 0.08)], [0.03, 0.014, 0.03], 5, 2, 0.5, 1);
  }
  // Chopsticks or a spoon.
  s.use({ color: kind === 'noodles' ? '#7a4a30' : '#c7cac9', rough: 0.4 }).tube([p(0.22, -0.13, 0.02), p(0.45, -0.11, 0.024)], 0.006, 3, false);
}

function cup(s: Shape, x: number, z: number, drink: string, tall = false): void {
  const y = TABLE.high;
  s.use(tall ? { color: drink, rough: 0.15 } : PLATE);
  if (!tall) drum(s, x, z, y, y + 0.012, 0.06, 8);
  drum(s, x, z, y + 0.01, y + (tall ? 0.13 : 0.075), tall ? 0.03 : 0.028, 8, tall ? 0.036 : 0.038);
  s.use({ color: drink, rough: 0.2 });
  drum(s, x, z, y + 0.07, y + (tall ? 0.135 : 0.078), 0.03, 8);
}

function onTable(s: Shape, table: TableName): void {
  const turn = stoolTurn;
  if (table === 'bare') {
    // A packet of tissues: this table is taken.
    s.use({ color: '#4f8fb5', rough: 0.6 }).box(-0.06, TABLE.high, 0.1, 0.05, TABLE.high + 0.02, 0.17, false);
    return;
  }
  if (table === 'rice') {
    meal(s, turn(0), 'rice', TRAY[0]);
    meal(s, turn(2), 'rice', TRAY[0]);
    cup(s, 0.02, 0.06, '#c9803f', true);
  } else if (table === 'noodles') {
    meal(s, turn(1), 'noodles', TRAY[1]);
    meal(s, turn(4), 'noodles', TRAY[2]);
    cup(s, -0.08, -0.02, '#5a3420');
  } else if (table === 'kopi' || table === 'long') {
    for (const [x, z, drink] of [[0.2, 0.18, '#5a3420'], [-0.24, 0.1, '#a8683a'], [0.05, -0.22, '#5a3420']] as const) cup(s, x, z, drink);
    if (table === 'kopi') s.use({ color: '#d8d3c4', rough: 0.9 }).box(-0.12, TABLE.high, -0.42, 0.22, TABLE.high + 0.008, -0.24 + 0.06, false);
  } else {
    meal(s, turn(0), 'noodles', TRAY[2]);
    meal(s, turn(1), 'ice', TRAY[3]);
    meal(s, turn(3), 'satay', TRAY[1]);
    meal(s, turn(4), 'rice', TRAY[0]);
    cup(s, 0.05, 0.02, '#d9a23a', true);
    cup(s, -0.07, -0.05, '#7a9f4a', true);
  }
}

function tableShape(table: TableName, pair: Pair, plain: boolean): Shape {
  const s = new Shape(BLANK);
  const [top, seat] = PAIRS[pair];
  const { radius, high } = TABLE;
  if (table === 'long') {
    const { along, across, stools } = LONG;
    for (const x of [-0.4, 0.4]) s.use(STEEL).tube([[x, 0, 0], [x, high - 0.03, 0]], 0.035, plain ? 3 : 6, false);
    s.use({ color: top, rough: 0.35 }).box(-along, high - 0.035, -across, along, high, across, !plain);
    for (const [x, z] of stools) stool(s, x, z, seat, plain);
  } else {
    s.use(STEEL).tube([[0, 0, 0], [0, high - 0.03, 0]], 0.045, plain ? 4 : 7, false);
    if (!plain) s.use({ color: '#5b5550', rough: 0.9 }).tube([[0, 0, 0], [0, 0.014, 0]], 0.27, 10);
    s.use({ color: top, rough: 0.35 });
    if (plain) drum(s, 0, 0, high - 0.035, high, radius, 8);
    else {
      s.tube([[0, high - 0.04, 0], [0, high - 0.03, 0], [0, high - 0.006, 0], [0, high, 0]], [radius - 0.03, radius, radius, radius - 0.012], 20);
    }
    for (let i = 0; i < STOOLS; i++) stool(s, Math.cos(stoolTurn(i)) * STOOL.out, Math.sin(stoolTurn(i)) * STOOL.out, seat, plain);
  }
  if (!plain) onTable(s, table);
  return s;
}

/** Blades that turn about the model's x axis, which is how the shared material turns wheels. */
function blades(s: Shape, x: number, count: number, reach: number, wide: number, twist: number): void {
  s.swing({ y: 0, z: 0, swing: SPIN, at: 0 });
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const [c, z] = [Math.cos(a), Math.sin(a)];
    const p = (r: number, side: number): V3 => [x + side * twist, c * r - z * side, z * r + c * side];
    const [q0, q1, q2, q3] = [p(0.07, -wide * 0.35), p(reach, -wide * 0.5), p(reach, wide * 0.5), p(0.07, wide * 0.35)];
    s.quad(q0, q1, q2, q3).quad(q3, q2, q1, q0);
  }
  s.swing();
}

/** A caged fan. The hub is at the origin, and it blows towards x. */
function wallFan(plain: boolean): { still: Shape; turning: Shape } {
  const still = new Shape(BLANK);
  const turning = new Shape(BLANK);
  still.use(DARK).tube([[-0.42, -0.1, 0], [-0.26, -0.04, 0], [-0.12, 0, 0]], 0.022, 5, false);
  still.use({ color: '#4b5054', rough: 0.5 }).tube([[-0.24, 0, 0], [-0.06, 0, 0]], [0.06, 0.085], plain ? 6 : 10);
  turning.use({ color: '#aeb6b8', rough: 0.4 });
  blades(turning, 0, 3, 0.29, 0.2, 0.32);
  const ring = (x: number, r: number, sides: number): void => {
    still.tube(Array.from({ length: sides + 1 }, (_, i): V3 => [x, Math.cos((i / sides) * Math.PI * 2) * r, Math.sin((i / sides) * Math.PI * 2) * r]), 0.006, 3, false);
  };
  still.use({ color: '#8d9496', rough: 0.4, metal: 0.4 });
  ring(0, 0.33, plain ? 10 : 18);
  if (!plain) {
    ring(0.075, 0.2, 14);
    ring(-0.07, 0.24, 14);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const [c, z] = [Math.cos(a), Math.sin(a)];
      still.tube([[-0.07, c * 0.1, z * 0.1], [-0.07, c * 0.24, z * 0.24], [0, c * 0.33, z * 0.33], [0.075, c * 0.2, z * 0.2], [0.09, c * 0.04, z * 0.04]], 0.0035, 3, false);
    }
  }
  return { still, turning };
}

/** A long-bladed ceiling fan. Its shaft lies along x, and the app stands it upright: x is down. */
function ceilingFan(plain: boolean): { still: Shape; turning: Shape } {
  const [still, turning] = [new Shape(BLANK), new Shape(BLANK)];
  still.use({ color: '#d3d0c6', rough: 0.5 }).tube([[-0.9, 0, 0], [-0.12, 0, 0]], 0.016, plain ? 3 : 6, false);
  still.tube([[-0.13, 0, 0], [-0.1, 0, 0], [0.02, 0, 0], [0.05, 0, 0]], [0.06, 0.13, 0.13, 0.05], plain ? 6 : 12);
  turning.use({ color: '#c9c4b4', rough: 0.5 });
  blades(turning, -0.03, 3, 0.72, 0.15, 0.12);
  return { still, turning };
}

function trayRack(plain: boolean): Shape {
  const s = new Shape(BLANK);
  // Shelves of used trays, with a sign on top that says where to put yours.
  s.use(STEEL);
  for (const [x, z] of [[-0.6, -0.28], [0.6, -0.28], [-0.6, 0.28], [0.6, 0.28]] as const) s.box(x - 0.02, 0, z - 0.02, x + 0.02, 1.5, z + 0.02, false);
  for (const y of [0.2, 0.55, 0.9, 1.25]) s.use(STEEL).box(-0.6, y - 0.02, -0.28, 0.6, y, 0.28);
  s.use({ color: '#2f7a5a', rough: 0.5 }).box(-0.62, 1.5, -0.03, 0.62, 1.86, 0.03);
  s.use({ color: '#e6e2d4', rough: 0.6, glow: 0.1 });
  for (const z of [0.034, -0.034]) {
    const k = Math.sign(z);
    s.quad([-0.5 * k, 1.58, z], [-0.2 * k, 1.58, z], [-0.2 * k, 1.78, z], [-0.5 * k, 1.78, z]);
    s.quad([-0.1 * k, 1.7, z], [0.5 * k, 1.7, z], [0.5 * k, 1.76, z], [-0.1 * k, 1.76, z]);
    s.quad([-0.1 * k, 1.6, z], [0.36 * k, 1.6, z], [0.36 * k, 1.65, z], [-0.1 * k, 1.65, z]);
  }
  if (plain) return s;
  for (const [i, y] of [0.2, 0.55, 0.9, 1.25].entries()) {
    for (const x of [-0.3, 0.28]) {
      const n = 1 + ((i * 3 + (x > 0 ? 2 : 0)) % 4);
      for (let k = 0; k < n; k++) s.use({ color: TRAY[(i + k) % 4]!, rough: 0.5 }).box(x - 0.24, y + k * 0.025, -0.18, x + 0.24, y + k * 0.025 + 0.018, 0.2, false);
      s.use(i % 2 ? PLATE : { color: '#c8563a', rough: 0.4 });
      drum(s, x, 0.02, y + n * 0.025, y + n * 0.025 + 0.06, 0.06, 7, 0.1);
    }
  }
  return s;
}

function bins(): Shape {
  const s = new Shape(BLANK);
  for (const [x, colour, lid] of [[-0.3, '#d3b13a', '#c09a28'], [0.3, '#7d8688', '#5f686a']] as const) {
    s.use({ color: colour, rough: 0.6 }).tube([[x, 0, 0], [x, 0.66, 0]], [0.2, 0.25], 9);
    s.use({ color: lid, rough: 0.6 }).tube([[x, 0.66, 0], [x, 0.7, 0], [x, 0.76, 0]], [0.265, 0.265, 0.14], 9);
  }
  return s;
}

/** A round red lantern with gold ends and a tassel. It hangs from the origin. */
function lantern(plain: boolean): Shape {
  const s = new Shape(BLANK);
  s.use(DARK).tube([[0, 0, 0], [0, -0.2, 0]], 0.006, 3, false);
  s.use({ color: '#c42a1f', rough: 0.55, glow: 0.12 }).ball([0, -0.42, 0], [0.26, 0.2, 0.26], plain ? 8 : 12, plain ? 4 : 6, 0.12, 0.88);
  s.use({ color: '#d8a93a', rough: 0.4 });
  drum(s, 0, 0, -0.245, -0.2, 0.1, 8);
  drum(s, 0, 0, -0.64, -0.6, 0.1, 8);
  s.use({ color: '#d8862f', rough: 0.8 }).tube([[0, -0.64, 0], [0, -0.92, 0]], [0.018, 0.035], 5);
  return s;
}

function basin(): Shape {
  const s = new Shape(BLANK);
  s.use({ color: '#cfd4d2', rough: 0.4 }).box(-0.8, 0.78, -0.24, 0.8, 0.9, 0.24);
  s.use({ color: '#9fb5b8', rough: 0.4 }).box(-0.75, 0, -0.2, 0.75, 0.78, 0.14, false);
  s.use({ color: '#6f787a', rough: 0.3 }).box(-0.72, 0.9, -0.14, 0.72, 0.903, 0.2, false);
  for (const x of [-0.45, 0, 0.45]) s.use(STEEL).tube([[x, 0.9, -0.17], [x, 1.1, -0.17], [x, 1.12, -0.05], [x, 1.06, -0.02]], 0.014, 5, false);
  s.use({ color: '#bcd0d6', rough: 0.1, metal: 0.4 }).box(-0.75, 1.2, -0.24, 0.75, 1.8, -0.22);
  return s;
}

/** The red shade over a fishmonger's ice. It hangs from the origin. */
function fishLamp(plain: boolean): Shape {
  const s = new Shape(BLANK);
  s.use(DARK).tube([[0, 0, 0], [0, -0.62, 0]], 0.005, 3, false);
  s.use({ color: '#c0281e', rough: 0.4 }).tube([[0, -0.86, 0], [0, -0.7, 0], [0, -0.62, 0]], [0.2, 0.09, 0.05], plain ? 7 : 12, false);
  s.use({ color: '#ffd9a0', rough: 0.4, glow: 1.6 });
  drum(s, 0, 0, -0.87, -0.8, 0.19, plain ? 7 : 12, 0.1);
  return s;
}

/** Each model close up and from further off. Both have the same middle. */
export interface Model { near: BufferGeometry; far: BufferGeometry; turning?: BufferGeometry }

const build = (make: (plain: boolean) => Shape): Model => ({ near: make(false).build(), far: make(true).build() });
const buildFan = (make: (plain: boolean) => { still: Shape; turning: Shape }): Model => ({ near: make(false).still.build(), far: make(true).still.build(), turning: make(false).turning.build() });

export function createModels(tables: readonly TableName[]): Map<string, Model> {
  const out = new Map<string, Model>();
  for (const pair of Object.keys(PAIRS) as Pair[]) for (const table of tables) out.set(tableModel(table, pair), build((plain) => tableShape(table, pair, plain)));
  const fixtures: Record<FixtureName, Model> = {
    'wall-fan': buildFan(wallFan), 'ceiling-fan': buildFan(ceilingFan), 'tray-rack': build(trayRack), bins: build(bins),
    lantern: build(lantern), basin: build(basin), 'fish-lamp': build(fishLamp),
  };
  for (const [name, model] of Object.entries(fixtures)) out.set(fixtureModel(name as FixtureName), model);
  return out;
}
