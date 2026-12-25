import type { Stretch } from './trip.ts';

export interface Figure {
  value: string;
  unit: string;
  label: string;
}

export function distance(metres: number): Figure {
  const label = 'Distance';
  if (metres < 995) return { value: String(Math.round(metres / 10) * 10), unit: 'm', label };
  const km = metres / 1000;
  return { value: km < 99.95 ? km.toFixed(1) : String(Math.round(km)), unit: 'km', label };
}

export function ridingTime(seconds: number): Figure {
  const label = 'Riding time';
  if (seconds < 60) return { value: String(Math.round(seconds)), unit: 's', label };
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return { value: String(minutes), unit: 'min', label };
  return { value: `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`, unit: 'h', label };
}

/** Over the time spent riding, so that stopping to look at something costs nothing. */
export function averageSpeed({ metres, seconds }: Pick<Stretch, 'metres' | 'seconds'>): Figure {
  return { value: seconds < 1 ? '0' : String(Math.round((metres / seconds) * 3.6)), unit: 'km/h', label: 'Average speed' };
}

export const figures = (ride: Pick<Stretch, 'metres' | 'seconds'>): Figure[] => [distance(ride.metres), ridingTime(ride.seconds), averageSpeed(ride)];

export const inWords = ({ value, unit }: Figure): string => `${value} ${unit}`;

export const dateWords = (at: number): string => new Intl.DateTimeFormat('en-SG', { day: 'numeric', month: 'long', year: 'numeric' }).format(at);
