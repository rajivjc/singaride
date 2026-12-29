/** The landmarks that can go to OpenCities, without shop signs and without what stands around them. */
import type { Site } from '../buildings/generic.ts';
import { cathedral } from '../buildings/landmarks/st-andrews-cathedral.ts';
import { armenianChurch } from '../buildings/landmarks/armenian-church.ts';
import { goodShepherd } from '../buildings/landmarks/good-shepherd.ts';
import { chapel, chapelFrame } from '../buildings/landmarks/chijmes.ts';
import { lauPaSat } from '../buildings/landmarks/lau-pa-sat.ts';
import { masjidJamae } from '../buildings/landmarks/masjid-jamae.ts';
import { museum } from '../buildings/landmarks/national-museum.ts';
import { dargah } from '../buildings/landmarks/nagore-dargah.ts';
import { rafflesMain } from '../buildings/landmarks/raffles-main.ts';
import { sriMariamman } from '../buildings/landmarks/sri-mariamman-temple.ts';
import { thianHockKeng } from '../buildings/landmarks/thian-hock-keng.ts';
import { victoria } from '../buildings/landmarks/victoria-theatre.ts';
import { andersonBridge, MIDDLE as ANDERSON } from './anderson-bridge.ts';
import { cavenaghBridge } from './cavenagh-bridge.ts';
import { CHESED, chesedEl } from './chesed-el.ts';
import { MAGHAIN, maghainAboth } from './maghain-aboth.ts';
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
  'Armenian Church': {
    tile: '116_119',
    centre: [92.9, 109.2],
    draw: (site) => armenianChurch(site, true),
    material: (p) => (p.colour === '#4a4038' ? 'metal' : undefined),
  },
  "St Andrew's Cathedral": {
    tile: '117_119',
    centre: [152.5, 198.4],
    draw: (site) => cathedral(site, true),
    material: (p) => (p.colour === '#868a8d' ? 'lead' : p.colour === '#6b6c6b' ? 'metal' : undefined),
  },
  'Cathedral of the Good Shepherd': {
    tile: '117_120',
    centre: [38.9, 38.9],
    draw: (site) => goodShepherd(site, true),
    material: (p) => (p.colour === '#4a4541' ? 'metal' : undefined),
  },
  'National Museum of Singapore': {
    tile: '115_121',
    centre: [242, 217],
    draw: (site) => museum(site, true),
    material: (p) => (['#969a9e', '#a6aaad'].includes(p.colour) ? 'lead' : ['#6f8580', '#4d5456'].includes(p.colour) ? 'glass' : undefined),
  },
  'Masjid Jamae': {
    tile: '114_115',
    centre: [177.7, 184.8],
    draw: (site) => masjidJamae(site, true),
  },
  'Anderson Bridge': {
    tile: '117_117',
    centre: ANDERSON,
    draw: andersonBridge,
    material: (p) => (['#e4e2da', '#bbb9b0'].includes(p.colour) ? 'stone' : p.facade === 'plain' && !p.accent ? 'paint' : undefined),
  },
  'Cavenagh Bridge': {
    tile: '117_116',
    centre: [165.9375, 63.9495],
    draw: cavenaghBridge,
    material: (p) => (['#9a9387', '#c6c0b2'].includes(p.colour) ? 'stone' : ['#d2cec3', '#d9d6cd', '#c9c4b8', '#3e4242'].includes(p.colour) ? 'paint' : undefined),
  },
  'Chesed-El Synagogue': {
    tile: '113_121',
    centre: CHESED,
    draw: chesedEl,
    material: (p) => (p.colour === '#93969d' ? 'stone' : p.colour === '#79818a' ? 'lead' : p.colour === '#d5d8da' ? 'metal' : undefined),
  },
  'Maghain Aboth Synagogue': {
    tile: '116_121',
    centre: MAGHAIN,
    draw: maghainAboth,
    material: (p) => (p.colour === '#d8d2c6' ? 'stone' : undefined),
  },
  'Nagore Dargah': {
    tile: '115_114',
    centre: [179.45, 117.2],
    draw: (site) => dargah(site, true, 0),
  },
  'Raffles Hotel': {
    tile: '118_120',
    centre: [128, 162],
    draw: (site) => rafflesMain(site, 0, true),
    material: (p) => (p.colour === '#939d9d' ? 'metal' : p.colour === '#5a5a50' ? 'glass' : undefined),
  },
  'Sri Mariamman Temple': {
    tile: '114_115',
    centre: [161.165, 244.9],
    draw: (site) => sriMariamman(site, true),
    material: (p) => (p.facade === 'metal' ? 'gold' : undefined),
  },
};
