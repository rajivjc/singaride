import {
  BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Sphere, Vector3,
  type Material,
} from 'three';
import { shadowOnly } from '../look/cast.ts';
import { freeShape } from '../look/free.ts';
import type { Model, Registry } from '../core/module.ts';
import { drawWhatShows } from './detail.ts';
import { tileId, tileOrigin } from './grid.ts';
import type { Tile, TileInstances, TileMesh } from './tilefile.ts';

export interface Registries {
  materials: Registry<Material>;
  models: Registry<Model>;
}

const UP = new Vector3(0, 1, 0);
const warned = new Set<string>();

function warnOnce(message: string): void {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(message);
}

function buildMesh(mesh: TileMesh, materials: Registry<Material>): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(mesh.position, 3));
  if (mesh.uv) geometry.setAttribute('uv', new BufferAttribute(mesh.uv, 2));
  if (mesh.color) geometry.setAttribute('color', new BufferAttribute(mesh.color, 3));
  if (mesh.kinds) geometry.setAttribute('kind', new BufferAttribute(mesh.kinds, 1));
  geometry.setIndex(new BufferAttribute(mesh.index, 1));
  if (mesh.facing) geometry.setAttribute('normal', new BufferAttribute(mesh.facing, 4, true));
  else if (mesh.normal) geometry.setAttribute('normal', new BufferAttribute(mesh.normal, 3));
  else if (!mesh.shadowOnly) geometry.computeVertexNormals();
  if (mesh.bounds) {
    const [x, y, z, radius] = mesh.bounds;
    geometry.boundingSphere = new Sphere(new Vector3(x, y, z), radius);
  }

  // Where the water shows in the picture is worked out from its shape in every frame. See look/region.ts.
  if (mesh.material !== 'water') freeShape(geometry);

  let material = materials.get(mesh.material);
  if (!material) {
    warnOnce(`No material called "${mesh.material}". Using "land".`);
    material = materials.get('land');
  }
  const built = new Mesh(geometry, material);
  if (mesh.detail) drawWhatShows(built, mesh.detail);
  return built;
}

function buildInstances({ model: name, transform: t }: TileInstances, models: Registry<Model>): InstancedMesh[] {
  const model = models.get(name);
  if (!model) {
    warnOnce(`No model called "${name}". Leaving it out.`);
    return [];
  }
  const count = t.length / 5;
  const matrices: Matrix4[] = [];
  for (let i = 0; i < t.length; i += 5) {
    const scale = t[i + 4]!;
    matrices.push(
      new Matrix4().compose(
        new Vector3(t[i], t[i + 1], t[i + 2]),
        new Quaternion().setFromAxisAngle(UP, t[i + 3]!),
        new Vector3(scale, scale, scale),
      ),
    );
  }
  return model.parts.map(({ geometry, material }) => {
    const mesh = new InstancedMesh(geometry, material, count);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    return mesh;
  });
}

/** The three.js layer for things that are left out of the widest shadow map. The camera draws it like any other. */
export const NO_FAR_SHADOW = 1;

export function buildTile(tile: Tile, { materials, models }: Registries, farShadows = true): Group {
  const group = new Group();
  const origin = tileOrigin(tile.tx, tile.ty);
  group.name = `${tile.layer}/${tileId(tile.tx, tile.ty)}`;
  group.position.set(origin.x, 0, origin.z);
  const children = [
    ...(tile.meshes ?? []).map((m) => buildMesh(m, materials)),
    ...(tile.instances ?? []).flatMap((i) => buildInstances(i, models)),
  ];
  // There are none when a module draws its own instances. three.js reports an empty add as an error.
  if (children.length) group.add(...children);
  const standIn = tile.meshes?.some((m) => m.shadowOnly);
  for (const [i, child] of group.children.entries()) {
    child.castShadow = true;
    child.receiveShadow = true;
    // A stand-in casts the shadow of the whole tile far away.
    if (tile.meshes?.[i]?.shadowOnly) shadowOnly(child, 'far');
    else if (!farShadows || standIn) child.layers.set(NO_FAR_SHADOW);
  }
  // Tiles never move, so their matrices are worked out once.
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    o.matrixAutoUpdate = false;
    o.matrixWorldAutoUpdate = false;
  });
  return group;
}

/** Frees what `buildTile` made. Registered materials and models are shared, so they stay. */
export function disposeTile(group: Group): void {
  for (const child of group.children) {
    if (child instanceof InstancedMesh) child.dispose();
    else if (child instanceof Mesh) child.geometry.dispose();
  }
  group.removeFromParent();
}
