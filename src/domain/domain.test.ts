import { describe, expect, it } from 'vitest';
import { fromBackup, toBackup } from './backup';
import { openQuestions, timeAway } from './check-in';
import { addDays, dayOf, eachDay, momentOf, relativeDayInText, weekday, weekStart } from './dates';
import { applyFix, diagnose, goalSize, snooze, suggestedToday, withReminder, withSchedule, withTimeOfDay } from './diagnosis';
import { weekScore } from './league-score';
import { dayProgress, periodsOf } from './periods';
import { MAX_REMINDERS, planReminders } from './reminders';
import { comebackOf, comebackPoints, consistencyOf, gapsOf, streakOf } from './stats';
import { DEFAULT_SETTINGS, type DateKey, type Entry, type Habit, type Log, type Reason, type Schedule, type Size } from './types';

const MON = '2026-03-02'; // a Monday
const DAILY: Schedule = { kind: 'days', days: [0, 1, 2, 3, 4, 5, 6] };

const habit = (over: Partial<Habit> = {}, schedule: Schedule = DAILY): Habit => ({
  id: 'h1',
  name: 'Push-ups',
  icon: 'fitness',
  sizes: { tiny: '1 push-up', normal: '20 push-ups', stretch: 'Full workout' },
  timeOfDay: 'evening',
  reminder: null,
  plans: [{ from: over.createdOn ?? MON, schedule }],
  createdOn: MON,
  archivedOn: null,
  order: 0,
  easyUntil: null,
  tunedOn: null,
  snoozedUntil: null,
  ...over,
});
const done = (date: DateKey, size: Size = 'normal', at = '19:00'): Entry => ({
  date, status: 'done', size, reason: null, loggedAt: momentOf(date, at).getTime(),
});
const missed = (date: DateKey, reason: Reason | null = null): Entry => ({ date, status: 'missed', size: null, reason, loggedAt: 1 });
const off = (date: DateKey): Entry => ({ date, status: 'off', size: null, reason: null, loggedAt: 1 });
const log = (...entries: Entry[]): Log => Object.fromEntries(entries.map((e) => [e.date, e]));
/** One letter per day from `from`: d done, t tiny, s stretch, o off, m missed on purpose, . nothing. */
const week = (marks: string, from = MON): Log =>
  log(...[...marks].flatMap((c, i) => {
    const d = addDays(from, i);
    if (c === '.') return [];
    return [c === 'o' ? off(d) : c === 'm' ? missed(d) : done(d, c === 't' ? 'tiny' : c === 's' ? 'stretch' : 'normal')];
  }));

describe('dates', () => {
  it('counts weeks from Monday', () => {
    expect(weekday(MON)).toBe(0);
    expect(weekStart('2026-03-08')).toBe(MON);
  });
  it('steps over daylight-saving changes and leap days', () => {
    expect(eachDay('2026-03-28', '2026-03-30')).toEqual(['2026-03-28', '2026-03-29', '2026-03-30']);
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('keeps late nights on the day before when the day starts later', () => {
    const oneAm = new Date(2026, 2, 3, 1, 0);
    expect(dayOf(oneAm)).toBe('2026-03-03');
    expect(dayOf(oneAm, 3)).toBe('2026-03-02');
    expect(momentOf('2026-03-02', '01:00', 3).getTime()).toBe(oneAm.getTime());
  });
});

it('names a day inside a sentence', () => {
  expect(relativeDayInText(MON, MON)).toBe('today');
  expect(relativeDayInText(MON, addDays(MON, 1))).toBe('yesterday');
  expect(relativeDayInText(MON, addDays(MON, 3))).toMatch(/^Monday/);
});

describe('time of day and reminder agree', () => {
  it('moves the time of day with the reminder', () => {
    const at = (time: string) => withReminder(habit({ timeOfDay: 'morning' }), time).timeOfDay;
    expect(['07:30', '13:00', '21:05', '00:30'].map(at)).toEqual(['morning', 'afternoon', 'evening', 'evening']);
    expect(withReminder(habit({ timeOfDay: 'anytime' }), '21:05').timeOfDay).toBe('anytime');
  });
  it('moves the reminder only when it no longer fits', () => {
    const h = habit({ timeOfDay: 'evening', reminder: '21:30' });
    expect(withTimeOfDay(h, 'morning').reminder).toBe('08:00');
    expect(withTimeOfDay(h, 'evening').reminder).toBe('21:30');
    expect(withTimeOfDay(h, 'anytime').reminder).toBe('21:30');
    expect(withTimeOfDay(habit(), 'morning').reminder).toBeNull();
  });
});

describe('streaks', () => {
  const streak = (h: Habit, l: Log, today: DateKey) => streakOf(periodsOf(h, l, today));
  it('does not break while today is still open', () => {
    expect(streak(habit(), week('ddd'), addDays(MON, 3)).current).toBe(3);
  });
  it('breaks on a miss and remembers the best', () => {
    expect(streak(habit(), week('ddd.dd'), addDays(MON, 5))).toEqual({ current: 2, best: 3 });
  });
  it('counts tiny days and passes over days off', () => {
    expect(streak(habit(), week('dtood'), addDays(MON, 4)).current).toBe(3);
  });
  it('ignores days that are not planned', () => {
    const h = habit({}, { kind: 'days', days: [0, 2, 4] });
    expect(streak(h, week('d.d.d'), addDays(MON, 6)).current).toBe(3);
  });
  it('counts weeks for weekly habits', () => {
    const h = habit({}, { kind: 'weekly', times: 3 });
    const l = { ...week('d.d.d..'), ...week('dd....d', addDays(MON, 7)), ...week('d', addDays(MON, 14)) };
    expect(streak(h, l, addDays(MON, 15)).current).toBe(2);
    expect(periodsOf(h, l, addDays(MON, 15)).at(-1)).toMatchObject({ state: 'open', done: 1, target: 3 });
  });
  it('asks for a fair share of a week that starts late', () => {
    const h = habit({ createdOn: addDays(MON, 5) }, { kind: 'weekly', times: 5 });
    expect(periodsOf(h, {}, addDays(MON, 6))[0]).toMatchObject({ target: 1 });
  });
  it('keeps the past when the schedule changes', () => {
    const h = withSchedule(habit(), { kind: 'days', days: [0] }, addDays(MON, 7));
    const periods = periodsOf(h, week('ddddddd'), addDays(MON, 13));
    expect(periods).toHaveLength(8);
    expect(streakOf(periods).best).toBe(7);
  });
  it('handles a switch from weekly back to days inside one week', () => {
    const h = withSchedule(habit({}, { kind: 'weekly', times: 7 }), DAILY, addDays(MON, 3));
    const periods = periodsOf(h, week('ddddddd'), addDays(MON, 6));
    expect(periods.map((p) => p.kind)).toEqual(['week', 'day', 'day', 'day', 'day']);
    expect(periods[0]).toMatchObject({ done: 3, target: 3, state: 'done' });
  });
  it('stops counting while paused', () => {
    const h = withSchedule(habit(), { kind: 'paused' }, addDays(MON, 2));
    expect(streak(h, week('dd'), addDays(MON, 30)).current).toBe(2);
  });
});

describe('comeback score', () => {
  const score = (marks: string, today = addDays(MON, marks.length)) =>
    comebackOf(gapsOf(periodsOf(habit(), week(marks), today), today));
  it('takes 20 off for each extra miss', () => {
    expect([1, 2, 3, 6, 9].map(comebackPoints)).toEqual([100, 80, 60, 0, 0]);
  });
  it('is empty with nothing to come back from', () => expect(score('dddd')).toBeNull());
  it('stays at 100 when every miss is followed by a return', () => expect(score('dd.dd.d')).toBe(100));
  it('averages the gaps', () => expect(score('d.d...d')).toBe(80));
  it('does not count a single miss before there was a chance to return', () => expect(score('ddd.')).toBeNull());
  it('counts a gap that is still going', () => expect(score('ddd...')).toBe(60));
  it('one bad day after 60 good ones costs nothing', () => expect(score(`${'d'.repeat(60)}.d`)).toBe(100));
  it('forgets gaps older than 90 days', () => expect(score(`...${'d'.repeat(100)}`)).toBeNull());
});

it('consistency ignores days off and today while open', () => {
  expect(consistencyOf(periodsOf(habit(), week('d.od'), addDays(MON, 4)), MON)).toBe(67);
  expect(consistencyOf(periodsOf(habit(), {}, MON), MON)).toBeNull();
});

describe('league score', () => {
  const score = (h: Habit[], logs: Log[]) => weekScore(h, Object.fromEntries(h.map((x, i) => [x.id, logs[i]])), MON);
  it('is the share of your own plan', () => {
    expect(score([habit()], [week('ddddddd')])).toEqual({ planned: 7, done: 7, score: 100 });
    const three = habit({}, { kind: 'days', days: [0, 1, 2] });
    expect(score([three], [week('ddd')]).score).toBe(100);
  });
  it('gives tiny half and lets stretch make up for a miss, up to 100', () => {
    expect(score([habit()], [week('ttttttt')]).score).toBe(50);
    expect(score([habit()], [week('ssssdd.')]).score).toBe(100);
    expect(score([habit()], [week('sssssss')]).score).toBe(100);
  });
  it('does not let days off raise the score', () => expect(score([habit()], [week('doooooo')]).score).toBe(14));
  it('counts weekly habits up to their target, best first', () => {
    const h = habit({}, { kind: 'weekly', times: 2 });
    expect(score([h], [week('tddd...')])).toEqual({ planned: 2, done: 2, score: 100 });
  });
  it('ignores days before a habit started', () => {
    expect(score([habit({ createdOn: addDays(MON, 5) })], [{}]).planned).toBe(2);
  });
});

describe('miss diagnosis', () => {
  const today = addDays(MON, 21);
  const missOn = (reason: Reason, ...offsets: number[]) => log(...offsets.map((o) => missed(addDays(MON, o), reason)));
  it('waits for three misses with the same reason', () => {
    expect(diagnose(habit(), missOn('tired', 14, 15), today)).toBeNull();
    const mixed = { ...missOn('tired', 14), ...missOn('forgot', 15), ...missOn('no_time', 16) };
    expect(diagnose(habit(), mixed, today)).toBeNull();
  });
  it('spots weekday tiredness and suggests the morning', () => {
    const s = diagnose(habit(), missOn('tired', 14, 15, 17), today)!;
    expect(s.finding).toBe("You miss this mostly on weekdays, when you're tired.");
    expect(s.fix).toEqual({ type: 'move', timeOfDay: 'morning', time: '08:00' });
    expect(applyFix(habit(), s.fix, today)).toMatchObject({ timeOfDay: 'morning', reminder: '08:00', tunedOn: today });
  });
  it('goes tiny for a week when it is already in the morning', () => {
    const h = habit({ timeOfDay: 'morning' });
    const s = diagnose(h, missOn('tired', 14, 15, 17), today)!;
    expect(s.fix).toEqual({ type: 'easy', until: addDays(today, 6) });
    const easy = applyFix(h, s.fix, today);
    expect([goalSize(easy, today), goalSize(easy, addDays(today, 7)), goalSize(easy, addDays(today, -1))]).toEqual(['tiny', 'normal', 'normal']);
  });
  it('drops a day that never works', () => {
    const s = diagnose(habit(), missOn('no_time', 1, 8, 15), today)!;
    expect(s.finding).toContain('mostly on Tuesdays');
    expect(s.fix).toEqual({ type: 'schedule', schedule: { kind: 'days', days: [0, 2, 3, 4, 5, 6] } });
  });
  it('adds a reminder at the usual time when it is forgotten', () => {
    const l = { ...missOn('forgot', 14, 18, 20), ...log(...[7, 8, 9].map((o) => done(addDays(MON, o), 'normal', '19:42'))) };
    expect(diagnose(habit(), l, today)!.fix).toEqual({ type: 'remind', time: '19:40' });
  });
  it('eases off when the will is not there', () => {
    expect(diagnose(habit(), missOn('not_feeling_it', 14, 18, 20), today)!.fix).toEqual({
      type: 'schedule', schedule: { kind: 'weekly', times: 5 },
    });
  });
  it('offers one suggestion a day', () => {
    const fresh = habit({ id: 'h2' });
    expect(suggestedToday([habit(), fresh], today)).toBe(false);
    expect(suggestedToday([snooze(habit(), today), fresh], today)).toBe(true);
    expect(suggestedToday([habit({ tunedOn: today }), fresh], today)).toBe(true);
    expect(suggestedToday([snooze(habit(), today), habit({ tunedOn: today })], addDays(today, 1))).toBe(false);
  });
  it('goes quiet after a change, a snooze or a pause', () => {
    const l = missOn('tired', 14, 15, 17);
    expect(diagnose(habit({ tunedOn: today }), l, today)).toBeNull();
    expect(diagnose(snooze(habit(), today), l, addDays(today, 5))).toBeNull();
    expect(diagnose(withSchedule(habit(), { kind: 'paused' }, today), l, today)).toBeNull();
  });
});

describe('check-in questions', () => {
  it('asks about the last two days, newest first, and only once', () => {
    const today = addDays(MON, 5);
    expect(openQuestions([habit()], { h1: week('dd') }, today).map((q) => q.date)).toEqual([addDays(MON, 4), addDays(MON, 3)]);
    expect(openQuestions([habit()], { h1: { ...week('dd..'), ...week('mm', addDays(MON, 3)) } }, today)).toEqual([]);
  });
  it('asks about a week that fell short', () => {
    const h = habit({}, { kind: 'weekly', times: 3 });
    expect(openQuestions([h], { h1: week('d.....d') }, addDays(MON, 7))).toMatchObject([{ week: true, date: addDays(MON, 5) }]);
  });
  it('notices time away', () => {
    const logs = { h1: week('dd') };
    expect(timeAway([habit()], logs, addDays(MON, 4), null)).toBeNull();
    expect(timeAway([habit()], logs, addDays(MON, 6), null)).toEqual({ from: addDays(MON, 2), to: addDays(MON, 5), days: 4 });
    expect(timeAway([habit()], logs, addDays(MON, 6), addDays(MON, 5))).toBeNull();
  });
});

it('day progress counts weekly habits only once logged', () => {
  const weekly = habit({ id: 'w' }, { kind: 'weekly', times: 2 });
  expect(dayProgress([habit(), weekly], { h1: week('d') }, MON)).toEqual({ done: 1, total: 1 });
  expect(dayProgress([habit(), weekly], { w: week('d') }, MON)).toEqual({ done: 1, total: 2 });
});

describe('reminders', () => {
  const now = new Date(2026, 2, 2, 9, 0);
  const plan = (habits: Habit[], logs = {}, settings = {}) => planReminders(habits, logs, { ...DEFAULT_SETTINGS, ...settings }, now);
  it('skips times already past and habits already logged', () => {
    expect(plan([habit({ reminder: '08:00' })])[0].date).toBe(addDays(MON, 1));
    expect(plan([habit({ reminder: '19:00' })])[0].date).toBe(MON);
    expect(plan([habit({ reminder: '19:00' })], { h1: week('d') })[0].date).toBe(addDays(MON, 1));
  });
  it('merges habits that share a time', () => {
    const [first] = plan([habit({ reminder: '19:00' }), habit({ id: 'h2', name: 'Read', reminder: '19:00' })]);
    expect(first).toMatchObject({ habitId: null, title: '2 habits to do', body: 'Push-ups, Read' });
  });
  it('offers the tiny version after a miss', () => {
    const h = habit({ createdOn: addDays(MON, -1), reminder: '19:00' });
    expect(plan([h])[0].body).toContain('1 push-up');
    expect(plan([h])[1].body).toBe('20 push-ups');
  });
  it('stays under the iOS limit and in order', () => {
    const many = Array.from({ length: 12 }, (_, i) => habit({ id: `h${i}`, reminder: `${10 + i}:00` }));
    const all = plan(many);
    expect(all).toHaveLength(MAX_REMINDERS);
    expect(all.every((r, i) => !i || r.at >= all[i - 1].at)).toBe(true);
  });
  it('reminds about weekly habits only when they fall behind', () => {
    const h = habit({ reminder: '19:00' }, { kind: 'weekly', times: 2 });
    const thisWeek = plan([h], { h1: week('d') }).filter((r) => r.date < addDays(MON, 7));
    expect(thisWeek.map((r) => r.date)).toEqual([3, 4, 5, 6].map((n) => addDays(MON, n)));
  });
  it('sends the evening check-in only when something is left', () => {
    expect(plan([habit()], {}, { eveningCheckIn: '20:30' })[0].title).toBe('1 habit left today');
    expect(plan([habit()], { h1: week('d') }, { eveningCheckIn: '20:30' })[0].date).toBe(addDays(MON, 1));
  });
});

describe('backup', () => {
  const snapshot = { habits: [habit()], logs: { h1: week('dtsom') }, settings: { ...DEFAULT_SETTINGS, dayStartHour: 3 } };
  it('comes back unchanged', () => {
    expect(fromBackup(JSON.parse(JSON.stringify(toBackup(snapshot, new Date()))))).toEqual(snapshot);
  });
  it('refuses other files and drops damaged rows', () => {
    expect(fromBackup({ hello: 1 })).toBeNull();
    expect(fromBackup(null)).toBeNull();
    const broken = JSON.parse(JSON.stringify(toBackup(snapshot, new Date())));
    broken.habits.push({ id: 'x', name: '' });
    broken.logs.h1.bad = { date: '2026-02-31', status: 'done' };
    expect(fromBackup(broken)).toEqual(snapshot);
  });
});
