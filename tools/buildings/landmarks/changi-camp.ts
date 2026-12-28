/**
 * The ordinary buildings round Changi Village: white barracks, chalets and houses with red hipped
 * roofs among the trees of Netheravon Road, and pale works and sheds south of the village. Photos
 * of 2023 from Netheravon Road, Loyang Avenue and Telok Paku Road show the kinds. Which building is
 * of which kind follows from its size and place, so single ones may be wrong. Heights are the ones of data/heights. Old Changi Hospital has a file of its own. None has a shop.
 */
import type { Correction } from '../city.ts';
import { TERRACOTTA, hash, pick, type Look } from '../look.ts';
import type { Landmark } from './index.ts';

/** Long white blocks of three storeys with galleries. */
const BARRACKS = `
  007cc3bf 01306d6d 0379f89f 03982ff9 091475c4 0bd10974 0f7d6570 1cbb4278 23fd7fe9 2afb5515 2c6652b1 3577958b 3f3fc046
  427f715e 4baaacf7 4beea99c 4c6e6df3 5467cc8e 59a5e78e 5bef3ca2 5daa3d34 5e096c64 6035d87b 62e5ee00 6596ee50 69029630 76838744
  781cddf2 7915afcd 7d835240 85c0fd10 8c14f2e9 91b8f331 954f9355 98955454 a1a612e7 a423872b a4b5de07 a5cee089 a7e4bf90 ada2599b
  b65ca218 bb413b3f bc46c05a c28d7878 c45d15cd cc79973d cc994c7d cdb9d798 cfb49651 d149e619 d2412cdf d2e7c4a7 d7efcb57 db089c4b
  e67dae77 e7e5debc ec5a2984 f2f9fb4f f365595e f6605f78 fa6b011a fb239d36 fc4711b7 fde8ee3f fecb731b
`;
/** Houses and chalets of two storeys. */
const HOUSES = `
  01f7a6ac 0345021f 04eb9284 09b3f1c4 09b8aa54 0b89b7a1 106c6705 1171b9ba 189c2766 18eaeb91 1aa9bba2 215c64b2 22017bd1 243a477f
  27bfe1a1 28f3176e 2f1216e6 3572fbfd 36bd4789 38eb2763 39bef85f 3a0f3556 3a83b9c3 3bbc2c15 3dae4928 4079bcfc 4124afa3 41aa2f39
  4274f34a 47aa7b36 4d8be1dc 4f50ad71 51a49535 52d22545 59242e1a 59a0001f 5a78d567 5b6865ee 709c9657 7368ac4c 798e6957 79ad6b0e
  7a1797b1 7fb5a598 7fc63839 8489ab7d 8883bcb7 8da47c3f 9508d30c 9594a3b3 960158a8 97533d13 9b8de460 a57d3304 a64a2a66 a9c05ae8
  ad290e89 adad3ab1 b1fd0df1 b227f09b b540600a b6c22d9b b7f7da09 bf65cae8 c1a1d8ae c394987e c79b1018 c9e97810 cbba37aa d3b00601
  d4447479 d9237536 d9ca36c2 da0f2547 dadb1d2b dfabdd27 e22d8271 e3d3e1b9 e548bcf9 e64334b2 e67f7584 eba4d3e1 eda38aea f05b1bf3
  f3515a55 f586e474 f8301492 f917c7c6 f960a8b0 f9932920 fa6161b7 fde73e29 ffc9616a
`;
/** Small buildings between them. */
const HUTS = `
  032cafb6 047bc1e2 0b183417 0ebe6f1e 0ee7d298 1012b649 161dd1aa 170c1d3c 1a8d775c 1ddb7f50 1f3383ce 1f61e41b 21cc6c61 2541effb
  2650fed5 3a797122 3dfb323f 5832835d 5a7c53f8 67400be3 6757f055 69e35ee7 782d7d0d 78bdd128 7a77bce9 82c8f5f4 890bfa76 aa05bce1
  ab5a62ae b0090b55 b49361e0 bcfdf466 c09278e2 c51d7402 c7a00274 caef6995 dc85f816
`;
/** Big flat halls. */
const WORKS = `
  05e20cd8 0733088c 171d7d72 3d3c9458 3ed8b1d1 45d06c5b 4f049359 4f5686a3 507910a5 51041143 525b260f 54ad2ddb 665a660e 70bb284a
  77f2c34c 808a8fd3 888d5599 8a6c6035 8fd97c5e 9e37a02a a4aaa3aa ab2494f5 adf3f6a3 ba694995 c8049ff8 cfe8c524 d46e0f55 da3d6749
  da8bafb1 ded7017f fd107570 fdf9e959
`;
/** Long sheds. */
const SHEDS = `
  03687283 063b29b6 0c2c4ed3 0d9c56e1 11a90857 141107f2 183fc428 1b922198 1d33d527 1e611f80 1fbf5217 20fb22e5 21873033 22981bd6
  2824ad05 286f0033 2f5b41c4 310fc7c5 345f44fa 35231211 362dab3e 3651a4f6 379a4e46 384b463f 3c3dd52b 40827e21 41bfd346 44534e99
  4471f922 449bbc0d 4a865f99 4bf2502a 4e784162 4eb60e52 50e4efd6 516ded28 5229b3ac 52450af2 546ac668 55f447e6 592e6b90 5e38ad6f
  5ede56f8 5f53357c 633e2810 654507e5 6737856b 6c9b2831 6e8c731c 734f2e34 78c1cb8e 7b01af7e 81e54774 83b5d7c9 8950c78d 8a84629a
  8ac1cdad 8cd4f488 8d2328f0 912f8e9c 93d0b2c4 94135247 9aa6c4e4 a27c8dce a53b519a a55c7d83 a6797cbc a9044fae b0486c45 b3d04e38
  b9f95f52 bbf5b692 be316416 c4df2b96 cb7bba9e d1239742 d4a2736b db3293ba deb2fe87 e6ff8262 e73db480 e9a11604 f1c494d6 f27fbd3d
  f2f25f24 f4a1fe87 f90f8691 f9181d75 fbac7bf4
`;
/** Small stores and guardhouses. */
const STORES = `
  028646de 04d31e7b 063d04be 0b208ac0 0cdd0b32 0df46965 0eb2b039 10c0cd9f 16656c02 1c36c00c 1f566e04 217b8eaf 244ca18b 2564b1ff
  29f4740c 2db194c9 32e00033 3bd6d398 3d275be5 3fcf4dca 40f7d338 40fd79f4 41b4016f 43694775 460d1e04 46f9d2c9 489f013b 4c57d1e9
  4e8df980 4f097a90 4ff42b01 52b92f84 53562e39 57f97936 5af91d93 5b6d1685 5c17d181 5c3631b0 60050b17 6031be46 6139368f 6420df34
  6aa15104 6f8f3b65 70c1091a 73341bd8 7bf96bfc 7eacbb44 7fe9990b 8116b68a 84f2b5b5 86bd16ce 8ef873d0 8f430f67 908a39df 91f03f1d
  96d6fabd 9ef0905c a5958fa2 a63d3b0b ab302e77 ac7fe915 ae45adb2 af183a70 b1932e53 b33306f1 b6c10684 bbae1216 bf500179 c20e9180
  c53b09c8 cc91762c d0e58ab4 d58bca36 da7e45fe ddd72fb8 e584750b e8f1d1a5 ea5234ca eb8e4406 f31243ea f70ad527 f76a4f8e fa764525
  fb0ebafa fbd1869c feb10546
`;

const WHITES = ['#e4e1d8', '#dedacd', '#e8e4d9', '#d9d8d2', '#e3dcc4'];
const PALE = ['#cfd0cb', '#c4c8c6', '#d6d2c6', '#bfc5c7', '#cdc7b8'];
const METAL = ['#8e9698', '#7f8a90', '#a2a5a1', '#8a9a94'];

const every = (ids: string, make: (h: number) => Partial<Correction> & { look: Partial<Look> }): [string, Correction][] =>
  ids.trim().split(/\s+/).map((id) => {
    const { look, ...rest } = make(hash(id));
    return [id, { ...rest, look: { street: null, banners: false, furniture: false, ...look }, why: 'Usual kind of this district' } as Correction];
  });

const red = (h: number): Partial<Look> => ({ colour: pick(WHITES, h), roof: 'hip', roofColour: pick(TERRACOTTA, h >>> 4) });

export default {
  corrections: Object.fromEntries([
    ...every(BARRACKS, (h) => ({ look: { kind: 'block', wall: 'colonial', ...red(h) } })),
    ...every(HOUSES, (h) => ({ look: { kind: 'house', wall: 'punched', ...red(h) } })),
    ...every(HUTS, (h) => ({ look: { kind: 'house', wall: 'punched', ...red(h) } })),
    ...every(WORKS, (h) => ({ look: { kind: 'block', wall: 'ribbon', colour: pick(PALE, h), roof: 'flat', roofColour: pick(METAL, h >>> 4) } })),
    ...every(SHEDS, (h) => ({ look: { kind: 'block', wall: 'punched', colour: pick(PALE, h), roof: 'gable', roofColour: pick(METAL, h >>> 4) } })),
    ...every(STORES, (h) => ({ look: { kind: 'house', wall: 'punched', colour: pick(PALE, h), roof: 'gable', roofColour: pick(METAL, h >>> 4) } })),
  ]),
} satisfies Landmark;
