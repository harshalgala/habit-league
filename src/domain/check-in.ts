import { addDays, daysBetween, eachDay } from './dates';
import { isDue, periodsOf } from './periods';
import type { DateKey, Habit, Logs } from './types';

const ASK_ABOUT_DAYS = 2;
const GAP_DAYS = 3;

export type Question = { habit: Habit; date: DateKey; week: boolean };

/** Recent misses nobody has explained yet, newest first. */
export function openQuestions(habits: Habit[], logs: Logs, today: DateKey): Question[] {
  const since = addDays(today, -ASK_ABOUT_DAYS);
  const out: Question[] = [];
  for (const habit of habits) {
    const log = logs[habit.id] ?? {};
    for (const p of periodsOf(habit, log, today)) {
      if (p.state !== 'missed' || p.end < since || p.end >= today) continue;
      const days = eachDay(p.start, p.end);
      if (days.some((d) => log[d]?.status === 'missed')) continue;
      // For a week that fell short, the answer goes on its last day without a check-in.
      const date = days.reverse().find((d) => !log[d]);
      if (date) out.push({ habit, date, week: p.kind === 'week' });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.habit.order - b.habit.order));
}

/** Days since the last check-in of any kind, when there were enough of them to look like time away. */
export function timeAway(habits: Habit[], logs: Logs, today: DateKey, seen: DateKey | null) {
  let last = '';
  for (const h of habits) for (const date of Object.keys(logs[h.id] ?? {})) if (date > last) last = date;
  if (!last || last >= today) return null;
  const from = addDays(last, 1);
  const to = addDays(today, -1);
  if (daysBetween(from, to) + 1 < GAP_DAYS || (seen && seen >= to)) return null;
  return habits.some((h) => eachDay(from, to).some((d) => isDue(h, d))) ? { from, to, days: daysBetween(from, to) + 1 } : null;
}
