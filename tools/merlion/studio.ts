/** Shows the sculpture on its own: run `npm run dev` and open /tools/merlion/. Drag to turn it. */
import { BufferAttribute, BufferGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { unpackTile } from '../../src/world/tilefile.ts';

const url = new URL('./merlion.bin', import.meta.url);
const tile = await unpackTile(await (await fetch(url)).arrayBuffer());
const scene = new Scene();
scene.background = new Color('#8fa9b8');
const sun = new DirectionalLight('#fff1d8', 2.6);
sun.position.set(3, 6, 5);
scene.add(sun, new HemisphereLight('#cfe2f2', '#8b8473', 1.3));
const stone = new MeshLambertMaterial({ vertexColors: true });
const wanted = new URLSearchParams(location.search).has('cub') ? ['cub', 'cub-mane', 'cub-scales'] : ['statue', 'mane', 'scales'];
for (const part of tile.meshes!) {
  if (!wanted.includes(part.material)) continue;
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(part.position, 3));
  shape.setAttribute('color', new BufferAttribute(part.color!, 3));
  shape.setIndex(new BufferAttribute(part.index, 1));
  shape.setAttribute('normal', new BufferAttribute(part.normal!, 3));
  scene.add(new Mesh(shape, stone));
}
const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
document.body.append(renderer.domElement);
const camera = new PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 100);
const controls = new OrbitControls(camera, renderer.domElement);
const show = (x: number, y: number, z: number, height: number): void => {
  camera.position.set(x, y, z);
  controls.target.set(0, height, 0);
  controls.update();
  renderer.render(scene, camera);
};
show(9, 4, 12, 4.3);
controls.addEventListener('change', () => renderer.render(scene, camera));
Object.assign(window, { show });
