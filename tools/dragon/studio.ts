/** Shows the dragon playground on its own: run `npm run dev` and open /tools/dragon/. Drag to turn it. */
import { BufferAttribute, BufferGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { drawSolid, drawSteel, type Detail } from '../../src/modules/dragon/model.ts';
import type { Lines } from '../../src/modules/dragon/pen.ts';
import { createDragonMaterial } from '../../src/modules/dragon/surface.ts';

const scene = new Scene();
scene.background = new Color('#b9c6cf');
const sun = new DirectionalLight('#fff1d8', 1.5);
sun.position.set(-6, 14, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
sun.shadow.normalBias = 0.02;
scene.add(sun, new HemisphereLight('#e4ecf2', '#8b8473', 2.2));
const lawn = new Mesh(new PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: '#5d7a35' }));
lawn.receiveShadow = true;
scene.add(lawn);
const material = createDragonMaterial();
const mesh = (lines: Lines): Mesh => {
  const g = new BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['kind', 1]] as const) g.setAttribute(name, new BufferAttribute(lines[name], size));
  g.setIndex(new BufferAttribute(lines.index, 1));
  const m = new Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
};
mesh(drawSolid());
const detail = (new URLSearchParams(location.search).get('detail') ?? 'near') as Detail;
mesh(drawSteel(detail));

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.setSize(innerWidth, innerHeight);
document.body.append(renderer.domElement);
const camera = new PerspectiveCamera(45, innerWidth / innerHeight, 0.05, 200);
const controls = new OrbitControls(camera, renderer.domElement);
const show = (from: [number, number, number], to: [number, number, number], fov = 45): void => {
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.position.set(...from);
  controls.target.set(...to);
  controls.update();
  renderer.render(scene, camera);
};
show([9, 1.7, 8], [0.5, 1.8, 0]);
controls.addEventListener('change', () => renderer.render(scene, camera));
Object.assign(window, { show, camera, renderer, scene });
