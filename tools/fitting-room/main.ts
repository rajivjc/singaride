/**
 * People side by side, to judge clothes and poses without riding around to find
 * them. Run `npm run dev` and open /tools/fitting-room/. Options: ?role=office,
 * ?seed=2, ?detail=0 to 3, ?count=9, ?zoom=2, ?turn=180 (degrees), ?poses,
 * ?x= and ?y= to look at one spot.
 */
import { DirectionalLight, HemisphereLight, Color, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer } from 'three';
import { SUN_COLOUR, SUN_DIRECTION, SUN_STRENGTH } from '../../src/look/sky.ts';
import { PeopleView, type Figure } from '../../src/modules/people/draw.ts';
import { dress, poseBits, withPiece, type Role } from '../../src/modules/people/looks.ts';
import type { Arms, Legs, Piece } from '../../src/modules/people/pieces.ts';
import { randomFrom } from '../../src/modules/people/random.ts';

const params = new URLSearchParams(location.search);
const number = (name: string, otherwise: number): number => Number(params.get(name) ?? otherwise);
const ROLES: Role[] = ['office', 'resident', 'elder', 'student', 'tourist', 'evening', 'jogger', 'child'];
const POSES: [Legs, Arms, Arms, Piece?][] = [
  ['walk', 'swing', 'swing'], ['jog', 'jog', 'jog'], ['walk', 'swing', 'phone', 'phone'], ['walk', 'swing', 'umbrella', 'umbrella'], ['walk', 'photo', 'photo'],
  ['walk', 'swing', 'wave'], ['walk', 'strap', 'swing', 'tote'], ['walk', 'talk', 'talk'], ['walk', 'pocket', 'pocket'], ['walk', 'swing', 'hip'], ['walk', 'clasp', 'clasp'], ['walk', 'fold', 'fold'], ['walk', 'swing', 'swing'], ['sit', 'table', 'table'], ['cycle', 'handlebar', 'handlebar', 'bicycle'],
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
const view = new PeopleView(front);
scene.add(view.group);
view.show(figures, figures.map(() => [0, 20, 40, 90][number('detail', 0)]!));

const camera = new PerspectiveCamera(24, innerWidth / innerHeight, 0.1, 300);
const zoom = number('zoom', 1);
camera.position.set(number('x', 0), number('y', 1.5), ((count * gap) / camera.aspect / 2 / Math.tan(Math.PI / 15) + 0.8) / zoom);
camera.lookAt(number('x', 0), number('y', zoom > 1.6 ? 1.32 : 0.98), 0);
sun.position.copy(front).multiplyScalar(25);
renderer.render(scene, camera);
console.log(`${renderer.info.render.calls} draws, ${renderer.info.render.triangles} triangles`);
document.body.dataset.ready = 'yes';
