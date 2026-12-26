/** The old flats of Tiong Bahru, and its market. The builder is in tools/tiong-bahru. */
import { TILES, flatsIn } from '../../tiong-bahru/blocks.ts';
import { drawFlats } from '../../tiong-bahru/district.ts';
import { market } from '../../tiong-bahru/market.ts';
import type { Landmark, Model } from './index.ts';

/** The map's own outlines of the same blocks. */
const MAPPED = `
  83374302 1184b0e1 1beca47d 1d24b2bf 221920fc 29777c19 3c6299c6 3e7c29c1 3ffe1d5a 4d3a144c 5bf20b53 64b285f3
  65144fa1 749bdfd7 9d0ab077 a1c771c9 c52d58e9 de61b72a e4259ee2 f51775d8 f5809468 fd552598 04b4ab2b 2346684c
  23fd545c 28b11be5 49c7f6db 6f7f1c2d 7f6ca6b6 950a794b a2d51233 a9a6af77 aec42791 dfe5b694 e1011a0b e5ead50d
  f11c5471 fdc82861 07f3ace1 0b2e851a 13784dab 263c57fb 288e81b1 374d0b14 3bc5c589 3df45fa5 4f9e9fe3 598e9a87
  6024fcc0 69971aea 7605b6ee 85f84efc 9460b2fb b7b26409 d0b8948f edaf1d47 fb6b1854 fd0697c7 0dad080c cff60d10
`.trim().split(/\s+/);

const tiles = await Promise.all(TILES.map(async (tile) => ({ tile, flats: await flatsIn(tile) })));

export default {
  models: [
    ...tiles.filter(({ flats }) => flats.length).map(({ tile, flats }): Model => ({
      name: `Tiong Bahru's old flats in ${tile}`, tile, build: (site) => drawFlats(flats, site),
    })),
    { name: 'Tiong Bahru Market', tile: '109_116', build: market },
  ],
  corrections: {
    ...Object.fromEntries(MAPPED.map((id) => [id, { hide: true, why: 'Drawn from HDB’s own outline in tools/tiong-bahru' }])),
    e1118fee: { hide: true, why: 'Tiong Bahru Market is modelled by hand in tools/tiong-bahru' },
  },
} satisfies Landmark;
