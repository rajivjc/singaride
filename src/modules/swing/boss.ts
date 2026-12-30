import type { Medal } from './runs.ts';

/** Boss Mynah hands out the missions, and is never quite happy. */
const START: Record<string, string> = {
  merlion: 'That lion has been spitting water since 1972. Bring it a kopi.',
  orchard: 'The bus captain says no otter can beat a bus. Go, prove it.',
  thief: 'My own cousin! Always hungry. Get that kopi back.',
  rooftops: 'Again?! This one never pays. After it!',
  birdhunt: 'It eats three curry puffs a day. It will get tired.',
  lizard: 'So big, so shy, and still a thief. Don’t scold it. Tickle it.',
  show: 'The whole lunch crowd is watching. Don’t embarrass me.',
  bay: 'The bus must take the bridge. You, no need.',
  spill: 'Full cup, ah. I count every drop.',
  roof: 'No lift for otters. Use your string.',
  india: 'Your shortcut is above the shophouses. Mind the pigeons.',
  heartland: 'Someone’s laundry is out. Don’t take it along.',
  tour: 'Five stops and one kopi break. The break is mine.',
  katong: 'Seven kilometres. No, I’m not paying for a taxi.',
};
const END: Record<Medal | 'none', readonly string[]> = {
  gold: ['Wah. I almost dropped my curry puff.', 'Not bad. Don’t ask for a raise.', 'Okay lah, you can stay.'],
  silver: ['Can. Faster also can.', 'Good. My cousin did it faster, but good.'],
  bronze: ['You got there. So did the snail.', 'Kopi is still warm. Lucky you.'],
  none: ['Aiyo. Even I walk faster.', 'Never mind. Drink some water, try again.', 'We don’t tell anybody about this one.'],
};
let said = 0;

export const sendOff = (id: string): string => START[id] ?? '';
export const remark = (medal: Medal | null): string => {
  const lines = END[medal ?? 'none'];
  return lines[said++ % lines.length]!;
};
