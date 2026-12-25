import { TIMES, type TimeOfDay } from '../../look/evening.ts';
import type { AppContext } from '../../core/module.ts';
import { element, icon, type IconName } from './element.ts';

export const TIME_LABELS: Record<TimeOfDay, { name: string; icon: IconName }> = {
  morning: { name: 'Morning', icon: 'sun' },
  dusk: { name: 'Dusk', icon: 'sunset' },
  night: { name: 'Night', icon: 'moon' },
};

export interface TimeChoice {
  element: HTMLElement;
  /** Marks a time without choosing it. */
  show(time: TimeOfDay): void;
}

/** Morning, dusk and night side by side, for the start screen. */
export function createTimeChoice(first: TimeOfDay, onChoose: (time: TimeOfDay) => void): TimeChoice {
  const inputs = TIMES.map((time) =>
    element('input', '', { type: 'radio', name: 'time-of-day', value: time, checked: time === first, onchange: () => onChoose(time) }));
  const group = element(
    'div', 'screens-times', {},
    ...TIMES.map((time, i) => element('label', '', {}, inputs[i], icon(TIME_LABELS[time].icon), TIME_LABELS[time].name)),
  );
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-label', 'Time of day');
  return {
    element: group,
    show(time) {
      inputs.forEach((input) => {
        input.checked = input.value === time;
      });
    },
  };
}

export interface TimeControl {
  choose(time: TimeOfDay): void;
  /** Morning, dusk, night, and round again. */
  next(): void;
}

/**
 * Changes the light. Evening takes a moment to get ready, so `show` is told straight away
 * what was picked and that it is on its way, and again once it can be seen.
 */
export function createTimeControl({ time, events }: Pick<AppContext, 'time' | 'events'>, show: (time: TimeOfDay, onItsWay: boolean) => void): TimeControl {
  let picked: TimeOfDay | null = null;
  const update = (): void => show(picked ?? time.now, picked !== null);
  const settle = (): void => {
    picked = null;
    update();
  };
  const choose = (next: TimeOfDay): void => {
    picked = next;
    update();
    time.set(next).then(settle, (error: unknown) => {
      console.warn('The time of day did not change:', error);
      settle();
    });
  };
  events.on('time', update);
  update();
  return {
    choose,
    next: () => choose(TIMES[(TIMES.indexOf(picked ?? time.now) + 1) % TIMES.length]),
  };
}
