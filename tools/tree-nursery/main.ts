/**
 * Every plant side by side, to judge looks without riding around to find them.
 * Run `npm run dev` and open /tools/tree-nursery/. Options: ?kind=rain,coconut for some
 * kinds, ?detail=0, 1 or 2 for its distant models.
 */
import {
  Color, DirectionalLight, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial,
  PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer,
} from 'three';
import { KINDS, KIND_IDS, type KindId } from '../../src/modules/trees/catalogue.ts';
import { paintLeafPixels } from '../../src/modules/trees/leaves.ts';
import { createPlantMaterial } from '../../src/modules/trees/material.ts';
import { growModels } from '../../src/modules/trees/species.ts';

const params = new URLSearchParams(location.search);
const only = params.get('kind')?.split(',') as KindId[] | undefined;
const detail = Number(params.get('detail') ?? 0);
const kinds = only ?? KIND_IDS;

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new Scene();
scene.background = new Color('#cfdfe3');
const sun = new DirectionalLight('#fff3dc', 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 60, bottom: -60, far: 400 });
scene.add(sun, sun.target, new HemisphereLight('#dcebf2', '#8a8873', 1.5));
const floor = new Mesh(new PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: '#7fa35c' }));
floor.receiveShadow = true;
scene.add(floor);

const { material, fill } = createPlantMaterial(renderer.toneMapping);
fill(paintLeafPixels());
let x = 0;
let tallest = 0;
for (const id of kinds) {
  const models = growModels(id);
  console.log(id, models.map((m) => m.index!.count / 3).join(' '));
  const mesh = new InstancedMesh(models[detail]!, material, 1);
  x += KINDS[id].crown;
  mesh.setMatrixAt(0, new Matrix4().makeTranslation(x, 0, 0));
  x += KINDS[id].crown + 1.5;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  tallest = Math.max(tallest, KINDS[id].height);
}
const camera = new PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 1000);
const distance = Math.max(x / camera.aspect, tallest * 1.25) / 2 / Math.tan(Math.PI / 12) + 8;
camera.position.set(x / 2, only ? 2.5 : 10, distance);
camera.lookAt(x / 2, tallest * 0.45, 0);
sun.target.position.set(x / 2, 0, 0);
sun.position.set(x / 2 + 90, 170, 60);
renderer.render(scene, camera);
document.body.dataset.ready = 'yes';
