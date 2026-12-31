import { addDays } from './dates';
import type { Period } from './periods';
import type { DateKey, Log, Reason, Size } from './types';

/** Kept periods in a row. Days off and the period still open neither add to it nor break it. */
export function streakOf(periods: Period[]) {
  let current = 0;
  let best = 0;
  for (const p of periods) {
    if (p.state === 'done') best = Math.max(best, ++current);
    else if (p.state === 'missed') current = 0;
  }
  return { current, best };
}

export const COMEBACK_STEP = 20;
export const COMEBACK_WINDOW_DAYS = 90;

/** Back at the next chance is 100. Every further miss in a row takes 20 off. */
export const comebackPoints = (missesInARow: number) => Math.max(0, 100 - COMEBACK_STEP * (missesInARow - 1));

export type Gap = { misses: number; end: DateKey; returned: boolean };

/** Runs of misses. A single miss with no chance to return yet isn't one. */
export function gapsOf(periods: Period[], today: DateKey): Gap[] {
  const gaps: Gap[] = [];
  let misses = 0;
  let end = '';
  for (const p of periods) {
    if (p.state === 'missed') {
      misses++;
      end = p.end;
    } else if (p.state === 'done' && misses) {
      gaps.push({ misses, end, returned: true });
      misses = 0;
    }
  }
  if (misses > 1) gaps.push({ misses, end, returned: false });
  const since = addDays(today, -COMEBACK_WINDOW_DAYS);
  return gaps.filter((g) => g.end >= since);
}

/** 0 to 100, or null when there has been nothing to come back from. */
export function comebackOf(gaps: Gap[]) {
  if (!gaps.length) return null;
  return Math.round(gaps.reduce((sum, g) => sum + comebackPoints(g.misses), 0) / gaps.length);
}

/** Share of periods kept since a day, 0 to 100, or null when none have finished. */
export function consistencyOf(periods: Period[], since: DateKey) {
  const finished = periods.filter((p) => p.end >= since && (p.state === 'done' || p.state === 'missed'));
  if (!finished.length) return null;
  return Math.round((100 * finished.filter((p) => p.state === 'done').length) / finished.length);
}

export function countReasons(logs: (Log | undefined)[], since: DateKey) {
  const counts: Record<Reason, number> = { forgot: 0, tired: 0, no_time: 0, not_feeling_it: 0 };
  for (const log of logs)
    for (const e of Object.values(log ?? {}))
      if (e.status === 'missed' && e.reason && e.date >= since) counts[e.reason]++;
  return counts;
}

export function countSizes(log: Log | undefined, since: DateKey) {
  const counts: Record<Size, number> = { tiny: 0, normal: 0, stretch: 0 };
  for (const e of Object.values(log ?? {})) if (e.status === 'done' && e.date >= since) counts[e.size ?? 'normal']++;
  return counts;
}
