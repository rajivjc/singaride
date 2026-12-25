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
let version = 0;

/** What is on the maps now. Maps draw again when `version` has changed. */
export const marks = {
  get list(): readonly Mark[] {
    return list;
  },
  get version(): number {
    return version;
  },
  set(next: readonly Mark[]): void {
    list = next;
    version++;
  },
};
