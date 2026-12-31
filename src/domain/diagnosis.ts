import { addDays, daysBetween, formatTime, minutesOf, timeOf, weekday, WEEKDAYS } from './dates';
import { currentSchedule } from './periods';
import type { DateKey, Habit, Log, Reason, Schedule, TimeOfDay } from './types';

export const MISSES_NEEDED = 3;
const LOOK_BACK_DAYS = 28;
const EASY_DAYS = 7;
const SNOOZE_DAYS = 14;

export const DEFAULT_TIMES: Record<TimeOfDay, string> = {
  morning: '08:00',
  afternoon: '13:00',
  evening: '19:00',
  anytime: '18:00',
};

/** The small hours belong to the evening before. */
const partOfDay = (time: string): TimeOfDay => (time < '04:00' ? 'evening' : time < '12:00' ? 'morning' : time < '17:00' ? 'afternoon' : 'evening');

type Timing = Pick<Habit, 'timeOfDay' | 'reminder'>;
// A habit never says "Morning, reminder at 9 PM": changing one moves the other. "Any time" goes with every reminder.
export const withReminder = <H extends Timing>(habit: H, reminder: string): H => ({
  ...habit,
  reminder,
  timeOfDay: habit.timeOfDay === 'anytime' ? 'anytime' : partOfDay(reminder),
});
export const withTimeOfDay = <H extends Timing>(habit: H, timeOfDay: TimeOfDay): H => ({
  ...habit,
  timeOfDay,
  reminder: habit.reminder && timeOfDay !== 'anytime' && partOfDay(habit.reminder) !== timeOfDay ? DEFAULT_TIMES[timeOfDay] : habit.reminder,
});

export type Fix =
  | { type: 'remind'; time: string }
  | { type: 'move'; timeOfDay: TimeOfDay; time: string }
  | { type: 'easy'; until: DateKey }
  | { type: 'schedule'; schedule: Schedule };

export type Suggestion = {
  habitId: string;
  reason: Reason;
  /** What the app noticed. */
  finding: string;
  /** What it proposes. */
  proposal: string;
  /** The button that applies it. */
  label: string;
  fix: Fix;
};

const BECAUSE: Record<Reason, string> = {
  forgot: 'because you forgot',
  tired: "when you're tired",
  no_time: "when there's no time",
  not_feeling_it: "when you don't feel like it",
};

/** Where the misses cluster, when that says more than the schedule itself does. */
function clusterOf(dates: DateKey[], schedule: Schedule): { text: string; day: number | null } | null {
  if (schedule.kind !== 'days') return null;
  const days = dates.map(weekday);
  const most = (test: (d: number) => boolean) => days.filter(test).length / days.length >= 0.75;
  if (schedule.days.length > 1)
    for (const day of schedule.days)
      if (most((d) => d === day)) return { text: `mostly on ${WEEKDAYS[day]}s`, day };
  const weekend = (d: number) => d > 4;
  if (!schedule.days.some(weekend) || schedule.days.every(weekend)) return null;
  if (most(weekend)) return { text: 'mostly at weekends', day: null };
  // Five days in seven are weekdays, so it takes every miss landing there to mean something.
  if (days.every((d) => !weekend(d))) return { text: 'mostly on weekdays', day: null };
  return null;
}

/** The usual time of day it gets done, from check-ins logged on the day itself. */
function usualTime(log: Log): string | null {
  const minutes = Object.values(log)
    .filter((e) => e.status === 'done')
    .sort((a, b) => b.loggedAt - a.loggedAt)
    .slice(0, 10)
    .map((e) => ({ at: new Date(e.loggedAt), date: e.date }))
    .filter(({ at, date }) => at.getDate() === Number(date.slice(8)))
    .map(({ at }) => at.getHours() * 60 + at.getMinutes())
    .sort((a, b) => a - b);
  if (minutes.length < 3) return null;
  return timeOf(Math.round(minutes[Math.floor(minutes.length / 2)] / 5) * 5);
}

const easier = (habit: Habit, today: DateKey): Pick<Suggestion, 'proposal' | 'label' | 'fix'> => ({
  proposal: `Make the tiny version (${habit.sizes.tiny}) your goal for a week?`,
  label: 'Go tiny for a week',
  fix: { type: 'easy', until: addDays(today, EASY_DAYS - 1) },
});

function fixFor(habit: Habit, log: Log, reason: Reason, day: number | null, today: DateKey) {
  const schedule = currentSchedule(habit);

  if (reason === 'forgot') {
    if (!habit.reminder) {
      const time = usualTime(log) ?? DEFAULT_TIMES[habit.timeOfDay];
      return {
        proposal: `Add a reminder at ${formatTime(time)}?`,
        label: 'Add the reminder',
        fix: { type: 'remind', time } as Fix,
      };
    }
    const usual = usualTime(log);
    const apart = usual ? Math.abs(minutesOf(usual) - minutesOf(habit.reminder)) : 0;
    if (usual && apart >= 45)
      return {
        proposal: `You usually do it around ${formatTime(usual)}. Move the reminder there?`,
        label: 'Move the reminder',
        fix: { type: 'remind', time: usual } as Fix,
      };
    const later = timeOf(Math.min(minutesOf(habit.reminder) + 60, 22 * 60));
    if (later === habit.reminder) return easier(habit, today);
    return {
      proposal: `The ${formatTime(habit.reminder)} reminder isn't landing. Try ${formatTime(later)}?`,
      label: 'Move the reminder',
      fix: { type: 'remind', time: later } as Fix,
    };
  }

  if (reason === 'tired' && habit.timeOfDay !== 'morning')
    return {
      proposal: 'Move it to the morning, before the day wears you out?',
      label: 'Move to the morning',
      fix: { type: 'move', timeOfDay: 'morning', time: DEFAULT_TIMES.morning } as Fix,
    };

  if (reason === 'no_time' && day !== null && schedule.kind === 'days')
    return {
      proposal: `Take ${WEEKDAYS[day]} out of the plan?`,
      label: `Drop ${WEEKDAYS[day]}s`,
      fix: { type: 'schedule', schedule: { kind: 'days', days: schedule.days.filter((d) => d !== day) } } as Fix,
    };

  if (reason === 'not_feeling_it') {
    const perWeek = schedule.kind === 'days' ? schedule.days.length : schedule.kind === 'weekly' ? schedule.times : 0;
    const fewer = Math.ceil(perWeek * 0.6);
    if (fewer && fewer < perWeek)
      return {
        proposal: `Ease off to ${fewer === 1 ? 'once' : `${fewer} times`} a week, on any days you like?`,
        label: fewer === 1 ? 'Once a week' : `${fewer} times a week`,
        fix: { type: 'schedule', schedule: { kind: 'weekly', times: fewer } } as Fix,
      };
  }

  return easier(habit, today);
}

/** One concrete change for a habit that keeps being missed for the same reason, or null. */
export function diagnose(habit: Habit, log: Log = {}, today: DateKey): Suggestion | null {
  if (habit.archivedOn || currentSchedule(habit).kind === 'paused') return null;
  if (habit.snoozedUntil && today < habit.snoozedUntil) return null;
  if (habit.easyUntil && today <= habit.easyUntil) return null;

  const oldest = addDays(today, -LOOK_BACK_DAYS);
  const since = habit.tunedOn && habit.tunedOn > oldest ? habit.tunedOn : oldest;
  const misses = Object.values(log).filter((e) => e.status === 'missed' && e.reason && e.date >= since);

  const byReason = new Map<Reason, DateKey[]>();
  for (const m of misses) byReason.set(m.reason!, [...(byReason.get(m.reason!) ?? []), m.date]);
  const [top] = [...byReason].sort((a, b) => b[1].length - a[1].length);
  if (!top || top[1].length < MISSES_NEEDED || top[1].length < misses.length / 2) return null;

  const [reason, dates] = top;
  const cluster = clusterOf(dates, currentSchedule(habit));
  const finding = cluster
    ? `You miss this ${cluster.text}, ${BECAUSE[reason]}.`
    : `You've missed this ${dates.length} times lately ${BECAUSE[reason]}.`;
  return { habitId: habit.id, reason, finding, ...fixFor(habit, log, reason, cluster?.day ?? null, today) };
}

/** Sets the schedule from a day onwards and leaves earlier days as they were. */
export const withSchedule = (habit: Habit, schedule: Schedule, from: DateKey): Habit => ({
  ...habit,
  plans: [...habit.plans.filter((p) => p.from < from), { from, schedule }],
});

export function applyFix(habit: Habit, fix: Fix, today: DateKey): Habit {
  const tuned = { ...habit, tunedOn: today };
  switch (fix.type) {
    case 'remind':
      return withReminder(tuned, fix.time);
    case 'move':
      return { ...tuned, timeOfDay: fix.timeOfDay, reminder: fix.time };
    case 'easy':
      return { ...tuned, easyUntil: fix.until };
    case 'schedule':
      return withSchedule(tuned, fix.schedule, today);
  }
}

export const snooze = (habit: Habit, today: DateKey): Habit => ({
  ...habit,
  snoozedUntil: addDays(today, SNOOZE_DAYS),
});

/** Whether a suggestion was already accepted or put off today. One a day is enough. */
export const suggestedToday = (habits: Habit[], today: DateKey) =>
  habits.some((h) => h.tunedOn === today || h.snoozedUntil === addDays(today, SNOOZE_DAYS));

/** The version one tap logs: tiny during an easy week, normal otherwise. */
export const goalSize = (habit: Habit, date: DateKey) =>
  habit.easyUntil && date <= habit.easyUntil && daysBetween(date, habit.easyUntil) < EASY_DAYS ? 'tiny' : 'normal';
