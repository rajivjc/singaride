import { Mesh, PMREMGenerator, Scene, type WebGLRenderer } from 'three';

type Copy = ReturnType<PMREMGenerator['fromScene']>;

/** What three.js doesn't say about its generator: it blurs the levels of a picture one after another. */
interface Inside {
  _applyPMREM(copy: Copy): void;
  _cubeMapGenerator: { render(copy: Copy, level: number, ...rest: unknown[]): void };
}

export interface SkyCopies {
  /** The whole copy at once. This takes the graphics card about a third of a second. */
  make(): Copy;
  /** The same, to be done one step a frame, in order. `done` gets the copy, unless another was begun meanwhile. */
  steps(done: (copy: Copy) => void): (() => void)[];
}

/** The levels with most pixels are blurred one side of the cube at a time. */
const LARGE = 2;
const SIDES = 6;

/**
 * Small copies of the sky, blurred more and more, for shiny things to reflect. The generator
 * is kept, because its shaders are slow to prepare.
 */
export function createSkyCopies(renderer: WebGLRenderer, sky: Mesh, far: number): SkyCopies {
  const generator = new PMREMGenerator(renderer);
  const inside = generator as unknown as Inside;
  let latest = 0;

  const draw = (): Copy => {
    latest++;
    const alone = new Scene();
    alone.add(new Mesh(sky.geometry, sky.material));
    return generator.fromScene(alone, 0, 0.1, far);
  };

  /** Blurs just one level, or one side of it. The generator goes through them all, and the rest is left out. */
  const blur = (copy: Copy, wanted: number, side: number | null): void => {
    const { _cubeMapGenerator: cube } = inside;
    const { render } = cube;
    const { render: drawSide } = renderer;
    cube.render = (to, level, ...rest) => {
      if (level !== wanted) return;
      let n = 0;
      if (side !== null) {
        renderer.render = (...what) => {
          if (n++ === side) drawSide.apply(renderer, what);
        };
      }
      try {
        render.call(cube, to, level, ...rest);
      } finally {
        renderer.render = drawSide;
      }
    };
    try {
      inside._applyPMREM(copy);
    } finally {
      cube.render = render;
    }
  };

  return {
    make: draw,
    steps(done) {
      let copy: Copy | null = null;
      let mine = 0;
      const step = (act: (copy: Copy) => void) => (): void => {
        if (copy && mine === latest) act(copy);
      };
      return [
        () => {
          const { _applyPMREM: all } = inside;
          inside._applyPMREM = () => {};
          try {
            copy = draw();
          } finally {
            inside._applyPMREM = all;
          }
          mine = latest;
        },
        ...Array.from({ length: LARGE * SIDES }, (_, i) => step((c) => blur(c, Math.floor(i / SIDES), i % SIDES))),
        step((c) => {
          for (let level = LARGE; level < c.texture.mipmaps.length; level++) blur(c, level, null);
        }),
        () => {
          if (!copy) return;
          if (mine === latest) done(copy);
          else copy.dispose();
        },
      ];
    },
  };
}
