/** Toa Payoh's hawker centres and wet markets. The builder is in tools/hawker. */
import { block127, block210, block22, block74, block75, block93 } from '../../hawker/centres.ts';
import type { Landmark } from './index.ts';

const why = 'the hawker centre is modelled by hand';

export default {
  models: [
    { name: 'Block 75 hawker centre', tile: '117_138', build: block75 },
    { name: 'Block 210 market and hawker centre', tile: '118_139', build: block210 },
    { name: 'Block 74 market and hawker centre', tile: '117_137', build: block74 },
    { name: 'Block 22 market and hawker centre', tile: '119_137', build: block22 },
    { name: 'Block 127 market and hawker centre', tile: '114_138', build: block127 },
    { name: 'Block 93 market and hawker centre', tile: '116_139', build: block93 },
  ],
  corrections: {
    '3347564b': { hide: true, why }, c7799a61: { hide: true, why }, '920ab610': { hide: true, why }, '12fa336f': { hide: true, why },
    '8140a4ac': { hide: true, why }, '6347b8b2': { hide: true, why }, '2b6295ec': { hide: true, why },
    '15b72994': { height: 3.6, why: 'A small building beside Block 210: the map guesses 88 m' },
    fead846e: { height: 4, why: 'A hut beside Block 127: the map guesses 36 m' },
  },
} satisfies Landmark;
