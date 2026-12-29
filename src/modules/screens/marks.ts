/** Small signs that other modules put on the maps. */
export interface Mark {
  x: number;
  z: number;
  /** `diamond` is on the small map only, `tile` on the big one only. */
  kind: 'diamond' | 'tile';
  /** Shown when pointing at it on the big map. */
  name?: string;
}

let list: readonly Mark[] = [];
let goal: Readonly<{ x: number; z: number }> | null = null;
let version = 0;

/** What is on the maps now. Maps draw again when `version` has changed. */
export const marks = {
  get list(): readonly Mark[] {
    return list;
  },
  get version(): number {
    return version;
  },
  /** Where to go now. On the small map it waits at the edge while it is further away. */
  get goal(): Readonly<{ x: number; z: number }> | null {
    return goal;
  },
  set goal(next: Readonly<{ x: number; z: number }> | null) {
    if (next === goal) return;
    goal = next;
    version++;
  },
  set(next: readonly Mark[]): void {
    list = next;
    version++;
  },
};
