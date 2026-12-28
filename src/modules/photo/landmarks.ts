import type { TimeOfDay } from '../../look/evening.ts';
import { PLACES, type Place } from '../screens/places.ts';

/** A place with a page of its own, so that posts that link there show its picture. */
export interface Landmark {
  /** The name of its page and its picture. Posts link to it, so it can't change later. */
  slug: string;
  place: Place;
  /** What the picture shows, for people who can't see it. */
  alt: string;
  /** The time of day in the picture. */
  time: TimeOfDay;
}

function landmark(slug: string, name: string, time: TimeOfDay, alt: string): Landmark {
  const place = PLACES.find((p) => p.name === name);
  if (!place) throw new Error(`There is no place called ${name}`);
  return { slug, place, alt, time };
}

/** tools/photo/card.ts makes their pictures, and tools/photo/site.ts their pages. */
export const LANDMARKS: readonly Landmark[] = [
  landmark('merlion-park', 'Merlion Park', 'morning', 'The Merlion spouting water into Marina Bay'),
  landmark('marina-bay-sands', 'Marina Bay Sands', 'dusk', 'Marina Bay Sands across the water at dusk'),
  landmark('gardens-by-the-bay', 'Gardens by the Bay', 'dusk', 'The Supertrees of Gardens by the Bay at dusk'),
  landmark('singapore-flyer', 'Singapore Flyer', 'morning', 'The Singapore Flyer, a giant wheel beside the bay'),
  landmark('esplanade', 'Esplanade', 'night', 'The two spiky domes of the Esplanade at night'),
  landmark('pagoda-street', 'Pagoda Street', 'morning', 'Shophouses along Pagoda Street in Chinatown'),
  landmark('sultan-mosque', 'Sultan Mosque', 'morning', 'The golden domes of Sultan Mosque at the end of Bussorah Street'),
  landmark('tan-teng-niah', 'House of Tan Teng Niah', 'morning', 'The House of Tan Teng Niah in Little India, painted in every colour'),
  landmark('fort-canning', 'Fort Canning', 'morning', 'The white Fort Canning Centre above the open lawn of Fort Canning Hill'),
  landmark('labrador-park', 'Labrador Park', 'morning', 'An old six-inch gun and the figures of its crew, among the trees of Labrador Park'),
  landmark('sembawang', 'Sembawang shelters', 'morning', 'An old air-raid shelter with a big tree growing on its roof, in a wood at Sembawang'),
  landmark('orchard-road', 'Orchard Road', 'dusk', 'Shopping centres along Orchard Road at dusk'),
  landmark('dragon-playground', 'Toa Payoh Dragon Playground', 'morning', 'The orange dragon playground among the flats of Toa Payoh'),
  landmark('old-changi-hospital', 'Old Changi Hospital', 'morning', 'The empty white blocks of Old Changi Hospital beside a green slope'),
];

/** Metres. From further away, a picture of the landmark would not be of where the link leads. */
const REACH = 120;

/**
 * The page that a link to a spot goes through: the page of a landmark close by, or the ride
 * itself. `page` is the address of the ride.
 */
export function pageFor(page: string, { x, z }: { x: number; z: number }): string {
  const far = ({ place }: Landmark): number => Math.hypot(place.x - x, place.z - z);
  const near = LANDMARKS.filter((l) => far(l) < REACH).sort((a, b) => far(a) - far(b))[0];
  return new URL(near ? `./${near.slug}/` : './', page).href;
}
