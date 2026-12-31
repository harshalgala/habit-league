import { addDays, weekday, weekStart } from './dates';
import type { DateKey, Habit, Log, Logs, Schedule } from './types';

/**
 * One chance to keep a habit: a planned day, or a whole week for "3 times a week" habits.
 * Streaks, the comeback score and consistency are all worked out from these.
 */
export type Period = {
  kind: 'day' | 'week';
  start: DateKey;
  end: DateKey;
  state: 'done' | 'missed' | 'off' | 'open';
  done: number;
  target: number;
};

type Planned = Exclude<Schedule, { kind: 'paused' }>;

/** The schedule in force on a day, or null when the habit is paused, archived or not started. */
export function planOn(habit: Habit, date: DateKey): Planned | null {
  if (date < habit.createdOn || (habit.archivedOn && date >= habit.archivedOn)) return null;
  let current: Schedule | null = null;
  for (const plan of habit.plans) {
    if (plan.from > date) break;
    current = plan.schedule;
  }
  return current && current.kind !== 'paused' ? current : null;
}

/** Whether the habit can be logged on a day as part of its plan. Weekly habits can be done on any day. */
export function isDue(habit: Habit, date: DateKey) {
  const plan = planOn(habit, date);
  return !!plan && (plan.kind === 'weekly' || plan.days.includes(weekday(date)));
}

export const currentSchedule = (habit: Habit): Schedule =>
  habit.plans[habit.plans.length - 1]?.schedule ?? { kind: 'paused' };

/** The stretch of a week that a weekly plan covers, starting at `from`. */
function weekFrom(habit: Habit, from: DateKey, log: Log, today: DateKey): Period {
  const lastDay = addDays(weekStart(from), 6);
  const days: DateKey[] = [];
  let times = 1;
  for (let d = from; d <= lastDay; d = addDays(d, 1)) {
    const plan = planOn(habit, d);
    if (plan?.kind !== 'weekly') break;
    days.push(d);
    times = plan.times;
  }
  const end = days[days.length - 1];
  const done = days.filter((d) => log[d]?.status === 'done').length;
  const available = days.length - days.filter((d) => log[d]?.status === 'off').length;
  // A week the habit only covers in part asks for a fair share of the target.
  const share = days.length === 7 ? times : Math.max(1, Math.round((times * days.length) / 7));
  const target = Math.min(share, available);
  const state = available === 0 ? 'off' : done >= target ? 'done' : end >= today ? 'open' : 'missed';
  return { kind: 'week', start: from, end, state, done, target };
}

/** Every period from the day the habit started up to today, oldest first. */
export function periodsOf(habit: Habit, log: Log = {}, today: DateKey): Period[] {
  const out: Period[] = [];
  let d = habit.createdOn;
  while (d <= today) {
    const plan = planOn(habit, d);
    if (plan?.kind === 'weekly') {
      const week = weekFrom(habit, d, log, today);
      out.push(week);
      d = week.end;
    } else if (plan?.days.includes(weekday(d))) {
      const status = log[d]?.status;
      const state = status ?? (d < today ? 'missed' : 'open');
      out.push({ kind: 'day', start: d, end: d, state, done: state === 'done' ? 1 : 0, target: 1 });
    }
    d = addDays(d, 1);
  }
  return out;
}

export const activeHabits = (habits: Habit[]) =>
  habits.filter((h) => !h.archivedOn).sort((a, b) => a.order - b.order);

/** Day by day habits due on a date, with how many are done. Weekly habits count once logged. */
export function dayProgress(habits: Habit[], logs: Logs, date: DateKey) {
  let done = 0;
  let total = 0;
  for (const h of habits) {
    const plan = planOn(h, date);
    if (!plan) continue;
    const status = logs[h.id]?.[date]?.status;
    if (status === 'off') continue;
    if (plan.kind === 'weekly' ? status === 'done' : plan.days.includes(weekday(date))) total++;
    else continue;
    if (status === 'done') done++;
  }
  return { done, total };
}
