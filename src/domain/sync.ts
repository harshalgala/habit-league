import { readEntry, readHabit, readSettings, type Snapshot } from './backup';
import { DEFAULT_SETTINGS, type DateKey, type Entry, type Habit, type Logs, type Reason, type Settings, type Size } from './types';

/**
 * What travels between someone's devices, as text: habit id → day → value.
 * The day '' holds the habit itself. The habit '' holds the settings that belong to the person, not the device.
 */
export type Doc = Record<string, Record<string, string>>;
/** One value to store, or null to delete it. Deleting a habit's own row deletes its days too. */
export type Change = [habit: string, day: string, value: string | null];
export type Shared = Pick<Settings, 'dayStartHour' | 'gapSeen'>;

const SIZE: Record<string, Size> = { t: 'tiny', n: 'normal', s: 'stretch' };
const REASON: Record<string, Reason> = { f: 'forgot', t: 'tired', n: 'no_time', w: 'not_feeling_it' };
const letter = (names: Record<string, string>, value: string | null) => Object.keys(names).find((k) => names[k] === value) ?? '-';

/** Ten years of check-ins has to fit in a browser's storage, so an entry is about ten characters. */
export const packEntry = (e: Entry) =>
  `${e.status[0]}${e.status === 'done' ? letter(SIZE, e.size) : e.status === 'missed' ? letter(REASON, e.reason) : '-'}${Math.max(0, Math.round(e.loggedAt)).toString(36)}`;

export function unpackEntry(date: DateKey, text: string): Entry | null {
  const status = ({ d: 'done', m: 'missed', o: 'off' } as const)[text[0]];
  return readEntry({ date, status, size: SIZE[text[1]], reason: REASON[text[1]], loggedAt: parseInt(text.slice(2), 36) });
}

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
/** The same habit always gives the same text, whatever order its fields were set in. */
export const packHabit = (h: Habit) => JSON.stringify(readHabit(h));
export const unpackHabit = (text: string) => readHabit(parse(text));
const packShared = (s: Shared) => JSON.stringify({ dayStartHour: s.dayStartHour, gapSeen: s.gapSeen });

export function toDoc({ habits, logs, settings }: Snapshot): Doc {
  const doc: Doc = { '': { '': packShared(settings) } };
  for (const h of habits) {
    doc[h.id] = { '': packHabit(h) };
    for (const e of Object.values(logs[h.id] ?? {})) doc[h.id][e.date] = packEntry(e);
  }
  return doc;
}

export function fromDoc(doc: Doc): { habits: Habit[]; logs: Logs; shared: Shared } {
  const habits: Habit[] = [];
  const logs: Logs = {};
  for (const [id, days] of Object.entries(doc)) {
    const habit = id ? unpackHabit(days['']) : null;
    if (!habit) continue;
    habits.push(habit);
    logs[id] = {};
    for (const [day, text] of Object.entries(days)) {
      const entry = day ? unpackEntry(day, text) : null;
      if (entry) logs[id][day] = entry;
    }
  }
  habits.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  const { dayStartHour, gapSeen } = readSettings(parse(doc['']?.[''] ?? ''));
  return { habits, logs, shared: { dayStartHour, gapSeen } };
}

/** The changes that turn one into the other, habits before their days. */
export function diff(from: Doc, to: Doc): Change[] {
  const own: Change[] = [];
  const days: Change[] = [];
  for (const id of new Set([...Object.keys(from), ...Object.keys(to)])) {
    const [a, b] = [from[id] ?? {}, to[id] ?? {}];
    if (a[''] !== b['']) own.push([id, '', b[''] ?? null]);
    if (b[''] === undefined) continue;
    for (const day of new Set([...Object.keys(a), ...Object.keys(b)])) if (day && a[day] !== b[day]) days.push([id, day, b[day] ?? null]);
  }
  return [...own, ...days];
}

/** Rows this version can't read are left out, so an older app never deletes what a newer one wrote. */
function readable([id, day, value]: Change): string | null {
  if (value === null) return null;
  if (!id) return packShared(readSettings(parse(value)));
  if (day) return unpackEntry(day, value) && value;
  const habit = unpackHabit(value);
  return habit?.id === id ? packHabit(habit) : null;
}

export function applyChanges(doc: Doc, changes: Change[]): Doc {
  const next = { ...doc };
  const copied = new Set<string>();
  for (const change of changes) {
    const [id, day] = change;
    const value = readable(change);
    if (!day && id && value === null) {
      delete next[id];
      copied.delete(id);
      continue;
    }
    if (!copied.has(id)) next[id] = { ...next[id] };
    copied.add(id);
    if (value === null) delete next[id][day];
    else next[id][day] = value;
  }
  // Days whose habit is gone have nothing to belong to.
  for (const id of copied) if (next[id][''] === undefined) delete next[id];
  return next;
}

/** Both sides changed the same thing: each keeps the fields only it touched. */
function mergeFields(base: string | undefined, local: string, remote: string) {
  if (local === remote) return local;
  const [b, l, r] = [parse(base ?? ''), parse(local), parse(remote)] as (Record<string, unknown> | null)[];
  const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
  // With nothing in common to compare against, what the account already holds is the safer answer.
  return JSON.stringify(Object.fromEntries(Object.keys(r!).map((k) => [k, !b || same(l![k], b[k]) ? r![k] : l![k]])));
}

function mergeDay(day: DateKey, base: string | undefined, local: string | undefined, remote: string | undefined) {
  if (local === remote || remote === base) return local;
  if (local === base) return remote;
  if (!local || !remote) return local ?? remote;
  return unpackEntry(day, local)!.loggedAt > unpackEntry(day, remote)!.loggedAt ? local : remote;
}

/**
 * Brings two devices together. `base` is what both agreed on last time, which is how a deleted habit
 * differs from one the other side never had. Deleting a habit wins over editing it; for a day, the later check-in wins.
 */
export function merge(base: Doc, local: Doc, remote: Doc): Doc {
  const merged: Doc = {};
  for (const id of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const [b, l, r] = [base[id], local[id], remote[id]];
    if (id && b && (!l || !r)) continue;
    if (!l || !r) {
      merged[id] = l ?? r;
      continue;
    }
    merged[id] = { '': mergeFields(b?.[''] ?? (id ? undefined : packShared(DEFAULT_SETTINGS)), l[''], r['']) };
    for (const day of new Set([...Object.keys(l), ...Object.keys(r)])) {
      const value = day && mergeDay(day, b?.[day], l[day], r[day]);
      if (value) merged[id][day] = value;
    }
  }
  return merged;
}
