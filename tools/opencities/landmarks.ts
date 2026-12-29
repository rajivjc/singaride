/** The landmarks that can go to OpenCities, without shop signs and without what stands around them. */
import type { Site } from '../buildings/generic.ts';
import { chapel, chapelFrame } from '../buildings/landmarks/chijmes.ts';
import { lauPaSat } from '../buildings/landmarks/lau-pa-sat.ts';
import { thianHockKeng } from '../buildings/landmarks/thian-hock-keng.ts';
import { victoria } from '../buildings/landmarks/victoria-theatre.ts';
import type { Paint } from '../buildings/mesh.ts';
import type { P } from '../buildings/shape.ts';

export interface Export {
  /** The map tile that the landmark is drawn on. */
  tile: string;
  /** Its middle on that tile, in metres. */
  centre: P;
  draw: (site: Site) => void;
  /** A material name that differs from the usual one for this paint. */
  material?: (paint: Paint) => string | undefined;
}

export const LANDMARKS: Record<string, Export> = {
  'Lau Pa Sat': {
    tile: '116_114',
    centre: [215, 210.3],
    draw: (site) => lauPaSat(site, { signs: false, fine: true }),
    material: (p) => (p.facade === 'metal' ? 'dull' : p.colour === '#6b4a36' ? 'wood' : undefined),
  },
  'Victoria Theatre and Concert Hall': {
    tile: '117_117',
    centre: [82.3, 124.3],
    draw: (site) => victoria(site, false),
    material: (p) => (p.facade === 'metal' ? 'copper' : undefined),
  },
  'CHIJMES Hall': {
    tile: '117_120',
    centre: [113.1, 136.6],
    draw: (site) => chapel(site, chapelFrame(), 0),
    material: (p) => (p.colour === '#bdb9b0' ? 'lead' : ['#7d8287', '#55585a', '#3f4244'].includes(p.colour) ? 'metal' : undefined),
  },
  'Thian Hock Keng': {
    tile: '115_114',
    centre: [150, 170],
    draw: (site) => thianHockKeng(site, true),
    // The round tiles are modelled one by one, so the ones between them stay plain. The two lanterns are lit at night.
    material: (p) => (p.facade === 'tiles' ? 'dull' : p.colour === '#c2281f' ? 'neon' : undefined),
  },
};
