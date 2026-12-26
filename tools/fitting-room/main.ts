/**
 * People side by side, to judge clothes and poses without riding around to find
 * them. Run `npm run dev` and open /tools/fitting-room/. Options: ?role=office,
 * ?seed=2, ?detail=0 to 3, ?away=6 (metres), ?count=9, ?zoom=2, ?turn=180 (degrees), ?poses, ?apron,
 * ?x= and ?y= to look at one spot. ?sport=track, football or swim shows a place for sport after
 * ?after=20 seconds, from ?x=, ?y=, ?z= towards ?tx=, ?tz=.
 */
import { DirectionalLight, HemisphereLight, Color, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer } from 'three';
import { SUN_COLOUR, SUN_DIRECTION, SUN_STRENGTH } from '../../src/look/sky.ts';
import { sculpt } from '../../src/modules/people/body.ts';
import { PeopleView, type Figure } from '../../src/modules/people/draw.ts';
import { dress, poseBits, withPiece, type Role } from '../../src/modules/people/looks.ts';
import type { Arms, Legs, Piece } from '../../src/modules/people/pieces.ts';
import { BallView } from '../../src/modules/people/ball.ts';
import { randomFrom } from '../../src/modules/people/random.ts';
import { play } from './sport.ts';

const params = new URLSearchParams(location.search);
const number = (name: string, otherwise: number): number => Number(params.get(name) ?? otherwise);
const ROLES: Role[] = ['office', 'resident', 'elder', 'student', 'tourist', 'evening', 'jogger', 'child'];
const POSES: [Legs, Arms, Arms, Piece?][] = [
  ['walk', 'swing', 'swing'], ['jog', 'jog', 'jog'], ['walk', 'swing', 'phone', 'phone'], ['walk', 'swing', 'umbrella', 'umbrella'], ['walk', 'photo', 'photo'],
  ['walk', 'swing', 'wave'], ['walk', 'strap', 'swing', 'tote'], ['walk', 'talk', 'talk'], ['walk', 'pocket', 'pocket'], ['walk', 'swing', 'hip'], ['walk', 'clasp', 'clasp'], ['walk', 'fold', 'fold'], ['walk', 'swing', 'swing'], ['sit', 'table', 'table'], ['sit', 'table', 'eat'], ['sit', 'table', 'eat'], ['cycle', 'handlebar', 'handlebar', 'bicycle'],
];

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new Scene();
scene.background = new Color('#b9c6cc');
const sun = new DirectionalLight(SUN_COLOUR, SUN_STRENGTH * 0.6);
const front = SUN_DIRECTION.clone().set(-0.55, 0.62, 0.6).normalize();
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.normalBias = 0.01;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 60 });
scene.add(sun, sun.target, new HemisphereLight('#dfeaf4', '#a39c8c', 1.7));
const floor = new Mesh(new PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#a9a39a' }));
floor.receiveShadow = true;
scene.add(floor);

const poses = params.has('poses');
const count = poses ? POSES.length : number('count', 9);
const role = params.get('role') as Role | null;
const gap = poses || role === 'cyclist' || role === 'courier' ? 1.5 : 0.95;
const figures: Figure[] = Array.from({ length: count }, (_, i) => {
  const look = dress(role ?? ROLES[i % ROLES.length]!, randomFrom(number('seed', 1) * 1000 + i * 7));
  let { legs, left, right } = look;
  let lean = look.stoop;
  if (poses) {
    const [l, a, b, piece] = POSES[i]!;
    look.mask = withPiece(withPiece(withPiece(withPiece(look.mask, 'umbrella', false), 'phone', false), 'bicycle', false), 'tote', false);
    if (piece) look.mask = withPiece(look.mask, piece);
    [legs, left, right] = [l, a, b];
    lean = l === 'cycle' ? 0.52 : l === 'jog' ? 0.1 : 0.02;
  }
  const still = left === 'photo' || right === 'wave' || left === 'talk' || (poses && i > 7) || legs === 'sit';
  return {
    look, pose: poseBits(legs, left, right, look.pattern), x: (i - (count - 1) / 2) * gap, y: legs === 'sit' ? -0.38 : 0, z: 0,
    yaw: ((number('turn', 155) + (poses ? 20 : 0)) * Math.PI) / 180, phase: number('phase', i * 0.9), stride: still ? 0 : 1, lean, headTurn: 0,
    headTilt: right === 'phone' ? -0.4 : 0, sunlit: 1,
  };
});
if (params.has('apron')) {
  for (const f of figures) {
    Object.assign(f.look, { pattern: 'apron', accent: 0x2b3a55 });
    f.look.mask = withPiece(withPiece(f.look.mask, 'drape', false), 'cap', (f.look.mask >>> 16 & 3) === 0);
    f.pose = poseBits('walk', 'swing', 'talk', 'apron');
    f.stride = 0;
  }
}
const view = new PeopleView(front);
view.furnish(([0, 1, 2, 3] as const).map(sculpt));
scene.add(view.group);
// `away` shows them as they are drawn that many metres from the rider.
view.show(figures, figures.map(() => number('away', [0, 20, 40, 90][number('detail', 0)]!)));

const camera = new PerspectiveCamera(24, innerWidth / innerHeight, 0.1, 300);
const zoom = number('zoom', 1);
camera.position.set(number('x', 0), number('y', 1.5), ((count * gap) / camera.aspect / 2 / Math.tan(Math.PI / 15) + 0.8) / zoom);
camera.lookAt(number('x', 0), number('y', zoom > 1.6 ? 1.32 : 0.98), 0);
sun.position.copy(front).multiplyScalar(25);
const sport = params.get('sport');
if (sport) {
  const { people, x, z } = play(sport, number('after', 20));
  const ball = new BallView();
  ball.show(people.balls(), x, z, 0);
  scene.add(ball.mesh);
  camera.fov = 40;
  camera.updateProjectionMatrix();
  camera.position.set(x + number('x', 0), number('y', 1.6), z + number('z', 0));
  camera.lookAt(x + number('tx', 0), number('ty', 0.8), z + number('tz', -10));
  floor.position.set(x, 0, z);
  floor.material.color.set(sport === 'swim' ? '#3f9fb5' : sport === 'football' ? '#5d7f3c' : '#a2513f');
  sun.target.position.set(x + number('tx', 0), 0, z + number('tz', -10));
  sun.position.add(sun.target.position);
  const from = (p: Figure): number => Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
  const near = [...people.list].sort((a, b) => from(a) - from(b));
  view.show(near, near.map(from));
}
renderer.render(scene, camera);
console.log(`${renderer.info.render.calls} draws, ${renderer.info.render.triangles} triangles`);
document.body.dataset.ready = 'yes';
