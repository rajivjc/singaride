import type { District } from './list.ts';
import { SHEET, cellOf } from './patterns.ts';

/** Lets the page's styles use the painted sheet too. */
export function shareSheet(sheet: HTMLCanvasElement): void {
  sheet.toBlob((blob) => {
    if (blob) document.documentElement.style.setProperty('--stories-sheet', `url("${URL.createObjectURL(blob)}")`);
  });
}

/** Shows a district's tile as an element's background. */
export function tilePicture(node: HTMLElement, district: District): void {
  const { across, down } = cellOf(district);
  node.style.backgroundPosition = `${(across / (SHEET.across - 1)) * 100}% ${(down / (SHEET.down - 1)) * 100}%`;
}
