import { PUPS } from './pups.ts';
import type { Medal } from './runs.ts';

type Pen = CanvasRenderingContext2D;
export interface TowelLook {
  id: string;
  name: string;
  /** Stars that it takes: three for gold, two for silver and one for bronze. */
  stars: number;
  /** Takes the whole family of pups instead. */
  family?: true;
  /** On 256 by 512. */
  paint: (pen: Pen) => void;
}

export const STARS: Record<Medal, number> = { gold: 3, silver: 2, bronze: 1 };

export function cloth(c: Pen, colour: string): void {
  c.fillStyle = colour;
  c.fillRect(0, 0, 256, 512);
  // Terry cloth.
  for (let i = 0; i < 5000; i++) {
    c.fillStyle = i % 2 ? '#0000000a' : '#ffffff40';
    c.fillRect((i * 97) % 256, (i * 193) % 512, 2, 3);
  }
}

function words(c: Pen, ink: string): void {
  c.fillStyle = c.strokeStyle = ink;
  c.textAlign = 'center';
  c.font = '800 66px Overpass, "Helvetica Neue", Arial, sans-serif';
  c.fillText('KOPI', 128, 330);
  c.font = '800 44px Overpass, "Helvetica Neue", Arial, sans-serif';
  c.fillText('POWER', 128, 382);
  c.lineWidth = 9;
  c.lineCap = 'round';
  // A cup.
  c.fillRect(90, 200, 66, 46);
  c.beginPath();
  c.arc(158, 220, 14, -1.4, 1.4);
  c.stroke();
  c.fillRect(78, 254, 92, 8);
}

/** Capes to earn. The first one everybody has. */
export const TOWELS: readonly TowelLook[] = [
  {
    id: 'kopi', name: 'Kopi power', stars: 0,
    paint: (c) => {
      cloth(c, '#f4f2ea');
      c.fillStyle = '#2f62ab';
      for (const x of [14, 30, 220, 236]) c.fillRect(x, 0, 7, 512);
      words(c, '#cf2f35');
    },
  },
  {
    id: 'lapis', name: 'Kueh lapis', stars: 4,
    paint: (c) => {
      cloth(c, '#f7e3e6');
      const layers = ['#e8657f', '#f8f0e8', '#5fae6b', '#f8f0e8', '#f3b84c', '#f8f0e8', '#c94f8a', '#f8f0e8'];
      for (let i = 0; i < 16; i++) {
        c.fillStyle = `${layers[i % layers.length]!}d8`;
        c.fillRect(0, i * 32, 256, 32);
      }
    },
  },
  {
    id: 'tiles', name: 'Five-foot way', stars: 10,
    paint: (c) => {
      cloth(c, '#f4ead2');
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 4; x++) {
          const [cx, cy] = [x * 64 + 32, y * 64 + 32];
          c.fillStyle = '#2f9c95';
          for (const [dx, dy] of [[-32, -32], [32, -32], [32, 32], [-32, 32]] as const) {
            c.beginPath();
            c.moveTo(cx + dx, cy + dy);
            c.arc(cx + dx, cy + dy, 17, 0, Math.PI * 2);
            c.fill();
          }
          for (let k = 0; k < 8; k++) {
            c.save();
            c.translate(cx, cy);
            c.rotate((k * Math.PI) / 4);
            c.fillStyle = k % 2 ? '#00694b' : '#e0677b';
            c.beginPath();
            c.ellipse(0, -14, k % 2 ? 4 : 7, 13, 0, 0, Math.PI * 2);
            c.fill();
            c.restore();
          }
          c.fillStyle = '#ffc72c';
          c.beginPath();
          c.arc(cx, cy, 5, 0, Math.PI * 2);
          c.fill();
        }
      }
    },
  },
  {
    id: 'night', name: 'City at night', stars: 18,
    paint: (c) => {
      cloth(c, '#15203f');
      [70, 130, 95, 170, 210, 150, 110, 185].forEach((high, i) => {
        c.fillStyle = '#0a1124';
        c.fillRect(i * 32, 440 - high, 30, high + 72);
        c.fillStyle = '#ffd36b';
        for (let y = 450 - high; y < 500; y += 14) for (let x = 0; x < 3; x++) if ((x * 7 + y * 3 + i * 5) % 4) c.fillRect(i * 32 + 5 + x * 8, y, 4, 6);
      });
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 40; i++) c.fillRect((i * 83) % 256, (i * 47) % 200, 3, 3);
    },
  },
  {
    id: 'gold', name: 'Golden kopi', stars: 27,
    paint: (c) => {
      const shine = c.createLinearGradient(0, 0, 256, 512);
      for (const [at, colour] of [[0, '#b8860b'], [0.3, '#ffe28a'], [0.5, '#d9a520'], [0.75, '#fff0b3'], [1, '#b8860b']] as const) shine.addColorStop(at, colour);
      c.fillStyle = shine;
      c.fillRect(0, 0, 256, 512);
      words(c, '#5a3208');
    },
  },
  {
    id: 'family', name: 'Ten little paws', stars: 0, family: true,
    paint: (c) => {
      cloth(c, '#bfe3dc');
      PUPS.forEach(({ colour }, i) => {
        const [x, y] = [70 + (i % 2) * 112, 52 + i * 46];
        c.fillStyle = colour;
        c.beginPath();
        c.ellipse(x, y + 10, 21, 17, 0, 0, Math.PI * 2);
        c.fill();
        for (const [dx, dy] of [[-24, -9], [-9, -21], [9, -21], [24, -9]] as const) {
          c.beginPath();
          c.arc(x + dx, y + dy, 8, 0, Math.PI * 2);
          c.fill();
        }
      });
    },
  },
];
/** Whether somebody with so many stars, or with all pups, may wear it. */
export const mayWear = ({ stars: takes, family }: TowelLook, stars: number, all: boolean): boolean => (family ? all : takes <= stars);
