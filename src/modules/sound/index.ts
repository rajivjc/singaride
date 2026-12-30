import type { AppModule } from '../../core/module.ts';
import { animalSounds, animals } from '../animals/index.ts';
import { musicElsewhere, musicPlaying } from '../music/index.ts';
import { everyone } from '../people/index.ts';
import { boats } from '../river/index.ts';
import { streetClock } from '../street/clock.ts';
import { vehicles } from '../traffic/index.ts';
import { playAnimals } from './animals.ts';
import { Birds } from './birds.ts';
import { Crossings } from './crossings.ts';
import { Drums } from './drums.ts';
import { Engines, hasEngine } from './engines.ts';
import fountains from './fountains.json';
import { FOUNTAIN_REACH, Places, WATER_REACH, type Around, type Spot } from './places.ts';
import { Player, fade, type CallName, type Loop, type LoopName } from './player.ts';
import { Wind } from './wind.ts';

/** Loudness of the city against the bike. */
const LEVEL = 0.8;
/** Share of its loudness that the city keeps while there is music, so that one thing leads at a time. */
const BEHIND = 0.6;
/** Seconds between looks at what is around. */
const LOOK = 0.25;
const TABLE_CALLS: CallName[] = ['stir-1', 'stir-2', 'cup-1', 'cup-2', 'cup-3', 'cup-1', 'cup-2', 'wok-1'];

const places = new Places(fountains);
const birds = new Birds();
const engines = new Engines();
const crossings = new Crossings();
const drums = new Drums();
let player: Player | null = null;
let wind: Wind | null = null;
/** Metres a second, a sprint. Kopi makes the bike faster than that, and the wind should stay behind the music. */
const WINDIEST = 12.5;
/** The sounds that are always there, turned up and down. */
let beds: Partial<Record<LoopName, Loop>> | null = null;
let around: Around | null = null;
let mynas: Spot[] = [];
/** From 0 to 1 as the music comes in, over a few seconds. */
let behind = 0;
let look = 0;
let table = 2;

const smooth = (from: number, to: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

function startBeds(p: Player): void {
  beds = {};
  for (const [name, placed] of [['city', false], ['cicadas', false], ['leaves', false], ['water', true], ['fountain', true], ['chatter', true]] as const) {
    beds[name] = p.loop(name, placed) ?? undefined;
  }
}

/** The city as heard from where the rider is: birds, cicadas, traffic, crossings, coffee shops, water and wind. */
export default {
  id: 'sound',
  // After the camera, which is where it is heard from.
  order: 300,
  credits: [
    { text: 'City traffic recorded by gezortenplotz, cut and evened out', url: 'https://freesound.org/people/gezortenplotz/sounds/44796/', licence: 'CC BY 3.0' },
    { text: 'Restaurant ambience recorded by stephan', url: 'https://soundbible.com/1664-Restaurant-Ambiance.html', licence: 'public domain' },
    { text: 'Running water recorded by Gluckose', url: 'https://freesound.org/people/gluckose/sounds/333987/', licence: 'CC0 1.0' },
  ],
  init(app) {
    app.events.on('tile-loaded', (tile) => places.add(tile));
    app.events.on('tile-unloaded', ({ layer, tx, ty }) => places.remove(layer, tx, ty));
    app.sound.onStart((context, output) => {
      const p = new Player(context, output, LEVEL);
      player = p;
      wind = new Wind(context, p.output);
      const load = (): void => void p.load('sound').then(() => startBeds(p));
      // The first view comes first. After that, there is room to fetch sounds.
      if (around) load();
      else {
        const off = app.events.on('spawn', () => {
          off();
          load();
        });
      }
    });
    app.events.on('spawn', ({ x, y, z }) => {
      around = places.around(x, y, z, app.world);
    });
  },
  update(dt, { camera, rider, world, sound }) {
    // Taken even when nothing plays, or they would all come at once when the sound returns.
    const acts = animalSounds();
    if (!player || player.context.state !== 'running') return;
    const { x, y, z } = rider.position;
    const ear = { x, y: y + 1.5, z };
    camera.updateMatrixWorld();
    player.listen(camera);
    // High up, on a skyway or a roof garden, the street is far below and the wind is stronger.
    const height = Math.max(0, y - (world.groundAt(x, z, -1000)?.height ?? y));
    const street = 1 - 0.75 * smooth(12, 90, height);
    const elsewhere = musicElsewhere();
    const music = (elsewhere || musicPlaying()) && !sound.muted && sound.parts.music;
    behind += ((music ? 1 : 0) - behind) * Math.min(1, dt / 2);
    player.output.gain.value = LEVEL * (1 - (1 - BEHIND) * behind);
    player.gentle = sound.gentle;
    // Made for the speed of a bike, so it would roar at three times that.
    wind?.update(dt, elsewhere ? 0 : Math.min(WINDIEST, rider.speed) * (sound.gentle ? 0.6 : 1), elsewhere ? 0 : smooth(15, 120, height));
    if (!beds || sound.muted || !sound.parts.world) return;
    engines.update(dt, ear, () => [...vehicles(), ...boats().filter(hasEngine)], player);
    drums.update(ear, boats(), player);
    playAnimals(acts, ear, player);

    look -= dt;
    if (look <= 0 || !around) {
      look = LOOK;
      around = places.around(x, y, z, world);
      mynas = animals().filter((a) => a.kind === 'mynah');
      // They open their beaks, so they can't be late.
      if (mynas.length) player.expect('myna-');
      const { green, road, water, fountain, eateries } = around;
      beds.city?.set((0.12 + 0.34 * road) * street, 1.5);
      // Cicadas prefer a thick canopy, and traffic drowns them out.
      // The shrillest of them all.
      beds.cicadas?.set(sound.gentle ? 0 : 0.1 * smooth(0.35, 0.95, green) * (1 - 0.55 * road) * street, 2.5);
      beds.leaves?.set(0.13 * green * street, 2);
      if (water) beds.water?.move(water, 0.5);
      beds.water?.set(water ? 0.4 * (1 - water.away / WATER_REACH) ** 2 * street : 0, 1);
      if (fountain) beds.fountain?.move(fountain, 0.3);
      beds.fountain?.set(fountain ? 0.5 * fade(fountain.away, FOUNTAIN_REACH) : 0, 0.8);

      // Talk comes from the nearest coffee shop, or from a crowd of people if there isn't one.
      const people = everyone().filter((p) => Math.hypot(p.x - x, p.z - z) < 18);
      const [shop] = eateries;
      const crowd = 0.16 * smooth(3, 22, people.length);
      const tables = shop ? 0.42 * (shop.open ? 1 : 0.3) * fade(shop.away, 45) : 0;
      if (shop && tables > crowd) beds.chatter?.move(shop, 0.6);
      else if (people.length) {
        const middle = (key: 'x' | 'z'): number => people.reduce((sum, p) => sum + p[key], 0) / people.length;
        beds.chatter?.move({ x: middle('x'), y: y + 1.5, z: middle('z') }, 1);
      }
      beds.chatter?.set(Math.max(crowd, tables), 1);
    }

    birds.update(dt, ear, around, player, mynas, sound.gentle ? 1 : behind);
    crossings.update(around, streetClock.now, player);
    table -= dt;
    if (table < 0) {
      table = 0.5 + Math.random() * 2.6;
      const open = around.eateries.filter((s) => s.open && s.away < 28);
      const shop = open[Math.floor(Math.random() * open.length)];
      const call = TABLE_CALLS[Math.floor(Math.random() * TABLE_CALLS.length)]!;
      if (shop) player.call(call, shop, { away: shop.away, level: 0.14 + Math.random() * 0.1, reach: 30, rate: 0.94 + Math.random() * 0.12 });
    }
  },
} satisfies AppModule;
