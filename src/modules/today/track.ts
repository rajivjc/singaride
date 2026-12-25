/** Metres between two points that are noted down. */
const STEP = 6;
/** Nobody rides this far in between, so it was a jump on the map. */
const JUMP = 40;
/** Points. After this many, every other one is left out. */
const MOST = 800;

/** Where the rider has been: x and z in turn, with a new line after each jump. */
export class Track {
  lines: number[][];
  metres: number;
  private step = STEP;
  private x = 0;
  private z = 0;
  private fresh = true;

  constructor(lines: number[][] = [], metres = 0) {
    this.lines = lines;
    this.metres = metres;
  }

  add(x: number, z: number): void {
    const away = this.fresh ? Infinity : Math.hypot(x - this.x, z - this.z);
    if (away < this.step) return;
    [this.x, this.z, this.fresh] = [x, z, false];
    const point = [Math.round(x), Math.round(z)];
    if (away > Math.max(JUMP, this.step * 2)) this.lines.push(point);
    else {
      this.metres += away;
      this.lines.at(-1)!.push(...point);
    }
    if (this.lines.reduce((sum, l) => sum + l.length, 0) > MOST * 2) this.thin();
  }

  private thin(): void {
    this.step *= 2;
    this.lines = this.lines.map((l) => l.filter((_, i) => i % 4 < 2 || i >= l.length - 2));
  }
}
