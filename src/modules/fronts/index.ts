import { STREET } from '../buildings/street.ts';
import {
  Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3, DoubleSide,
} from 'three';
import type { AppModule, QualityLevel } from '../../core/module.ts';
import { castTogether } from '../../look/cast.ts';
import { NO_FAR_SHADOW } from '../../world/build.ts';
import { TILE_SIZE, tileId, tileOrigin } from '../../world/grid.ts';
import { View } from '../../world/view.ts';
import { composeFront, composeRear, type Piece } from './compose.ts';
import { unpackFront, unpackRear } from './format.ts';
import { createParts, type Part, type PartName } from './models.ts';

/**
 * Upper floors of shophouses in the round: shutters, frames, pillars and
 * mouldings in front of the flat pattern that shows from further off. The tiles
 * hold one row of numbers a shop, in the data of the `building-details` layer.
 */
const LAYER = 'building-details';
/** Metres: fine models up to the first, plain ones up to the second, and only the flat pattern after that. */
const REACH: Record<QualityLevel, readonly [number, number]> = { low: [26, 70], medium: [34, 100], high: [42, 125] };
/** Shops are switched by the square, and only after the rider has moved a little. */
const CELL = 16;
const MOVE = 6;

/** Seconds in which a fine model goes from looking like the plain one to showing all its detail. */
const SHARPEN = 0.8;

/** Only what stands well clear of the wall is worth drawing again for its shadow. */
const SHADOWS = new Set<PartName>(['ledge', 'leaf', 'course', 'hood', 'cooler', 'stair', 'bin']);
/**
 * Metres within which they cast shadows, in plain shape too. That is as far as the maps with small things in
 * them reach, so a shadow is there long before the fine model comes.
 */
const SHADOWS_WITHIN = 90;

/** How much nearer than the wall everything is drawn, in steps of a 24-bit depth buffer. The wall itself can come 6 nearer. */
const NEARER = 12;

/** Parts with window glass in them, which glows when someone is home after dark. */
const GLAZED = new Set<PartName>(['pane', 'steel', 'transom', 'fan']);

/** Ready-made copies of every part in one square of the city. */
interface Cell {
  x: number;
  z: number;
  parts: Map<PartName, { matrix: Float32Array; colour: Float32Array }>;
  /** When the fine models took over here. Null while the plain ones are drawn. */
  fineSince: number | null;
}

/** Seconds since the start. It begins late enough for models without a time of their own to show all their detail. */
const clock = { value: SHARPEN * 2 };

/** Rain streaks and faded patches, so that painted walls don't look new. By day the windows mirror the sky and the street. */
function weather(material: MeshStandardMaterial): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 blend;
        attribute float since;
        attribute vec3 rest;
        attribute vec3 restNormal;
        uniform float clock;
        varying float vPlain;
        varying vec3 vSpot;
        varying vec4 vBlend;
        varying vec3 vPaint;
        varying vec3 vFacing;
        #if defined( GLASS ) && defined( FOG_EXP2 )
          varying vec3 vRoom;
        #elif defined( GLASS )
          varying float vPane;
          varying vec3 vFromEye;
          varying vec3 vOutward;
        #endif`)
      // A fine model starts in the shape of the plain one and grows into its own.
      .replace('#include <beginnormal_vertex>', `
        vPlain = 1.0 - smoothstep(0.0, ${SHARPEN.toFixed(2)}, clock - since);
        vec3 objectNormal = mix(normal, restNormal, vPlain);`)
      .replace('#include <begin_vertex>', 'vec3 transformed = mix(position, rest, vPlain);')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vSpot = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        vBlend = blend;
        vPaint = instanceColor;
        vFacing = normalMatrix * instanceMatrix[2].xyz;
        // Far away, 3 cm in front of the wall is too little to stay there.
        gl_Position.z -= ${(NEARER * 2 ** -23).toExponential(4)} * gl_Position.w;
        #if defined( GLASS ) && defined( FOG_EXP2 )
          // All windows of one floor in one house belong together. The glass itself lies 3 cm in front of the wall.
          vec3 house = floor(instanceMatrix[3].xyz / vec3(5.0, 3.4, 5.0));
          float room = fract(sin(dot(house, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          float glass = step(0.028, position.z) * step(position.z, 0.037);
          vRoom = vec3(step(0.5, room), fract(room * 17.0), glass);
        #elif defined( GLASS )
          vec2 depth = vec2(position.z, rest.z);
          vec2 pane = step(0.028, depth) * step(depth, vec2(0.037));
          vPane = mix(pane.x, pane.y, vPlain);
          vFromEye = vSpot - cameraPosition;
          vOutward = mat3(modelMatrix) * instanceMatrix[2].xyz;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSpot;
        varying vec4 vBlend;
        varying vec3 vPaint;
        varying vec3 vFacing;
        varying float vPlain;
        #if defined( GLASS ) && defined( FOG_EXP2 )
          varying vec3 vRoom;
        #elif defined( GLASS )
          varying float vPane;
          varying vec3 vFromEye;
          varying vec3 vOutward;
          ${STREET}
        #endif
        float speck(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * 0.1031);
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
        float blotch(vec2 p) {
          vec2 i = floor(p);
          vec2 f = smoothstep(0.0, 1.0, fract(p));
          return mix(mix(speck(i), speck(i + vec2(1.0, 0.0)), f.x), mix(speck(i + vec2(0.0, 1.0)), speck(i + 1.0), f.x), f.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // How many metres of wall this pixel covers. Detail finer than that gives way to its average.
        float cover = max(length(dFdx(vSpot)), length(dFdy(vSpot)));
        float small = vBlend.w > 0.0 ? smoothstep(0.4, 1.2, cover / vBlend.w) : 0.0;
        float blur = vBlend.w > 0.0 ? max(vPlain, small) : 0.0;
        diffuseColor.rgb = mix(diffuseColor.rgb, vPaint * vBlend.rgb, vBlend.w == 0.0 ? vPlain : blur);
        // Slats: the share of this pixel that falls in the dark gaps, which are the last fifth of every step.
        float slat = step(vBlend.w, -0.5);
        float gap = 0.0;
        if (slat > 0.5) {
          float wide = max(fwidth(vBlend.x), 0.001);
          vec2 ends = vBlend.x + vec2(-0.5, 0.5) * wide;
          vec2 dark = floor(ends) * 0.2 + max(fract(ends) - 0.8, 0.0);
          gap = mix(clamp((dark.y - dark.x) / wide, 0.0, 1.0), 0.2, vPlain);
          diffuseColor.rgb = vPaint * mix(0.98, 0.35, gap);
        }
        float along = vSpot.x * 0.83 + vSpot.z * 1.13;
        float fade = blotch(vec2(along * 0.55, vSpot.y * 0.6));
        float streak = blotch(vec2(along * 5.0, vSpot.y * 0.35)) * blotch(vec2(along * 1.3 + 40.0, vSpot.y * 0.5));
        diffuseColor.rgb *= 1.05 - 0.13 * fade;
        float wet = mix(smoothstep(0.3, 0.75, streak) * 0.75, 0.12, smoothstep(0.08, 0.25, cover));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.6, 0.54), wet);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        #if defined( GLASS ) && ! defined( FOG_EXP2 )
          float mirror = vPane * (1.0 - small);
          roughnessFactor = mix(roughnessFactor, 0.07, mirror);
        #endif`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        normal = normalize(mix(normal, faceforward(normalize(vFacing), -vViewPosition, normalize(vFacing)), blur));
        // Each slat leans back at the top, and the gap under it leans the other way.
        normal = normalize(normal + slat * (1.0 - vPlain) * mix(0.42, -0.5, gap) * viewMatrix[1].xyz);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #if defined( GLASS ) && defined( FOG_EXP2 )
          // A lamp somewhere inside, behind curtains that let through more in some places than in others.
          vec3 lamp = mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.76, 0.46), vRoom.y);
          // Where glass and bars have merged into one shade, both glow alike, or the bars would sparkle.
          float glow = mix(vRoom.z, 0.7 * step(vBlend.r, 0.9), blur);
          totalEmissiveRadiance += vRoom.x * glow * lamp * (0.25 + 0.75 * sqrt(diffuseColor.rgb)) * (0.3 + 0.35 * fade);
        #endif`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        #if defined( GLASS ) && ! defined( FOG_EXP2 ) && defined( USE_ENVMAP ) && NUM_DIR_LIGHTS > 0
          if (mirror > 0.0) {
            vec3 outward = normalize(vOutward);
            vec3 sunAt = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz;
            float eye = length(vFromEye);
            vec4 street = streetSeen(vSpot, reflect(vFromEye / eye, outward), outward, sunAt, eye, length(fwidth(vFromEye)) / max(eye, 0.1));
            vec3 mirrored = reflectedLight.indirectSpecular * paneGain(dot(normal, normalize(vViewPosition)));
            mirrored = mix(mirrored, street.rgb * dot(mirrored, vec3(0.3, 0.59, 0.11)), street.a);
            reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, mirrored, mirror);
          }
        #endif`);
  };
}

const UP = new Vector3(0, 1, 0);

function makeCells(rows: number[][], rears: number[][], origin: { x: number; z: number }): Cell[] {
  const lists = new Map<string, { x: number; z: number; parts: Map<PartName, { matrix: number[]; colour: number[] }> }>();
  const whole = new Matrix4();
  const one = new Matrix4();
  const spin = new Quaternion();
  const colour = new Color();
  const put = (x: number, y: number, z: number, yaw: number, pieces: Piece[]): void => {
    const [i, k] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    const key = `${i},${k}`;
    let cell = lists.get(key);
    if (!cell) lists.set(key, (cell = { x: origin.x + (i + 0.5) * CELL, z: origin.z + (k + 0.5) * CELL, parts: new Map() }));
    whole.compose(new Vector3(origin.x + x, y, origin.z + z), spin.setFromAxisAngle(UP, yaw), new Vector3(1, 1, 1));
    for (const p of pieces) {
      let list = cell.parts.get(p.part);
      if (!list) cell.parts.set(p.part, (list = { matrix: [], colour: [] }));
      one.compose(new Vector3(p.x, p.y, p.z), spin.setFromAxisAngle(UP, p.turn), new Vector3(p.sx, p.sy, p.sz)).premultiply(whole);
      list.matrix.push(...one.elements);
      list.colour.push(...colour.setHex(p.colour).toArray());
    }
  };
  for (const row of rows) {
    const f = unpackFront(row);
    put(f.x, f.y, f.z, f.yaw, composeFront(f));
  }
  for (const row of rears) {
    const r = unpackRear(row);
    put(r.x, r.y, r.z, r.yaw, composeRear(r));
  }
  return [...lists.values()].map(({ x, z, parts }) => ({
    x, z, fineSince: null,
    parts: new Map([...parts].map(([name, l]) => [name, { matrix: new Float32Array(l.matrix), colour: new Float32Array(l.colour) }])),
  }));
}

export default {
  id: 'fronts',
  order: 250,
  init(app) {
    const parts: Record<PartName, Part> = createParts();
    // Fine models keep a time for every copy, so they can't share a shape with the plain ones.
    for (const part of Object.values(parts)) if (part.near === part.far) part.near = part.far.clone();
    // Shutters are drawn from both sides: half of them are mirrored copies.
    const material = new MeshStandardMaterial({ name: 'fronts', vertexColors: true, roughness: 0.82, side: DoubleSide });
    weather(material);
    const glass = new MeshStandardMaterial({ name: 'fronts-glass', vertexColors: true, roughness: 0.82, side: DoubleSide });
    glass.defines = { ...glass.defines, GLASS: '' };
    weather(glass);
    const names = Object.keys(parts) as PartName[];
    const tiles = new Map<string, { rows: number[][]; rears: number[][]; x: number; z: number; cells?: Cell[] }>();
    const meshes = new Map<string, InstancedMesh>();
    const last = new Vector3(Infinity, 0, 0);
    const sight = new View();
    let stale = false;
    // Shops go from plain to fine models while a shadow map is being drawn.
    const group = new Group();
    group.name = 'fronts';
    group.matrixAutoUpdate = false;
    castTogether(group);
    app.scene.add(group);
    /**
     * A fine model of a new kind stays out of the picture until its shaders are ready: see core/arrivals.ts.
     * Until then the plain ones stand in for it. Counts the frames since it came.
     */
    let waiting = 0;
    app.quality.onChange(() => (stale = true));

    app.events.on('tile-loaded', (tile) => {
      const rows = tile.layer === LAYER ? (tile.data?.fronts as number[][] | undefined) : undefined;
      if (!rows) return;
      tiles.set(tileId(tile.tx, tile.ty), { rows, rears: (tile.data?.rears as number[][] | undefined) ?? [], ...tileOrigin(tile.tx, tile.ty) });
      stale = true;
    });
    app.events.on('tile-unloaded', ({ layer, tx, ty }) => {
      if (layer === LAYER && tiles.delete(tileId(tx, ty))) stale = true;
    });

    /** `unseen` is outside the picture, but its shadows may fall into it. */
    const fill = (level: 'near' | 'far', cells: Cell[], unseen: Cell[]): void => {
      for (const name of names) {
        const geometry = parts[name][level];
        if (!geometry) continue;
        const casts = SHADOWS.has(name);
        const inSight = cells.flatMap((c) => c.parts.get(name) ?? []);
        const lists = casts ? [...inSight, ...unseen.flatMap((c) => c.parts.get(name) ?? [])] : inSight;
        const from = (casts ? [...cells, ...unseen] : cells).filter((c) => c.parts.has(name));
        const total = (some: typeof lists): number => some.reduce((sum, l) => sum + l.colour.length / 3, 0);
        const count = total(lists);
        const seen = total(inSight);
        const key = `${level}/${name}`;
        let mesh = meshes.get(key);
        if (!mesh && !count) continue;
        if (!mesh || mesh.instanceMatrix.count < count) {
          if (mesh) {
            group.remove(mesh);
            mesh.dispose();
            geometry.dispose();
          }
          const room = Math.ceil(count * 1.4);
          mesh = new InstancedMesh(geometry, GLAZED.has(name) ? glass : material, room);
          if (level === 'near') geometry.setAttribute('since', new InstancedBufferAttribute(new Float32Array(room), 1).setUsage(DynamicDrawUsage));
          mesh.name = `fronts ${key}`;
          mesh.instanceMatrix.setUsage(DynamicDrawUsage);
          mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(room * 3), 3).setUsage(DynamicDrawUsage);
          // The copies are all around the rider, so there is nothing to gain from a bounds check.
          mesh.frustumCulled = false;
          mesh.matrixAutoUpdate = false;
          mesh.layers.set(NO_FAR_SHADOW);
          mesh.castShadow = casts;
          mesh.receiveShadow = true;
          if (level === 'near' && !meshes.has(key)) waiting = 1;
          meshes.set(key, mesh);
          group.add(mesh);
        }
        const since = level === 'near' ? (geometry.getAttribute('since') as InstancedBufferAttribute) : null;
        let at = 0;
        for (const [i, { matrix, colour }] of lists.entries()) {
          since?.array.fill(from[i]!.fineSince ?? 0, at, at + colour.length / 3);
          mesh.instanceMatrix.array.set(matrix, at * 16);
          mesh.instanceColor!.array.set(colour, at * 3);
          at += colour.length / 3;
        }
        // Those in sight come first, so the picture stops there and the shadow maps go on.
        const drawn = mesh;
        drawn.count = seen;
        drawn.visible = count > 0;
        drawn.onBeforeShadow = () => void (drawn.count = count);
        drawn.onAfterShadow = () => void (drawn.count = seen);
        for (const [a, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor!, 3], ...(since ? [[since, 1] as const] : [])] as const) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, count * size);
          a.needsUpdate = true;
        }
      }
    };

    refresh = (): void => {
      const { x, z } = app.rider.position;
      if (waiting && ++waiting > 2 && [...meshes].every(([key, mesh]) => !key.startsWith('near') || mesh.layers.mask)) {
        waiting = 0;
        stale = true;
        for (const tile of tiles.values()) for (const cell of tile.cells ?? []) if (cell.fineSince !== null) cell.fineSince = clock.value;
      }
      if (!stale && Math.hypot(x - last.x, z - last.z) < MOVE && !sight.turned(app.camera)) return;
      // Half a square's diagonal more than a move, because a square is in or out as a whole.
      sight.aim(app.camera, MOVE + CELL * 0.75);
      const [fine, plain] = app.quality.pick(REACH);
      const near: Cell[] = [];
      const far: Cell[] = [];
      const unseen: Record<'near' | 'far', Cell[]> = { near: [], far: [] };
      let made = false;
      stale = false;
      for (const tile of tiles.values()) {
        const dx = Math.max(tile.x - x, 0, x - tile.x - TILE_SIZE);
        const dz = Math.max(tile.z - z, 0, z - tile.z - TILE_SIZE);
        if (Math.hypot(dx, dz) > plain + CELL) continue;
        if (!tile.cells) {
          // One tile a frame, so that arriving in a dense street does not stutter.
          if (made) {
            stale = true;
            continue;
          }
          tile.cells = makeCells(tile.rows, tile.rears, tile);
          made = true;
        }
        for (const cell of tile.cells) {
          const d = Math.hypot(cell.x - x, cell.z - z);
          const seen = sight.has(cell.x, cell.z);
          if (d >= fine) cell.fineSince = null;
          else cell.fineSince ??= clock.value;
          if (d < fine) (seen ? near : unseen.near).push(cell);
          else if (d < plain && seen) far.push(cell);
          else if (d < Math.min(plain, SHADOWS_WITHIN)) unseen.far.push(cell);
        }
      }
      last.set(x, 0, z);
      fill('near', near, unseen.near);
      fill('far', waiting ? [...near, ...far] : far, unseen.far);
    };
  },
  update(dt) {
    clock.value += dt;
    refresh();
  },
} satisfies AppModule;

let refresh: () => void = () => {};
