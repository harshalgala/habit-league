import { describe, expect, it } from 'vitest';
import { applyChanges, diff, fromDoc, merge, packEntry, toDoc, unpackEntry, type Change, type Doc } from './sync';
import { DEFAULT_SETTINGS, REASONS, SIZES, type Entry, type Habit } from './types';

const habit = (id: string, over: Partial<Habit> = {}): Habit => ({
  id, name: `Habit ${id}`, icon: 'star', sizes: { tiny: 'a', normal: 'b', stretch: 'c' }, timeOfDay: 'anytime', reminder: null,
  plans: [{ from: '2026-01-01', schedule: { kind: 'weekly', times: 3 } }], createdOn: '2026-01-01', archivedOn: null, order: 1,
  easyUntil: null, tunedOn: null, snoozedUntil: null, ...over,
});
const done = (date: string, loggedAt = 1): Entry => ({ date, status: 'done', size: 'normal', reason: null, loggedAt });
const doc = (habits: Habit[], logs: Record<string, Entry[]> = {}, settings = DEFAULT_SETTINGS) =>
  toDoc({ habits, settings, logs: Object.fromEntries(habits.map((h) => [h.id, Object.fromEntries((logs[h.id] ?? []).map((e) => [e.date, e]))])) });

it('packs every kind of entry without losing anything', () => {
  const now = Date.now();
  const all: Entry[] = [
    ...SIZES.map((size) => ({ ...done('2026-03-01', now), size })),
    ...[...REASONS, null].map((reason): Entry => ({ date: '2026-03-01', status: 'missed', size: null, reason, loggedAt: now })),
    { date: '2026-03-01', status: 'off', size: null, reason: null, loggedAt: 0 },
  ];
  expect(all.map((e) => unpackEntry(e.date, packEntry(e)))).toEqual(all);
  expect(packEntry(done('2026-03-01', now)).length).toBeLessThan(12);
});

it('goes to text and back unchanged', () => {
  const settings = { ...DEFAULT_SETTINGS, dayStartHour: 3, gapSeen: '2026-02-02' };
  const habits = [habit('a', { order: 1 }), habit('b', { order: 2, reminder: '08:00' })];
  const back = fromDoc(doc(habits, { a: [done('2026-01-05', 7)] }, settings));
  expect(back).toEqual({ habits, logs: { a: { '2026-01-05': done('2026-01-05', 7) }, b: {} }, shared: { dayStartHour: 3, gapSeen: '2026-02-02' } });
});

it('ignores the order a habit\'s fields were set in', () => {
  const h = habit('a');
  expect(diff(doc([h]), doc([Object.fromEntries(Object.entries(h).reverse()) as Habit]))).toEqual([]);
});

describe('merge', () => {
  const base = doc([habit('a'), habit('b')], { a: [done('2026-01-02')] });

  it('keeps check-ins from both sides', () => {
    const local = doc([habit('a'), habit('b')], { a: [done('2026-01-02'), done('2026-01-03')] });
    const remote = doc([habit('a'), habit('b')], { a: [done('2026-01-02')], b: [done('2026-01-03')] });
    const { logs } = fromDoc(merge(base, local, remote));
    expect([Object.keys(logs.a), Object.keys(logs.b)]).toEqual([['2026-01-02', '2026-01-03'], ['2026-01-03']]);
  });
  it('takes the later of two answers for the same day', () => {
    const early = doc([habit('a'), habit('b')], { a: [{ ...done('2026-01-02', 5), size: 'tiny' }] });
    const late = doc([habit('a'), habit('b')], { a: [{ ...done('2026-01-02', 9), size: 'stretch' }] });
    for (const m of [merge(base, early, late), merge(base, late, early)]) expect(fromDoc(m).logs.a['2026-01-02'].size).toBe('stretch');
  });
  it('clears a day that one side cleared, unless the other logged it again', () => {
    const cleared = doc([habit('a'), habit('b')]);
    expect(fromDoc(merge(base, cleared, base)).logs.a).toEqual({});
    const again = doc([habit('a'), habit('b')], { a: [done('2026-01-02', 9)] });
    expect(fromDoc(merge(base, cleared, again)).logs.a['2026-01-02'].loggedAt).toBe(9);
  });
  it('combines edits to different parts of one habit', () => {
    const local = doc([habit('a', { name: 'Run' }), habit('b')], { a: [done('2026-01-02')] });
    const remote = doc([habit('a', { reminder: '07:00' }), habit('b')], { a: [done('2026-01-02')] });
    expect(fromDoc(merge(base, local, remote)).habits[0]).toMatchObject({ name: 'Run', reminder: '07:00' });
  });
  it('deletes a habit everywhere, even when the other side was still using it', () => {
    const without = doc([habit('b')]);
    const used = doc([habit('a', { name: 'Run' }), habit('b')], { a: [done('2026-01-02'), done('2026-01-03')] });
    for (const m of [merge(base, without, used), merge(base, used, without)]) expect(fromDoc(m).habits.map((h) => h.id)).toEqual(['b']);
  });
  it('never empties an account from a new device', () => {
    expect(merge({}, doc([]), base)).toEqual(base);
  });
  it('puts two separate histories side by side the first time', () => {
    expect(fromDoc(merge({}, doc([habit('c')]), base)).habits.map((h) => h.id)).toEqual(['a', 'b', 'c']);
  });
  it('does not let a new device reset when the day ends', () => {
    const night = doc([], {}, { ...DEFAULT_SETTINGS, dayStartHour: 3 });
    expect(fromDoc(merge({}, doc([]), night)).shared.dayStartHour).toBe(3);
    expect(fromDoc(merge(night, doc([]), night)).shared.dayStartHour).toBe(0);
  });
});

it('skips rows a newer version wrote instead of deleting them', () => {
  const strange: Change[] = [['a', '2026-01-04', 'zz1'], ['new', '', '{"shape":"unknown"}'], ['new', '2026-01-04', 'dn1']];
  const base = doc([habit('a')]);
  expect(applyChanges(base, strange)).toEqual(base);
});

it('always ends with every device the same', () => {
  let seed = 7;
  const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 60; round++) {
    let server: Doc = {};
    let clock = 1;
    const devices = Array.from({ length: 3 }, () => ({ base: {} as Doc, local: doc([]) }));
    const sync = (d: (typeof devices)[number]) => {
      d.local = merge(d.base, d.local, server);
      d.base = server = applyChanges(server, diff(server, d.local));
    };
    for (let step = 0; step < 40; step++) {
      const d = devices[random(3)];
      const { habits, logs, shared } = fromDoc(d.local);
      const h = habits[random(habits.length || 1)];
      const day = `2026-01-0${1 + random(6)}`;
      const action = random(8);
      if (action === 0 || !h) habits.push(habit(`h${round}-${step}`));
      else if (action === 1) habits.splice(habits.indexOf(h), 1);
      else if (action === 2) h.name = `Name ${step}`;
      else if (action === 3) delete logs[h.id][day];
      else if (action < 6) logs[h.id][day] = { ...done(day, clock++), size: SIZES[random(3)] };
      else sync(d);
      if (action < 6) d.local = toDoc({ habits, logs, settings: { ...DEFAULT_SETTINGS, ...shared } });
    }
    for (const d of [...devices, ...devices]) sync(d);
    for (const d of devices) expect(diff(d.local, server), `round ${round}`).toEqual([]);
  }
});
