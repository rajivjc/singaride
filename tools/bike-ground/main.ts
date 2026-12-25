import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, Fog,
  HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer,
} from 'three';
import type { AppContext, EventMap } from '../../src/core/module.ts';
import bike from '../../src/modules/bike/index.ts';
import { blockers, buildings, CANAL, deckHeight, FLYOVER, HALF_SIZE, landAt, posts, world } from './world.ts';

const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
document.body.prepend(renderer.domElement);

const scene = new Scene();
scene.background = new Color('#bfd8e6');
scene.fog = new Fog('#bfd8e6', 120, 380);
scene.add(new HemisphereLight('#dcebf5', '#7d7a63', 1.6));
const sun = new DirectionalLight('#fff1d6', 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 120 });
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const camera = new PerspectiveCamera(60, 1, 0.08, 600);

const GROUND_COLOURS: Record<string, string> = {
  road: '#55585c', footpath: '#b9b2a4', grass: '#7d9b58', water: '#4f8fa8', plaza: '#cbbfa6',
};

/** One flat-coloured quad per square metre, with sides wherever the height jumps. */
function buildGround(): Mesh {
  const positions: number[] = [];
  const colours: number[] = [];
  const quad = (corners: number[][], colour: Color) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      positions.push(...corners[i]);
      colours.push(colour.r, colour.g, colour.b);
    }
  };
  const palette = new Map(Object.entries(GROUND_COLOURS).map(([k, v]) => [k, new Color(v)]));
  const kerb = new Color('#8f897d');
  const shade = new Color();
  for (let x = -HALF_SIZE; x < HALF_SIZE; x++) {
    for (let z = -HALF_SIZE; z < HALF_SIZE; z++) {
      const cell = landAt(x + 0.5, z + 0.5);
      // Heights just inside the cell, so edges stay sharp.
      const h = (dx: number, dz: number) => landAt(x + 0.5 + dx * 0.49, z + 0.5 + dz * 0.49).height;
      const [nw, sw, se, ne] = [h(-1, -1), h(-1, 1), h(1, 1), h(1, -1)];
      const checker = cell.name === 'water' ? 1 : (Math.floor(x / 4) + Math.floor(z / 4)) & 1 ? 1 : 0.95;
      quad([[x, nw, z], [x, sw, z + 1], [x + 1, se, z + 1], [x + 1, ne, z]], shade.copy(palette.get(cell.name)!).multiplyScalar(checker));
      const drop = (ax: number, az: number, ah: number, bx: number, bz: number, bh: number, ox: number, oz: number) => {
        const outside = landAt(x + 0.5 + ox, z + 0.5 + oz).height;
        if (Math.min(ah, bh) - outside < 0.05 || Math.abs(x) >= HALF_SIZE) return;
        quad([[ax, ah, az], [ax, outside - 0.3, az], [bx, outside - 0.3, bz], [bx, bh, bz]], kerb);
      };
      drop(x, z, nw, x, z + 1, sw, -1, 0);
      drop(x + 1, z + 1, se, x + 1, z, ne, 1, 0);
      drop(x, z + 1, sw, x + 1, z + 1, se, 0, 1);
      drop(x + 1, z, ne, x, z, nw, 0, -1);
    }
  }
  return coloured(positions, colours);
}

function buildDecks(): Mesh {
  const positions: number[] = [];
  const colours: number[] = [];
  const colour = new Color('#6b6e72');
  const strip = (point: (t: number, side: number) => number[], steps: number) => {
    for (let i = 0; i < steps; i++) {
      const [a, b, c, d] = [point(i, -1), point(i, 1), point(i + 1, 1), point(i + 1, -1)];
      for (const p of [a, b, c, a, c, d, a, c, b, a, d, c]) {
        positions.push(...p);
        colours.push(colour.r, colour.g, colour.b);
      }
    }
  };
  strip((i, side) => [side * 7, deckHeight(0, -62 - i)! + 0.01, -62 - i], 36);
  strip((i, side) => {
    const x = -FLYOVER.end + i * 5;
    return [x, deckHeight(x, FLYOVER.z)! + 0.01, FLYOVER.z - side * FLYOVER.halfWidth];
  }, (FLYOVER.end * 2) / 5);
  return coloured(positions, colours);
}

function coloured(positions: number[], colours: number[]): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colours), 3));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function box(x: number, y: number, z: number, w: number, h: number, d: number, colour: string): Mesh {
  const mesh = new Mesh(new BoxGeometry(w, h, d), new MeshStandardMaterial({ color: colour, roughness: 0.9 }));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

scene.add(buildGround(), buildDecks());
const facades = ['#e8d3b0', '#c9d8d2', '#e3b9a0', '#d9d4c7', '#b9c8d8'];
buildings.forEach(({ x, z, w, d, h }, i) => {
  scene.add(box(x, 3 + h / 2, z, w, h, d, facades[i % facades.length]));
  for (let y = 5; y < 3 + h - 1; y += 3.2) scene.add(box(x, y, z, w + 0.06, 1.3, d + 0.06, '#5f7480'));
});
for (const { x, z, radius, h } of posts) {
  const mesh = new Mesh(new CylinderGeometry(radius, radius, h, 12), new MeshStandardMaterial({ color: radius < 0.1 ? '#e8792b' : '#7a6248' }));
  mesh.position.set(x, 3 + h / 2, z);
  mesh.castShadow = true;
  scene.add(mesh);
}
for (const b of blockers) {
  if (b.kind === 'wall') scene.add(box(b.ax, (b.bottom + b.top) / 2 + 0.1, (b.az + b.bz) / 2, 0.08, b.top - b.bottom, 4, '#e9e7e0'));
}
for (let i = -HALF_SIZE; i < HALF_SIZE; i += 6) {
  if (Math.abs(i + 1) < 8) continue;
  scene.add(box(i, 3.005, 0, 3, 0.01, 0.12, '#f2f0e8'));
  if (i < CANAL.far - 8 || i > CANAL.near + 10) scene.add(box(0, 3.005, i, 0.12, 0.01, 3, '#f2f0e8'));
}

const spawnListeners: ((payload: EventMap['spawn']) => void)[] = [];
const app: AppContext = {
  scene,
  time: { now: 'morning', set: async () => {}, preparing: false },
  camera,
  renderer,
  world,
  hud: document.querySelector<HTMLElement>('#hud')!,
  rider: { position: new Vector3(), heading: 0, speed: 0, bell: 0 },
  materials: { register: () => {}, get: () => undefined },
  models: { register: () => {}, get: () => undefined },
  events: {
    on(type, fn) {
      if (type === 'spawn') spawnListeners.push(fn as (payload: EventMap['spawn']) => void);
      return () => {};
    },
  },
  requestSpawn(x, z, heading) {
    for (const listener of spawnListeners) listener({ x, y: world.groundAt(x, z, 100)?.height ?? 3, z, heading });
  },
  params: new URLSearchParams(location.search),
  slot: () => app.hud,
  quality: { level: 'high', pick: (options) => options.high, onChange: () => {} },
  sound: { onStart: () => {}, muted: false, parts: { world: true, music: true }, gentle: false },
  calm: null,
  unseen: false,
  holdControls: () => () => {},
  controlsHeld: false,
  holdStill: () => () => {},
  still: false,
  takePicture: () => renderer.domElement,
};

function resize(): void {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

await bike.init(app);
app.requestSpawn(-2.5, 62, 0);

const speed = document.querySelector<HTMLElement>('#speed')!;
let last = performance.now();
function frame(now: number): void {
  step(Math.min((now - last) / 1000, 0.1));
  last = now;
}
function step(dt: number): void {
  bike.update(dt);
  sun.target.position.copy(app.rider.position);
  sun.position.copy(app.rider.position).add(new Vector3(12, 40, 26));
  speed.textContent = `${Math.round(Math.abs(app.rider.speed) * 3.6)} km/h`;
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);

// For scripted checks: stop the clock, then step it by hand.
Object.assign(window, {
  ground: { app, step, pause: () => renderer.setAnimationLoop(null) },
});
