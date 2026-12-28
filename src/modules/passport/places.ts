import { svy21ToWorld, wgs84ToSvy21 } from '../../world/grid.ts';
import { AREAS, type Area } from '../stories/list.ts';
import type { GlyphName } from './glyphs.ts';

/** Somewhere that gives a stamp to whoever rides past. */
export interface StampPlace {
  id: GlyphName;
  page: Area;
  name: string;
  /** What it looks like, for those who have been and those who are looking for it. */
  about: string;
  x: number;
  z: number;
  /** Metres. Close enough to be riding past it. */
  reach: number;
  /** Somewhere to eat. */
  hawker?: true;
}

type Entry = [id: GlyphName, name: string, lat: number, lon: number, reach: number, about: string, hawker?: 'hawker'];

/**
 * One page for each part of the city, with the stamps on it. The pages are the same as the
 * districts of the stories. When a new area opens, add its district there and its places here.
 * `node tools/passport/check.ts` says whether a bike can get close enough to each.
 */
const PAGES: Record<Area, Entry[]> = {
  bay: [
    ['merlion', 'Merlion', 1.28692, 103.85430, 60, 'A lion with the tail of a fish, spouting water into the bay.'],
    ['fullerton', 'Fullerton Hotel', 1.28621, 103.85306, 85, 'A grey hotel with rows of tall columns, where the river meets the bay.'],
    ['clifford-pier', 'Clifford Pier', 1.28428, 103.85319, 60, 'An old pier with an arched roof, on the edge of the bay.'],
    ['esplanade', 'Esplanade', 1.28957, 103.85555, 100, 'Two spiky domes that everyone calls the durians.'],
    ['flyer', 'Singapore Flyer', 1.28942, 103.86318, 110, 'A giant wheel beside the bay.'],
    ['helix', 'The Helix', 1.28769, 103.86063, 80, 'A bridge shaped like a strand of DNA.'],
    ['artscience', 'ArtScience Museum', 1.28640, 103.85930, 85, 'A white museum that opens like a flower.'],
    ['sands', 'Marina Bay Sands', 1.28288, 103.85952, 130, 'Three towers with a park across the top.'],
  ],
  gardens: [
    ['supertrees', 'Supertree Grove', 1.28210, 103.86388, 80, 'Tall steel trees with plants growing up their trunks.'],
    ['flower-dome', 'Flower Dome', 1.28448, 103.86476, 90, 'The wider of the two great glass houses.'],
    ['cloud-forest', 'Cloud Forest', 1.28387, 103.86607, 85, 'The taller glass house, with a mountain inside.'],
    ['satay', 'Satay by the Bay', 1.28229, 103.86860, 60, 'Food stalls among the trees, near the water.', 'hawker'],
    ['barrage', 'Marina Barrage', 1.28075, 103.87120, 110, 'The dam between the reservoir and the sea.'],
  ],
  civic: [
    ['gallery', 'National Gallery', 1.29040, 103.85215, 90, 'The old City Hall and Supreme Court, facing the Padang.'],
    ['victoria', 'Victoria Theatre', 1.28819, 103.85148, 60, 'Two white halls with a clock tower between them.'],
    ['civilisations', 'Asian Civilisations Museum', 1.28744, 103.85135, 60, 'A long white building beside the river.'],
    ['st-andrews', 'St Andrew’s Cathedral', 1.29238, 103.85221, 90, 'A white church with a tall spire, on a wide lawn.'],
    ['chijmes', 'CHIJMES', 1.29515, 103.85188, 85, 'An old convent and its chapel, now with restaurants.'],
    ['raffles', 'Raffles Hotel', 1.29563, 103.85460, 100, 'White verandas behind a row of palms.'],
  ],
  hill: [
    ['museum', 'National Museum', 1.29659, 103.84845, 85, 'A white dome at the foot of Fort Canning Hill.'],
    ['fort-gate', 'Fort Canning Gate', 1.29497, 103.84585, 50, 'An old stone gate near the top of the hill.'],
    ['peranakan', 'Peranakan Museum', 1.29428, 103.84911, 55, 'An old school on Armenian Street, now a museum.'],
    ['armenian', 'Armenian Church', 1.29311, 103.84939, 55, 'A small white church with a pointed spire, in a garden.'],
    ['fire-station', 'Central Fire Station', 1.29217, 103.84903, 60, 'Red and white bricks, and a tall lookout tower.'],
    ['hill-street', 'Old Hill Street Police Station', 1.29088, 103.84857, 60, 'Hundreds of windows in every colour of the rainbow.'],
  ],
  glam: [
    ['sultan', 'Sultan Mosque', 1.30226, 103.85905, 90, 'Golden domes above the rooftops of Kampong Glam.'],
    ['haji-lane', 'Haji Lane', 1.30085, 103.85905, 60, 'A narrow lane of small shops and painted walls.'],
    ['arab-street', 'Arab Street', 1.30140, 103.85910, 40, 'Shops with rolls of cloth stacked to the ceiling.'],
    ['malay-heritage', 'Malay Heritage Centre', 1.30287, 103.85983, 60, 'A palace in a garden, at the end of Sultan Gate.'],
    ['parkview', 'Parkview Square', 1.30016, 103.85762, 70, 'A brown and bronze tower that looks far older than it is.'],
    ['golden-mile', 'Golden Mile Food Centre', 1.30308, 103.86383, 75, 'A big house full of food stalls, on Beach Road.', 'hawker'],
  ],
  river: [
    ['cavenagh', 'Cavenagh Bridge', 1.28680, 103.85220, 50, 'An old iron bridge for people on foot and on bikes.'],
    ['boat-quay', 'Boat Quay', 1.28670, 103.84968, 70, 'Shophouses in a curve along the river, with towers behind.'],
    ['elgin', 'Elgin Bridge', 1.28910, 103.84924, 50, 'A low white bridge where North and South Bridge Road meet.'],
    ['clarke-quay', 'Clarke Quay', 1.29021, 103.84660, 80, 'Riverside warehouses, painted in bright colours.'],
    ['robertson', 'Robertson Quay', 1.29110, 103.84193, 80, 'A quiet bend of the river, with a painted bridge.'],
  ],
  downtown: [
    ['raffles-place', 'Raffles Place', 1.28400, 103.85147, 70, 'A green square with tall towers around it.'],
    ['lau-pa-sat', 'Lau Pa Sat', 1.28065, 103.85035, 70, 'A cast-iron market hall with a clock tower, full of food stalls.', 'hawker'],
    ['thian-hock-keng', 'Thian Hock Keng Temple', 1.28098, 103.84766, 45, 'A temple with dragons on its roof, on Telok Ayer Street.'],
    ['nagore', 'Nagore Dargah', 1.28145, 103.84792, 40, 'A white shrine with a small tower at each corner.'],
    ['amoy', 'Amoy Street Food Centre', 1.27947, 103.84668, 60, 'Where the offices go for lunch and kopi.', 'hawker'],
    ['yueh-hai-ching', 'Yueh Hai Ching Temple', 1.28455, 103.84932, 55, 'A low temple in a courtyard, among the towers.'],
  ],
  chinatown: [
    ['mariamman', 'Sri Mariamman Temple', 1.28268, 103.84505, 55, 'A gate tower crowded with painted figures.'],
    ['tooth-relic', 'Buddha Tooth Relic Temple', 1.28145, 103.84428, 70, 'A red temple with roof upon roof.'],
    ['chinatown-complex', 'Chinatown Complex', 1.28245, 103.84311, 75, 'Shops below, and a great many food stalls above.', 'hawker'],
    ['maxwell', 'Maxwell Food Centre', 1.28048, 103.84461, 60, 'A long hall of food stalls, across from the red temple.', 'hawker'],
    ['hong-lim', 'Hong Lim Food Centre', 1.28520, 103.84590, 65, 'Food stalls at the foot of tall flats, beside Hong Lim Park.', 'hawker'],
    ['duxton-hill', 'Duxton Hill', 1.27943, 103.84370, 60, 'A quiet street of restored shophouses.'],
    ['pinnacle', 'Pinnacle@Duxton', 1.27727, 103.84206, 90, 'Seven tall blocks of flats, joined by bridges in the sky.'],
  ],
  toapayoh: [
    ['dragon', 'Dragon Playground', 1.33199, 103.85433, 60, 'An orange dragon with slides for a neck and a tunnel of hoops for a body.'],
    ['hdb-hub', 'HDB Hub', 1.33253, 103.84929, 90, 'Two green glass towers over the square in the middle of the town.'],
    ['park-tower', 'Town Park Lookout Tower', 1.33058, 103.84867, 80, 'A thin white tower with eight sides at the top, among trees and ponds.'],
    ['stadium', 'Toa Payoh Sports Centre', 1.33029, 103.85157, 80, 'A round hall on slanting legs, beside a stadium with a running track.'],
    ['shuang-lin', 'Shuang Lin Monastery', 1.33010, 103.85730, 90, 'Courtyards behind a tall gate, and a pagoda of seven storeys.'],
    ['kaliamman', 'Vairavimada Kaliamman Temple', 1.33506, 103.85908, 60, 'A carved wall and a gate tower, all in the colour of sand.'],
    ['muhajirin', 'Masjid Muhajirin', 1.34299, 103.85206, 75, 'A mosque with red roofs and a green pointed window, on Braddell Road.'],
    ['lorong-5', 'Lorong 5 Food Centre', 1.33602, 103.85296, 65, 'Food stalls under round brown arches.', 'hawker'],
    ['lorong-8', 'Lorong 8 Food Centre', 1.34026, 103.85440, 75, 'Four long roofs in a row, with food stalls by the road and a market behind.', 'hawker'],
  ],
  littleindia: [
    ['tekka', 'Tekka Centre', 1.30601, 103.85072, 75, 'A lilac block over a market full of food stalls.', 'hawker'],
    ['tan-teng-niah', 'House of Tan Teng Niah', 1.30716, 103.85101, 50, 'An old villa painted in every colour there is.'],
    ['arcade', 'Little India Arcade', 1.30551, 103.85146, 60, 'Yellow shophouses with a stepped gable on the corner.'],
    ['veeramakaliamman', 'Sri Veeramakaliamman Temple', 1.30790, 103.85251, 55, 'A gate tower full of painted figures, over red and white stripes.'],
    ['perumal', 'Sri Srinivasa Perumal Temple', 1.31330, 103.85628, 60, 'The highest gate tower on Serangoon Road, on a striped wall.'],
    ['sakya-muni', 'Sakya Muni Buddha Gaya Temple', 1.31457, 103.85676, 55, 'A yellow temple with a wide gable, on Race Course Road.'],
    ['sikh-temple', 'Central Sikh Temple', 1.31876, 103.86053, 70, 'A great ribbed dome in white and gold.'],
  ],
  orchard: [
    ['ion', 'ION Orchard', 1.30395, 103.83197, 115, 'A mall with a skin of dark glass, behind steel columns that branch like trees.'],
    ['tang-plaza', 'Tang Plaza', 1.30505, 103.83304, 90, 'A white tower under a sweeping Chinese roof, on a busy corner.'],
    ['goodwood', 'Goodwood Park Hotel', 1.30867, 103.83452, 120, 'An old white hotel with a pointed tower, up a slope from Scotts Road.'],
    ['ngee-ann', 'Ngee Ann City', 1.30261, 103.83471, 120, 'Two towers of red stone, behind a forecourt with a fountain.'],
    ['emerald-hill', 'Emerald Hill', 1.30215, 103.83895, 70, 'A quiet lane of terrace houses with arched windows and pots of plants.'],
    ['cuppage', 'Cuppage Terrace', 1.30203, 103.84025, 50, 'A row of old shophouses, just off Orchard Road.'],
    ['newton', 'Newton Food Centre', 1.31210, 103.83953, 80, 'Food stalls round an open court, under low red roofs.', 'hawker'],
  ],
  tiongbahru: [
    ['tb-market', 'Tiong Bahru Market', 1.28490, 103.83243, 80, 'A round white building on red columns, with a market below and food stalls above.', 'hawker'],
    ['corner-house', 'Seng Poh Corner House', 1.28509, 103.83358, 50, 'An old corner house with a wooden balcony all round, under orange tiles.'],
    ['back-lane', 'Seng Poh Lane', 1.28375, 103.83332, 55, 'A lane behind the old flats, with yard walls and stairs that go up in spirals.'],
    ['horseshoe', 'Horseshoe Block', 1.28318, 103.83062, 90, 'Block 78, a long block of flats that curves round a garden like a horseshoe.'],
    ['stair-towers', 'Moh Guan Terrace', 1.28440, 103.83106, 60, 'White flats of 1949, with round towers for the stairs.'],
    ['tb-plaza', 'Tiong Bahru Plaza', 1.28640, 103.82733, 100, 'A shopping centre with a curved corner of upright slats.'],
    ['tan-boon-liat', 'Tan Boon Liat Building', 1.28753, 103.83409, 90, 'A long white and blue block beside the canal, with towers that stand up past its roof.'],
  ],
  botanic: [
    ['tanglin-gate', 'Tanglin Gate', 1.30715, 103.81860, 70, 'White gate posts at the south end of the Gardens, with tall old trees behind them.'],
    ['swan-lake', 'Swan Lake', 1.30775, 103.81590, 110, 'A lake with a small island of palms, bronze swans on the water and an iron gazebo beside it.'],
    ['bandstand', 'Bandstand', 1.31038, 103.81635, 80, 'A white pavilion with eight sides, on a low mound with hedges in rings.'],
    ['orchid-garden', 'National Orchid Garden', 1.31172, 103.81475, 80, 'A garden full of orchids, on the hill in the middle of the Gardens.'],
    ['burkill', 'Burkill Hall', 1.31233, 103.81369, 100, 'An old house of two storeys on the hill, with deep verandas all round.'],
    ['symphony-lake', 'Symphony Lake', 1.31375, 103.81504, 90, 'A stage on an island in a lake, under a curved white roof.'],
    ['bukit-timah-gate', 'Bukit Timah Gate', 1.32244, 103.81510, 70, 'The gate at the north end of the Gardens, right beside the train station.'],
  ],
  sentosa: [
    ['vivocity', 'VivoCity', 1.26437, 103.82209, 190, 'A white mall with walls like waves, and a park with a pool on its roof.'],
    ['st-james', 'St James Power Station', 1.26475, 103.82484, 100, 'A power station of red brick from 1927, with two white chimneys.'],
    ['seah-im', 'Seah Im Food Centre', 1.26661, 103.81918, 90, 'An open food centre under a long roof, just across the road from the harbour.', 'hawker'],
    ['faber-peak', 'Faber Peak', 1.27123, 103.81949, 100, 'The top of Mount Faber, where cable cars leave for the harbour and Sentosa.'],
    ['boardwalk', 'Sentosa Boardwalk', 1.26029, 103.82335, 150, 'A walk over the water to Sentosa, under a long rounded roof.'],
    ['resort-globe', 'Resort Globe', 1.25589, 103.82106, 90, 'A large globe that turns in front of the resort on Sentosa.'],
    ['fort-siloso', 'Fort Siloso', 1.25945, 103.80926, 130, 'An old fort on the western tip of Sentosa, with big guns that face the sea.'],
    ['rope-bridge', 'Palawan Rope Bridge', 1.24839, 103.82175, 100, 'A bridge of ropes and planks that sways on the way to a small island with two lookouts.'],
  ],
  labrador: [
    ['labrador-gun', 'Labrador gun', 1.26516, 103.80372, 60, 'A big gun on the hill, with four figures who load it.'],
    ['old-battery', 'Labrador Battery', 1.26692, 103.80196, 60, 'Old gun positions on the hill, black with rain and moss.'],
    ['shut-tunnel', 'Labrador tunnels', 1.26614, 103.80325, 50, 'A wall of creepers with two doors, and a tunnel behind it. The doors are shut.'],
    ['labrador-jetty', 'Labrador Jetty', 1.26590, 103.80040, 130, 'A jetty on round piles, where people come to fish.'],
    ['dragons-tooth', 'Dragon’s Tooth Gate', 1.26258, 103.80519, 60, 'A tall red rock by the sea, in memory of one that ships once steered by.'],
    ['berlayer-creek', 'Berlayer Creek', 1.26826, 103.80443, 70, 'A creek between mangroves, with a boardwalk along it.'],
    ],
  sembawang: [
    ['banyan-shelter', 'Banyan shelter', 1.45822, 103.83476, 50, 'An old air-raid shelter in a small wood, with a big tree on its roof. The door is shut.'],
    ['shelter-mound', 'Malta Crescent shelter', 1.45917, 103.83522, 50, 'A long grass mound with an air-raid shelter inside.'],
    ['beaulieu-house', 'Beaulieu House', 1.46345, 103.83689, 60, 'A white house by the sea from the 1910s, with black bands and iron railings.'],
    ['beaulieu-jetty', 'Beaulieu Jetty', 1.46419, 103.83713, 60, 'A jetty with green railings, where people come to fish.'],
    ['dockyard-theatre', 'Dockyard Theatre', 1.45727, 103.83441, 60, 'A long white hall among black-and-white houses, also called the Japanese Theatre.'],
    ['petempatan-melayu', 'Masjid Petempatan Melayu', 1.45905, 103.84175, 80, 'A mosque with green roofs, in the forest by the river.'],
  ],
  katong: [
    ['koon-seng', 'Koon Seng Road', 1.31030, 103.90260, 70, 'Two rows of terrace houses in soft colours, with glazed tiles and small front yards.'],
    ['senpaga', 'Senpaga Vinayagar Temple', 1.30562, 103.90246, 70, 'A Hindu temple on Ceylon Road, with a pale yellow tower over its door.'],
    ['holy-family', 'Church of the Holy Family', 1.30671, 103.90697, 80, 'A white church on East Coast Road, with a statue under a green shell.'],
    ['siglap-mosque', 'Kampung Siglap Mosque', 1.30978, 103.92763, 80, 'A mosque on Marine Parade Road, with a square red tower.'],
    ['amber-beacon', 'Amber Beacon Tower', 1.29786, 103.90579, 70, 'A yellow lookout by the sea, with two stairs that wind up round a post.'],
    ['lagoon-food', 'Lagoon Food Village', 1.30681, 103.93511, 100, 'Food stalls under long roofs beside the beach, close to the lagoon.', 'hawker'],
    ['bedok-jetty', 'Bedok Jetty', 1.30640, 103.94130, 120, 'A long jetty where people come to fish and to watch the ships.'],
  ],
  changi: [
    ['jewel', 'Jewel', 1.36022, 103.98976, 130, 'A glass dome at the airport, with a garden inside and water that falls from the roof.'],
    ['control-tower', 'Changi Control Tower', 1.35917, 103.98933, 80, 'The tall tower that guides the planes, with a round glass room at the top.'],
    ['terminal-3', 'Terminal 3', 1.35582, 103.98736, 130, 'A glass hall under one flat roof, with hundreds of small skylights.'],
    ['terminal-4', 'Terminal 4', 1.33832, 103.98276, 130, 'The long silver terminal, south of the others.'],
    ['changi-village', 'Changi Village Food Centre', 1.38961, 103.98811, 90, 'A food centre with two tiled roofs, known for its nasi lemak.', 'hawker'],
    ['ferry-point', 'Changi Point Ferry Terminal', 1.39125, 103.98753, 100, 'A jetty on a creek, where small boats leave for Pulau Ubin.'],
    ['changi-beach', 'Changi Beach Park', 1.39167, 103.99021, 120, 'A long green park by the sea, with old trees and planes low overhead.'],
  ],
};

export const PAGE_IDS = Object.keys(AREAS) as Area[];

export const STAMPS: readonly StampPlace[] = PAGE_IDS.flatMap((page) => PAGES[page].map(([id, name, lat, lon, reach, about, hawker]) => {
  const { e, n } = wgs84ToSvy21(lat, lon);
  return { id, page, name, about, reach, ...svy21ToWorld(e, n), ...(hawker && { hawker: true as const }) };
}));

export const stampsOn = (page: Area): StampPlace[] => STAMPS.filter((s) => s.page === page);
