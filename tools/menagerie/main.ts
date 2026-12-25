/**
 * The animals side by side, to judge shapes and poses without riding around to
 * find them. Run `npm run dev` and open /tools/menagerie/. Options: ?show=cat,
 * a list of poses such as ?poses=sit,loaf, ?turn=140 (degrees), ?zoom=2, ?y=0.3
 * (height looked at), ?detail=0 to 2, ?coats, ?t=1.5 (seconds).
 */
import { Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer } from 'three';
import { SUN_COLOUR, SUN_DIRECTION, SUN_STRENGTH } from '../../src/look/sky.ts';
import modelUrl from '../../src/modules/animals/animals.model?url';
import { AnimalView, type Sight } from '../../src/modules/animals/draw.ts';
import { CAT_HOLDS, FourPoser, fourMotion, OTTER_HOLDS, type FourMotion } from '../../src/modules/animals/fourlegs.ts';
import type { Kind } from '../../src/modules/animals/rigs.ts';
import { birdMotion, BirdPoser, type BirdMotion } from '../../src/modules/animals/twolegs.ts';
import { unpackModel } from '../../src/modules/bike/modelfile.ts';

const params = new URLSearchParams(location.search);
const number = (name: string, otherwise: number): number => Number(params.get(name) ?? otherwise);
const kind = (params.get('show') ?? 'cat') as Kind;
const four = kind === 'cat' || kind === 'otter';
const LONG = { cat: 0.72, otter: 1.25, mynah: 0.3, pigeon: 0.4, egret: 0.62 }[kind];
const BIRD: Record<string, Partial<BirdMotion>> = {
  stand: {}, look: { lookYaw: 0.9, lookRoll: 0.35 }, peck: { nod: kind === 'egret' ? 1.2 : 2.1, crouch: 0.012, tilt: -0.35 }, call: { jaw: 1, tilt: 0.12, nod: -0.25, fluff: 0.4 },
  walk: { gait: 1, step: 0.15, stride: kind === 'egret' ? 0.16 : 0.06 }, glide: { open: 1, power: 0, beat: 0 }, up: { open: 1, beat: 0.25 }, down: { open: 1, beat: 0.75 }, mid: { open: 1, beat: 0.05 },
  strike: { thrust: 0.09, nod: 0.9 }, land: { open: 0.9, beat: 0.3, tilt: 0.75, fan: 1 },
};
const all = params.get('poses')?.split(',') ?? Object.keys(kind === 'cat' ? CAT_HOLDS : kind === 'otter' ? OTTER_HOLDS : BIRD);
const coats = params.has('coats');
const names = coats ? Array.from({ length: kind === 'cat' ? 8 : 4 }, () => all[0]!) : all;
const flies = !four && names.some((n) => (BIRD[n]?.open ?? 0) > 0);
const gap = LONG * number('gap', flies ? 1.9 : 1);

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new Scene();
scene.background = new Color('#b9c6cc');
const front = SUN_DIRECTION.clone().set(-0.5, 0.7, 0.55).normalize();
const sun = new DirectionalLight(SUN_COLOUR, SUN_STRENGTH * 0.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.004;
const reach = (names.length * gap) / 2 + 0.5;
Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 20 });
sun.shadow.camera.layers.enableAll();
sun.position.copy(front).multiplyScalar(8);
scene.add(sun, sun.target, new HemisphereLight('#dfeaf4', '#a39c8c', 1.7));
const floor = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#a9a39a' }));
floor.receiveShadow = true;
scene.add(floor);

const view = new AnimalView(await unpackModel(new Uint8Array(await (await fetch(modelUrl)).arrayBuffer())), front);
scene.add(view.group);
const poser = four ? new FourPoser(kind as 'cat' | 'otter') : new BirdPoser(kind as 'mynah');
const lengths = [0, 15, 100][number('detail', 0)]! * LONG;
const camera = new PerspectiveCamera(20, innerWidth / innerHeight, 0.02, 100);
const zoom = number('zoom', 1);
const y = number('y', { cat: 0.19, otter: 0.2, mynah: 0.11, pigeon: 0.13, egret: 0.3 }[kind]);
const away = (names.length * gap) / camera.aspect / 2 / Math.tan(Math.PI / 18) / zoom;
const lift = number('lift', 12) * (Math.PI / 180);
camera.position.set(number('x', 0), y + Math.sin(lift) * away, Math.cos(lift) * away);
camera.lookAt(number('x', 0), y, 0);

export function draw(time: number): void {
  view.show(names.map((name, i): Sight => {
    const x = (i - (names.length - 1) / 2) * gap;
    const yaw = (number('turn', 140) * Math.PI) / 180;
    let pose: Sight['pose'];
    if (four) {
      const holds: Record<string, FourMotion['hold']> = kind === 'cat' ? CAT_HOLDS : OTTER_HOLDS;
      const m = fourMotion(x, 0, 0, yaw, 1, holds[name] ?? holds.stand!);
      m.time = time + i * 1.7;
      if (name === 'walk') Object.assign(m, { gait: 1, stride: kind === 'cat' ? 0.17 : 0.16, step: time * 1.6 + 0.1 });
      if (params.has('run')) Object.assign(m, { gait: 1, haste: 1, stride: 0.3, step: time * 2.4 });
      if (params.has('wash')) m.wash = 1;
      m.lookYaw = number('look', 0);
      m.wag = number('wag', 0);
      pose = (out, at) => (poser as FourPoser).pose(m, out, at);
    } else {
      const m = { ...birdMotion(x, (BIRD[name]?.open ?? 0) > 0 ? LONG * 0.25 : 0, 0, yaw, 1), time, tuck: Math.max(0, (BIRD[name]?.open ?? 0) * 10 - 9), ...BIRD[name] };
      if (params.has('t')) {
        m.beat += time * 4;
        m.step += time * 2;
      }
      pose = (out, at) => (poser as BirdPoser).pose(m, out, at);
    }
    return { kind, coat: coats ? i : number('coat', kind === 'cat' ? i % 8 : 0), own: (i * 0.37 + 0.13) % 1, wet: number('wet', 0), away: lengths || 0.01, pose, x, y: 0, ground: 0, z: 0, yaw, long: LONG * 0.3, wide: LONG * 0.13, shade: 0.5, swim: 0 };
  }));
  renderer.render(scene, camera);
}
draw(number('t', 0));
Object.assign(window, { draw });
console.log(`${renderer.info.render.calls} draws, ${renderer.info.render.triangles} triangles`);
document.body.dataset.ready = 'yes';
