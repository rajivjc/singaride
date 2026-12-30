import type { AppContext, AppModule } from '../../core/module.ts';
import { hub } from '../play/hub.ts';
import type { Fireworks } from './game.ts';
import { timesLit } from './keep.ts';

let game: Fireworks | null = null;

/** Six roofs round the bay to light, and fireworks over the water once they all shine. This is all that a ride loads of it. */
export default {
  id: 'fireworks',
  // Right after the otter, which tells it where it is.
  order: 115,
  init(app: AppContext) {
    // The practice area has no bay.
    if (app.params.has('demo')) return;
    hub.games.push({
      id: 'fireworks', order: 4, title: 'Light up the bay', about: 'Six roofs to land on, then fireworks', icon: 'spark', colour: '#5b3fc4', who: ['otter'],
      state: () => (timesLit() ? `Lit ${timesLit() === 1 ? 'once' : `${timesLit()} times`}` : 'New'),
      open: async () => {
        const { createFireworks } = await import('./game.ts');
        game ??= createFireworks(app);
        game.begin();
      },
    });
  },
} satisfies AppModule;
