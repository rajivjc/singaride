import type { AppContext } from '../../core/module.ts';
import { createDialog } from '../screens/dialog.ts';
import { element, icon } from '../screens/element.ts';
import { hub, type Game, type Who } from './hub.ts';
import './window.css';

const NAMES: Record<Who, string> = { bike: 'on the bike', otter: 'as the otter' };
const button = (look: string, textContent: string, onclick: () => void): HTMLButtonElement => element('button', look, { type: 'button', textContent, onclick });

/** The list of all games, and the question before one ends because the other one takes over. */
export function createWindows(app: AppContext): { games(): void; ask(to: Who, go: () => void): void } {
  const body = element('div', 'play-body');
  const list = createDialog(app, 'play-dialog', 'Play', body);
  const words = element('div', 'play-body');
  const question = createDialog(app, 'play-dialog play-ask', 'Change?', words);
  for (const { dialog } of [list, question]) {
    let release: (() => void) | null = null;
    // No otter falls down meanwhile.
    new MutationObserver(() => {
      if (dialog.open) release ??= app.holdStill();
      else {
        release?.();
        release = null;
      }
    }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  }

  const row = (game: Game): HTMLElement => {
    const badge = element('i', 'play-badge', {}, icon(game.icon));
    badge.style.background = game.colour;
    const about = element('span', '', { textContent: game.about });
    const who = element('em', '', { title: `Played ${game.who.map((one) => NAMES[one]).join(' or ')}` }, ...game.who.map((one) => icon(one)));
    const made = element('button', 'play-game', { type: 'button', onclick: async () => {
      made.disabled = true;
      try {
        await game.open();
        // A game with a window of its own has closed this one already.
        list.dialog.close();
      } catch (error) {
        console.warn('No game:', error);
        about.textContent = 'That didn’t load. Try again';
      }
      made.disabled = false;
    } }, badge, element('p', '', {}, element('b', '', { textContent: game.title }), about), element('p', 'play-state', {}, who, element('small', '', { textContent: game.state() })));
    return made;
  };

  return {
    games() {
      const { now } = hub;
      body.replaceChildren(
        ...(now ? [element('div', 'play-now', {},
          element('p', '', {}, element('small', '', { textContent: 'You are playing' }), element('b', '', { textContent: now.title })),
          button('screens-quiet', 'Stop', () => {
            now.stop();
            hub.end(now.id);
            list.dialog.close();
          }))] : []),
        ...hub.games.toSorted((a, b) => a.order - b.order).map(row),
        button('screens-quiet play-none', now ? 'Go on playing' : 'Just look around', () => list.dialog.close()),
      );
      list.open();
    },
    ask(to, go) {
      const { now } = hub;
      if (!now) return go();
      question.dialog.querySelector('h2')!.textContent = to === 'bike' ? 'Get on the bike?' : 'Be the otter?';
      const stay = button('screens-go', 'Keep playing', () => question.dialog.close());
      words.replaceChildren(
        element('p', '', { textContent: `“${now.title}” is played ${NAMES[now.needs ?? 'bike']}, so it stops here. What you have found and won stays.` }),
        stay,
        button('screens-quiet', to === 'bike' ? 'Get on the bike' : 'Be the otter', () => {
          question.dialog.close();
          now.stop();
          hub.end(now.id);
          go();
        }),
      );
      question.open();
      stay.focus({ preventScroll: true });
    },
  };
}
