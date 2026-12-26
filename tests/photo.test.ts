import { existsSync, readFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { pieces } from '../src/core/pieces.ts';
import type { Blocker, World } from '../src/core/module.ts';
import { fovFor, linkTo, shotIn, type Shot } from '../src/modules/photo/link.ts';
import { CameraRig } from '../src/modules/photo/rig.ts';
import { fileName, savesByHolding, smallerAfterEnd } from '../src/modules/photo/save.ts';
import { boxFov, boxIn, pictureSize } from '../src/modules/photo/shapes.ts';
import { LANDMARKS, pageFor } from '../src/modules/photo/landmarks.ts';
import { landmarkPage, withSite } from '../tools/photo/site.ts';
import { svy21ToWorld, wgs84ToSvy21 } from '../src/world/grid.ts';
import { SURFACES } from '../src/world/surfaces.ts';

const shot: Shot = { east: 3.25, up: 2.5, south: -4, heading: 1, pitch: -0.2, fov: 48, aspect: 1.78 };
const spot = { x: 120.4, y: 6.2, z: -80.7, heading: -Math.PI / 2, time: 'night' } as const;

test('a link leads back to the same place, direction, time and view', () => {
  const params = new URL(linkTo('https://example.org/ride/', spot, shot)).searchParams;
  const [lat, lon, height] = params.get('at')!.split(',').map(Number);
  const { e, n } = wgs84ToSvy21(lat!, lon!);
  const { x, z } = svy21ToWorld(e, n);
  expect(Math.hypot(x - spot.x, z - spot.z)).toBeLessThan(0.15);
  expect(height).toBe(6.2);
  expect(params.get('heading')).toBe('270');
  expect(params.get('time')).toBe('night');
  const back = shotIn(params)!;
  for (const key of Object.keys(shot) as (keyof Shot)[]) expect(back[key]).toBeCloseTo(shot[key], 1);
});

test('a link holds nothing else from the address of the page', () => {
  const link = linkTo('https://example.org/ride/?stats&name=someone&at=1,2#here', { ...spot, time: 'morning' });
  expect(link).toMatch(/^https:\/\/example\.org\/ride\/\?at=[\d.]+,[\d.]+,6\.2&heading=270$/);
});

test('views that make no sense are ignored', () => {
  for (const view of ['', '1,2,3', '1,2,3,4,5,6,x', '0,0,0,0,0,500,1', '0,0,0,0,0,50,0']) {
    expect(shotIn(new URLSearchParams({ at: '1,2', view }))).toBeNull();
  }
  expect(shotIn(new URLSearchParams({ view: '0,0,0,0,0,50,1' }))).toBeNull();
});

test('a wide view still fits across a tall phone, up to a limit', () => {
  expect(fovFor({ fov: 50, aspect: 1.78 }, 1.78)).toBeCloseTo(50);
  expect(fovFor({ fov: 50, aspect: 1 }, 2)).toBeCloseTo(50);
  const half = (degrees: number) => Math.tan((degrees * Math.PI) / 360);
  expect(half(fovFor({ fov: 30, aspect: 1.78 }, 0.5)) * 0.5).toBeCloseTo(half(30) * 1.78);
  expect(fovFor({ fov: 80, aspect: 1.78 }, 0.46)).toBe(100);
});

test('the picture is what the frame shows', () => {
  const window = { width: 1600, height: 900 };
  const square = boxIn(window, 1);
  expect(square).toEqual({ width: 900, height: 900 });
  expect(boxFov(60, window, square)).toBeCloseTo(60);
  const wide = boxIn({ width: 400, height: 800 }, 16 / 9);
  expect(wide.height).toBeCloseTo(225);
  expect(boxFov(60, { width: 400, height: 800 }, wide)).toBeLessThan(20);
  expect(pictureSize({ width: 1600, height: 900 }, 3840)).toEqual({ width: 3840, height: 2160 });
  expect(pictureSize({ width: 390, height: 844 }, 2880).height).toBe(2880);
});

test('files are named after the place, without letters that some systems refuse', () => {
  expect(fileName('Haji Lane', 'night')).toBe('ride-around-singapore-haji-lane-night.jpg');
  expect(fileName(null, 'morning')).toBe('ride-around-singapore.jpg');
  expect(fileName('Café’s / Row', 'dusk')).toBe('ride-around-singapore-cafes-row-dusk.jpg');
});

const surface = SURFACES[2]!;
/** A building from x = 4 to 14, and flat ground at 3 m. */
const building: Blocker = { kind: 'ring', points: new Float32Array([4, -200, 14, -200, 14, 200, 4, 200]), bottom: 3, top: 23 };
const world: Pick<World, 'groundAt' | 'blockersNear'> = {
  groundAt: () => ({ height: 3, surface, nx: 0, ny: 1, nz: 0, deck: false }),
  blockersNear: () => [building],
};
const rider = { position: new Vector3(0, 3, 0), heading: 0 };
function pickedUp(): CameraRig {
  const camera = new PerspectiveCamera(70);
  camera.position.set(0, 4.345, -0.405);
  const rig = new CameraRig(world);
  rig.pickUp(camera, rider);
  return rig;
}
const go = (rig: CameraRig, right: number, up: number, forward: number, seconds = 60) => {
  for (let i = 0; i < seconds * 30; i++) rig.update(1 / 30, { right, up, forward, fast: true });
};

test('the camera stays out of buildings and slides along them', () => {
  const rig = pickedUp();
  go(rig, 1, 0, 0.4, 4);
  expect(rig.position.x).toBeLessThan(4);
  expect(rig.position.x).toBeGreaterThan(3);
  expect(rig.position.z).toBeLessThan(-10);
});

test('the camera can fly over a building, but not far away or into the ground', () => {
  const rig = pickedUp();
  go(rig, 0, 1, 0);
  expect(rig.position.y).toBeCloseTo(63);
  go(rig, 1, 0, 0);
  expect(rig.position.x).toBeCloseTo(60);
  go(rig, 0, -1, 0);
  expect(rig.position.y).toBeCloseTo(3.25);
});

test('the camera jumps between the eyes of the rider and the outside of their body', () => {
  const eyes = new Vector3(0, 4.345, -0.405);
  const toBody = (p: Vector3) => p.distanceTo(new Vector3(eyes.x, Math.min(eyes.y, Math.max(eyes.y - 0.8, p.y)), eyes.z));
  for (const [right, up, forward] of [[0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, 1, 0], [0.3, -0.8, -0.3]] as const) {
    const rig = pickedUp();
    expect(rig.position.distanceTo(eyes)).toBeCloseTo(0);
    rig.update(1 / 60, { right, up, forward, fast: false });
    expect(toBody(rig.position)).toBeCloseTo(0.72);
  }
  const down = pickedUp();
  down.update(1 / 60, { right: 0, up: -1, forward: 0, fast: false });
  expect(down.position.distanceTo(eyes)).toBeCloseTo(0);

  // Back towards the rider from behind: never inside.
  const rig = pickedUp();
  go(rig, 0, 0, -1, 1);
  for (let i = 0; i < 200; i++) {
    rig.update(1 / 60, { right: 0.05, up: 0, forward: 1, fast: false });
    expect(toBody(rig.position)).toBeGreaterThan(0.7199);
  }

  // A link made from the rider's own view opens there, even if they sit a little differently now.
  rig.goTo({ ...shot, east: 0.1, up: 1.3, south: -0.5 }, 50, rider);
  expect(rig.position.distanceTo(eyes)).toBeCloseTo(0);
});

test('a link cannot put the camera inside a building', () => {
  const rig = new CameraRig(world);
  rig.goTo({ ...shot, east: 9, up: 1.5, south: 0 }, 50, rider);
  expect(rig.position.x).toBeLessThan(4);
  rig.goTo(shot, 50, rider);
  expect(rig.position.z).toBeCloseTo(-4);
  expect(rig.shot(50, 1.78).east).toBeCloseTo(shot.east);
  expect(rig.shot(50, 1.78).up).toBeCloseTo(shot.up);
});

test('the build puts full addresses in the tags for social sites', () => {
  const html = readFileSync('index.html', 'utf8');
  for (const site of ['https://example.org/ride', 'https://example.org/ride/', 'example.org/ride']) {
    const out = withSite(html, site);
    expect(out).toContain('<meta property="og:image" content="https://example.org/ride/photo/card.jpg" />');
    expect(out).toContain('<meta name="twitter:image" content="https://example.org/ride/photo/card.jpg" />');
    expect(out).toContain('<meta property="og:url" content="https://example.org/ride/" />');
  }
  expect(existsSync('public/photo/card.jpg')).toBe(true);
});

test('every landmark has a page with its own picture, which leads to the ride', () => {
  expect(new Set(LANDMARKS.map((l) => l.slug)).size).toBe(LANDMARKS.length);
  for (const landmark of LANDMARKS) {
    const { slug, place } = landmark;
    // Folders of the build, so a page can't have these names.
    expect(['assets', 'packs', 'photo', 'tiles', 'screens', 'sound', 'music', 'look', 'shopfronts', 'map-data']).not.toContain(slug);
    expect(existsSync(`public/photo/places/${slug}.jpg`), slug).toBe(true);
    const out = landmarkPage(landmark, 'example.org/ride');
    expect(out).toContain(`<meta property="og:image" content="https://example.org/ride/photo/places/${slug}.jpg" />`);
    expect(out).toContain(`<meta property="og:url" content="https://example.org/ride/${slug}/" />`);

    const script = out.match(/<script>([^]*?)<\/script>/)![1]!;
    const goes = (search: string): URL => {
      let to = '';
      new Function('location', script)({ search, replace: (url: string) => (to = url) });
      return new URL(to, `https://example.org/ride/${slug}/`);
    };
    // Also when a social site has added something to the link.
    for (const url of [goes(''), goes('?fbclid=1')]) {
      expect(url.pathname).toBe('/ride/');
      const [lat, lon] = url.searchParams.get('at')!.split(',').map(Number);
      const { e, n } = wgs84ToSvy21(lat!, lon!);
      const { x, z } = svy21ToWorld(e, n);
      expect(Math.hypot(x - place.x, z - place.z)).toBeLessThan(0.2);
      expect(url.searchParams.has('fbclid')).toBe(false);
    }
    expect(goes('?at=1.3,103.8&heading=9').search).toBe('?at=1.3,103.8&heading=9');
  }
});

test('a link made near a landmark shows its picture, and others the usual one', () => {
  const { x, z } = LANDMARKS.find((l) => l.slug === 'merlion-park')!.place;
  const page = 'https://example.org/ride/?at=1,2';
  expect(linkTo(pageFor(page, { x: x + 50, z }), spot)).toMatch(/^https:\/\/example\.org\/ride\/merlion-park\/\?at=/);
  expect(pageFor(page, { x: x + 5000, z: z + 9000 })).toBe('https://example.org/ride/');
});

test('the pieces of a picture join up without gaps, and none keeps its own edge', () => {
  for (const [length, canvas, margin] of [[2048, 664, 54], [946, 390, 54], [3840, 2560, 116], [500, 664, 54]] as const) {
    const all = pieces(length, canvas, margin);
    expect(all[0]!.from).toBe(0);
    expect(all.at(-1)!.to).toBe(length);
    all.forEach(({ at, from, to }, i) => {
      if (i) expect(from).toBe(all[i - 1]!.to);
      expect(to).toBeGreaterThan(from);
      expect(from - at).toBeGreaterThanOrEqual(i ? margin : 0);
      expect(at + canvas - to).toBeGreaterThanOrEqual(i < all.length - 1 ? margin : 0);
    });
  }
});

test('after a phone has ended the page over a picture, the next one is smaller', () => {
  const kept = new Map<string, string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  const clock = { now: 1_000_000 };
  const visit = (cameBack: boolean) => smallerAfterEnd(cameBack, 2048, () => store, clock.now);
  const first = visit(false);
  first.trying();
  first.done();
  expect(visit(true)).toMatchObject({ longest: 2048, wasEnded: false });
  first.trying();
  const second = visit(true);
  expect(second).toMatchObject({ longest: 1024, wasEnded: true });
  second.trying();
  expect(visit(true).longest).toBe(1024);
  expect(visit(false)).toMatchObject({ longest: 1024, wasEnded: false });
  clock.now += 25 * 60 * 60_000;
  expect(visit(false).longest).toBe(2048);
});

test('only iPhones and iPads save a picture with a finger held on it', () => {
  const is = (userAgent: string, maxTouchPoints: number) => savesByHolding({ userAgent, maxTouchPoints } as Navigator);
  expect(is('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) CriOS/140.0', 5)).toBe(true);
  expect(is('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 5)).toBe(true);
  expect(is('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 0)).toBe(false);
  expect(is('Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140.0', 5)).toBe(false);
});
