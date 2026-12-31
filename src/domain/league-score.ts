import { addDays, eachDay, weekday } from './dates';
import { planOn } from './periods';
import type { DateKey, Habit, Logs, Size } from './types';

/** What each size is worth against one planned check-in. */
export const CREDIT: Record<Size, number> = { tiny: 0.5, normal: 1, stretch: 1.25 };

/** Fewer planned check-ins than this and the week isn't ranked, so one easy habit can't top the board. */
export const MIN_PLANNED = 3;

export type WeekScore = { planned: number; done: number; score: number };

/**
 * How much of their own plan someone completed in a week, 0 to 100.
 * Days off still count as planned: they protect a streak, but they don't raise a score.
 */
export function weekScore(habits: Habit[], logs: Logs, monday: DateKey): WeekScore {
  const days = eachDay(monday, addDays(monday, 6));
  let planned = 0;
  let done = 0;
  let credit = 0;
  for (const habit of habits) {
    const log = logs[habit.id] ?? {};
    const weekly: number[] = [];
    let weeklyDays = 0;
    let times = 0;
    for (const d of days) {
      const plan = planOn(habit, d);
      if (!plan) continue;
      const entry = log[d];
      const worth = entry?.status === 'done' ? CREDIT[entry.size ?? 'normal'] : 0;
      if (plan.kind === 'weekly') {
        weeklyDays++;
        times = plan.times;
        if (worth) weekly.push(worth);
      } else if (plan.days.includes(weekday(d))) {
        planned++;
        credit += worth;
        if (worth) done++;
      }
    }
    if (weeklyDays) {
      const target = weeklyDays === 7 ? times : Math.max(1, Math.round((times * weeklyDays) / 7));
      const counted = weekly.sort((a, b) => b - a).slice(0, target);
      planned += target;
      done += counted.length;
      credit += counted.reduce((a, b) => a + b, 0);
    }
  }
  return { planned, done, score: planned ? Math.min(100, Math.round((100 * credit) / planned)) : 0 };
}
