import { addDays, dayOf, momentOf, weekday } from './dates';
import { goalSize } from './diagnosis';
import { dayProgress, isDue, periodsOf, planOn } from './periods';
import type { DateKey, Habit, Logs, Settings } from './types';

export type Reminder = {
  id: string;
  at: Date;
  title: string;
  body: string;
  date: DateKey;
  /** Set when the reminder is about one habit, which lets it be logged from the notification. */
  habitId: string | null;
};

const HORIZON_DAYS = 14;
/** iOS keeps at most 64 scheduled notifications per app. */
export const MAX_REMINDERS = 60;

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** For a weekly habit, only remind on days when the count is behind an even pace. */
function weeklyNeed(habit: Habit, logs: Logs, date: DateKey, today: DateKey) {
  const log = logs[habit.id] ?? {};
  const week = periodsOf(habit, log, date).at(-1);
  if (!week || week.kind !== 'week' || week.done >= week.target) return 0;
  const pace = Math.ceil((week.target * (weekday(date) + 1)) / 7);
  // Later weeks start from zero, so the count so far only applies to this one.
  return date >= today && week.done < pace ? week.target - week.done : 0;
}

/** Everything worth a notification over the next two weeks, soonest first. Anything already logged is left out. */
export function planReminders(habits: Habit[], logs: Logs, settings: Settings, now: Date): Reminder[] {
  const { dayStartHour, eveningCheckIn } = settings;
  const today = dayOf(now, dayStartHour);
  const out: Reminder[] = [];

  for (let i = 0; i < HORIZON_DAYS; i++) {
    const date = addDays(today, i);
    const due = habits.filter((h) => !h.archivedOn && isDue(h, date) && !logs[h.id]?.[date]);

    const byTime = new Map<string, { habit: Habit; left: number }[]>();
    for (const habit of due) {
      if (!habit.reminder) continue;
      const weekly = planOn(habit, date)?.kind === 'weekly';
      const left = weekly ? weeklyNeed(habit, logs, date, today) : 0;
      if (weekly && !left) continue;
      byTime.set(habit.reminder, [...(byTime.get(habit.reminder) ?? []), { habit, left }]);
    }

    for (const [time, group] of byTime) {
      const at = momentOf(date, time, dayStartHour);
      if (at <= now) continue;
      if (group.length > 1) {
        out.push({
          id: `habits-${date}-${time}`,
          at,
          date,
          habitId: null,
          title: `${group.length} habits to do`,
          body: group.map((g) => g.habit.name).join(', '),
        });
        continue;
      }
      const [{ habit, left }] = group;
      const missedLast = i === 0 && periodsOf(habit, logs[habit.id], today).filter((p) => p.end < today).at(-1)?.state === 'missed';
      out.push({
        id: `habit-${habit.id}-${date}`,
        at,
        date,
        habitId: habit.id,
        title: habit.name,
        body: missedLast
          ? `Back today? Even the tiny version counts: ${habit.sizes.tiny}`
          : left
            ? `${habit.sizes[goalSize(habit, date)]}. ${left} to go this week`
            : habit.sizes[goalSize(habit, date)],
      });
    }

    if (eveningCheckIn) {
      const at = momentOf(date, eveningCheckIn, dayStartHour);
      const { done, total } = dayProgress(habits, logs, date);
      const left = due.filter((h) => planOn(h, date)?.kind === 'days').length;
      if (at > now && total && left)
        out.push({
          id: `evening-${date}`,
          at,
          date,
          habitId: null,
          title: i === 0 ? `${plural(left, 'habit')} left today` : 'How did today go?',
          body: i === 0 && done ? `${done} done already. A tiny version still counts.` : 'A tiny version still counts.',
        });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_REMINDERS);
}
