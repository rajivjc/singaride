import type { AppContext } from '../../core/module.ts';
import type { MapIndex } from './chart.ts';
import { createDialog } from './dialog.ts';
import { element, icon, type IconName } from './element.ts';
import { extras } from './extras.ts';
import { loadFinder, type Finder, type Found, type FoundKind } from './finder.ts';
import { MapView, overlap, type Box } from './mapview.ts';
import { marks } from './marks.ts';
import { PLACES, type Place, type Spot } from './places.ts';

export interface Atlas {
  toggle(): void;
}

const KINDS: Record<FoundKind, { icon: IconName; label: string }> = {
  place: { icon: 'plate', label: 'Place to see' },
  station: { icon: 'train', label: 'MRT station' },
  street: { icon: 'street', label: 'Street' },
  building: { icon: 'building', label: 'Building' },
};
/** Metres shown from side to side when the map opens, on a wide and a narrow window. */
const ACROSS = { wide: 2300, narrow: 1500 };
/** Metres from the nearest street or path at which a spot in the water or in a building is given up. */
const TOO_FAR = 260;
/** Metres. A spot this near a street faces along it. */
const BESIDE = 25;

/** The big map: tap anywhere or search for a place, and ride from there. */
export function createAtlas(app: AppContext, index: MapIndex, touch: boolean, go: (place: Place | Spot) => void): Atlas {
  const view = new MapView(index);
  let finder: Finder | null = null;
  let chosen: Place | Spot | null = null;

  const search = element('input', '', { type: 'search', placeholder: 'Find a place, street or MRT', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' });
  search.setAttribute('aria-label', 'Find a place, street or MRT station');
  const note = element('p', 'screens-note');
  note.setAttribute('role', 'status');
  const list = element('ol', 'screens-places');
  const { dialog, open } = createDialog(
    app, 'screens-atlas', 'Where to?',
    element('div', 'screens-find', {}, icon('search'), search),
    view.element,
    element('div', 'screens-atlas-side', {}, note, list, extras.atlas),
  );

  // Over the map: what to do, and once something is chosen, the button that goes there.
  const press = touch ? 'Tap' : 'Click';
  const hint = `${press} anywhere on the map to ride from there`;
  const title = element('b', '');
  const about = element('span', 'screens-about');
  const ride = element('button', 'screens-go', { type: 'button', textContent: 'Ride from here', onclick: () => {
    if (!chosen) return;
    dialog.close();
    go(chosen);
  } });
  const choice = element('div', 'screens-choice', {}, element('p', '', {}, title, about), ride);
  choice.setAttribute('role', 'status');
  const round = (name: IconName, label: string, onclick: () => void): HTMLButtonElement => {
    const button = element('button', 'screens-round', { type: 'button', title: label, onclick }, icon(name));
    button.setAttribute('aria-label', label);
    return button;
  };
  const zoom = element(
    'div', 'screens-zoom', {},
    round('plus', 'Closer', () => view.zoom(true)), round('minus', 'Farther', () => view.zoom(false)),
    round('here', 'Where I am', () => view.goTo(app.rider.position.x, app.rider.position.z, view.readable)),
  );
  // A press on these is not a press on the map.
  for (const node of [choice, zoom]) node.addEventListener('pointerdown', (e) => e.stopPropagation());
  view.element.append(zoom, choice);

  const arrow = element('i', '');
  const you = element('span', 'screens-you', {}, arrow, element('b', '', { textContent: 'You' }));
  const flag = element('span', 'screens-flag');
  const FLAG = '<svg viewBox="0 0 40 50" aria-hidden="true"><path d="M20 48C16 37 4 30 4 18a16 16 0 0 1 32 0c0 12-12 19-16 30Z" fill="currentColor" stroke="#fff" stroke-width="3"/><circle cx="20" cy="18" r="6" fill="#fff"/></svg>';

  const say = (text: string): void => {
    chosen = null;
    view.unpin(flag);
    light(null);
    title.textContent = '';
    about.textContent = text;
    choice.classList.add('screens-hint');
  };
  const choose = (place: Place | Spot, detail: string): void => {
    chosen = place;
    light(place);
    title.textContent = place.name;
    about.textContent = detail;
    choice.classList.remove('screens-hint');
    // Made again each time, so that it is seen to drop.
    flag.innerHTML = FLAG;
    view.pin(flag, place.x, place.z);
    if (!touch) ride.focus({ preventScroll: true });
  };

  /** Along the street, towards the nearest place to see. */
  const facing = (heading: number, x: number, z: number): number => {
    let [best, closest] = [heading, Infinity];
    for (const p of PLACES) {
      const away = Math.hypot(p.x - x, p.z - z);
      if (away < 40 || away >= closest) continue;
      closest = away;
      best = Math.sin(heading) * (p.x - x) - Math.cos(heading) * (p.z - z) >= 0 ? heading : heading + Math.PI;
    }
    return best;
  };

  /** On the nearest street with a name, for spots without room. */
  const spareFor = (x: number, z: number): Spot['spare'] => {
    const street = finder?.nearest(x, z, ({ name, road }) => road && name !== null);
    return street ? { x: street.x, z: street.z, y: street.y, heading: facing(street.heading, street.x, street.z) } : undefined;
  };

  let asked = 0;
  view.onPress = async (x, z) => {
    const now = ++asked;
    const [ground, known] = await Promise.all([view.colourAt(x, z), ready()]);
    // Pressed somewhere else meanwhile.
    if (now !== asked || !dialog.open) return;
    const street = known?.nearest(x, z);
    if (ground !== 'open') {
      if (!street || street.away > TOO_FAR) {
        say(ground === 'unbuilt' ? `This part isn't built yet. ${press} a street on the map`
          : ground === 'water' ? `That is open water. ${press} a spot on land` : `There is no way in. ${press} a street`);
        return;
      }
      choose(
        { name: known!.nameOf(street.x, street.z), about: '', x: street.x, z: street.z, y: street.y, heading: facing(street.heading, street.x, street.z), spare: spareFor(x, z) },
        ground === 'unbuilt' ? 'The nearest street that is built' : ground === 'water' ? 'The nearest path to that water' : 'The nearest street to that building',
      );
      return;
    }
    const beside = street && street.away < BESIDE ? street : null;
    choose(
      { name: known?.nameOf(x, z) ?? 'This spot', about: '', x, z, y: beside && beside.away < 3 ? beside.y : undefined, heading: beside ? facing(beside.heading, x, z) : app.rider.heading, spare: spareFor(x, z) },
      'Your ride starts at the pin',
    );
  };

  /** Shows a chosen place above the box with the button. */
  const show = ({ x, z }: { x: number; z: number }): void => view.goTo(x, z, view.readable, touch ? 30 : 0);
  const pick = (found: Found): void => {
    asked++;
    leaveSearch();
    let place: Place | Spot | undefined = found.place;
    if (!place) {
      const street = finder!.nearest(found.x, found.z, found.kind === 'street' ? ({ name }) => name === found.name : undefined);
      const { x, z, y } = street ?? { ...found, y: undefined };
      place = { name: found.name, about: '', x, z, y, heading: street ? facing(street.heading, x, z) : 0, spare: spareFor(x, z) } satisfies Spot;
    }
    choose(place, place.about || KINDS[found.kind].label);
    show(place);
  };

  const spots = PLACES.map((place) => {
    const found: Found = { kind: 'place', name: place.name, x: place.x, z: place.z, place };
    const spot = element('button', 'screens-spot', { type: 'button', onclick: () => pick(found) }, element('i', ''), element('b', 'screens-sign screens-brown', { textContent: place.name }));
    const row = element(
      'button', 'screens-place', { type: 'button', onclick: () => pick(found) },
      element('b', 'screens-sign screens-brown', { textContent: place.name }),
      element('span', '', { textContent: place.about }),
    );
    row.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && spot.classList.add('screens-lit'));
    row.addEventListener('pointerleave', () => spot.classList.toggle('screens-lit', chosen === place));
    view.pin(spot, place.x, place.z);
    return { place, spot, row, item: element('li', '', {}, row), wide: 0 };
  });
  const light = (place: Place | Spot | null): void => {
    for (const s of spots) for (const node of [s.spot, s.row]) node.classList.toggle('screens-lit', s.place === place);
  };

  /** Names go to the right of their dot, or the left, or stay away where they would cover another. */
  view.onDraw = () => {
    const edge = view.element.clientWidth;
    // The round buttons are in the top right corner.
    const taken: Box[] = [{ l: edge - 62, t: 0, r: edge, b: 170 }];
    const free = (box: Box): boolean => box.l > 0 && box.r < edge && !taken.some((o) => overlap(box, o));
    const at = spots.map((s) => ({ s, ...view.toWindow(s.place.x, s.place.z) }));
    for (const { left, top } of at) taken.push({ l: left - 7, t: top - 7, r: left + 7, b: top + 7 });
    for (const { s, left, top } of at) {
      s.wide ||= s.spot.lastElementChild!.clientWidth;
      const [t, b] = [top - 12, top + 12];
      const right = { l: left + 9, t, r: left + 12 + s.wide, b };
      const other = { l: left - 12 - s.wide, t, r: left - 9, b };
      const box = [right, other].find(free);
      s.spot.classList.toggle('screens-left', box === other);
      s.spot.classList.toggle('screens-bare', !box);
      if (box) taken.push(box);
    }
    return taken;
  };

  /** Streets and stations to find. Without them there are still the places. */
  const ready = async (): Promise<Finder | null> => {
    try {
      const first = !finder;
      finder = await loadFinder();
      view.labels = finder.labels;
      view.stations = finder.stations;
      if (first) {
        view.redraw();
        if (search.value) showList();
        if (eager && results[0]) pick(results[0]);
        eager = false;
      }
    } catch (error) {
      console.warn('The street names could not be loaded:', error);
    }
    return finder;
  };

  /** Enter was pressed before there was anything to search in. */
  let eager = false;
  let results: Found[] = [];
  let searched = '';
  const showList = (): void => {
    const query = search.value.trim();
    dialog.classList.toggle('screens-finding', query !== '' || (touch && document.activeElement === search));
    if (query === searched && query !== '' && results.length) return;
    searched = query;
    if (!query) {
      results = [];
      note.textContent = '';
      list.replaceChildren(...spots.map((s) => s.item));
      return;
    }
    results = finder?.search(query) ?? [];
    note.textContent = results.length ? '' : finder ? 'Nothing by that name here yet. The ride covers the city centre, from Fort Canning to Tanjong Rhu.' : 'Looking…';
    list.replaceChildren(...results.map((found) => {
      const { icon: picture, label } = KINDS[found.kind];
      return element('li', '', {}, element(
        'button', 'screens-place screens-found', { type: 'button', onclick: () => pick(found) },
        icon(picture), element('b', '', { textContent: found.name }), element('span', '', { textContent: label }),
      ));
    }));
  };
  const leaveSearch = (): void => {
    eager = false;
    search.value = '';
    search.blur();
    showList();
  };
  search.addEventListener('input', showList);
  search.addEventListener('focus', showList);
  // After a press on a result has done its work.
  search.addEventListener('blur', () => setTimeout(showList, 200));
  search.addEventListener('keydown', (e) => {
    // Letters are letters here, not the ride's keys.
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      eager = !finder;
      if (results[0]) pick(results[0]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      list.querySelector('button')?.focus();
    } else if (e.key === 'Escape' && search.value) {
      e.preventDefault();
      search.value = '';
      showList();
    }
  });
  // Typing anywhere in this window looks for a place. That goes for M too, or nobody could type "Merlion".
  dialog.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !/^[\p{L}\p{N}]$/u.test(e.key)) return;
    e.stopPropagation();
    // Still holding the key that opened the map.
    if (e.repeat) e.preventDefault();
    else search.focus();
  });
  list.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const buttons = [...list.querySelectorAll('button')];
    const next = buttons.indexOf(document.activeElement as HTMLButtonElement) + (e.key === 'ArrowDown' ? 1 : -1);
    (buttons[next] ?? (next < 0 ? search : null))?.focus();
  });

  /** Found stories change during the ride. */
  let tiles: HTMLElement[] = [];
  let shown = -1;
  const showMarks = (): void => {
    if (shown === marks.version) return;
    shown = marks.version;
    for (const tile of tiles) view.unpin(tile);
    tiles = marks.list.filter((m) => m.kind === 'tile').map((m) => {
      const tile = element('span', 'screens-mark', { title: m.name ?? '' });
      view.pin(tile, m.x, m.z);
      return tile;
    });
  };
  dialog.addEventListener('close', () => view.close());

  return {
    toggle() {
      if (dialog.open) return dialog.close();
      void ready();
      leaveSearch();
      showMarks();
      say(hint);
      const { position: { x, z }, heading } = app.rider;
      view.pin(you, x, z);
      arrow.style.rotate = `${heading}rad`;
      open();
      view.open(x, z, innerWidth < 768 ? ACROSS.narrow : ACROSS.wide);
      view.element.focus({ preventScroll: true });
    },
  };
}
