import type { AppContext } from '../../core/module.ts';
import { createDialog } from '../screens/dialog.ts';
import { element } from '../screens/element.ts';
import type { Found } from './found.ts';
import { DISTRICTS, STORIES, type District, type Story } from './list.ts';
import { tilePicture } from './picture.ts';

export interface Wall {
  toggle(): void;
}

/** Every story as a tile on a wall, sorted by district. Those not found yet are bare clay, with a hint. */
export function createWall(app: AppContext, found: Found): Wall {
  const tile = element('span', 'stories-tile');
  const title = element('h3', 'screens-sign screens-brown');
  const text = element('p', '');
  const reader = element('div', 'stories-reader', {}, tile, element('div', 'stories-words', {}, title, text));
  reader.setAttribute('aria-live', 'polite');
  const rows = element('div', 'stories-rows');
  const { dialog, open } = createDialog(app, 'stories-wall', 'Stories', rows, reader);
  const heading = dialog.querySelector('h2')!;

  let picked: HTMLButtonElement | null = null;
  const read = (story: Story, button: HTMLButtonElement): void => {
    picked?.setAttribute('aria-pressed', 'false');
    picked = button;
    button.setAttribute('aria-pressed', 'true');
    const known = found.has(story.id);
    reader.classList.toggle('stories-unknown', !known);
    tile.hidden = false;
    tilePicture(tile, story.district);
    title.hidden = !known;
    title.textContent = story.title;
    text.textContent = known ? story.text : `Not found yet. ${story.hint}`;
  };

  const build = (): void => {
    picked = null;
    rows.replaceChildren(...(Object.keys(DISTRICTS) as District[]).map((district) => {
      const stories = STORIES.filter((s) => s.district === district);
      const tiles = stories.map((story) => {
        const known = found.has(story.id);
        const button = element('button', known ? 'stories-tile' : 'stories-tile stories-clay', { type: 'button', title: known ? story.title : 'Not found yet' });
        button.setAttribute('aria-label', known ? story.title : `Not found yet. ${story.hint}`);
        button.setAttribute('aria-pressed', 'false');
        if (known) tilePicture(button, district);
        button.onclick = () => read(story, button);
        return button;
      });
      const count = stories.filter((s) => found.has(s.id)).length;
      return element(
        'section', '', {},
        element('h3', '', {}, DISTRICTS[district], element('small', '', { textContent: `${count} of ${stories.length}` })),
        element('div', 'stories-tiles', {}, ...tiles),
      );
    }));
    heading.textContent = `Stories found: ${found.count} of ${STORIES.length}`;
    tile.hidden = title.hidden = true;
    text.textContent = found.count === 0
      ? 'Patterned tiles stand beside the paths, and show as gold diamonds on the small map. Ride up to one to read its story. Pick a blank tile here for a hint.'
      : 'Pick a tile to read its story again, or a blank one for a hint.';
  };

  return {
    toggle() {
      if (dialog.open) return dialog.close();
      build();
      open();
    },
  };
}
