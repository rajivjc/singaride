import { CanvasTexture, CircleGeometry, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { DISPLAY } from './rig.ts';

const SIZE = 512;
const MIDDLE = SIZE / 2;
const TOP_SPEED = 50;
/** The dial opens at the bottom, from about 7 to 5 o'clock. */
const FROM = Math.PI * 0.75;
const SWEEP = Math.PI * 1.5;
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif';
const INK = '#f4efe2';
const FAINT = 'rgba(244, 239, 226, 0.34)';
const RED = '#ff4a3d';

/** A lit round screen on the handlebar: speed, heading and how far this ride has gone. */
export class Speedometer {
  readonly mesh: Mesh;
  private readonly context: CanvasRenderingContext2D;
  private readonly texture: CanvasTexture;
  private readonly material: MeshStandardMaterial;
  private metres = 0;
  private wait = 0;
  private shown = '';

  constructor(maxAnisotropy: number) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    this.context = canvas.getContext('2d')!;
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = Math.min(8, maxAnisotropy);
    // Black glass over a glowing screen, so the sky glints on it but it reads in full sun.
    this.material = new MeshStandardMaterial({
      color: '#050607', roughness: 0.22, emissive: '#ffffff', emissiveMap: this.texture, emissiveIntensity: 0.95, envMapIntensity: 0.5,
    });
    this.mesh = new Mesh(new CircleGeometry(DISPLAY.radius + 0.0008, 64), this.material);
    this.mesh.name = 'speedometer';
    // The circle faces +z. Lay it back until it faces the rider.
    this.mesh.rotation.x = -(Math.PI / 2 - DISPLAY.tilt);
    const { centre, tilt } = DISPLAY;
    this.mesh.position.set(centre.x, centre.y + Math.cos(tilt) * 0.0011, centre.z + Math.sin(tilt) * 0.0011);
    this.mesh.receiveShadow = true;
    this.draw(0, 0);
  }

  /** The screen reflects whatever the bike's paint does. */
  set sky(texture: MeshStandardMaterial['envMap']) {
    this.material.envMap = texture;
  }

  /** `heading` is clockwise from north, in radians. */
  update(dt: number, speed: number, heading: number): void {
    this.metres += Math.abs(speed) * dt;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.1;
    this.draw(Math.abs(speed) * 3.6, heading);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }

  private draw(speed: number, heading: number): void {
    const turn = ((heading / (Math.PI * 2)) % 1 + 1) % 1;
    const compass = COMPASS[Math.round(turn * 8) % 8]!;
    const trip = (this.metres / 1000).toFixed(this.metres < 99_950 ? 1 : 0);
    const key = `${speed.toFixed(1)} ${compass} ${trip}`;
    if (key === this.shown) return;
    this.shown = key;

    const c = this.context;
    c.fillStyle = '#0a0c0e';
    c.fillRect(0, 0, SIZE, SIZE);
    c.textAlign = 'center';
    c.textBaseline = 'middle';

    for (let v = 0; v <= TOP_SPEED; v += 2.5) {
      const a = FROM + (v / TOP_SPEED) * SWEEP;
      const major = v % 10 === 0;
      c.strokeStyle = v >= 40 ? RED : major ? INK : FAINT;
      c.lineWidth = major ? 6 : 3;
      c.beginPath();
      c.moveTo(MIDDLE + Math.cos(a) * 236, MIDDLE + Math.sin(a) * 236);
      c.lineTo(MIDDLE + Math.cos(a) * (major ? 212 : 222), MIDDLE + Math.sin(a) * (major ? 212 : 222));
      c.stroke();
    }

    c.lineCap = 'round';
    c.lineWidth = 20;
    c.strokeStyle = 'rgba(244, 239, 226, 0.13)';
    c.beginPath();
    c.arc(MIDDLE, MIDDLE, 190, FROM, FROM + SWEEP);
    c.stroke();
    const share = Math.min(speed / TOP_SPEED, 1);
    if (share > 0.004) {
      const sweep = c.createLinearGradient(60, 0, SIZE - 60, 0);
      sweep.addColorStop(0, '#46d6b4');
      sweep.addColorStop(0.62, '#ffd166');
      sweep.addColorStop(1, RED);
      c.strokeStyle = sweep;
      c.beginPath();
      c.arc(MIDDLE, MIDDLE, 190, FROM, FROM + SWEEP * share);
      c.stroke();
    }
    c.lineCap = 'butt';

    c.fillStyle = INK;
    c.font = `600 196px ${FONT}`;
    c.fillText(String(Math.round(speed)), MIDDLE, MIDDLE - 2);
    c.font = `600 40px ${FONT}`;
    c.fillStyle = 'rgba(244, 239, 226, 0.72)';
    c.fillText('km/h', MIDDLE, MIDDLE + 104);
    c.fillStyle = RED;
    c.font = `700 46px ${FONT}`;
    c.fillText(compass, MIDDLE, MIDDLE - 118);
    c.fillStyle = INK;
    c.font = `600 38px ${FONT}`;
    c.fillText(`${trip} km`, MIDDLE, MIDDLE + 176);
    this.texture.needsUpdate = true;
  }
}
