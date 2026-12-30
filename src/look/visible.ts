import type { Object3D, Vector3, WebGLRenderer } from 'three';

/** Frames to go on for once it is out of sight, so that a post passing in front changes nothing. */
const LINGER = 30;
/** While a part is known to be in sight, it asks again only once this few of those frames are left. */
const ASK_AGAIN = 10;
/** Parts out of sight take turns to ask, each once in this many frames. */
const TURNS = 3;
/** Enough for a few frames. Drawing over and over without `update` would otherwise pile up questions. */
const MOST_QUESTIONS = 100;
/** Further than this in one frame is a jump, in metres. What was in sight before says nothing then. */
const JUMP = 15;

interface Question {
  query: WebGLQuery;
  about: Object3D | null;
}

/**
 * Finds out which parts of something are really in the picture, and not behind a building.
 * The graphics card knows this once it has drawn them, a frame or two later.
 */
export class Visible {
  private questions: Question[] = [];
  /** Frames for which each part still counts as in sight. */
  private left = new Map<Object3D, number>();
  /** Frames left after a jump, when nothing is known yet. */
  private unknown = LINGER;
  private frame = 0;
  private readonly at: { x: number; y: number; z: number } = { x: Infinity, y: 0, z: 0 };

  /** Call just before a part is drawn. */
  ask(renderer: WebGLRenderer, object: Object3D): void {
    // Last of the solid things, so that whatever stands in front of it is there already.
    object.renderOrder = 1;
    const left = this.left.get(object);
    if (left === undefined ? this.unknown === 0 && (object.id + this.frame) % TURNS !== 0 : left > ASK_AGAIN) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    let question = this.questions.find((q) => !q.about);
    if (!question && this.questions.length >= MOST_QUESTIONS) return;
    if (!question) this.questions.push(question = { query: gl.createQuery()!, about: null });
    question.about = object;
    gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, question.query);
    object.onAfterRender = () => {
      gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
      object.onAfterRender = () => {};
    };
  }

  /** Call once a frame. The parts that were in sight a moment ago, or `all` just after a jump. A list, as `keys()` can be gone through only once. */
  update(renderer: WebGLRenderer, eye: Vector3): readonly Object3D[] | 'all' | 'none' {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    this.frame++;
    if (this.unknown > 0) this.unknown--;
    for (const [object, frames] of this.left) {
      if (frames > 1) this.left.set(object, frames - 1);
      else this.left.delete(object);
    }
    for (const q of this.questions) {
      if (!q.about || !gl.getQueryParameter(q.query, gl.QUERY_RESULT_AVAILABLE)) continue;
      if (gl.getQueryParameter(q.query, gl.QUERY_RESULT)) this.left.set(q.about, LINGER);
      q.about = null;
    }
    if (Math.hypot(eye.x - this.at.x, eye.y - this.at.y, eye.z - this.at.z) > JUMP) this.unknown = LINGER;
    Object.assign(this.at, { x: eye.x, y: eye.y, z: eye.z });
    if (this.unknown > 0) return 'all';
    return this.left.size ? [...this.left.keys()] : 'none';
  }
}
