import type { Draft } from './habits';
import { DEFAULT_TIMES } from '@/domain/diagnosis';
import type { Schedule, TimeOfDay } from '@/domain/types';

const EVERY_DAY: Schedule = { kind: 'days', days: [0, 1, 2, 3, 4, 5, 6] };

const make = (name: string, icon: string, timeOfDay: TimeOfDay, tiny: string, normal: string, stretch: string, schedule: Schedule = EVERY_DAY): Draft => ({
  name, icon, timeOfDay, schedule, sizes: { tiny, normal, stretch }, reminder: null,
});

/** Starting points with all three sizes filled in, so nobody faces an empty form. */
export const TEMPLATES: Draft[] = [
  make('Move', 'walk', 'morning', '5 minute walk', '30 minute walk', 'An hour outside'),
  make('Strength', 'fitness', 'evening', '1 push-up', '20 push-ups', 'Full workout', { kind: 'weekly', times: 3 }),
  make('Read', 'book', 'evening', '1 page', '20 minutes', 'A whole chapter'),
  make('Drink water', 'water', 'anytime', '2 glasses', '8 glasses', '10 glasses'),
  make('Meditate', 'mind', 'morning', '3 breaths', '10 minutes', '20 minutes'),
  make('Sleep on time', 'sleep', 'evening', 'Phone away by midnight', 'In bed by 11', 'In bed by 10:30'),
  make('Study', 'study', 'afternoon', 'Open the notes', '45 minutes', '2 focused hours', { kind: 'days', days: [0, 1, 2, 3, 4] }),
  make('Tidy up', 'home', 'evening', '1 surface', '15 minutes', 'A whole room'),
];

export const BLANK: Draft = { ...make('', 'star', 'anytime', '', '', ''), reminder: null };

export const suggestedTime = (t: TimeOfDay) => DEFAULT_TIMES[t];
