/** The way from one spot to the next, along streets and paths. */
export interface Leg {
  metres: number;
  /** World x and z in turn, from the last spot to this one. */
  way: number[];
}

export interface DayRoute {
  start: { x: number; z: number; heading: number; y?: number };
  finds: { x: number; y: number; z: number }[];
  legs: Leg[];
}

/** Metres from a spot at which it is found, and most metres above or below it. As in the stories. */
export const FOUND = 8;
export const LEVEL = 2.5;

/** Metres further along the way that the arrow points at, so that it leads round corners and not into them. */
const AHEAD = 14;
/** Metres that a corner may be cut by, because there may be a wall in it, and from which on it is behind the rider. */
const CUT = 1.5;
const PASSED = 3;
/** Metres that make no difference between two parts of the way. */
const SAME = 3;

/** Which way to go from here, in radians clockwise from north, about how many metres are left, and how far off the way this is. */
export function guide({ way }: Leg, x: number, z: number): { heading: number; metres: number; off: number } {
  let [off, at, along, closest] = [Infinity, 0, 0, Infinity];
  for (let i = 0; i + 3 < way.length; i += 2) {
    const [ax, az, bx, bz] = [way[i]!, way[i + 1]!, way[i + 2]!, way[i + 3]!];
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const away = Math.hypot(ax + dx * t - x, az + dz * t - z);
    // Of two parts that are as near, the later one.
    if (away <= closest + SAME) [off, at, along] = [away, i, t];
    closest = Math.min(closest, away);
  }
  const onWay = { x: way[at]! + (way[at + 2]! - way[at]!) * along, z: way[at + 1]! + (way[at + 3]! - way[at + 1]!) * along };
  let left = off;
  // From far off, first the way back to the way.
  let ahead = Math.max(0, AHEAD - off);
  let target = onWay;
  let last = onWay;
  const corners: { x: number; z: number }[] = [];
  for (let i = at + 2; i + 1 < way.length; i += 2) {
    const next = { x: way[i]!, z: way[i + 1]! };
    const long = Math.hypot(next.x - last.x, next.z - last.z);
    left += long;
    if (ahead > 0 && long > 0) {
      const t = Math.min(1, ahead / long);
      const further = { x: last.x + (next.x - last.x) * t, z: last.z + (next.z - last.z) * t };
      if (corners.some((c) => Math.hypot(c.x - x, c.z - z) > PASSED && toLine(c, onWay, further) > CUT)) ahead = 0;
      else {
        target = further;
        ahead -= long;
        corners.push(next);
      }
    }
    last = next;
  }
  return { heading: Math.atan2(target.x - x, -(target.z - z)), metres: left, off };
}

/** Metres from a point to the straight line between two others. */
function toLine(p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }): number {
  const long = Math.hypot(b.x - a.x, b.z - a.z);
  return long < 0.1 ? Math.hypot(p.x - a.x, p.z - a.z) : Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / long;
}

const SIDES = ['ahead', 'ahead on the right', 'to the right', 'behind you, on the right', 'behind you', 'behind you, on the left', 'to the left', 'ahead on the left'] as const;

/** Degrees between two ways the arrow can point. In steps, so that it doesn't quiver. */
const NOTCH = 15;

/** Degrees clockwise from straight ahead, for an arrow. */
export const turnTo = (heading: number, facing: number): number => (((Math.round(((heading - facing) * 180) / Math.PI / NOTCH) * NOTCH) % 360) + 360) % 360;

/** Such as "About 250 m, ahead on the left". */
export function inWords(metres: number, turn: number): string {
  if (metres < 30) return 'Very close now';
  const about = metres >= 950 ? `${(metres / 1000).toFixed(1)} km` : `${Math.max(50, Math.round(metres / 50) * 50)} m`;
  return `About ${about}, ${SIDES[Math.round(turn / 45) % 8]}`;
}
