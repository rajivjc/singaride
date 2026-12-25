/**
 * The bones of each animal, shared by the sculptor in tools/animals and the
 * code that moves the result. Change a number here and run `npm run animals:model`.
 *
 * Metres, standing at rest on y = 0 and facing -z. The right side is +x.
 */
export type P3 = readonly [x: number, y: number, z: number];
export interface Bone {
  name: string;
  /** Index of the bone it hangs from, or -1. Parents always come first. */
  parent: number;
  /** The joint it turns about, and the far end of what it moves. */
  at: P3;
  to: P3;
  /** Thickness of the body around it. The sculptor uses it to share out the skin. */
  girth: number;
}
export type Rig = readonly Bone[];
export const KINDS = ['mynah', 'pigeon', 'egret', 'otter', 'cat'] as const;
export type Kind = (typeof KINDS)[number];
/** The most bones an animal may have. The table on the graphics card has room for this many. */
export const MOST_BONES = 26;

type Row = [name: string, parent: string | null, at: P3, to: P3, girth: number];
function rig(rows: Row[]): Rig {
  const names = rows.map(([name]) => name);
  return rows.map(([name, parent, at, to, girth]) => ({ name, parent: parent === null ? -1 : names.indexOf(parent), at, to, girth }));
}
const mirror = ([x, y, z]: P3): P3 => [-x, y, z];
/** A right-hand limb and its reflection. Names end in R and L. */
const pair = (rows: Row[]): Row[] => (['L', 'R'] as const).flatMap((s) => rows.map(([name, parent, at, to, girth]): Row => [
  name + s, rows.some((r) => r[0] === parent) ? parent + s : parent, s === 'R' ? at : mirror(at), s === 'R' ? to : mirror(to), girth,
]));

export interface FourLegs {
  shoulder: P3; elbow: P3; wrist: P3; fingers: P3;
  hip: P3; knee: P3; hock: P3; toes: P3;
}
export const CAT: FourLegs = {
  shoulder: [0.036, 0.205, -0.135], elbow: [0.043, 0.135, -0.105], wrist: [0.04, 0.034, -0.12], fingers: [0.04, 0.01, -0.15],
  hip: [0.036, 0.215, 0.125], knee: [0.052, 0.137, 0.082], hock: [0.044, 0.075, 0.172], toes: [0.044, 0.01, 0.135],
};
/** Where a cat's right eye is and looks. The shader draws the iris there. */
export const CAT_EYE = { at: [0.0176, 0.3045, -0.2625] as P3, gaze: [0.42, 0.05, -1] as P3, radius: 0.0089 };
export const OTTER: FourLegs = {
  shoulder: [0.054, 0.18, -0.19], elbow: [0.068, 0.115, -0.155], wrist: [0.066, 0.035, -0.18], fingers: [0.068, 0.01, -0.232],
  hip: [0.054, 0.2, 0.175], knee: [0.078, 0.135, 0.12], hock: [0.066, 0.062, 0.215], toes: [0.07, 0.01, 0.155],
};
const legs = (l: FourLegs, girth: number): Row[] => [
  ...pair([['upperF', 'chest', l.shoulder, l.elbow, girth * 1.3], ['lowerF', 'upperF', l.elbow, l.wrist, girth], ['pawF', 'lowerF', l.wrist, l.fingers, girth]]),
  ...pair([['thighB', 'hips', l.hip, l.knee, girth * 1.7], ['shinB', 'thighB', l.knee, l.hock, girth], ['footB', 'shinB', l.hock, l.toes, girth]]),
];

export interface TwoLegs { hip: P3; ankle: P3; toes: P3; shoulder: P3; wrist: P3; tip: P3 }
export const MYNAH: TwoLegs = {
  hip: [0.016, 0.082, 0.012], ankle: [0.019, 0.043, 0.02], toes: [0.019, 0.004, 0.004],
  shoulder: [0.026, 0.142, -0.028], wrist: [0.1, 0.142, -0.036], tip: [0.225, 0.142, -0.01],
};
export const PIGEON: TwoLegs = {
  hip: [0.024, 0.078, 0.012], ankle: [0.027, 0.036, 0.026], toes: [0.027, 0.005, 0.006],
  shoulder: [0.042, 0.15, -0.045], wrist: [0.155, 0.15, -0.062], tip: [0.33, 0.15, -0.01],
};
export const EGRET: TwoLegs = {
  hip: [0.026, 0.285, 0.03], ankle: [0.028, 0.15, 0.052], toes: [0.028, 0.006, 0.02],
  shoulder: [0.05, 0.365, -0.055], wrist: [0.235, 0.365, -0.085], tip: [0.47, 0.365, 0.0],
};
const bird = (b: TwoLegs, neck: P3[], bill: P3, tail: [P3, P3], leg: number): Row[] => {
  const [low, mid, high, head] = neck as [P3, P3, P3, P3];
  return [
    ['body', null, [0, b.hip[1] + (b.shoulder[1] - b.hip[1]) * 0.35, 0.01], [0, b.shoulder[1], b.shoulder[2]], leg * 6],
    ['neck1', 'body', low, mid, leg * 4],
    ['neck2', 'neck1', mid, high, leg * 3.5],
    ['neck3', 'neck2', high, head, leg * 3.2],
    ['head', 'neck3', head, bill, leg * 3],
    ['jaw', 'head', [0, head[1], head[2] - 0.008], bill, 0],
    ['eyes', 'head', head, head, 0],
    ['tail', 'body', tail[0], tail[1], 0],
    ...pair([
      // The folded wing, and an open one that takes its place in flight.
      ['fold', 'body', b.shoulder, b.shoulder, 0],
      ['wing', 'body', b.shoulder, b.wrist, 0],
      ['hand', 'wing', b.wrist, b.tip, 0],
      ['thigh', 'body', b.hip, b.ankle, leg],
      ['shank', 'thigh', b.ankle, b.toes, leg],
      ['foot', 'shank', b.toes, [b.toes[0], 0, b.toes[2] - 0.02], leg],
    ]),
  ];
};

export const RIGS: Record<Kind, Rig> = {
  mynah: rig(bird(MYNAH, [[0, 0.142, -0.032], [0, 0.156, -0.042], [0, 0.17, -0.049], [0, 0.183, -0.054]], [0, 0.18, -0.098], [[0, 0.088, 0.05], [0, 0.03, 0.118]], 0.004)),
  pigeon: rig(bird(PIGEON, [[0, 0.155, -0.058], [0, 0.176, -0.075], [0, 0.198, -0.086], [0, 0.22, -0.093]], [0, 0.212, -0.137], [[0, 0.1, 0.08], [0, 0.066, 0.2]], 0.006)),
  egret: rig(bird(EGRET, [[0, 0.375, -0.09], [0, 0.42, -0.135], [0, 0.475, -0.108], [0, 0.545, -0.1]], [0, 0.545, -0.23], [[0, 0.3, 0.11], [0, 0.255, 0.21]], 0.0075)),
  cat: rig([
    ['hips', null, [0, 0.215, 0.11], [0, 0.21, 0.165], 0.052],
    ['spine', 'hips', [0, 0.22, 0.045], [0, 0.215, -0.02], 0.056],
    ['chest', 'spine', [0, 0.215, -0.055], [0, 0.205, -0.14], 0.056],
    ['neck', 'chest', [0, 0.235, -0.165], [0, 0.275, -0.205], 0.036],
    ['head', 'neck', [0, 0.285, -0.212], [0, 0.295, -0.29], 0.036],
    ['jaw', 'head', [0, 0.279, -0.235], [0, 0.268, -0.285], 0],
    ['eyes', 'head', [0, 0.3, -0.245], [0, 0.3, -0.245], 0],
    ['earL', 'head', [-0.026, 0.322, -0.228], [-0.036, 0.36, -0.228], 0],
    ['earR', 'head', [0.026, 0.322, -0.228], [0.036, 0.36, -0.228], 0],
    ['tail1', 'hips', [0, 0.228, 0.172], [0, 0.225, 0.235], 0.013],
    ['tail2', 'tail1', [0, 0.225, 0.235], [0, 0.215, 0.3], 0.011],
    ['tail3', 'tail2', [0, 0.215, 0.3], [0, 0.205, 0.36], 0.01],
    ['tail4', 'tail3', [0, 0.205, 0.36], [0, 0.2, 0.42], 0.009],
    ...legs(CAT, 0.013),
  ]),
  otter: rig([
    ['hips', null, [0, 0.21, 0.15], [0, 0.19, 0.235], 0.068],
    ['spine', 'hips', [0, 0.228, 0.05], [0, 0.222, -0.05], 0.072],
    ['chest', 'spine', [0, 0.212, -0.075], [0, 0.198, -0.2], 0.066],
    ['neck', 'chest', [0, 0.2, -0.235], [0, 0.206, -0.3], 0.054],
    ['head', 'neck', [0, 0.205, -0.33], [0, 0.205, -0.43], 0.05],
    ['jaw', 'head', [0, 0.19, -0.35], [0, 0.18, -0.43], 0],
    ['eyes', 'head', [0, 0.215, -0.39], [0, 0.215, -0.39], 0],
    ['earL', 'head', [-0.048, 0.226, -0.338], [-0.056, 0.236, -0.336], 0],
    ['earR', 'head', [0.048, 0.226, -0.338], [0.056, 0.236, -0.336], 0],
    ['tail1', 'hips', [0, 0.165, 0.255], [0, 0.125, 0.365], 0.034],
    ['tail2', 'tail1', [0, 0.125, 0.365], [0, 0.088, 0.475], 0.026],
    ['tail3', 'tail2', [0, 0.088, 0.475], [0, 0.06, 0.585], 0.019],
    ['tail4', 'tail3', [0, 0.06, 0.585], [0, 0.046, 0.7], 0.012],
    ...legs(OTTER, 0.02),
  ]),
};

/** What the shader draws on a surface. The model file stores the index. */
export const TEXTURES = ['plain', 'fur', 'down', 'blade', 'eye', 'sheen', 'bar'] as const;
export type Texture = (typeof TEXTURES)[number];
