/** A calendar day on the user's phone, as YYYY-MM-DD. */
export type DateKey = string;

export type Size = 'tiny' | 'normal' | 'stretch';
export const SIZES: Size[] = ['tiny', 'normal', 'stretch'];

export type Reason = 'forgot' | 'tired' | 'no_time' | 'not_feeling_it';
export const REASONS: Reason[] = ['forgot', 'tired', 'no_time', 'not_feeling_it'];

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'anytime';
export const TIMES_OF_DAY: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'anytime'];

/** Weekdays are numbered from Monday (0) to Sunday (6). */
export type Schedule =
  | { kind: 'days'; days: number[] }
  | { kind: 'weekly'; times: number }
  | { kind: 'paused' };

/** A schedule and the day it took effect. Older plans are kept, so editing a habit never rewrites its past. */
export type Plan = { from: DateKey; schedule: Schedule };

export type Habit = {
  id: string;
  name: string;
  icon: string;
  sizes: Record<Size, string>;
  timeOfDay: TimeOfDay;
  /** HH:MM, or null for no reminder. */
  reminder: string | null;
  /** Oldest first. */
  plans: Plan[];
  createdOn: DateKey;
  archivedOn: DateKey | null;
  order: number;
  /** Until this day (included), one tap logs the tiny version. */
  easyUntil: DateKey | null;
  /** Misses before this day no longer count towards a suggestion. */
  tunedOn: DateKey | null;
  /** No suggestions until this day. */
  snoozedUntil: DateKey | null;
};

export type Entry = {
  date: DateKey;
  status: 'done' | 'missed' | 'off';
  size: Size | null;
  reason: Reason | null;
  /** When it was logged, in epoch milliseconds. */
  loggedAt: number;
};

/** One habit's entries, by day. */
export type Log = Record<DateKey, Entry>;
/** Every habit's log, by habit id. */
export type Logs = Record<string, Log>;

export type Settings = {
  theme: 'system' | 'light' | 'dark';
  /** HH:MM, or null when the evening check-in is off. */
  eveningCheckIn: string | null;
  /** Hour the day rolls over, 0 to 5, for people who are up past midnight. */
  dayStartHour: number;
  /** The last day of a gap the user chose to carry on from. */
  gapSeen: DateKey | null;
  cloudBackup: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  eveningCheckIn: null,
  dayStartHour: 0,
  gapSeen: null,
  cloudBackup: false,
};
