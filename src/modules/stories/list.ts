/** The parts of the city that stories are sorted into, in the order of the wall. Each has its own tile. */
export const DISTRICTS = {
  bay: 'Marina Bay',
  gardens: 'Gardens by the Bay',
  civic: 'Civic District',
  hill: 'Fort Canning and Bras Basah',
  glam: 'Kampong Glam',
  river: 'Singapore River',
  downtown: 'Raffles Place and Telok Ayer',
  chinatown: 'Chinatown',
  toapayoh: 'Toa Payoh',
  labrador: 'Labrador Park',
  sembawang: 'Sembawang',
} as const;
export type District = keyof typeof DISTRICTS;

/** Every part of the city with a tile pattern and a page in the passport, also those without stories so far. */
export const AREAS = {
  ...DISTRICTS,
  littleindia: 'Little India',
  orchard: 'Orchard Road',
  tiongbahru: 'Tiong Bahru',
  botanic: 'Botanic Gardens',
  sentosa: 'Sentosa and HarbourFront',
  katong: 'Katong and East Coast Park',
  changi: 'Changi and Jewel',
} as const;
export type Area = keyof typeof AREAS;

export interface Story {
  id: string;
  district: District;
  /** Where its tile stands. Check new ones with tools/stories/check.ts. */
  lat: number;
  lon: number;
  /** Degrees clockwise from north, in line with the path, for when the tile lies in the ground. */
  turn: number;
  /** For a tile on a bridge: any height above the deck. */
  y?: number;
  title: string;
  /** One or two sentences, true, and about this very spot. */
  text: string;
  /** Where to look, for those who haven't found it. */
  hint: string;
}

/** Where each fact comes from is in tools/stories/sources.ts. */
export const STORIES: readonly Story[] = [
  // Marina Bay
  {
    id: 'new-land', district: 'bay', lat: 1.28775, lon: 103.85433, turn: 2, y: 15,
    title: 'Younger than it looks',
    text: 'Look across the water. Marina Centre to the north and Marina South to the east were open sea until land was made there, from 1971 on.',
    hint: 'On the bridge where every ride begins.',
  },
  {
    id: 'merlion', district: 'bay', lat: 1.28692, lon: 103.85430, turn: 72,
    title: 'The lion that moved house',
    text: 'The Merlion once stood at the mouth of the river, until a new bridge hid it from the bay. In 2002 all 70 tonnes of it moved 120 metres to this spot.',
    hint: 'Near a lion with a fish’s tail.',
  },
  {
    id: 'fullerton-light', district: 'bay', lat: 1.28634, lon: 103.85356, turn: 16,
    title: 'A lighthouse on the post office',
    text: 'This hotel was once the General Post Office, with a lighthouse on its roof. From 1958 its beam could be seen by ships nearly 30 kilometres out at sea.',
    hint: 'Outside a grand hotel with a row of tall columns.',
  },
  {
    id: 'red-lamp', district: 'bay', lat: 1.28428, lon: 103.85319, turn: 89,
    title: 'Red lamp harbour',
    text: 'Hokkien speakers called this pier “ang teng beh tau”, red lamp harbour. An older pier had hung out a red lamp to warn ships, and the new one took over its name.',
    hint: 'By an old pier on Collyer Quay.',
  },
  {
    id: 'durian', district: 'bay', lat: 1.28907, lon: 103.85584, turn: 71,
    title: 'Spikes with a purpose',
    text: 'Everyone calls it the Durian, for the spikes on its two domes. They are sunshades, made to keep the sun off while people inside can still look out at the city.',
    hint: 'Beside two spiky domes.',
  },
  {
    id: 'float', district: 'bay', lat: 1.29001, lon: 103.85872, turn: 82,
    title: 'The parade on the water',
    text: 'In 2007 the National Day Parade moved to a stage that floated on the bay here. The stage was only meant to last until 2012, and was still in use years after that.',
    hint: 'On the promenade, across the water from Marina Bay Sands.',
  },
  {
    id: 'flyer', district: 'bay', lat: 1.28964, lon: 103.86290, turn: 42,
    title: 'The wheel that changed its mind',
    text: 'In 2008 the Flyer was changed to turn the other way. Feng shui masters had said that it was carrying Singapore’s good fortune away.',
    hint: 'Under a very large wheel.',
  },
  {
    id: 'helix', district: 'bay', lat: 1.28799, lon: 103.86059, turn: 81, y: 15,
    title: 'Nearly a fishing net',
    text: 'This bridge is shaped like DNA. Its designers first thought of a fishing net, for Singapore’s old fishing villages, and then chose the double helix instead.',
    hint: 'On a bridge with a twist.',
  },
  {
    id: 'artscience', district: 'bay', lat: 1.28640, lon: 103.85970, turn: 2,
    title: 'A museum that catches rain',
    text: 'Rain that lands on the roof of the ArtScience Museum falls through the middle as a waterfall, into a pond at the bottom. Some of it is used again in the washrooms.',
    hint: 'Beside a giant white flower.',
  },
  {
    id: 'skypark', district: 'bay', lat: 1.28289, lon: 103.85951, turn: 32,
    title: 'A garden on top of a hotel',
    text: 'The park across the top of these three towers weighs 6.3 million kilograms. It has gardens and a swimming pool, and there are 55 storeys of hotel below it.',
    hint: 'Below three towers with a boat on top.',
  },
  {
    id: 'suntec', district: 'bay', lat: 1.29422, lon: 103.85849, turn: 30,
    title: 'A city in a hand',
    text: 'Suntec City is laid out like a hand. Four office towers are the fingers, a shorter one is the thumb, and the fountain is a gold ring in the palm.',
    hint: 'Between five towers near a huge fountain.',
  },
  {
    id: 'war-memorial', district: 'bay', lat: 1.29308, lon: 103.85481, turn: 32,
    title: 'Four pillars',
    text: 'People call these pillars the chopsticks. They remember the civilians who died in the Japanese Occupation, and the remains of many lie in a vault beneath them.',
    hint: 'Under four tall white pillars.',
  },

  // Gardens by the Bay
  {
    id: 'supertrees', district: 'gardens', lat: 1.28210, lon: 103.86388, turn: 77,
    title: 'Trees that breathe out',
    text: 'The Supertrees are chimneys too. They let out air from the cooled glass houses, which get part of their power from burning garden waste.',
    hint: 'Among trees made of steel.',
  },
  {
    id: 'flower-dome', district: 'gardens', lat: 1.28429, lon: 103.86420, turn: 60,
    title: 'Cool and dry, near the equator',
    text: 'It is cool and dry inside the Flower Dome, like the lands around the Mediterranean. Olive trees and baobabs grow there.',
    hint: 'Beside a glass hill that is cool inside.',
  },
  {
    id: 'barrage', district: 'gardens', lat: 1.28075, lon: 103.87120, turn: 59,
    title: 'Where the sea stops',
    text: 'This dam keeps out the sea. The bay behind it was salty until rain slowly took over, by November 2010. That rain falls on a sixth of Singapore.',
    hint: 'On the dam at the mouth of the bay.',
  },

  // Civic District
  {
    id: 'year-3000', district: 'civic', lat: 1.29009, lon: 103.85180, turn: 29,
    title: 'See you in the year 3000',
    text: 'A time capsule lies under the old Supreme Court, now part of the National Gallery. It went in on 1 April 1937, and is meant to stay shut until the year 3000.',
    hint: 'In front of the building with the green dome.',
  },
  {
    id: 'surrender', district: 'civic', lat: 1.29071, lon: 103.85298, turn: 27,
    title: 'Where the war ended',
    text: 'On 12 September 1945 a Japanese general came to the building now called City Hall to surrender. A great victory parade was held on the Padang the same day.',
    hint: 'Beside the great green field.',
  },
  {
    id: 'elephant', district: 'civic', lat: 1.28891, lon: 103.85048, turn: 35,
    title: 'Thank you, from Siam',
    text: 'This bronze elephant is a gift from King Chulalongkorn, who came here in 1871. Singapore was the first foreign land that he visited as king.',
    hint: 'Look for an elephant outside the old Parliament House.',
  },
  {
    id: 'white-raffles', district: 'civic', lat: 1.28766, lon: 103.85080, turn: 37,
    title: 'The copy by the river',
    text: 'The white Raffles by the river dates from 1972. It was cast from the dark bronze one of 1887, which stands a short ride away outside Victoria Concert Hall.',
    hint: 'Where a man in white looks away from the river.',
  },
  {
    id: 'empress-place', district: 'civic', lat: 1.28761, lon: 103.85175, turn: 35,
    title: 'A lifetime of paperwork',
    text: 'Before this was a museum, it was full of clerks. Until the 1980s, people came here about their births, their deaths and their citizenship.',
    hint: 'Beside the museum where the river meets the bay.',
  },
  {
    id: 'fountain', district: 'civic', lat: 1.28987, lon: 103.85427, turn: 10,
    title: 'A fountain that says thank you',
    text: 'Tan Kim Seng gave $13,000 for Singapore’s first public waterworks, and this fountain was the town’s thank you, in 1882. It first stood across the river.',
    hint: 'In the park between the Padang and the sea.',
  },
  {
    id: 'cathedral', district: 'civic', lat: 1.29178, lon: 103.85296, turn: 28,
    title: 'The egg-white recipe',
    text: 'One of the men who built this cathedral wrote down a recipe for its plaster: lime from shells, egg white, sugar, and water in which coconut husks had soaked.',
    hint: 'Beside a white church with a tall spire.',
  },
  {
    id: 'coleman', district: 'civic', lat: 1.29229, lon: 103.84984, turn: 28,
    title: 'The architect’s own street',
    text: 'George Coleman was Singapore’s first architect. In 1829 he built himself a house on this street, and it still carries his name.',
    hint: 'On a street that runs from the cathedral to the hill.',
  },
  {
    id: 'convent-gate', district: 'civic', lat: 1.29530, lon: 103.85145, turn: 43,
    title: 'The Gate of Hope',
    text: 'CHIJMES was once a convent. Many babies were left at a small gate here, girls born in the year of the tiger above all, and the sisters took them in.',
    hint: 'On Victoria Street, beside an old convent.',
  },
  {
    id: 'tiger', district: 'civic', lat: 1.29440, lon: 103.85480, turn: 11,
    title: 'The tiger under the hotel',
    text: 'In August 1902 a circus tiger got loose and hid under the Billiard Room of Raffles Hotel. The head of a nearby school was fetched, and shot it in his pyjamas.',
    hint: 'Beside the hotel with white verandas.',
  },

  // Fort Canning and Bras Basah
  {
    id: 'singapore-stone', district: 'hill', lat: 1.29694, lon: 103.84904, turn: 57,
    title: 'A message nobody can read',
    text: 'A great carved rock once stood at the river mouth, until it was blown up in 1843. A piece is kept in this museum, and nobody has ever fully read the writing.',
    hint: 'In front of the National Museum.',
  },
  {
    id: 'wet-rice', district: 'hill', lat: 1.29755, lon: 103.84986, turn: 37,
    title: 'Wet rice',
    text: 'Bras Basah comes from “beras basah”, Malay for wet rice. Rice that came by boat was laid out to dry on the banks of the stream here, and the tide kept wetting it.',
    hint: 'Along Bras Basah Road.',
  },
  {
    id: 'orchid', district: 'hill', lat: 1.29306, lon: 103.84965, turn: 25,
    title: 'The orchid’s maker',
    text: 'Agnes Joaquim bred the orchid that became Singapore’s national flower. Her tombstone is in the garden of this church, the oldest still standing in the country.',
    hint: 'Beside a small white church on Hill Street.',
  },
  {
    id: 'fire-station', district: 'hill', lat: 1.29244, lon: 103.84936, turn: 67,
    title: 'Blood and bandage',
    text: 'Red brick with bands of white plaster is known as “blood and bandage”. A fireman was always on watch at the top of the tower, looking for smoke over the town.',
    hint: 'Outside a red and white fire station.',
  },
  {
    id: 'windows', district: 'hill', lat: 1.29088, lon: 103.84857, turn: 30,
    title: '927 windows',
    text: 'Count them if you like. The old Hill Street Police Station has 927 windows, and when it opened in 1934 it was the largest government building in Singapore.',
    hint: 'Below a building in every colour of the rainbow.',
  },
  {
    id: 'forbidden-hill', district: 'hill', lat: 1.29480, lon: 103.84749, turn: 68,
    title: 'The Forbidden Hill',
    text: 'This hill was called Bukit Larangan, the Forbidden Hill. Ancient kings were believed to be buried here, and few people came up, because of tales that it was haunted.',
    hint: 'Up on the hill behind the museum.',
  },
  {
    id: 'time-ball', district: 'hill', lat: 1.29192, lon: 103.84699, turn: 7,
    title: 'One o’clock exactly',
    text: 'A ball used to drop from a mast on this hill every day, like an alarm clock for the whole town. In 1909 it fell at one o’clock.',
    hint: 'On the side of the hill that looks to the river.',
  },

  // Kampong Glam
  {
    id: 'bottles', district: 'glam', lat: 1.30163, lon: 103.85961, turn: 54,
    title: 'Bottles under the dome',
    text: 'Look at the dark band below the golden dome. It is made of rows of glass bottles, given by poorer Muslims as their share in building the mosque.',
    hint: 'At the end of the street with the palm trees.',
  },
  {
    id: 'haji-lane', district: 'glam', lat: 1.30068, lon: 103.85917, turn: 52,
    title: 'A name from Mecca',
    text: '“Haji” is Malay for a Muslim man who has made the pilgrimage to Mecca. Until the mid-1970s, pilgrims from nearby countries came to Singapore to catch the ship.',
    hint: 'In a lane that is narrow and full of colour.',
  },
  {
    id: 'bussorah', district: 'glam', lat: 1.30114, lon: 103.85997, turn: 55,
    title: 'Waiting for the ship',
    text: 'People called this street Kampong Kaji, Pilgrim Village. Until the mid-1970s, pilgrims from Indonesia stayed here while they waited for a ship to Mecca.',
    hint: 'On the street that leads up to the mosque.',
  },
  {
    id: 'arab-street', district: 'glam', lat: 1.30140, lon: 103.85910, turn: 51,
    title: 'One street, three names',
    text: 'Arab Street had a name for every neighbour. In Chinese it was Javanese Street, and in Tamil it was Flower Shop Street.',
    hint: 'Among the cloth and carpet shops.',
  },
  {
    id: 'istana', district: 'glam', lat: 1.30260, lon: 103.86010, turn: 53,
    title: 'A royal yellow',
    text: 'Yellow is the colour of Malay royalty. This palace was the home of the royal family in Singapore, and is now the Malay Heritage Centre.',
    hint: 'At the gates of a yellow palace.',
  },
  {
    id: 'beach-road', district: 'glam', lat: 1.29906, lon: 103.85894, turn: 48,
    title: 'There was a beach',
    text: 'The sea used to come right up to Beach Road. In the 1840s people began to make new land here, and the beach was gone.',
    hint: 'On a road named after something you can’t see.',
  },

  // Singapore River
  {
    id: 'no-cattle', district: 'river', lat: 1.28690, lon: 103.85217, turn: 46,
    title: 'No cattle, no horses',
    text: 'When a bigger bridge opened in 1909, this one was closed to cattle, horses, and any vehicle over 3 hundredweight, about 150 kilograms. You should be fine.',
    hint: 'On the oldest-looking bridge over the river.',
  },
  {
    id: 'river-cats', district: 'river', lat: 1.28633, lon: 103.85248, turn: 60,
    title: 'The river cats',
    text: 'The bronze cat and her kittens near here are Singapuras, once known as drain cats. Their mascot name, Kucinta, joins the Malay words for cat and love.',
    hint: 'Look for a very small family by the river.',
  },
  {
    id: 'carp', district: 'river', lat: 1.28644, lon: 103.84978, turn: 55,
    title: 'The belly of the carp',
    text: 'The river curves here like the belly of a carp, which Chinese people held to be a lucky sign. Many warehouses were built along it, and boats crowded the water.',
    hint: 'Where shophouses follow the bend of the river.',
  },
  {
    id: 'boat-eyes', district: 'river', lat: 1.28777, lon: 103.84943, turn: 7,
    title: 'Boats with eyes',
    text: 'The river’s cargo boats had eyes painted on them. Their colour showed which part of China a boat came from, and they marked how deep it could sit when fully loaded.',
    hint: 'By the water at Boat Quay.',
  },
  {
    id: 'first-bridge', district: 'river', lat: 1.28910, lon: 103.84924, turn: 33, y: 15,
    title: 'The first way across',
    text: 'The first bridge over the river was a wooden footbridge, built on this spot in the 1820s. North and South Bridge Road are named after the bridge here.',
    hint: 'Where North Bridge Road becomes South Bridge Road.',
  },
  {
    id: 'storytellers', district: 'river', lat: 1.28919, lon: 103.84511, turn: 4, y: 15,
    title: 'Stories after work',
    text: 'After a long day of loading boats, workers used to unwind on this bridge with a drink, and listen to storytellers. That went on until the 1960s.',
    hint: 'On the bridge at Clarke Quay.',
  },
  {
    id: 'clean-river', district: 'river', lat: 1.28968, lon: 103.84704, turn: 77,
    title: 'Gone fishing',
    text: 'In 1977 the river was filthy, and Lee Kuan Yew asked for one you could fish in ten years later. By 1987 the fish were back, and ten people got gold medals.',
    hint: 'On the riverside path near Clarke Quay.',
  },

  // Raffles Place and Telok Ayer
  {
    id: 'missing-hill', district: 'downtown', lat: 1.28424, lon: 103.85147, turn: 5,
    title: 'The missing hill',
    text: 'There was once a hill near here. Raffles had its sand used to fill the swamps on both banks of the river, where Boat Quay is now.',
    hint: 'In the green square among the office towers.',
  },
  {
    id: 'change-alley', district: 'downtown', lat: 1.28417, lon: 103.85269, turn: 16,
    title: 'Change Alley',
    text: 'A narrow bazaar of bargains and money changers ran from the waterfront to Raffles Place. Its shops opened for the last time on 30 April 1989.',
    hint: 'Between Collyer Quay and Raffles Place.',
  },
  {
    id: 'telescopes', district: 'downtown', lat: 1.28331, lon: 103.85235, turn: 74,
    title: 'Telescopes at the office',
    text: 'Collyer Quay was once the edge of the sea. Merchants kept telescopes in their offices, and searched the water for ships coming in.',
    hint: 'Along the road of towers beside the bay.',
  },
  {
    id: 'lau-pa-sat', district: 'downtown', lat: 1.28040, lon: 103.85012, turn: 0,
    title: 'The market that went away',
    text: 'This iron market came from Glasgow. In 1986 it was taken apart piece by piece, for fear that digging train tunnels would crack it, and later put back together.',
    hint: 'Beside an iron market with a clock tower.',
  },
  {
    id: 'no-nails', district: 'downtown', lat: 1.28098, lon: 103.84766, turn: 29,
    title: 'Not one nail',
    text: 'This temple began as a prayer house on the shore, where people gave thanks for a safe voyage from China. It was built without a single nail.',
    hint: 'On Telok Ayer Street, at a temple with dragons on its roof.',
  },
  {
    id: 'nagore', district: 'downtown', lat: 1.28145, lon: 103.84792, turn: 31,
    title: 'A shrine far from home',
    text: 'Muslims from southern India built this in honour of a saint whose own shrine is in the town of Nagore. Many sailors believed that he had kept them safe at sea.',
    hint: 'On Telok Ayer Street, at a shrine with two small towers.',
  },

  // Chinatown
  {
    id: 'pagoda-street', district: 'chinatown', lat: 1.28312, lon: 103.84491, turn: 30,
    title: 'The pagoda that isn’t',
    text: 'There is no pagoda on Pagoda Street. It is named after the carved tower over the gate of the Hindu temple on the corner.',
    hint: 'On a busy street that ends at a temple.',
  },
  {
    id: 'two-directions', district: 'chinatown', lat: 1.28304, lon: 103.84582, turn: 29,
    title: 'Facing two ways',
    text: 'The outside of this mosque lines up with the streets around it, but the prayer hall does not. It is turned to face Mecca.',
    hint: 'On South Bridge Road, at a green mosque with twin towers.',
  },
  {
    id: 'sago-lane', district: 'chinatown', lat: 1.28132, lon: 103.84398, turn: 33,
    title: 'The last street',
    text: 'Sago Lane was named after its sago factories. Later it had houses where people who were dying spent their last days, until these were banned in 1961.',
    hint: 'In a short lane beside the red temple.',
  },
  {
    id: 'water-cart', district: 'chinatown', lat: 1.28060, lon: 103.84244, turn: 62,
    title: 'Bullock cart water',
    text: 'Kreta Ayer is Malay for water cart. Bullocks once pulled water along here from the wells on Ann Siang Hill, and the road’s Chinese names say the same.',
    hint: 'On Kreta Ayer Road.',
  },
  {
    id: 'club-street', district: 'chinatown', lat: 1.28156, lon: 103.84600, turn: 37,
    title: 'The Millionaires’ Club',
    text: 'Club Street is named after the Weekly Entertainment Club. The city’s Straits Chinese elite were its members, and people called it the Millionaires’ Club.',
    hint: 'On a steep street of bars and shophouses.',
  },
  {
    id: 'maxwell', district: 'chinatown', lat: 1.28048, lon: 103.84484, turn: 48,
    title: 'From back lane to food centre',
    text: 'Maxwell began in 1929 as a market for fresh food. In 1986 some 70 street cooks from the back lanes around China Square moved in with their stalls.',
    hint: 'Outside a famous food centre.',
  },
  {
    id: 'rickshaws', district: 'chinatown', lat: 1.28008, lon: 103.84393, turn: 13,
    title: 'Rickshaw headquarters',
    text: 'From 1904 this was the main station for rickshaws, where they came to be registered. Some 20,000 to 30,000 men pulled them, working in shifts.',
    hint: 'At a brick building on a sharp corner.',
  },
  {
    id: 'nutmeg', district: 'chinatown', lat: 1.27887, lon: 103.84285, turn: 85,
    title: 'Nutmeg hill',
    text: 'There was a nutmeg plantation around here, with 1,800 trees. Duxton Hill seems to be named after a house called Duxton, which stood among them.',
    hint: 'On a quiet hill of restored shophouses.',
  },
  {
    id: 'pinnacle', district: 'chinatown', lat: 1.27727, lon: 103.84206, turn: 66,
    title: 'Bridges at the 50th floor',
    text: 'Two of the area’s first public rental blocks went up here in 1963. The seven that replaced them are 50 storeys high, with gardens that join them in the sky.',
    hint: 'Below seven towers that hold hands.',
  },
  {
    id: 'speakers', district: 'chinatown', lat: 1.28599, lon: 103.84663, turn: 63,
    title: 'Room to speak',
    text: 'Since September 2000 a part of Hong Lim Park has been Speakers’ Corner. The idea came from the one in Hyde Park, London.',
    hint: 'In a park between Chinatown and the river.',
  },

  // Toa Payoh
  {
    id: 'seap-games', district: 'toapayoh', lat: 1.33087, lon: 103.85230, turn: 35,
    title: 'Bikes on the running track',
    text: 'In 1973 this stadium held the track and cycling events of the Southeast Asian Peninsular Games. Go in through the gate and ride a lap of your own.',
    hint: 'Behind the grandstand of a stadium with a blue-green track.',
  },
  {
    id: 'five-pools', district: 'toapayoh', lat: 1.33069, lon: 103.85091, turn: 92,
    title: 'Five pools in a new town',
    text: 'Behind this building were five pools, two of them Olympic-sized. Swimmers, divers and water polo teams competed in them at the 1973 games.',
    hint: 'Before a long white building with pools behind it.',
  },
  {
    id: 'old-centre', district: 'toapayoh', lat: 1.33064, lon: 103.85161, turn: 95,
    title: 'As it used to be',
    text: 'The real sports centre has closed and is being rebuilt. Here you ride through it as it was, with the round hall, the pools and the stadium still open.',
    hint: 'By a round hall that stands on slanting legs.',
  },

  // Labrador Park
  {
    id: 'labrador-villa', district: 'labrador', lat: 1.26909, lon: 103.80184, turn: 150,
    title: 'Named after a house',
    text: 'Labrador is a long way from Singapore. The park has its name from Labrador Villa, the house that George John Mansfield, who supplied ships, built in 1881.',
    hint: 'Beside a name stone, where the road to the park forks.',
  },
  {
    id: 'turned-guns', district: 'labrador', lat: 1.26530, lon: 103.80392, turn: 45,
    title: 'Turned round',
    text: 'Two large guns here faced the sea, where an attack was expected. In February 1942 it came by land. The guns were turned almost right round to help the Malay Regiment.',
    hint: 'By an old gun on the hill of Labrador Park.',
  },
  {
    id: 'lost-tunnels', district: 'labrador', lat: 1.26626, lon: 103.80333, turn: 60,
    title: 'Forgotten tunnels',
    text: 'Plants hid the tunnels in this hill and people forgot them, until park staff found them by accident in 2001. Inside, this one is partly imagined. The real one is shut.',
    hint: 'Before a wall of creepers with two doors.',
  },
  {
    id: 'dragons-tooth', district: 'labrador', lat: 1.26254, lon: 103.80523, turn: 330,
    title: 'The Dragon’s Tooth',
    text: 'A rock like a tooth once stood in the water here and guided sailors, until it was blown up in 1848 to widen the strait. This copy, 7.5 metres tall, was put up in 2005.',
    hint: 'By a tall red rock at the tip of Labrador Park.',
  },
  // Sembawang
  {
    id: 'beaulieu-house', district: 'sembawang', lat: 1.46368, lon: 103.83692, turn: 20,
    title: 'A beautiful place',
    text: 'The businessman Joseph Brooke David built this holiday house in the 1910s. Its name is French for “beautiful place”. Since 1981 it has been a restaurant.',
    hint: 'On the path between the jetty and a white house in Sembawang Park.',
  },
  {
    id: 'two-builders', district: 'sembawang', lat: 1.46399, lon: 103.83705, turn: 20,
    title: 'Two builders, one jetty',
    text: 'The British began this jetty in the early 1940s. It was finished by the Japanese, during the Occupation of Singapore.',
    hint: 'Where Sembawang’s jetty leaves the shore.',
  },
  {
    id: 'the-jacksons', district: 'sembawang', lat: 1.45805, lon: 103.83473, turn: 0,
    title: 'The Jacksons',
    text: 'The houses around this wood, from 1929, are the oldest black-and-white ones in Sembawang. Engineers of Sir John Jackson Limited lived in them, which gave them the name.',
    hint: 'On a path that ends at an old shelter under a big tree.',
  },
  {
    id: 'dockyard-theatre', district: 'sembawang', lat: 1.45717, lon: 103.83428, turn: 50,
    title: 'Plays and badminton',
    text: 'One of the houses here was destroyed in the Second World War, and this low hall took its place. After the war, people came for concerts and played badminton in it.',
    hint: 'By a long white hall with a porch, on Gibraltar Crescent.',
  },
];
