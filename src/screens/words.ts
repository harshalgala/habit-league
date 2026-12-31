import { planOn, type Period } from '@/domain/periods';
import { WEEKDAYS } from '@/domain/dates';
import type { DateKey, Entry, Habit, Reason, Schedule, Size, TimeOfDay } from '@/domain/types';
import type { MarkState } from '@/components/mark';

export const SIZE_NAMES: Record<Size, string> = { tiny: 'Tiny', normal: 'Normal', stretch: 'Stretch' };
export const REASON_NAMES: Record<Reason, string> = {
  forgot: 'Forgot',
  tired: 'Tired',
  no_time: 'No time',
  not_feeling_it: "Didn't want to",
};
export const TIME_NAMES: Record<TimeOfDay, string> = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', anytime: 'Any time' };

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const streakText = (n: number, habit: Habit, date: DateKey) =>
  `${n} ${planOn(habit, date)?.kind === 'weekly' ? 'week' : 'day'} streak`;

export const markOf = (entry: Entry | undefined): MarkState =>
  !entry ? 'open' : entry.status === 'done' ? (entry.size ?? 'normal') : entry.status;

export function scheduleText(s: Schedule) {
  if (s.kind === 'paused') return 'Paused';
  if (s.kind === 'weekly') return s.times === 7 ? 'Every day' : s.times === 1 ? 'Once a week' : `${s.times} times a week`;
  const days = s.days.join('');
  if (days === '0123456') return 'Every day';
  if (days === '01234') return 'Weekdays';
  if (days === '56') return 'Weekends';
  return s.days.map((d) => WEEKDAYS[d].slice(0, 3)).join(', ');
}

/** What an entry amounts to, in words. Also what a screen reader says for it. */
export function entryText(habit: Habit, entry: Entry | undefined) {
  if (!entry) return null;
  if (entry.status === 'off') return 'Day off';
  if (entry.status === 'missed') return entry.reason ? `Not done: ${REASON_NAMES[entry.reason].toLowerCase()}` : 'Not done';
  const size = entry.size ?? 'normal';
  return size === 'normal' ? `Done: ${habit.sizes.normal}` : `${SIZE_NAMES[size]}: ${habit.sizes[size]}`;
}

export const weekText = (p: Period | undefined) => (p?.kind === 'week' ? `${p.done} of ${p.target} this week` : null);
