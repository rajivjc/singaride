/**
 * Coats of paint seen in street photos of 2022 and 2023. The colours are read from the photos
 * by eye, and the design is the nearest one that draw.ts has. Every other block has a guessed coat.
 */
import type { Design, Scheme } from './paint.ts';

const SKY: Scheme = { wall: '#dfe4e5', soft: '#8cc4d8', second: '#4c9fc0', accent: 'blue' };
const ROSE: Scheme = { wall: '#e3d0c6', soft: '#dcb3ae', second: '#ad6063', accent: 'coral' };

/** Without `blocks`, a row is for the whole street. */
export const SEEN: { street: string; blocks?: string[]; scheme: Scheme; podium?: Scheme; design: Design }[] = [
  // The blocks round Tekka Centre are white with lilac, like the market.
  { street: 'BUFFALO RD', scheme: { wall: '#d6d3d4', soft: '#a79ab3', second: '#77637f', accent: 'mauve' }, design: 'ends' },
  // Bras Basah Complex, July 2023: red bays between white walls on a podium of bare concrete.
  {
    street: 'BAIN ST', scheme: { wall: '#e4e3de', soft: '#e4e3de', second: '#b3525a', accent: 'charcoal', bays: '#b3525a' },
    podium: { wall: '#d2ccc0', soft: '#d2ccc0', second: '#c5beb1', accent: 'charcoal' }, design: 'ends',
  },
  // Chinatown, July 2023. Hong Lim Complex is white over a grey-green base.
  { street: 'UPP CROSS ST', blocks: ['34'], scheme: { wall: '#dedfdd', soft: '#d2d4d2', second: '#c6c8c7', accent: 'coral' }, design: 'ends' },
  { street: 'UPP CROSS ST', blocks: ['531', '531A', '532', '533', '533A', '535', '536', '538'], scheme: { wall: '#e3e3df', soft: '#cbcec5', second: '#b3b8ab', accent: 'white' }, design: 'ends' },
  { street: 'NEW MKT RD', blocks: ['32'], scheme: { wall: '#dcdcd9', soft: '#d8b6a4', second: '#d3906f', accent: 'coral' }, design: 'ends' },
  { street: 'CHIN SWEE RD', blocks: ['51'], scheme: { wall: '#e6e7e7', soft: '#e0e1e1', second: '#d9dada', accent: 'oxblood' }, design: 'ends' },
  // A strip of the second colour under each row of windows, as high as the pattern's sills allow.
  // Kim Tian Road and round it, October 2022 and April 2023.
  { street: 'KIM TIAN RD', blocks: ['6', '123', '125', '125A'], scheme: { wall: '#e3dcd8', soft: '#d79a97', second: '#c0605c', accent: 'coral' }, design: 'bands' },
  { street: 'KIM TIAN RD', blocks: ['122'], scheme: { wall: '#dcd3d0', soft: '#c67873', second: '#b45a57', accent: 'coral' }, design: 'set-back' },
  { street: 'KIM TIAN RD', blocks: ['126', '126A', '126B', '126C', '127', '127A', '127B', '127D'], scheme: { wall: '#e2e4e2', soft: '#a9c3cc', second: '#e5a92f', accent: 'ochre' }, design: 'bands' },
  { street: 'KIM TIAN RD', blocks: ['128', '129', '130', '131B', '131C'], scheme: { wall: '#e4e2de', soft: '#dfb5b0', second: '#c96a58', accent: 'coral' }, design: 'ends' },
  { street: 'KIM TIAN RD', blocks: ['119A'], scheme: { wall: '#e6e6e3', soft: '#dcdcd9', second: '#d2d2cd', accent: 'charcoal' }, design: 'set-back' },
  { street: 'KIM TIAN RD', blocks: ['119', '119B', '119C', '119D'], scheme: { wall: '#e6e6e3', soft: '#dcdcd9', second: '#8f3b45', accent: 'oxblood' }, design: 'set-back' },
  { street: 'KIM TIAN RD', blocks: ['201'], scheme: { wall: '#cbcac7', soft: '#97979a', second: '#5f5f63', accent: 'charcoal' }, design: 'bands' },
  { street: 'KIM TIAN PL', blocks: ['120', '120A', '120B', '121', '121A'], scheme: { wall: '#e5e6e3', soft: '#e6d296', second: '#dcae3f', accent: 'ochre' }, design: 'set-back' },
  { street: 'KIM TIAN PL', blocks: ['7', '8'], scheme: { wall: '#e4e2df', soft: '#d9d6d2', second: '#a5524c', accent: 'oxblood' }, design: 'bands' },
  { street: 'JLN BT MERAH', blocks: ['131'], scheme: { wall: '#e4e2de', soft: '#dcc3c4', second: '#cf7466', accent: 'coral' }, design: 'ends' },
  { street: 'JLN MEMBINA', blocks: ['118C', '118D'], scheme: { wall: '#e5e7e2', soft: '#b9d690', second: '#8fb85f', accent: 'green' }, design: 'set-back' },
  // Tiong Bahru Road, April 2023.
  // Seen from Kampong Bahru Road: 148, white with turquoise stair towers. Its neighbours are taken to match.
  { street: 'SILAT AVE', blocks: ['147', '148', '149', '150'], scheme: { wall: '#e1e6e2', soft: '#cfe0da', second: '#3fa898', accent: 'turquoise' }, design: 'towers' },
  { street: 'JLN BT MERAH', blocks: ['145', '146'], scheme: { wall: '#e1e6e2', soft: '#cfe0da', second: '#3fa898', accent: 'turquoise' }, design: 'towers' },
  { street: 'JLN MEMBINA', blocks: ['20', '21'], scheme: { wall: '#e8e4d8', soft: '#dcd2bf', second: '#4fa9b0', accent: 'turquoise' }, design: 'set-back' },
  { street: 'JLN MEMBINA', blocks: ['18'], scheme: { wall: '#e3dccb', soft: '#8fd0d3', second: '#4fb3ba', accent: 'turquoise' }, design: 'bands' },
  { street: 'BOON TIONG RD', blocks: ['2A', '2B', '2C', '2D', '4A', '4B', '6A', '6B', '6C', '8A', '8B', '8C'], scheme: { wall: '#e6e7e6', soft: '#e3d9ae', second: '#d9b43c', accent: 'ochre' }, design: 'set-back' },
  { street: 'BOON TIONG RD', blocks: ['9A', '9B', '9C', '10A', '10B'], scheme: { wall: '#e5e5e6', soft: '#e6c3a3', second: '#d99a68', accent: 'ochre' }, design: 'set-back' },
  { street: 'BOON TIONG RD', blocks: ['11A', '11B'], scheme: { wall: '#ddcdb9', soft: '#e3b04f', second: '#d8942c', accent: 'ochre' }, design: 'bands' },
  { street: 'JLN MEMBINA', blocks: ['117A', '18A', '19', '19A', '22', '23'], scheme: { wall: '#e4e5e3', soft: '#d2d4d2', second: '#8a9092', accent: 'charcoal' }, design: 'set-back' },
  // Between Race Course Road and Serangoon Road, May to July 2023: rose red under every row of windows, cream frames.
  { street: 'RACE COURSE RD', blocks: ['681', '682', '684', '685'], scheme: ROSE, design: 'floors' },
  { street: 'TESSENSOHN RD', blocks: ['683'], scheme: ROSE, design: 'floors' },
  // Opposite the Central Sikh Temple, May 2023: white with sky-blue stair towers.
  { street: 'BOON KENG RD', blocks: ['22'], scheme: SKY, design: 'towers' },
  { street: 'BENDEMEER RD', blocks: ['24'], scheme: SKY, design: 'towers' },
  { street: 'WHAMPOA WEST', blocks: ['34'], scheme: SKY, design: 'ends' },
  // Behind the temple, May 2023: white, with a little orange.
  { street: 'TOWNER RD', blocks: ['101', '102', '103', '104'], scheme: { wall: '#e0e1df', soft: '#cfd1d0', second: '#c98055', accent: 'coral' }, design: 'set-back' },
  // By Serangoon Road, May to July 2023: cream, with pale blue.
  { street: 'KLANG LANE', blocks: ['672A', '672B'], scheme: { wall: '#e4d8b6', soft: '#a9ced2', second: '#7db3c2', accent: 'blue' }, design: 'ends' },
  // By Telok Blangah Road, April 2023: white, with dusty pink on some corridors and for the number.
  { street: 'TELOK BLANGAH DR', blocks: ['44', '45'], scheme: { wall: '#e6e7e6', soft: '#e6e7e6', second: '#c79a9e', accent: 'coral' }, design: 'ends' },
  // Round Farrer Road station, March 2023: white with dusky pink, and white with pale grey across the road.
  { street: 'QUEEN\'S RD', blocks: ['2', '3', '4'], scheme: { wall: '#e1e3e6', soft: '#c98a98', second: '#b9697b', accent: 'coral' }, design: 'towers' },
  { street: 'FARRER RD', blocks: ['5', '6'], scheme: { wall: '#e4e6e8', soft: '#c3c9d0', second: '#9aa4ae', accent: 'charcoal' }, design: 'set-back' },
  { street: 'FARRER RD', blocks: ['6A'], scheme: { wall: '#dddcd5', soft: '#d0cfc8', second: '#c2c1b9', accent: 'charcoal' }, design: 'ends' },
  // Toa Payoh, January to July 2023.
  { street: 'LOR 1 TOA PAYOH', blocks: ['157'], scheme: { wall: '#dfe2e2', soft: '#86a9c4', second: '#4f7fa5', accent: 'blue' }, design: 'towers' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['158', '159', '160', '163', '168', '169', '170'], scheme: { wall: '#dfe1dd', soft: '#5fb5b0', second: '#c3d08a', accent: 'turquoise' }, design: 'ends' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['148', '149'], scheme: { wall: '#dcdcd9', soft: '#a9adae', second: '#a5504e', accent: 'oxblood' }, design: 'floors' },
  { street: 'LOR 1A TOA PAYOH', blocks: ['139A', '139B'], scheme: { wall: '#dcdedd', soft: '#9a9fa2', second: '#5c6166', accent: 'charcoal' }, design: 'set-back' },
  { street: 'LOR 2 TOA PAYOH', blocks: ['143', '144'], scheme: { wall: '#dcdedd', soft: '#9a9fa2', second: '#5c6166', accent: 'charcoal' }, design: 'set-back' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['130', '130A', '130B', '130C', '131', '131A', '131B'], scheme: { wall: '#dfe1de', soft: '#cdd3cf', second: '#8f9f98', accent: 'charcoal' }, design: 'set-back' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['128', '128A'], scheme: { wall: '#e0e1da', soft: '#c0c98a', second: '#98a45a', accent: 'green' }, design: 'bands' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['117', '118', '119', '124'], scheme: { wall: '#dcdedd', soft: '#b3b8ba', second: '#5f656a', accent: 'charcoal' }, design: 'set-back' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['114', '115'], scheme: { wall: '#e1e1dd', soft: '#e0a58f', second: '#cf5f42', accent: 'coral' }, design: 'bands' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['113'], scheme: { wall: '#e2d9d5', soft: '#dcbcb4', second: '#c98a80', accent: 'coral' }, design: 'bands' },
  { street: 'LOR 2 TOA PAYOH', blocks: ['116'], scheme: { wall: '#dfe2e1', soft: '#93b9b8', second: '#7e8b90', accent: 'turquoise' }, design: 'bands' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['111'], scheme: { wall: '#e0e2e0', soft: '#7cc4bd', second: '#3da79f', accent: 'turquoise' }, design: 'towers' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['107', '109'], scheme: { wall: '#e0ddda', soft: '#cf8f8f', second: '#b4615f', accent: 'coral' }, design: 'towers' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['108', '112'], scheme: { wall: '#e0e1df', soft: '#d3d6d5', second: '#a9aeb0', accent: 'charcoal' }, design: 'set-back' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['103', '105', '106', '106A'], scheme: { wall: '#dfe3e6', soft: '#4d8fc6', second: '#de8a45', accent: 'blue' }, design: 'bands' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['236', '237', '238', '239', '240'], scheme: { wall: '#e0dde2', soft: '#b7a6c8', second: '#84699f', accent: 'mauve' }, design: 'set-back' },
  { street: 'TOA PAYOH NTH', blocks: ['201', '202', '204'], scheme: { wall: '#dfe2e1', soft: '#6fb9b2', second: '#50617a', accent: 'turquoise' }, design: 'turns' },
  { street: 'LOR 2 TOA PAYOH', blocks: ['153', '154'], scheme: { wall: '#e0e2e0', soft: '#7fb3a6', second: '#8a9a96', accent: 'turquoise' }, design: 'set-back' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['155'], scheme: { wall: '#e0e2e0', soft: '#7fb3a6', second: '#8a9a96', accent: 'turquoise' }, design: 'set-back' },
  { street: 'LOR 2 TOA PAYOH', blocks: ['175'], scheme: { wall: '#e0e3e3', soft: '#d9b93f', second: '#7fbccb', accent: 'ochre' }, design: 'floors' },
  { street: 'LOR 2 TOA PAYOH', blocks: ['145', '146', '146A'], scheme: { wall: '#e0e1e3', soft: '#5d7396', second: '#39465c', accent: 'blue' }, design: 'set-back' },
  { street: 'LOR 2 TOA PAYOH', blocks: ['141', '141A'], scheme: { wall: '#dfe2e4', soft: '#6f9cc4', second: '#4a6f98', accent: 'blue' }, design: 'bands' },
  { street: 'LOR 1A TOA PAYOH', blocks: ['138', '138A', '138B'], scheme: { wall: '#dcdedd', soft: '#9a9fa2', second: '#5c6166', accent: 'charcoal' }, design: 'set-back' },
  { street: 'LOR 2 TOA PAYOH', blocks: ['84', '84A', '84B', '84C'], scheme: { wall: '#dcdee0', soft: '#b3b8be', second: '#c9493f', accent: 'coral' }, design: 'towers' },
  { street: 'TOA PAYOH CTRL', blocks: ['78A', '79A'], scheme: { wall: '#dcdee0', soft: '#b3b8be', second: '#c9493f', accent: 'coral' }, design: 'towers' },
  { street: 'LOR 2 TOA PAYOH', blocks: ['99A', '99B', '99C', '101A', '101B', '101C'], scheme: { wall: '#c97f7c', soft: '#e3d3c4', second: '#93b4c6', accent: 'blue' }, design: 'set-back' },
  { street: 'LOR 2 TOA PAYOH', blocks: ['121', '122'], scheme: { wall: '#e0e2e2', soft: '#cdd1d2', second: '#9aa1a5', accent: 'charcoal' }, design: 'set-back' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['123', '123A', '125', '126'], scheme: { wall: '#dddfdc', soft: '#bfc3c1', second: '#a9b96a', accent: 'green' }, design: 'towers' },
  { street: 'LOR 4 TOA PAYOH', blocks: ['95'], scheme: { wall: '#c97f7c', soft: '#e3d3c4', second: '#93b4c6', accent: 'blue' }, design: 'set-back' },
  { street: 'LOR 3 TOA PAYOH', blocks: ['96', '97'], scheme: { wall: '#c97f7c', soft: '#e3d3c4', second: '#93b4c6', accent: 'blue' }, design: 'set-back' },
  { street: 'LOR 1 TOA PAYOH', blocks: ['98'], scheme: { wall: '#c97f7c', soft: '#e3d3c4', second: '#93b4c6', accent: 'blue' }, design: 'set-back' },
  { street: 'LOR 3 TOA PAYOH', blocks: ['91'], scheme: { wall: '#e0dcd0', soft: '#d5cdbd', second: '#b5503f', accent: 'coral' }, design: 'turns' },
  { street: 'LOR 4 TOA PAYOH', blocks: ['92', '94'], scheme: { wall: '#ddd7c8', soft: '#cfc7b6', second: '#b0402f', accent: 'coral' }, design: 'ends' },
  { street: 'LOR 4 TOA PAYOH', blocks: ['93A'], scheme: { wall: '#d9d9d6', soft: '#c6c6c3', second: '#a8413f', accent: 'coral' }, design: 'floors' },
  { street: 'LOR 5 TOA PAYOH', blocks: ['53', '54', '55', '57', '59', '61'], scheme: { wall: '#dfd9cc', soft: '#d2c9b9', second: '#a84a4c', accent: 'oxblood' }, design: 'turns' },
  { street: 'LOR 4 TOA PAYOH', blocks: ['56', '58', '60'], scheme: { wall: '#dfdbd2', soft: '#d4cbc0', second: '#a84a4c', accent: 'oxblood' }, design: 'turns' },
  { street: 'LOR 4 TOA PAYOH', blocks: ['60A', '62A', '62B'], scheme: { wall: '#dee0dc', soft: '#8cc3cc', second: '#5f8f8c', accent: 'turquoise' }, design: 'set-back' },
  { street: 'LOR 4 TOA PAYOH', blocks: ['66', '69', '71', '73', '73A'], scheme: { wall: '#dfe2e8', soft: '#e2c6c8', second: '#5fb3c4', accent: 'turquoise' }, design: 'bands' },
  { street: 'LOR 5 TOA PAYOH', blocks: ['72'], scheme: { wall: '#dfe2e8', soft: '#e2c6c8', second: '#3a9cc4', accent: 'blue' }, design: 'bands' },
  { street: 'LOR 4 TOA PAYOH', blocks: ['80', '80A', '80B', '81', '81A', '81B', '85', '85A', '85B', '85C'], scheme: { wall: '#dcdee0', soft: '#b3b8be', second: '#c9493f', accent: 'coral' }, design: 'towers' },
  { street: 'LOR 4 TOA PAYOH', blocks: ['191', '192', '193'], scheme: { wall: '#dfe2e2', soft: '#d9b93f', second: '#7fb9cc', accent: 'ochre' }, design: 'floors' },
  { street: 'LOR 5 TOA PAYOH', blocks: ['44', '45', '46', '50'], scheme: { wall: '#dfdcd4', soft: '#d3cfc6', second: '#c0424b', accent: 'coral' }, design: 'set-back' },
  { street: 'LOR 5 TOA PAYOH', blocks: ['34', '34A'], scheme: { wall: '#dcdfdd', soft: '#a9b0b0', second: '#c3cf9f', accent: 'green' }, design: 'floors' },
  { street: 'LOR 5 TOA PAYOH', blocks: ['64', '68'], scheme: { wall: '#dedbd4', soft: '#d3cfc8', second: '#a8545a', accent: 'oxblood' }, design: 'set-back' },
  { street: 'LOR 6 TOA PAYOH', blocks: ['51', '52'], scheme: { wall: '#dedbd2', soft: '#d3cec4', second: '#b5504a', accent: 'coral' }, design: 'set-back' },
  { street: 'LOR 7 TOA PAYOH', blocks: ['1', '2', '3', '4', '5'], scheme: { wall: '#dfe0dc', soft: '#dcc98a', second: '#cf8f6a', accent: 'ochre' }, design: 'turns' },
  { street: 'LOR 7 TOA PAYOH', blocks: ['12'], scheme: { wall: '#dfddd6', soft: '#d9b94e', second: '#cf6f42', accent: 'ochre' }, design: 'floors' },
  { street: 'LOR 7 TOA PAYOH', blocks: ['14', '14A', '14B', '10A', '10B', '10C'], scheme: { wall: '#dfe2e4', soft: '#c3c8cc', second: '#2f93c4', accent: 'blue' }, design: 'crown' },
  { street: 'LOR 7 TOA PAYOH', blocks: ['18', '19', '20', '21'], scheme: { wall: '#e0dedb', soft: '#dfa9a2', second: '#b03a38', accent: 'coral' }, design: 'towers' },
  { street: 'LOR 6 TOA PAYOH', blocks: ['18A'], scheme: { wall: '#e0dedb', soft: '#dfa9a2', second: '#b03a38', accent: 'coral' }, design: 'towers' },
  { street: 'LOR 7 TOA PAYOH', blocks: ['19A'], scheme: { wall: '#e0dedb', soft: '#dfa9a2', second: '#b03a38', accent: 'coral' }, design: 'ends' },
  { street: 'LOR 6 TOA PAYOH', blocks: ['47'], scheme: { wall: '#dfdcd4', soft: '#d3cfc6', second: '#c0424b', accent: 'coral' }, design: 'set-back' },
  { street: 'LOR 5 TOA PAYOH', blocks: ['48', '49'], scheme: { wall: '#dfdcd4', soft: '#d3cfc6', second: '#c0424b', accent: 'coral' }, design: 'set-back' },
  { street: 'KIM KEAT LINK', blocks: ['247', '248'], scheme: { wall: '#dfe3e6', soft: '#6fb6d6', second: '#4a76ae', accent: 'blue' }, design: 'turns' },
  { street: 'TOA PAYOH EAST', blocks: ['261A', '262', '263', '264'], scheme: { wall: '#dfd8cb', soft: '#d9b29a', second: '#d9a63f', accent: 'ochre' }, design: 'set-back' },
  { street: 'TOA PAYOH EAST', blocks: ['25', '26', '27'], scheme: { wall: '#dcd8cc', soft: '#cfcabd', second: '#a39c8c', accent: 'charcoal' }, design: 'bands' },
  { street: 'LOR 8 TOA PAYOH', blocks: ['211', '212', '213'], scheme: { wall: '#dfdfda', soft: '#d3cfc6', second: '#cf8f6a', accent: 'coral' }, design: 'set-back' },
  { street: 'LOR 8 TOA PAYOH', blocks: ['221', '222'], scheme: { wall: '#dee0de', soft: '#d3d7d6', second: '#8fa3a6', accent: 'charcoal' }, design: 'set-back' },
  { street: 'LOR 8 TOA PAYOH', blocks: ['225', '231'], scheme: { wall: '#e0dedb', soft: '#dfa9a2', second: '#e3d39a', accent: 'coral' }, design: 'bands' },
  { street: 'LOR 8 TOA PAYOH', blocks: ['226', '227', '228', '229', '230', '232', '233'], scheme: { wall: '#dfded9', soft: '#e0c45c', second: '#cf7440', accent: 'ochre' }, design: 'turns' },
  { street: 'LOR 8 TOA PAYOH', blocks: ['11A'], scheme: { wall: '#dfe0df', soft: '#cfd3d3', second: '#cf8a45', accent: 'ochre' }, design: 'floors' },
  { street: 'LOR 7 TOA PAYOH', blocks: ['8', '10'], scheme: { wall: '#dfddd6', soft: '#d9b94e', second: '#cf6f42', accent: 'ochre' }, design: 'turns' },
  { street: 'LOR 7 TOA PAYOH', blocks: ['13', '15'], scheme: { wall: '#e0dedb', soft: '#dfa9a2', second: '#a8474f', accent: 'coral' }, design: 'towers' },
];
