import { svy21ToWorld, wgs84ToSvy21 } from '../../world/grid.ts';

/** Somewhere to jump to from the map. */
export interface Place {
  name: string;
  /** One line on what is there. */
  about: string;
  x: number;
  z: number;
  /** Which way the rider faces, in radians clockwise from north. */
  heading: number;
  /** Land on the bridge at about this height, rather than on what is under it. */
  y?: number;
}

/** Any spot on the map. The ride turns to an open way there. */
export interface Spot extends Place {
  /** On a street near by, in case there is no room at the spot itself. */
  spare: Pick<Place, 'x' | 'z' | 'heading' | 'y'> | undefined;
}

function place(name: string, about: string, lat: number, lon: number, degrees: number, y?: number): Place {
  const { e, n } = wgs84ToSvy21(lat, lon);
  return { name, about, ...svy21ToWorld(e, n), heading: (degrees * Math.PI) / 180, y };
}

export const PLACES: readonly Place[] = [
  place('The Padang', 'The green in front of the old City Hall and Supreme Court', 1.28990, 103.85310, 150),
  place('Merlion Park', 'The lion with a fish’s tail, facing the bay', 1.28674, 103.85446, 112),
  place('Esplanade', 'Two spiky domes that everyone calls the durians', 1.28896, 103.85549, 135),
  place('Clarke Quay', 'Old riverside warehouses, painted in bright colours', 1.29021, 103.84682, 128),
  place('Boat Quay', 'Shophouses in a curve along the river, with towers behind', 1.28670, 103.84968, 151),
  place('Lau Pa Sat', 'A cast-iron market hall, now full of food stalls', 1.28011, 103.85050, 345),
  place('Buddha Tooth Relic Temple', 'A red temple on South Bridge Road', 1.28104, 103.84482, 310),
  place('Pagoda Street', 'The middle of Chinatown, lined with shophouses', 1.28348, 103.84421, 120),
  place('Duxton Hill', 'A quiet street of restored shophouses', 1.27943, 103.84370, 275),
  place('National Museum', 'A white dome at the foot of Fort Canning Hill', 1.29701, 103.84915, 230),
  place('Fort Canning', 'A steep green hill in the middle of the city, with an old fort gate, a shrine and a lighthouse', 1.29509, 103.84761, 264),
  place('Raffles Hotel', 'White verandas and palm trees since 1887', 1.29458, 103.85490, 340),
  place('Haji Lane', 'A narrow lane of small shops and painted walls', 1.30104, 103.85888, 142),
  place('Sultan Mosque', 'Golden domes at the end of Bussorah Street', 1.30147, 103.85971, 325),
  place('Singapore Flyer', 'A giant wheel beside the bay', 1.28876, 103.86384, 310),
  place('The Helix', 'A bridge shaped like a strand of DNA', 1.28769, 103.86063, 182, 15),
  place('Marina Bay Sands', 'Three towers with a park across the top, seen over the water', 1.28172, 103.85463, 108),
  place('Gardens by the Bay', 'Supertrees and two great glass houses', 1.28242, 103.86293, 95),
  place('Marina Barrage', 'Ride over the dam that turned the bay into a reservoir', 1.28129, 103.87239, 234, 15),
  place('Serangoon Road', 'Little India: flower garlands, cloth, spices and painted shophouses', 1.30640, 103.85175, 20),
  place('Tekka Centre', 'A lilac block in Little India over a market full of food stalls', 1.30596, 103.84998, 78),
  place('House of Tan Teng Niah', 'An old villa painted in every colour there is', 1.30712, 103.85113, 275),
  place('Sri Veeramakaliamman Temple', 'A gate tower full of painted figures', 1.30752, 103.85262, 342),
  place('Orchard Road', 'The great shopping street, at its corner with a glass front and a steel canopy', 1.30501, 103.83245, 222),
  place('Ngee Ann City', 'Red stone towers behind a wide forecourt on Orchard Road', 1.30325, 103.83470, 175),
  place('Emerald Hill', 'Old terrace houses up a quiet lane off Orchard Road', 1.30165, 103.83922, 335),
  place('Newton Food Centre', 'Food stalls around an open court with little flags', 1.31198, 103.83943, 60),
  place('Botanic Gardens', 'Tanglin Gate, with old trees behind it. Inside, bikes go at walking pace', 1.30705, 103.81872, 310),
  place('Botanic Gardens, north end', 'Bukit Timah Gate, beside the canal and the train station', 1.32276, 103.81460, 130),
  place('Tiong Bahru Market', 'A round market with a food centre upstairs', 1.28523, 103.83298, 262),
  place('Tiong Bahru flats', 'White flats with round corners from the 1930s, and one shaped like a horseshoe', 1.28290, 103.83073, 0),
  place('Mount Faber', 'Cable cars leave from the top of this hill for the harbour and Sentosa', 1.27167, 103.81913, 141),
  place('Labrador Park', 'A forest on a hill by the sea, with old guns and a tunnel to ride through. In the park, bikes go at walking pace', 1.26532, 103.80386, 222),
  place('Labrador Jetty', 'A walk by the sea from a fishing jetty to a tall red rock', 1.26569, 103.80134, 308),
  place('VivoCity', 'A white mall with walls like waves, across the water from Sentosa', 1.26554, 103.82144, 150),
  place('Sentosa', 'The island’s resort, with a big globe that turns', 1.25600, 103.82080, 130),
  place('Siloso Beach', 'Sand and coconut palms on Sentosa', 1.25685, 103.81141, 202),
  place('Koon Seng Road', 'Terrace houses in every soft colour, with glazed tiles and small front yards', 1.31025, 103.90250, 53),
  place('Joo Chiat Road', 'Shophouses, cafes and bakeries in the east', 1.31294, 103.89987, 144),
  place('East Coast Park', 'A cycling path between the trees and the sea', 1.30631, 103.93438, 223),
  place('Jewel', 'Ride inside the airport’s glass dome, round a waterfall', 1.36002, 103.98944, 70),
  place('Changi Village', 'Low red blocks and a food centre, near the boats to Pulau Ubin', 1.38880, 103.98700, 60),
  place('Sembawang shelters', 'Air-raid shelters of the old naval base, one of them under a big tree', 1.45808, 103.83473, 12),
  place('Sembawang Park', 'A white house, a small beach and a jetty in the far north', 1.46365, 103.83690, 190),
  place('Changi Beach Park', 'A long green park by the sea, with planes low overhead', 1.39152, 103.99069, 285),
  place('Old Changi Hospital', 'Empty since 1997: three white blocks on a hill, the oldest from the 1930s', 1.39048, 103.98105, 318),
  place('Toa Payoh Dragon Playground', 'An orange dragon to climb, among the flats', 1.33187, 103.85421, 45),
  place('Toa Payoh Town Park', 'Willows, ponds and a tall lookout tower', 1.33040, 103.84835, 60),
  place('Shuang Lin Monastery', 'Red roofs, courtyards and a pagoda in Toa Payoh', 1.32970, 103.85700, 30),
];

/** The closest place within `reach` metres. */
export function placeNear(x: number, z: number, reach: number): Place | null {
  let best: Place | null = null;
  let bestDistance = reach;
  for (const p of PLACES) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < bestDistance) [best, bestDistance] = [p, d];
  }
  return best;
}
