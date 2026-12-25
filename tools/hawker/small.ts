/** Draws like any building mesh, but into the layer that is only loaded right beside the rider. For pots, jars, fish and the like. */
import { Mesh, type Paint, type V3 } from '../buildings/mesh.ts';
import type { P } from '../buildings/shape.ts';
import type { ShopMesh } from '../shopfronts/mesh.ts';

class Painted extends Mesh {
  readonly paints: Paint[] = [];

  override vertex(p: V3, uv: P, paint: Paint): number {
    this.paints.push(paint);
    return super.vertex(p, uv, paint);
  }
}

export function small(goods: ShopMesh, draw: (mesh: Mesh) => void): void {
  const mesh = new Painted();
  draw(mesh);
  const { position, index } = mesh;
  const to = mesh.paints.map(({ colour, accent }, i) => goods.point([position[i * 3]!, position[i * 3 + 1]!, position[i * 3 + 2]!], { colour, glow: accent === 'lamp' ? 1 : 0 }));
  for (let i = 0; i < index.length; i += 3) goods.face(to[index[i]!]!, to[index[i + 1]!]!, to[index[i + 2]!]!);
}
