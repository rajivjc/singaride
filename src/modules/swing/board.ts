import type { AppContext } from '../../core/module.ts';
import { drawCard, toPicture, type Box, type Pen } from '../ride/card.ts';
import { createGiver } from '../ride/give.ts';
import { hub } from '../play/hub.ts';
import { createDialog } from '../screens/dialog.ts';
import { element, icon } from '../screens/element.ts';
import { remark } from './boss.ts';
import type { Missions, Records, Result } from './missions.ts';
import { outing } from './outing.ts';
import { PUPS, type Pup, type Pups } from './pups.ts';
import { starsIn } from './records.ts';
import { challenge, clock, medalFor, MEDALS, RUNS, task, worded, better, type Dare, type Medal, type Run, type RunKind } from './runs.ts';
import { COMBOS } from './score.ts';
import { GRABS } from './thief.ts';
import { TICKLES } from './beast.ts';
import { mayWear, STARS, TOWELS, type TowelLook } from './towels.ts';
import type { Trail } from './trail.ts';

const touch = matchMedia('(pointer: coarse)').matches;
const NS = 'http://www.w3.org/2000/svg';

function drawing(className: string, box: string, inner: string): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', box);
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add(className);
  svg.innerHTML = inner;
  return svg;
}
const LINES: Record<RunKind, string> = {
  clock: 'M12 5.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15Zm0 3.5v4l2.5 2M9.5 2.5h5',
  bus: 'M5 4.5h14a1 1 0 0 1 1 1v12H4v-12a1 1 0 0 1 1-1Zm-1 7h16M12 4.5v7M7 17.5v2.5m10-2.5v2.5M7 14.5h.1m9.8 0h.1',
  spill: 'M6 7.5h12l-1.6 13H7.6L6 7.5Zm.6 5h10.8M13 7.5l2-5h3',
  chase: 'M3.5 13.5c3-1 5-4.5 8.5-4.5 1-2.5 3-4 5-4 1.7 0 3 1 3.3 2.5l1.7 1-2 .8c-.5 4.7-4 8.2-9 8.2-3 0-5.5-1.5-7.5-4Zm6 3.8-1 3.2m4.5-3.2 1 3.2M17.2 7.8h.1',
  lizard: 'M3 9.5c2-2.500 5-2.500 7-.5 2 2 4.500 2.500 6.500 1.500 1.800-1 4-.5 4.500 1.500-.8 1.800-3 2-4.500 1.300-3 1.700-7 1.200-9.500-1.300C5.500 10.500 4 10 3 9.500Zm6.500 3.500-1.500 4m6.500-3 1.500 3.500M18.700 11.500h.1M7.500 9 9 5.500',
  show: 'm12 3.5 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.9 6.7 19.9l1.2-6-4.5-4.1 6-.7L12 3.5Z',
};
export const kindIcon = (kind: RunKind): SVGSVGElement => drawing('screens-icon', '0 0 24 24', `<path d="${LINES[kind]}"/>`);

/** Boss Mynah, from the chest up, with a whistle. */
const boss = (): SVGSVGElement => drawing('swing-boss', '0 0 64 64', `
  <circle cx="32" cy="32" r="32" fill="#bfe3dc"/>
  <path d="M10 64c0-18 6-26 20-27 16 0 22 11 23 27z" fill="#4a4c50"/>
  <path d="M18 27c0-11 7-17 16-17 10 0 16 7 16 16 0 11-7 17-16 17s-16-5-16-16z" fill="#1c1d21"/>
  <path d="m27 11 2-7 3 5 4-5 1 6z" fill="#1c1d21"/>
  <path d="M46 23c7 0 12 3 15 6-4 3-10 5-16 4z" fill="#f5b417"/><path d="M46 28.5c5 .4 10 .5 15 .5-4 3-10 5-16 4z" fill="#d99208"/>
  <path d="M32 22c4-4 10-3 13 1-2 4-9 6-13 3z" fill="#f5b417"/>
  <circle cx="39" cy="23" r="3.4" fill="#fff"/><circle cx="40" cy="23" r="1.8" fill="#111"/>
  <path d="m32 17 13 3" stroke="#1c1d21" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M22 41c5 8 15 9 22 1" fill="none" stroke="#d7263d" stroke-width="2.5"/>
  <rect x="29" y="47" width="11" height="6.5" rx="3" fill="#ffc72c"/>`);

/** The face of a pup, with its scarf. */
const pupFace = (colour: string): SVGSVGElement => drawing('swing-pup', '0 0 40 40', `
  <ellipse cx="6" cy="14" rx="2.6" ry="3.2" fill="#5d3d2a"/><ellipse cx="34" cy="14" rx="2.6" ry="3.2" fill="#5d3d2a"/>
  <path d="M5 18C5 9 11 6 20 6s15 3 15 12-6 14-15 14S5 27 5 18Z" fill="#7a543b"/>
  <ellipse cx="20" cy="23.5" rx="11" ry="6.8" fill="#ead8b8"/>
  <circle cx="12.5" cy="15.5" r="2.2" fill="#17110e"/><circle cx="27.5" cy="15.5" r="2.2" fill="#17110e"/>
  <ellipse cx="20" cy="19" rx="3.8" ry="2.4" fill="#17110e"/>
  <path d="M20 21.5v2.5m-3.5 1.5c1.5 1.5 3 1.200 3.5-1.5.5 2.700 2 3 3.5 1.5M9 22l-7-1.5M9 25l-6.5 1.5M31 22l7-1.5M31 25l6.5 1.5" fill="none" stroke="#5d3d2a" stroke-width="1.1" stroke-linecap="round"/>
  <path d="M8 30c7 4.5 17 4.5 24 0l1.5 5c-9 5-18 5-27 0z" fill="${colour}"/>`);

const NAMES: Record<Medal, string> = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' };
/** A coin with its stars said for whoever can't see the colour. */
function coin(medal: Medal | null): HTMLElement {
  const it = element('i', `swing-coin ${medal ? `swing-${medal}` : ''}`, { title: medal ? NAMES[medal] : 'No medal yet' });
  it.append(medal ? '★' : '');
  return it;
}
const says = (words: string): HTMLElement => element('div', 'swing-says', {}, boss(), element('p', '', { textContent: words }));

/** The first one without a medal after this, or else simply the next. */
export function nextRun(records: Records, after?: Run): Run {
  const from = after ? RUNS.indexOf(after) + 1 : 0;
  const order = [...RUNS.slice(from), ...RUNS.slice(0, from)];
  return order.find(({ id }) => records[id] === undefined) ?? order[0]!;
}

/** Milliseconds after which the picture to share is made. Not at once, because that holds up the window. */
const CARD_WAITS = 500;
/** Seconds that "Go!" stays. */
const GO = 0.7;

export interface BoardOn {
  /** Goes to look for a pup, or no longer. The otter comes out for it if it has to. */
  seek: (pup: Pup | null) => void;
  start: (run: Run) => void;
  giveUp: () => void;
  wear: (look: TowelLook) => void;
  /** What it wears now. */
  worn: () => string;
}

/** All there is to see of the missions: the list, how one is going, and how it went. */
export class Board {
  /** How a mission is going, beside the way there. */
  readonly status: HTMLElement;
  private readonly three = element('b', '');
  private readonly brief = element('span', '');
  readonly count = element('p', 'swing-count', { hidden: true }, this.three, this.brief);
  /** What there is to do now. */
  readonly job = element('p', 'swing-job');
  private readonly arrow = element('i', 'swing-arrow', {}, icon('up'));
  /** All of it, at the top. */
  readonly bar: HTMLElement;
  dare: Dare | null = null;
  /** Films the best swing of the round, or null if there is none to film. */
  film: (() => void) | null = null;
  /** The way of the round that has just ended. */
  trail: Trail = [];
  private readonly records: Records;
  private readonly pups: Pups;
  private readonly on: BoardOn;
  private readonly list: ReturnType<typeof createDialog>;
  private readonly listBody = element('div', 'swing-list');
  private readonly result: ReturnType<typeof createDialog>;
  private readonly resultBody = element('div', 'swing-result');
  private readonly coin = element('i', 'swing-coin', { textContent: '★' });
  private readonly time = element('b', '');
  private readonly aim = element('span', '');
  /** How far it is, as a thin line. */
  readonly track = element('div', 'swing-track', { hidden: true });
  private readonly found = element('p', 'swing-found');
  private readonly me = element('i', 'swing-me');
  private readonly rival = element('i', 'swing-rival', {}, kindIcon('bus'));
  /** The friend's otter, or the best round's. */
  private readonly other = element('i', 'swing-other', { hidden: true });
  private readonly filled = element('i', 'swing-filled');
  /** Ends the mission, or the search for a pup. */
  private readonly giveUp: HTMLButtonElement;

  constructor(app: AppContext, records: Records, pups: Pups, on: BoardOn) {
    this.records = records;
    this.pups = pups;
    this.on = on;
    this.track.append(this.filled, this.other, this.rival, this.me);
    this.giveUp = element('button', 'swing-giveup', { type: 'button', title: 'Stop', onclick: () => on.giveUp() }, icon('close'));
    this.giveUp.setAttribute('aria-label', 'Stop this game');
    this.status = element('div', 'swing-run', { hidden: true }, element('p', '', {}, this.coin, this.time, this.aim));
    this.bar = element('div', 'swing-bar', { hidden: true }, this.arrow, this.job, this.status, this.found, this.track, this.giveUp);
    this.list = createDialog(app, 'swing-missions', 'Missions', this.listBody);
    this.result = createDialog(app, 'swing-over', 'Mission', this.resultBody);
    for (const { dialog } of [this.list, this.result]) {
      let release: (() => void) | null = null;
      // Nobody falls down meanwhile.
      new MutationObserver(() => {
        if (dialog.open) release ??= app.holdStill();
        else {
          release?.();
          release = null;
        }
      }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
    }
  }

  /** The world stands still behind one of its windows. */
  get open(): boolean {
    return this.list.dialog.open || this.result.dialog.open;
  }

  /** The list. `words` are what the boss has to say. */
  show(words = `${RUNS.length} jobs, one otter. Pick one.`): void {
    const stars = starsIn(this.records);
    const next = nextRun(this.records);
    const { dare } = this;
    const rows = RUNS.map((run) => {
      const best = this.records[run.id];
      const how = best === undefined ? this.goal(run) : `Best ${worded(run, best)}`;
      const row = element(
        'button', 'swing-row', { type: 'button', onclick: () => this.go(run) },
        kindIcon(run.kind), element('b', '', { textContent: run.title }), element('span', '', { textContent: run.about }),
        element('small', '', { textContent: how }), coin(best === undefined ? null : medalFor(run, best)),
      );
      return element('li', '', {}, row);
    });
    const combos = element(
      'details', 'swing-combos', {}, element('summary', '', { textContent: 'Tricks and combos' }),
      element('p', '', { textContent: touch
        ? 'Tap Trick in the air. Stick up or centre: somersault. Down: backflip. Left: twist. Right: barrel roll. Keep it going without landing, and every trick counts for more.'
        : 'Press F in the air. Alone or with W: somersault. S: backflip. A: twist. D: barrel roll. Keep it going without landing, and every trick counts for more.' }),
      element('dl', '', {}, ...COMBOS.flatMap(({ name, how }) => [element('dt', '', { textContent: name }), element('dd', '', { textContent: how })]),
        element('dt', '', { textContent: 'Bus surfing' }), element('dd', '', { textContent: 'Land on the roof of a moving bus' }),
        element('dt', '', { textContent: 'Bus buzz' }), element('dd', '', { textContent: 'Fly close past a moving bus' })),
    );
    const first = dare?.run ?? next;
    // For whoever doesn't want to choose.
    const go = element('button', 'screens-go swing-first', { type: 'button', textContent: `Go: ${first.title}`, onclick: () => this.go(first) });
    this.window('Missions', says(words), go, element('ol', '', {}, ...rows), this.towels(stars), combos);
    go.focus({ preventScroll: true });
  }

  private window(title: string, ...parts: Node[]): void {
    this.list.dialog.querySelector('h2')!.textContent = title;
    this.listBody.replaceChildren(...parts, element('button', 'screens-quiet swing-others', { type: 'button', textContent: 'Other games', onclick: () => hub.open() }));
    this.list.open();
    this.listBody.scrollTop = 0;
  }

  /** The otter family. */
  showPups(): void {
    this.window('Find the pups', this.family());
  }

  /** All ten are back. */
  reunion(): void {
    this.window('Find the pups', says('Ten of ten! They ate all my curry puffs already. There is a new cape for you.'), this.family(), this.towels(starsIn(this.records)));
  }

  /** The ten faces, and the way to the next one. */
  private family(): HTMLElement {
    const { pups } = this;
    const faces = element('div', 'swing-faces', {}, ...PUPS.map((pup) => {
      const found = pups.found.has(pup.id);
      return element('span', found ? '' : 'swing-lost', { title: found ? pup.name : `Still out there. ${pup.hint}` }, pupFace(pup.colour), element('small', '', { textContent: found ? pup.name : '?' }));
    }));
    const { seek } = pups;
    const next = seek ?? PUPS.find(({ id }) => !pups.found.has(id));
    const go = (pup: Pup | null): void => {
      this.list.dialog.close();
      this.on.seek(pup);
    };
    return element(
      'section', 'swing-family', {},
      element('h3', '', { textContent: `${pups.found.size} of ${PUPS.length} are back` }),
      element('p', '', { textContent: next ? 'Ten pups ran off to see the city. Follow the arrow, then look and listen.' : 'All home. On the ground and in the water they hop out of the cape.' }),
      faces,
      next ? element('button', 'screens-go', { type: 'button', textContent: seek ? 'Stop looking' : `Look for ${next.name}`, onclick: () => go(seek ? null : next) }) : null,
    );
  }

  /** Counts down in the middle. 0 is the start. */
  tell(left: number): void {
    this.three.textContent = left ? String(left) : 'Go!';
    // Starts its little jump again.
    this.three.style.animation = 'none';
    void this.three.offsetWidth;
    this.three.style.animation = '';
  }

  /** The kopi all over town, or where a mission goes. `turn` is how far round it is, or null if it is nowhere. */
  point(turn: number | null, job: string, found: string): void {
    this.arrow.hidden = turn === null;
    if (turn !== null) this.arrow.style.rotate = `${turn.toFixed(2)}rad`;
    if (this.job.textContent !== job) this.job.textContent = job;
    if (this.found.textContent !== found) this.found.textContent = found;
    this.found.hidden = found === '';
  }

  /** Each frame. `near` goes from 0 at the start to 1 where it ends, and so does `other`, that otter's. */
  update(missions: Readonly<Missions>, near: number, other: number | null = null): void {
    const { run } = missions;
    this.giveUp.hidden = run === null && this.pups.seek === null && outing.now === null;
    this.status.hidden = this.track.hidden = run === null;
    this.count.hidden = run === null || missions.time > GO;
    if (!run) return;
    if (missions.waits) this.brief.textContent = `${task(run, missions.target)}${this.takes(run)}`;
    else if (this.brief.textContent) this.brief.textContent = '';
    const time = Math.max(0, missions.time);
    const { within } = missions;
    const i = within ? MEDALS.indexOf(within) : 2;
    const set = (node: HTMLElement, text: string): void => {
      if (node.textContent !== text) node.textContent = text;
    };
    let low = missions.left < 10;
    if (run.kind === 'show') {
      const wanted = within === 'gold' ? null : run.medals[within ? i - 1 : 2]!;
      set(this.time, clock(missions.left));
      set(this.aim, wanted ? `${missions.points.toLocaleString('en')} of ${wanted.toLocaleString('en')}` : `${missions.points.toLocaleString('en')} points`);
      this.filled.style.width = `${Math.min(100, (100 * missions.points) / run.medals[0])}%`;
      this.wear(within);
    } else if (run.kind === 'spill') {
      set(this.time, `${Math.ceil(missions.full * 100)}%`);
      set(this.aim, clock(missions.left));
      this.filled.style.width = `${missions.full * 100}%`;
      low ||= missions.full < 0.4;
      this.wear(within);
    } else {
      const left = run.medals[i]! - time;
      set(this.time, clock(left));
      set(this.aim, i < 2 ? `for ${within}` : run.kind === 'bus' ? 'until the bus is there' : 'for bronze');
      this.filled.style.width = `${missions.beast ? (100 * missions.beast.tickled) / TICKLES : missions.thief ? (100 * missions.thief.grabbed) / GRABS : near * 100}%`;
      low = left < 6;
      this.wear(within);
    }
    this.status.classList.toggle('swing-low', low);
    const { bus } = missions;
    this.other.hidden = other === null || this.me.hidden;
    if (other !== null) this.other.style.left = `${100 * other}%`;
    this.me.hidden = run.kind === 'show' || run.kind === 'spill' || run.kind === 'chase' || run.kind === 'lizard';
    this.rival.hidden = !bus;
    this.me.style.left = `${near * 100}%`;
    if (bus) this.rival.style.left = `${(100 * bus.s) / bus.length}%`;
  }

  /** How it went. `picture` is what could be seen at that moment. */
  over(result: Result, picture: HTMLCanvasElement | null, before: number): void {
    const { run, value, medal, best, first, words } = result;
    this.result.dialog.querySelector('h2')!.textContent = run.title;
    const again = element('button', 'screens-quiet', { type: 'button', textContent: 'Again', onclick: () => this.go(run) });
    const next = nextRun(this.records, run);
    const on = element('button', 'screens-quiet', { type: 'button', textContent: 'All missions', onclick: () => this.show() });
    const main = medal
      ? element('button', 'screens-go', { type: 'button', textContent: `Next: ${next.title}`, onclick: () => this.go(next) })
      : element('button', 'screens-go', { type: 'button', textContent: 'Try again', onclick: () => this.go(run) });
    const parts: Node[] = [];
    if (picture) {
      const look = element('div', 'swing-look', {}, picture);
      if (medal) look.append(coin(medal));
      parts.push(look);
    }
    parts.push(element('p', 'swing-value', {}, value === null ? 'No medal' : worded(run, value), best ? element('em', '', { textContent: first ? 'Done!' : 'New best!' }) : null));
    parts.push(element('p', 'swing-words', { textContent: [words, this.short(run, value, medal), this.against(run, value)].filter(Boolean).join(' ') }));
    const earned = TOWELS.find(({ stars }) => stars > before && stars <= starsIn(this.records));
    if (earned) parts.push(this.gift(earned));
    const { film } = this;
    const replay = film && element('button', 'swing-replay', { type: 'button', textContent: '▶ Save my best swing', onclick: () => {
      this.result.dialog.close();
      film();
    } });
    parts.push(says(remark(medal)), element('div', 'swing-buttons', {}, main, replay, ...(medal ? [again] : []), on, element('button', 'screens-quiet', { type: 'button', textContent: 'Other games', onclick: () => hub.open() })));
    if (medal && value !== null) parts.push(this.share(result, value, picture));
    this.resultBody.replaceChildren(...parts);
    this.result.open();
    this.resultBody.scrollTop = 0;
    main.focus({ preventScroll: true });
  }

  /** The card of the round that has just ended, once more. */
  back(): void {
    this.result.open();
  }

  /** The medal that can still be had. */
  private wear(medal: Medal | null): void {
    for (const one of MEDALS) this.coin.classList.toggle(`swing-${one}`, one === medal);
  }

  private go(run: Run): void {
    this.list.dialog.close();
    this.result.dialog.close();
    this.on.start(run);
  }

  /** What it takes. */
  private goal(run: Run): string {
    if (run.kind === 'show') return `${run.medals[2].toLocaleString('en')} points in ${clock(run.seconds)}`;
    if (run.kind === 'spill') return `${clock(run.seconds)}, and don’t spill`;
    if (run.kind === 'lizard') return `Three tickles in ${clock(run.medals[2])}`;
    if (run.kind === 'chase') return `Three grabs in ${clock(run.medals[2])}`;
    return run.kind === 'bus' ? 'Be there first' : `Under ${clock(run.medals[2])}`;
  }

  /** What gold takes, for the line below the countdown. */
  private takes(run: Run): string {
    if (run.kind === 'show') return `. ${run.medals[0].toLocaleString('en')} points for gold`;
    if (run.kind === 'spill') return `, without spilling`;
    return run.kind === 'bus' ? '' : ` in ${clock(run.medals[0])} for gold`;
  }

  /** How little was missing for the next medal. */
  private short(run: Run, value: number | null, medal: Medal | null): string {
    if (value === null || medal === 'gold') return '';
    const i = medal ? MEDALS.indexOf(medal) - 1 : 2;
    const wanted = run.medals[i]!;
    const name = MEDALS[i]!;
    if (run.kind === 'show') return `${(wanted - value).toLocaleString('en')} more points for ${name}.`;
    if (run.kind === 'spill') return `${NAMES[name]} takes ${Math.round(wanted * 100)}%.`;
    return `${(value - wanted).toFixed(1)} seconds off ${name}.`;
  }

  private against(run: Run, value: number | null): string {
    const { dare } = this;
    if (dare?.run !== run || dare.beat === null || value === null) return '';
    return better(run, value, dare.beat) ? `You beat your friend’s ${worded(run, dare.beat)}!` : `Your friend did ${worded(run, dare.beat)}.`;
  }

  private towels(stars: number): HTMLElement {
    const worn = this.on.worn();
    const row = element('div', 'swing-towels');
    for (const look of TOWELS) {
      const open = mayWear(look, stars, this.pups.all);
      const button = element('button', look.id === worn ? 'swing-worn' : '', { type: 'button', disabled: !open, title: look.name, onclick: () => {
        this.on.wear(look);
        for (const other of row.children) other.classList.toggle('swing-worn', other === button);
      } }, this.swatch(look), element('small', '', { textContent: open ? look.name : look.family ? 'All pups' : `${look.stars} ★` }));
      row.append(button);
    }
    return element('section', '', {}, element('h3', '', { textContent: `Capes to earn: ${stars} of ${RUNS.length * STARS.gold} ★` }), row);
  }

  private swatch(look: TowelLook): HTMLCanvasElement {
    const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 128 });
    const pen = canvas.getContext('2d')!;
    pen.scale(0.25, 0.25);
    look.paint(pen);
    return canvas;
  }

  private gift(look: TowelLook): HTMLElement {
    const button = element('button', 'screens-quiet', { type: 'button', textContent: 'Wear it', onclick: () => {
      this.on.wear(look);
      button.textContent = 'Wearing it';
      button.disabled = true;
    } });
    return element('div', 'swing-gift', {}, this.swatch(look), element('p', '', {}, 'New cape: ', element('b', '', { textContent: look.name })), button);
  }

  private share({ run }: Result, value: number, picture: HTMLCanvasElement | null): HTMLElement {
    const note = element('p', 'ride-note');
    note.setAttribute('role', 'status');
    const url = challenge(run, value, `${location.origin}${location.pathname}`, this.trail);
    const text = `${run.title}: ${worded(run, value)} as an otter swinging through Singapore. Can you beat that?`;
    const dare = element('button', 'swing-dare', { type: 'button', textContent: 'Challenge a friend' });
    const copy = (): void => {
      navigator.clipboard.writeText(`${text} ${url}`).then(() => { note.textContent = 'Copied. Paste it to a friend.'; }, () => { note.textContent = url; });
    };
    dare.onclick = () => {
      if (!touch || !navigator.share) return copy();
      navigator.share({ text, url }).catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === 'AbortError')) copy();
      });
    };
    const box = element('div', 'swing-share', {}, dare);
    if (picture) {
      const giver = createGiver(touch);
      giver.button.classList.replace('screens-go', 'screens-quiet');
      giver.show(null);
      box.append(giver.button, giver.note);
      const make = async (): Promise<Blob | null> => {
        await new Promise((done) => setTimeout(done, CARD_WAITS));
        return box.isConnected && this.result.dialog.open ? this.card(run, value, picture) : null;
      };
      make().then((blob) => {
        if (!blob) return;
        giver.show(new File([blob], `singaride-${run.id}.jpg`, { type: 'image/jpeg' }));
        if (!giver.button.hidden) return;
        // To touch and hold.
        const url = URL.createObjectURL(blob);
        giver.note.after(element('img', '', { src: url, alt: 'A card with this result' }));
      }, (error: unknown) => {
        console.warn('No card:', error);
        giver.button.hidden = true;
      });
    }
    if (url.includes('&way=')) note.textContent = 'Your otter flies along in the link, so they race you.';
    box.append(note);
    return box;
  }

  private async card(run: Run, value: number, picture: HTMLCanvasElement): Promise<Blob> {
    const medal = medalFor(run, value);
    const paint = (pen: Pen, box: Box): void => {
      const size = Math.max(box.width / picture.width, box.height / picture.height);
      const [w, h] = [picture.width * size, picture.height * size];
      pen.drawImage(picture, box.x + (box.width - w) / 2, box.y + (box.height - h) / 2, w, h);
      if (!medal) return;
      const [x, y] = [box.x + box.width - 110, box.y + 110];
      pen.fillStyle = { gold: '#ffc72c', silver: '#d5dbe0', bronze: '#d08a4e' }[medal];
      pen.strokeStyle = '#fff';
      pen.lineWidth = 10;
      pen.beginPath();
      pen.arc(x, y, 78, 0, Math.PI * 2);
      pen.fill();
      pen.stroke();
      pen.fillStyle = '#3a2a00';
      pen.textAlign = 'center';
      pen.font = '800 92px Overpass, system-ui, sans-serif';
      pen.fillText('★', x, y + 33);
    };
    const [amount, unit = ''] = worded(run, value).split(' ');
    const today = new Date().toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric' });
    const canvas = await drawCard({
      title: run.title, date: today, paint,
      numbers: [
        { value: amount!, unit, label: run.kind === 'show' ? 'Tricks' : run.kind === 'spill' ? 'Kopi' : 'Time' },
        { value: medal ? NAMES[medal] : '', unit: '', label: 'Can you beat it?' },
      ],
      source: 'Map data © OpenStreetMap contributors',
    });
    return toPicture(canvas);
  }
}
