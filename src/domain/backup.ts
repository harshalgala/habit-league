import { isDateKey, isTime } from './dates';
import {
  DEFAULT_SETTINGS,
  REASONS,
  SIZES,
  TIMES_OF_DAY,
  type Entry,
  type Habit,
  type Logs,
  type Plan,
  type Schedule,
  type Settings,
} from './types';

export type Snapshot = { habits: Habit[]; logs: Logs; settings: Settings };

const APP = 'habit-league';
const VERSION = 1;

export const toBackup = (s: Snapshot, now: Date) => ({
  app: APP,
  version: VERSION,
  exportedAt: now.toISOString(),
  habits: s.habits,
  logs: s.logs,
  settings: s.settings,
});

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const dateOrNull = (v: unknown) => (isDateKey(v) ? v : null);
const oneOf = <T extends string>(options: readonly T[], v: unknown): T | null =>
  options.includes(v as T) ? (v as T) : null;

function readSchedule(v: unknown): Schedule | null {
  if (!isObject(v)) return null;
  if (v.kind === 'paused') return { kind: 'paused' };
  if (v.kind === 'weekly' && Number.isInteger(v.times) && Number(v.times) >= 1 && Number(v.times) <= 7)
    return { kind: 'weekly', times: Number(v.times) };
  if (v.kind === 'days' && Array.isArray(v.days)) {
    const days = [...new Set(v.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
    if (days.length) return { kind: 'days', days };
  }
  return null;
}

export function readHabit(v: unknown): Habit | null {
  if (!isObject(v) || typeof v.id !== 'string' || !v.id || !isDateKey(v.createdOn) || !isObject(v.sizes)) return null;
  const name = text(v.name, 60).trim();
  const plans = (Array.isArray(v.plans) ? v.plans : [])
    .map((p): Plan | null => {
      const schedule = isObject(p) ? readSchedule(p.schedule) : null;
      return schedule && isDateKey((p as Raw).from) ? { from: (p as Raw).from as string, schedule } : null;
    })
    .filter((p): p is Plan => !!p)
    .sort((a, b) => (a.from < b.from ? -1 : 1));
  if (!name || !plans.length) return null;
  return {
    id: v.id,
    name,
    icon: text(v.icon, 40) || 'star',
    sizes: { tiny: text(v.sizes.tiny, 80), normal: text(v.sizes.normal, 80), stretch: text(v.sizes.stretch, 80) },
    timeOfDay: oneOf(TIMES_OF_DAY, v.timeOfDay) ?? 'anytime',
    reminder: isTime(v.reminder) ? v.reminder : null,
    plans,
    createdOn: v.createdOn,
    archivedOn: dateOrNull(v.archivedOn),
    order: typeof v.order === 'number' && Number.isFinite(v.order) ? v.order : 0,
    easyUntil: dateOrNull(v.easyUntil),
    tunedOn: dateOrNull(v.tunedOn),
    snoozedUntil: dateOrNull(v.snoozedUntil),
  };
}

export function readEntry(v: unknown): Entry | null {
  if (!isObject(v) || !isDateKey(v.date)) return null;
  const status = oneOf(['done', 'missed', 'off'] as const, v.status);
  if (!status) return null;
  return {
    date: v.date,
    status,
    size: status === 'done' ? (oneOf(SIZES, v.size) ?? 'normal') : null,
    reason: status === 'missed' ? oneOf(REASONS, v.reason) : null,
    loggedAt: typeof v.loggedAt === 'number' && Number.isFinite(v.loggedAt) ? v.loggedAt : 0,
  };
}

export function readSettings(v: unknown): Settings {
  const s = isObject(v) ? v : {};
  const hour = Number(s.dayStartHour);
  return {
    theme: oneOf(['system', 'light', 'dark'] as const, s.theme) ?? DEFAULT_SETTINGS.theme,
    eveningCheckIn: isTime(s.eveningCheckIn) ? s.eveningCheckIn : null,
    dayStartHour: Number.isInteger(hour) && hour >= 0 && hour <= 5 ? hour : 0,
    gapSeen: dateOrNull(s.gapSeen),
    cloudBackup: s.cloudBackup === true,
  };
}

/** Reads a backup, dropping anything damaged. Null means it isn't one of ours. */
export function fromBackup(v: unknown): Snapshot | null {
  if (!isObject(v) || v.app !== APP || Number(v.version) > VERSION || !Array.isArray(v.habits)) return null;
  const habits = v.habits.map(readHabit).filter((h): h is Habit => !!h);
  const rawLogs = isObject(v.logs) ? v.logs : {};
  const logs: Logs = {};
  for (const h of habits) {
    const raw = rawLogs[h.id];
    logs[h.id] = {};
    if (!isObject(raw)) continue;
    for (const item of Object.values(raw)) {
      const entry = readEntry(item);
      if (entry) logs[h.id][entry.date] = entry;
    }
  }
  return { habits, logs, settings: readSettings(v.settings) };
}
