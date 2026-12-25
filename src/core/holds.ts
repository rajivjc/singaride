/** Counts who wants something held, so that two holders cannot release each other. */
export class Holds {
  private holders = new Set<symbol>();

  get active(): boolean {
    return this.holders.size > 0;
  }

  hold(): () => void {
    const holder = Symbol();
    this.holders.add(holder);
    return () => void this.holders.delete(holder);
  }
}
