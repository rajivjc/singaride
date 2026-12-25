/** Every vehicle in a row, in the app's own light. Run `npm run dev` and open /tools/vehicles/. */
import { Color, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, Scene, Vector3, WebGLRenderer, type Material } from 'three';
import { createEnvironment } from '../../src/core/environment.ts';
import { createEmitter } from '../../src/core/events.ts';
import type { World } from '../../src/core/module.ts';
import { createRegistry } from '../../src/core/registry.ts';
import type { Detail } from '../../src/modules/traffic/cars.ts';
import { createPatchMaterial, createVehicleMaterial, createVehicleShadowMaterial, pack } from '../../src/modules/traffic/material.ts';
import { PAINTS, buildModels, type ModelName } from '../../src/modules/traffic/models.ts';
import { paintPatch, paintVehiclePictures } from '../../src/modules/traffic/pictures.ts';
import { createSurroundings } from '../../src/modules/traffic/surroundings.ts';
import { KINDS } from '../../src/modules/traffic/catalogue.ts';
import { Crowd } from '../../src/props/crowd.ts';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.setPixelRatio(devicePixelRatio);
const scene = new Scene();
const camera = new PerspectiveCamera(40, 1, 0.1, 1600);
const materials = createRegistry<Material>();
const environment = createEnvironment(renderer, scene, materials, createEmitter(), 'morning');
const ground = new Mesh(new PlaneGeometry(400, 400).rotateX(-Math.PI / 2), materials.get('road'));
ground.receiveShadow = true;
scene.add(ground);

const models = buildModels();
const params = new URLSearchParams(location.search);
const detail = (params.get('detail') ?? 'near') as Detail;
const names = Object.keys(models) as ModelName[];
const material = createVehicleMaterial(paintVehiclePictures(), createSurroundings());
const crowd = new Crowd('vehicles', names.flatMap((n) => Object.values(models[n])), material, createVehicleShadowMaterial(), 200);
const patch = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const patchMaterial = createPatchMaterial(paintPatch());
scene.add(crowd.mesh);
const colour = new Color();
const places: Record<string, number> = {};
crowd.begin();
let x = 0;
names.forEach((name, i) => {
  const kind = KINDS[name === 'bike' ? 'motorbike' : name];
  x += kind.width / 2;
  places[name] = x;
  colour.set(PAINTS[name][(i * 3) % PAINTS[name].length]![0]);
  if (name === 'taxi' || name.startsWith('b') || name === 'decker') colour.set(PAINTS[name][0]![0]);
  const awake = params.get('lamps') !== 'off';
  crowd.add(models[name][detail], new Matrix4().makeTranslation(x, 0, 0), colour.r, colour.g, colour.b, pack({ rolled: 0.03, steer: Number(params.get('steer') ?? 0), brake: params.has('brake'), left: false, right: params.has('brake'), free: true, awake, picture: i * 5 + 3 }));
  const dark = new Mesh(patch, patchMaterial);
  dark.scale.set(kind.width * 1.25, 1, kind.length * 1.08);
  dark.position.set(x, 0.01, 0);
  scene.add(dark);
  x += kind.width / 2 + 1.6;
});
crowd.end();
material.blink.value = 1;

/** Open road in every direction. */
const flat: World = { groundAt: () => null, blockersNear: () => [], addBlockerSource: () => () => {}, status: () => 'ready' };
const draw = (from: [number, number, number], to: [number, number, number], fov = 40): void => {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = fov;
  camera.position.set(...from);
  camera.lookAt(...to);
  camera.updateProjectionMatrix();
  environment.update({ position: new Vector3(to[0], 0, to[2]), heading: 0, speed: 0, bell: 0 }, flat, camera, 0.02);
  renderer.render(scene, camera);
};
const triangles = Object.fromEntries(names.map((n) => [n, Object.fromEntries(Object.entries(models[n]).map(([d, g]) => [d, g.index!.count / 3]))]));
Object.assign(window, { draw, places, triangles });
let angle = 0.6;
if (!params.has('still')) {
  renderer.setAnimationLoop(() => {
    angle += 0.002;
    draw([x / 2 + Math.sin(angle) * 22, 5, Math.cos(angle) * 22], [x / 2, 1, 0]);
  });
}
