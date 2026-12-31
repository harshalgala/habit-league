import type { DateKey } from './types';

const DAY = 86_400_000;

// Day arithmetic runs in UTC, so a daylight-saving change can't skip or repeat a day.
const toUtc = (key: DateKey) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const fromUtc = (ms: number): DateKey => new Date(ms).toISOString().slice(0, 10);

const pad = (n: number) => String(n).padStart(2, '0');

export const isDateKey = (v: unknown): v is DateKey =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(toUtc(v)) && fromUtc(toUtc(v)) === v;

export const isTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

export const addDays = (key: DateKey, n: number) => fromUtc(toUtc(key) + n * DAY);
export const daysBetween = (from: DateKey, to: DateKey) => Math.round((toUtc(to) - toUtc(from)) / DAY);

/** Monday is 0, Sunday is 6. */
export const weekday = (key: DateKey) => (new Date(toUtc(key)).getUTCDay() + 6) % 7;
export const weekStart = (key: DateKey) => addDays(key, -weekday(key));

export function eachDay(from: DateKey, to: DateKey): DateKey[] {
  const out: DateKey[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** The habit day a moment belongs to. At 1 AM with a day that starts at 3, it is still yesterday. */
export function dayOf(moment: Date, dayStartHour = 0): DateKey {
  const key = `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
  return moment.getHours() < dayStartHour ? addDays(key, -1) : key;
}

/** The moment a clock time falls on a habit day. */
export function momentOf(key: DateKey, time: string, dayStartHour = 0): Date {
  const [h, min] = time.split(':').map(Number);
  const [y, m, d] = (h < dayStartHour ? addDays(key, 1) : key).split('-').map(Number);
  return new Date(y, m - 1, d, h, min);
}

export const minutesOf = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};
export const timeOf = (minutes: number) => {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

const noon = (key: DateKey) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

export const formatDay = (key: DateKey, options: Intl.DateTimeFormatOptions) =>
  noon(key).toLocaleDateString(undefined, options);

export const formatTime = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return new Date(2024, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
};

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** "Today", "Yesterday" or "Tuesday 4 March". */
export function relativeDay(key: DateKey, today: DateKey) {
  const ago = daysBetween(key, today);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  return formatDay(key, { weekday: 'long', day: 'numeric', month: 'long' });
}
/** For the middle of a sentence: "yesterday", but still "Monday, December 28". */
export const relativeDayInText = (key: DateKey, today: DateKey) => (daysBetween(key, today) < 2 ? relativeDay(key, today).toLowerCase() : relativeDay(key, today));
