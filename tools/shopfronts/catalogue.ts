/**
 * The shops. Every sign is put together from two halves, a name and a trade, so a
 * few dozen of each make hundreds of different shops. Names only join trades of
 * the same family, which share a language and a way of lettering.
 *
 * Every name is invented; many are animals and plants that live in Singapore. The
 * order is part of the painted sheet, so add new ones at the end of a list, up to
 * HALVES and UPRIGHTS in src/modules/shopfronts/atlas.ts, and repaint.
 *
 * Spelling: simplified Chinese as used in Singapore (黄梨 and 榴梿, not 菠萝 and 榴莲), Malay in rumi, Tamil with
 * the joining consonants written out where a trade has them (மளிகைக் கடை).
 */
import { INKS, type RoomName, type Small } from '../../src/modules/shopfronts/atlas.ts';

export type Lang = 'zh' | 'ms' | 'ta' | 'en';
export type Line = readonly [Lang, string];
/** How the name board is made. */
export type BoardStyle = 'lacquer' | 'painted' | 'lightbox' | 'timber' | 'enamel' | 'modern';
/** How the ground floor is closed off from the street. */
export type Front = 'open' | 'timber' | 'glazed';
/** What stands outside the door. */
export type Goods = 'tables' | 'crates' | 'cloth' | 'flowers' | 'baskets' | 'books' | 'sacks' | 'bicycles' | 'plants' | 'groceries' | 'housewares' | 'rails';
export type Quarter = 'chinatown' | 'kampong-glam' | 'little-india' | 'quays' | 'heartland' | 'city' | 'lanes' | 'mall';
/** Old Chinese trades, everyday Chinese shops, Malay, Tamil and newer places. */
export type Family = 'old' | 'daily' | 'melayu' | 'tamil' | 'new';

export interface Name {
  id: string;
  family: Family;
  big: string;
  small?: Line;
  /** An animal nobody would put on a menu: no meat or fish under this name. */
  beast?: boolean;
}
export interface Trade {
  id: string;
  family: Family;
  big: string;
  small: readonly Line[];
  /** For upright boards, when it isn't the same as `big`. Read from top to bottom. */
  upright?: string;
  room: RoomName;
  front: Front;
  goods: Goods;
  menu?: Small;
  /** Sells meat or fish. */
  meat?: boolean;
  /** Where it belongs, with how common it is there. */
  in: Partial<Record<Quarter, number>>;
}
export type Look = readonly [style: BoardStyle, board: string, ink: keyof typeof INKS];

/** A name and a trade together, with the colours of its signs. */
export interface Shop extends Trade {
  /** `name/trade`, by their ids. */
  id: string;
  name: Name;
  trade: Trade;
  style: BoardStyle;
  board: string;
  ink: keyof typeof INKS;
}

export const LANGUAGE: Record<Family, Lang> = { old: 'zh', daily: 'zh', melayu: 'ms', tamil: 'ta', new: 'en' };
/** In Malay the trade comes first. */
export const tradeFirst = (family: Family): boolean => family === 'melayu';

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z]+/g, '-');
/** Pairs of the big lettering and the small. A star marks a beast. */
const names = (family: Family, small: Lang, text: string): Name[] => text.split(',').map((pair) => {
  const [big, under] = pair.trim().replace('*', '').split('=') as [string, string?];
  const beast = pair.includes('*');
  return { id: slug(under ?? big), family, big, ...(under ? { small: [small, under] as const } : {}), ...(beast ? { beast } : {}) };
});

export const NAMES: readonly Name[] = [
  ...names('old', 'en', `白鹭=WHITE EGRET*, 青松=GREEN PINE, 金凤=GOLDEN PHOENIX, 墨香=INK SCENT, 彩云=COLOURED CLOUDS, 莲花=LOTUS,
    石狮=STONE LION, 云雀=SKYLARK*, 月光=MOONLIGHT, 长河=LONG RIVER, 玉兔=JADE RABBIT*, 春雨=SPRING RAIN, 竹影=BAMBOO SHADE,
    山泉=MOUNTAIN SPRING, 红鲤=RED CARP*, 古井=OLD WELL, 梅花=PLUM BLOSSOM, 仙鹤=WHITE CRANE*, 秋菊=AUTUMN DAISY, 铜铃=BRASS BELL,
    飞燕=FLYING SWALLOW*, 麒麟=QILIN, 石桥=STONE BRIDGE, 灯笼=RED LANTERN, 金蝉=GOLDEN CICADA*, 纸鸢=PAPER KITE`),
  ...names('daily', 'en', `公鸡=ROOSTER, 水獭=OTTER*, 大树=BIG TREE, 大象=ELEPHANT*, 孔雀=PEACOCK*, 小船=LITTLE BOAT, 雪山=SNOW MOUNTAIN,
    双猫=TWO CATS*, 大浪=BIG WAVE, 邻里=NEIGHBOUR, 红伞=RED UMBRELLA, 海星=STARFISH*, 蓝鸟=BLUE BIRD*, 蜜蜂=BUSY BEE*, 木瓜=PAPAYA,
    黄梨=PINEAPPLE, 风车=WINDMILL, 星星=LITTLE STAR, 灯塔=LIGHTHOUSE, 椰树=COCONUT TREE, 渡船=FERRYBOAT, 蜻蜓=DRAGONFLY*,
    青蛙=GREEN FROG*, 鹦鹉=PARROT*, 萤火=FIREFLY*, 铁马=IRON HORSE*`),
  ...names('melayu', 'en', `KANCIL*, MERAK*, MELUR, BULAN, TENGGILING*, RIMBA, RAMA-RAMA*, KELAPA, CEMPAKA, ENGGANG*, KENANGA, OMBAK, PAYUNG,
    MUTIARA, CENGKIH, PANDAN, MERPATI*, TERATAI, SENJA, ANGSANA, MEMERANG*, SELASIH`),
  ...names('tamil', 'en', 'நிலா=NILA, புளியமரம்=TAMARIND TREE, மாம்பழம்=MANGO, மல்லிகை=MALLIGAI, மயில்=MAYIL*, தாமரை=THAMARAI, யானை=YAANAI*, சூரியன்=SOORIYAN'),
  ...names('new', 'en', `Hornbill*, Five-Foot, Monsoon, Raintree, Lantana, Tailorbird*, Colugo*, Tidemark, Low Tide, Lamppost,
    Paper Boat, Slow Lane, Tiny Fern, Drongo*, Blue Door, Rattan, Terrazzo, Half Moon, Ixora, Cloudburst`),
];

const trades = (family: Family, list: [id: string, big: string, small: Line[], RoomName, Front, Goods, Trade['in'], (Partial<Pick<Trade, 'menu' | 'meat' | 'upright'>>)?][]): Trade[] =>
  list.map(([id, big, small, room, front, goods, where, more]) => ({ id, family, big, small, room, front, goods, in: where, ...more }));

export const TRADES: readonly Trade[] = [
  ...trades('old', [
    ['tea', '茶庄', [['en', 'TEA MERCHANT']], 'medicine', 'timber', 'plants', { chinatown: 5 }],
    ['medicine-hall', '药行', [['en', 'MEDICAL HALL']], 'medicine', 'open', 'baskets', { chinatown: 6, heartland: 2 }, { menu: 'herbs' }],
    ['ginseng', '参茸', [['en', 'GINSENG & TONICS']], 'medicine', 'glazed', 'baskets', { chinatown: 4 }],
    ['dried-seafood', '海味', [['en', 'DRIED SEAFOOD']], 'provisions', 'open', 'sacks', { chinatown: 5 }, { meat: true }],
    ['dried-goods', '干货', [['en', 'DRIED GOODS']], 'provisions', 'open', 'sacks', { chinatown: 5 }],
    ['joss-sticks', '香烛', [['en', 'JOSS STICKS & CANDLES']], 'provisions', 'open', 'baskets', { chinatown: 3, heartland: 1 }],
    ['goldsmith', '金铺', [['en', 'GOLDSMITH']], 'jewels', 'glazed', 'plants', { chinatown: 3, heartland: 1, mall: 2 }],
    ['silks', '布庄', [['en', 'SILKS & TEXTILES']], 'cloth', 'open', 'cloth', { chinatown: 3 }],
    ['scrolls', '书画', [['en', 'SCROLLS & BRUSHES']], 'books', 'timber', 'plants', { chinatown: 3 }],
    ['dim-sum', '点心', [['en', 'DIM SUM']], 'eatery', 'timber', 'plants', { chinatown: 3, city: 1, lanes: 3 }, { menu: 'menu-rice', meat: true }],
    ['bak-kut-teh', '肉骨茶', [['en', 'BAK KUT TEH']], 'eatery', 'open', 'tables', { chinatown: 2, quays: 3, heartland: 1 }, { menu: 'menu-rice', meat: true }],
    ['antiques', '古玩', [['en', 'ANTIQUES & CURIOS']], 'gallery', 'timber', 'baskets', { chinatown: 3, lanes: 1 }],
  ]),
  ...trades('daily', [
    ['coffee-shop', '咖啡店', [['en', 'COFFEE SHOP']], 'kopitiam', 'open', 'tables', { chinatown: 5, heartland: 2, quays: 2, city: 3, lanes: 2 }, { menu: 'menu-drinks' }],
    ['chicken-rice', '鸡饭', [['en', 'CHICKEN RICE']], 'eatery', 'open', 'tables', { chinatown: 2, heartland: 2, city: 3, lanes: 1 }, { menu: 'menu-rice', meat: true }],
    ['noodles', '面家', [['en', 'NOODLE HOUSE']], 'eatery', 'open', 'tables', { chinatown: 3, heartland: 2, city: 3, quays: 1, lanes: 4 }, { menu: 'menu-rice' }],
    ['seafood', '海鲜', [['en', 'SEAFOOD']], 'eatery', 'open', 'tables', { quays: 6, heartland: 1, chinatown: 1 }, { menu: 'menu-rice', meat: true }],
    ['cakes', '饼家', [['en', 'BAKERY']], 'bakery', 'glazed', 'plants', { chinatown: 2, heartland: 5 }, { menu: 'kueh' }],
    ['desserts', '冰室', [['en', 'ICES & DESSERTS']], 'eatery', 'open', 'tables', { chinatown: 2, heartland: 1, quays: 1, lanes: 1 }, { menu: 'menu-dessert' }],
    ['hardware', '五金', [['en', 'HARDWARE']], 'tools', 'open', 'crates', { chinatown: 1, heartland: 3, 'little-india': 1 }],
    ['tailor', '洋服', [['en', 'TAILOR']], 'cloth', 'glazed', 'cloth', { chinatown: 2, city: 1, heartland: 1, mall: 1, lanes: 1 }],
    ['bookshop', '书局', [['en', 'BOOKSHOP']], 'books', 'timber', 'books', { chinatown: 2, heartland: 1 }],
    ['provisions', '杂货店', [['en', 'PROVISION SHOP']], 'provisions', 'open', 'groceries', { chinatown: 1, heartland: 6 }, { menu: 'offers' }],
    ['barber', '理发', [['en', 'BARBER']], 'salon', 'glazed', 'plants', { chinatown: 1, heartland: 3, lanes: 2 }, { menu: 'price-list' }],
    ['optician', '眼镜', [['en', 'OPTICAL']], 'jewels', 'glazed', 'plants', { heartland: 3, city: 2, mall: 3 }],
    ['durian', '榴梿', [['en', 'DURIAN']], 'provisions', 'open', 'crates', { heartland: 1, chinatown: 1 }, { menu: 'offers' }],
  ]),
  ...trades('melayu', [
    ['kopi', 'KEDAI KOPI', [['en', 'COFFEE HOUSE']], 'kopitiam', 'open', 'tables', { 'kampong-glam': 4, heartland: 1 }, { menu: 'menu-drinks' }],
    ['nasi-padang', 'NASI PADANG', [['en', 'RICE & CURRIES']], 'eatery', 'open', 'tables', { 'kampong-glam': 4, heartland: 1, city: 1 }, { menu: 'menu-padang', meat: true }],
    ['nasi-lemak', 'NASI LEMAK', [['en', 'COCONUT RICE']], 'eatery', 'open', 'tables', { 'kampong-glam': 2, heartland: 1, city: 1 }, { menu: 'menu-padang', meat: true }],
    ['satay', 'SATE', [['en', 'CHARCOAL SATAY']], 'eatery', 'open', 'tables', { 'kampong-glam': 2, quays: 4 }, { menu: 'menu-padang', meat: true }],
    ['batik', 'BATIK', [['en', 'BATIK & FABRICS']], 'cloth', 'open', 'cloth', { 'kampong-glam': 8 }],
    ['sutera', 'KAIN SUTERA', [['en', 'SILKS & LACE']], 'cloth', 'glazed', 'cloth', { 'kampong-glam': 6 }],
    ['perfume', 'MINYAK WANGI', [['en', 'PERFUMES & OILS']], 'jewels', 'glazed', 'plants', { 'kampong-glam': 6, mall: 2 }],
    ['carpets', 'PERMAIDANI', [['en', 'CARPETS & KILIMS']], 'cloth', 'open', 'cloth', { 'kampong-glam': 6 }],
    ['songkok', 'SONGKOK', [['en', 'SONGKOK MAKER']], 'cloth', 'timber', 'cloth', { 'kampong-glam': 3 }],
    ['jahit', 'KEDAI JAHIT', [['en', 'TAILORING']], 'cloth', 'glazed', 'cloth', { 'kampong-glam': 3, heartland: 2 }],
  ]),
  ...trades('tamil', [
    ['curry-house', 'உணவகம்', [['en', 'CURRY HOUSE']], 'eatery', 'open', 'tables', { 'little-india': 6, 'kampong-glam': 1, heartland: 1, city: 1 }, { menu: 'menu-prata', meat: true }],
    ['sweets', 'இனிப்பகம்', [['en', 'SWEETS & SAVOURIES']], 'bakery', 'glazed', 'plants', { 'little-india': 4 }, { menu: 'kueh' }],
    ['sarees', 'துணிக்கடை', [['en', 'TEXTILES & SAREES']], 'cloth', 'open', 'cloth', { 'little-india': 5, 'kampong-glam': 1 }],
    ['jewellers', 'நகைக்கடை', [['en', 'JEWELLERS']], 'jewels', 'glazed', 'plants', { 'little-india': 4, mall: 1 }],
    ['maligai', 'மளிகைக் கடை', [['en', 'PROVISIONS']], 'provisions', 'open', 'sacks', { 'little-india': 5, heartland: 1 }, { menu: 'offers', upright: 'மளிகை' }],
    ['garlands', 'பூக்கடை', [['en', 'FLOWER SHOP']], 'flowers', 'open', 'flowers', { 'little-india': 5 }],
  ]),
  ...trades('new', [
    ['coffee', 'Coffee', [], 'cafe', 'glazed', 'plants', { city: 8, mall: 5, 'kampong-glam': 2, quays: 2, chinatown: 2, 'little-india': 1, lanes: 6 }, { menu: 'menu-cafe' }],
    ['bakery', 'Bakery', [], 'bakery', 'glazed', 'plants', { city: 4, mall: 3, quays: 1, chinatown: 1, lanes: 3 }, { menu: 'menu-cafe' }],
    ['lunch-bar', 'Lunch Bar', [], 'eatery', 'glazed', 'plants', { city: 7, mall: 3, lanes: 3 }, { menu: 'menu-cafe' }],
    ['bar', 'Bar & Grill', [], 'bar', 'glazed', 'plants', { quays: 8, city: 2, lanes: 6 }, { menu: 'menu-cafe', meat: true }],
    ['cocktails', 'Cocktails', [], 'bar', 'open', 'tables', { quays: 7, chinatown: 1, lanes: 5 }, { menu: 'menu-cafe' }],
    ['minimart', 'Minimart', [['zh', '迷你市场'], ['ta', 'சிறு அங்காடி']], 'provisions', 'glazed', 'crates', { city: 4, heartland: 3, quays: 1, 'little-india': 2 }, { menu: 'offers' }],
    ['clinic', 'Clinic', [['zh', '诊所'], ['ms', 'KLINIK'], ['ta', 'மருந்தகம்']], 'salon', 'glazed', 'plants', { city: 4, heartland: 5, lanes: 1 }, { menu: 'notice' }],
    ['pharmacy', 'Pharmacy', [['zh', '药房'], ['ms', 'FARMASI']], 'provisions', 'glazed', 'plants', { city: 3, heartland: 1, mall: 2 }],
    ['printing', 'Print & Copy', [], 'tools', 'glazed', 'plants', { city: 4 }],
    ['books', 'Books', [], 'books', 'glazed', 'books', { city: 2, mall: 3, 'kampong-glam': 1, 'little-india': 1 }],
    ['gallery', 'Gallery', [], 'gallery', 'glazed', 'plants', { city: 2, mall: 2, 'kampong-glam': 2, chinatown: 1, quays: 1, lanes: 2 }],
    ['florist', 'Florist', [], 'flowers', 'open', 'flowers', { city: 2, heartland: 1, 'little-india': 1, lanes: 1 }],
    ['clothing', 'Clothing', [], 'cloth', 'glazed', 'plants', { city: 3, mall: 9, 'kampong-glam': 2, 'little-india': 1 }],
  ]),
  // Painted later than the others, without upright boards. First what the housing estates have.
  ...trades('daily', [
    ['hair-salon', '美发屋', [['en', 'HAIR SALON']], 'salon', 'glazed', 'plants', { heartland: 5 }, { menu: 'price-list' }],
    ['household', '家庭用品', [['en', 'HOUSEHOLD GOODS']], 'provisions', 'open', 'housewares', { heartland: 4 }, { menu: 'offers' }],
    ['fashions', '时装', [['en', 'FASHIONS']], 'cloth', 'open', 'rails', { heartland: 3 }, { menu: 'offers' }],
    ['laundry', '洗衣店', [['en', 'LAUNDRY']], 'cloth', 'glazed', 'plants', { heartland: 2 }],
    ['phones', '手机店', [['en', 'MOBILE PHONES']], 'jewels', 'glazed', 'plants', { heartland: 2 }, { menu: 'offers' }],
    ['tcm', '中医诊所', [['en', 'TCM CLINIC']], 'medicine', 'glazed', 'plants', { heartland: 3 }, { menu: 'notice' }],
    // Hawker stalls, for whoever asks for them by name.
    ['laksa', '叻沙', [['en', 'LAKSA']], 'eatery', 'open', 'tables', {}, { menu: 'menu-rice', meat: true }],
    ['carrot-cake', '菜头粿', [['en', 'CARROT CAKE']], 'eatery', 'open', 'tables', {}, { menu: 'menu-rice' }],
    ['char-kway-teow', '炒粿条', [['en', 'CHAR KWAY TEOW']], 'eatery', 'open', 'tables', {}, { menu: 'menu-rice', meat: true }],
    ['fishball-noodles', '鱼圆面', [['en', 'FISHBALL NOODLES']], 'eatery', 'open', 'tables', {}, { menu: 'menu-rice', meat: true }],
    ['mixed-rice', '经济饭', [['en', 'MIXED RICE']], 'eatery', 'open', 'tables', {}, { menu: 'menu-rice', meat: true }],
    ['rojak', '罗惹', [['en', 'ROJAK']], 'eatery', 'open', 'tables', {}, { menu: 'menu-rice' }],
    ['popiah', '薄饼', [['en', 'POPIAH']], 'eatery', 'open', 'tables', {}, { menu: 'menu-rice', meat: true }],
    ['fish-soup', '鱼片汤', [['en', 'FISH SOUP']], 'eatery', 'open', 'tables', {}, { menu: 'menu-rice', meat: true }],
  ]),
  ...trades('new', [
    ['dental', 'Dental', [['zh', '牙科'], ['ms', 'PERGIGIAN'], ['ta', 'பல் மருத்துவம்']], 'salon', 'glazed', 'plants', { heartland: 2 }, { menu: 'notice' }],
  ]),
];

/** Colours of the boards. */
export const LOOKS: Record<Family, readonly Look[]> = {
  old: [
    ['lacquer', '#1f1c1a', 'gold'], ['lacquer', '#17332a', 'gold'], ['lacquer', '#8a1f22', 'gold'], ['lacquer', '#262220', 'cream'], ['timber', '#6b3a2a', 'cream'],
    ['timber', '#5a3a28', 'gold'], ['painted', '#a3282a', 'gold'], ['painted', '#7c2f28', 'cream'], ['timber', '#c79a58', 'black'], ['painted', '#20474a', 'cream'],
  ],
  daily: [
    ['lightbox', '#e9e4d2', 'red'], ['lightbox', '#ece6d3', 'green'], ['lightbox', '#ebe5d4', 'blue'], ['lightbox', '#1f4e6b', 'white'], ['lightbox', '#e6d54a', 'green'],
    ['enamel', '#2c4a6b', 'cream'], ['enamel', '#e3c34a', 'blue'], ['painted', '#a8322a', 'cream'], ['painted', '#efd9a8', 'red'], ['enamel', '#3f8f8a', 'white'],
    ['lightbox', '#c23a2a', 'white'], ['painted', '#2f6b45', 'cream'],
  ],
  melayu: [
    ['painted', '#2f5d50', 'cream'], ['painted', '#23614f', 'gold'], ['painted', '#2c4a6b', 'gold'], ['timber', '#4c3357', 'cream'], ['enamel', '#8a4326', 'cream'],
    ['painted', '#1f4038', 'gold'], ['lightbox', '#eee6cf', 'green'], ['timber', '#7a5a34', 'cream'], ['painted', '#264653', 'cream'], ['painted', '#e3c06a', 'red'],
  ],
  tamil: [
    ['painted', '#c4622d', 'cream'], ['lightbox', '#f0e2b6', 'red'], ['painted', '#a8322a', 'gold'], ['painted', '#e0a030', 'red'], ['lightbox', '#1f5a66', 'cream'],
    ['painted', '#7a1f3a', 'gold'], ['painted', '#2f6b45', 'gold'], ['enamel', '#2c4f7c', 'white'],
  ],
  new: [
    ['modern', '#2a2d2c', 'cream'], ['modern', '#6d2e2a', 'cream'], ['modern', '#2b3f57', 'gold'], ['modern', '#24352b', 'cream'], ['modern', '#dcd7ca', 'black'],
    ['modern', '#e2b85c', 'black'], ['modern', '#c65f3f', 'white'], ['modern', '#3c7a80', 'white'], ['lightbox', '#e8ece4', 'green'], ['modern', '#b98a5c', 'black'],
  ],
};

/** In the housing estates every board is a plastic box with tubes inside, whatever the shop. */
export const ESTATE_LOOKS: readonly Look[] = [
  ['lightbox', '#e8e4d6', 'red'], ['lightbox', '#e9e5d8', 'blue'], ['lightbox', '#ebe6d4', 'green'], ['lightbox', '#a53a32', 'white'],
  ['lightbox', '#d8c054', 'red'], ['lightbox', '#dccc66', 'blue'], ['lightbox', '#345c82', 'white'], ['lightbox', '#34694c', 'white'],
  ['lightbox', '#bf7340', 'white'], ['lightbox', '#3c7a80', 'white'], ['lightbox', '#e8e4d6', 'black'], ['lightbox', '#87506a', 'white'],
];

/** `look` picks the colours, from 0 to 1. */
export function makeShop(name: Name, trade: Trade, look: number, estate = false): Shop {
  const looks = estate ? ESTATE_LOOKS : LOOKS[trade.family];
  const [style, board, ink] = looks[Math.min(looks.length - 1, Math.floor(look * looks.length))]!;
  return { ...trade, id: `${name.id}/${trade.id}`, name, trade, style, board, ink };
}

/** Office buildings are called by one of the first and one of the second, such as KAPUR HOUSE. Invented, like the shops. */
export const HOUSE_FIRSTS = [
  'KAPUR', 'MONSOON', 'SAGA SEED', 'TERN', 'RAINTREE', 'LONG TIDE', 'KENARI', 'NIPAH', 'COWRIE', 'LALANG', 'BAKAU', 'SUNBIRD',
  'BULBUL', 'KERUING', 'LAYANG', 'NILAM', 'DAMAR', 'MERBAU', 'OMBAK', 'EMBUN', 'HALYARD', 'SEXTANT', 'DRIFTWOOD', 'SANDBAR',
  'EGRET', 'NUTMEG', 'KEMPAS', 'SAMPAN', 'ORIOLE', 'CICADA', 'GECKO', 'BETEL',
  'KEMUNING', 'PITTA', 'FRIGATE',
] as const;
/** The landmark towers have names of their own. These aren't on the sheet, because their signs are drawn letter by letter. */
export const TOWER_FIRSTS = [
  'MERANTI', 'KERIS', 'TEMBUSU', 'LANTERN', 'PEPPERCORN', 'ANGSANA', 'CORAL', 'GAMBIER', 'COMPASS', 'OTTER', 'SCHOONER', 'FRANGIPANI', 'PELICAN', 'TIDEWAY',
  'HERON', 'TRADE WIND', 'SEA ALMOND', 'STARFRUIT', 'MANGROVE', 'TEAKWOOD', 'LIGHTSHIP', 'GANGWAY', 'NORTH STAR', 'CORMORANT', 'RATTAN', 'SPYGLASS',
] as const;
/** For high ones, and for the others. */
export const HOUSE_KINDS = { tall: ['TOWER', 'CENTRE', 'EXCHANGE', 'POINT'], low: ['HOUSE', 'BUILDING', 'COURT', 'POINT', 'CHAMBERS'] } as const;
/** Pairs that are the name of a real building on the map, so `houseName` never makes them. */
export const REAL_HOUSES: readonly string[] = ['NUTMEG COURT'];
export const HOUSE_WORDS: readonly string[] = [...new Set([...HOUSE_FIRSTS, ...HOUSE_KINDS.tall, ...HOUSE_KINDS.low])];
