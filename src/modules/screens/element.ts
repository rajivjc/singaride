import { keyFace, onKeyFaces } from '../../core/keys.ts';

type Child = Node | string | null;

/** A new element with a class, some properties and children. */
export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K, className: string, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  if (className) node.className = className;
  node.append(...children.filter((c) => c !== null));
  return node;
}

/** A key as it is printed on the rider's keyboard. Takes a name such as KeyW, or any other text as it is. */
export function keyCap(key: string): HTMLElement {
  const cap = element('kbd', '', { textContent: keyFace(key) });
  onKeyFaces(() => { cap.textContent = keyFace(key); });
  return cap;
}

/** Line icons, drawn on a 24 x 24 grid. */
const ICONS = {
  map: 'M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5L9 4Zm0 0v13m6-10.5v13',
  sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Zm11.5-1a5 5 0 0 1 0 7m2.5-9.5a8.5 8.5 0 0 1 0 12',
  muted: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Zm12 0 5 5m0-5-5 5',
  help: 'M9 9.2a3.1 3.1 0 1 1 4.6 2.7c-1 .6-1.6 1.2-1.6 2.4m0 3v.1',
  tile: 'M4.5 4.5h15v15h-15Zm7.5 2.8c2.6 1.6 2.6 3.1 0 4.7-2.6-1.6-2.6-3.1 0-4.7Zm0 4.7c2.6 1.6 2.6 3.1 0 4.7-2.6-1.6-2.6-3.1 0-4.7Zm-4.7 0c1.6-2.6 3.1-2.6 4.7 0-1.6 2.6-3.1 2.6-4.7 0Zm4.7 0c1.6-2.6 3.1-2.6 4.7 0-1.6 2.6-3.1 2.6-4.7 0Z',
  cup: 'M4.5 10h11.5v5a5 5 0 0 1-5 5h-1.5a5 5 0 0 1-5-5v-5Zm11.5 1.3c4.3-.8 4.3 5 0 5M8 7c-1.5-1.5 1.5-2.5 0-4.5M12.5 7c-1.5-1.5 1.5-2.5 0-4.5',
  search: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Zm4.8 11.3L20.5 20.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  here: 'M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm0-3v4m0 12v4M2 12h4m12 0h4',
  street: 'M8.5 3 4 21M15.5 3 20 21M12 4v3m0 4v3m0 4v3',
  train: 'M7 3.5h10a2 2 0 0 1 2 2V15a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 15V5.5a2 2 0 0 1 2-2Zm-2 7h14M8.5 14h.1m6.8 0h.1M8.5 17.5 6 21m9.5-3.5L18 21',
  building: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3m-3 4h3m-3 4h3',
  close: 'm6 6 12 12M18 6 6 18',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15L6 16.5Zm4 4h4',
  view: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Zm9.5-3a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z',
  sun: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm0-5.5v2m0 15v2M2.5 12h2m15 0h2M5.3 5.3l1.4 1.4m10.6 10.6 1.4 1.4m0-13.4-1.4 1.4M6.7 17.3l-1.4 1.4',
  sunset: 'M2.5 17h19M6 20.5h12M7 17a5 5 0 0 1 10 0M12 6v2.5M4.6 9.6l1.7 1.7m13.1-1.7-1.7 1.7',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
  camera: 'M3 8.5h4L8.8 6h6.4L17 8.5h4v11H3v-11Zm9 1.8a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2Z',
  grow: 'M14 4h6v6M20 4l-7 7M10 20H4v-6m0 6 7-7',
  shrink: 'M20 10h-6V4m0 6 7-7M4 14h6v6m0-6-7 7',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  link: 'M10 14a4 4 0 0 0 5.7 0l3.6-3.6a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3.6 3.6a4 4 0 0 0 5.7 5.7l1.2-1.2',
  shape: 'M7 2.5V17h14.5M2.5 7H17v14.5',
  plate: 'M3.5 5h17v8.5h-17V5Zm3.5 4.2h10M8 13.5v7m8-7v7',
  star: 'm12 3.5 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.9 6.7 19.9l1.2-6-4.5-4.1 6-.7L12 3.5Z',
  play: 'M8 5.5v13L18.5 12Z',
  spark: 'M12 3v4.5m0 9V21M3 12h4.5m9 0H21M5.6 5.6l3.2 3.2m6.4 6.4 3.2 3.2M5.6 18.4l3.2-3.2m6.4-6.4 3.2-3.2',
  up: 'm5.5 14.5 6.5-6.5 6.5 6.5',
  down: 'm5.5 9.5 6.5 6.5 6.5-6.5',
  otter: 'M5.6 8.4A2.3 2.3 0 1 1 8.5 5.6a8.4 8.4 0 0 1 7 0 2.3 2.3 0 1 1 2.9 2.8c1.5 2.500 1.600 5.500.6 7.600-1.200 2.700-4 4.500-7 4.500s-5.800-1.800-7-4.500c-1-2.100-.9-5.100.6-7.600ZM9 10.300v.1m6-.1v.1M10.700 13.200h2.600L12 14.700l-1.300-1.500Zm1.300 1.500c0 1.800-2.300 2.200-3.200.9m3.200-.9c0 1.800 2.300 2.200 3.200.9',
  bike: 'M6 12.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm12 0a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM6 16.5l3.5-8H15l3 8M9.5 8.5l3 8 3-6.5M8 8.5h3M14 6h3',
} as const;
export type IconName = keyof typeof ICONS;

export function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('screens-icon');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg as SVGSVGElement;
}
