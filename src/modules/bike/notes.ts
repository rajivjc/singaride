import { element, keyCap } from '../screens/element.ts';

/** Seconds the note about walking pace stays up. */
const WALKING_TIME = 7;
/** Seconds away before coming back brings that note again, so that riding along the edge doesn't repeat it. */
const FORGOTTEN = 120;
/** Seconds of steering at a standstill before the hint, and how long it stays after the last try. */
const TRYING = 0.35;
const HINT_TIME = 4;

export interface Note {
  show(content: (string | HTMLElement)[], seconds: number): void;
  hide(): void;
}

/** One line at the top about what the bike is doing right now. It takes the place of the other notes there. */
export class RiderNote implements Note {
  readonly element = element('p', 'screens-reminder screens-now screens-leaving', { hidden: true });
  private left = 0;
  private fading: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.element.setAttribute('role', 'status');
  }

  show(content: (string | HTMLElement)[], seconds: number): void {
    clearTimeout(this.fading);
    this.left = seconds;
    this.element.replaceChildren(...content);
    this.element.hidden = false;
    this.element.classList.remove('screens-leaving');
  }

  hide(): void {
    if (this.left <= 0) return;
    this.left = 0;
    this.element.classList.add('screens-leaving');
    // Out of the way of other notes once it has faded.
    this.fading = setTimeout(() => { this.element.hidden = true; }, 600);
  }

  update(dt: number): void {
    if (this.left > dt) this.left -= dt;
    else this.hide();
  }
}

/** Says why the bike has slowed down. */
export class WalkingNote {
  private place: string | null = null;
  private away = Infinity;
  private readonly note: Note;

  constructor(note: Note) {
    this.note = note;
  }

  update(place: string | null, dt: number): void {
    if (place && (place !== this.place || this.away > FORGOTTEN)) {
      this.note.show([`Walking pace here. No cycling in the ${place}.`], WALKING_TIME);
    } else if (!place && this.away === 0) {
      this.note.hide();
    }
    this.place = place ?? this.place;
    this.away = place ? 0 : this.away + dt;
  }
}

/** The handlebar alone moves nothing, so a rider who only steers at a standstill is told to ride off. */
export class SteeringHint {
  private tried = 0;
  private shown = false;
  private readonly note: Note;
  private readonly content: () => (string | HTMLElement)[];

  constructor(note: Note, content: () => (string | HTMLElement)[] = steeringHelp) {
    this.note = note;
    this.content = content;
  }

  /** `trying` is steering without pedalling or braking. */
  update(trying: boolean, standing: boolean, dt: number): void {
    if (!standing) {
      if (this.shown) this.note.hide();
      this.shown = false;
      this.tried = 0;
      return;
    }
    // Several short presses count as well.
    this.tried = trying ? this.tried + dt : Math.max(0, this.tried - dt / 4);
    if (this.tried < TRYING) return;
    this.tried = 0;
    this.shown = true;
    this.note.show(this.content(), HINT_TIME);
  }
}

function steeringHelp(): (string | HTMLElement)[] {
  const start = matchMedia('(pointer: coarse)').matches ? ['Push up to ride.'] : ['Hold ', keyCap('KeyW'), ' or ', keyCap('↑'), ' to ride.'];
  return [...start, ' The bike steers once it moves.'];
}
