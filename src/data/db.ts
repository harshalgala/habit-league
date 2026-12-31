import { openDatabaseSync } from 'expo-sqlite';
import { readEntry, readHabit, readSettings, type Snapshot } from '@/domain/backup';
import type { DateKey, Entry, Habit, Logs, Settings } from '@/domain/types';

const db = openDatabaseSync('habits.db');

db.execSync(`
  pragma journal_mode = wal;
  create table if not exists habits (id text primary key, data text not null);
  create table if not exists entries (
    habit_id text not null, date text not null, status text not null,
    size text, reason text, logged_at integer not null,
    primary key (habit_id, date)
  );
  create table if not exists kv (key text primary key, value text not null);
`);

const parse = (json: string | undefined): unknown => {
  try {
    return json ? JSON.parse(json) : null;
  } catch {
    return null;
  }
};

export function getValue<T>(key: string): T | null {
  const [row] = db.getAllSync<{ value: string }>('select value from kv where key = ?', key);
  return parse(row?.value) as T | null;
}
export const setValue = (key: string, value: unknown) =>
  db.runSync('insert or replace into kv (key, value) values (?, ?)', key, JSON.stringify(value));
export const deleteValue = (key: string) => db.runSync('delete from kv where key = ?', key);

export function load(): Snapshot {
  const habits = db
    .getAllSync<{ data: string }>('select data from habits')
    .map((row) => readHabit(parse(row.data)))
    .filter((h): h is Habit => !!h);
  const logs: Logs = Object.fromEntries(habits.map((h) => [h.id, {}]));
  const rows = db.getAllSync<{ habit_id: string; date: string; status: string; size: string; reason: string; logged_at: number }>(
    'select * from entries',
  );
  for (const row of rows) {
    const entry = readEntry({ ...row, loggedAt: row.logged_at });
    if (entry && logs[row.habit_id]) logs[row.habit_id][entry.date] = entry;
  }
  return { habits, logs, settings: readSettings(getValue('settings')) };
}

export const saveHabit = (h: Habit) =>
  db.runSync('insert or replace into habits (id, data) values (?, ?)', h.id, JSON.stringify(h));

export const removeHabit = (id: string) =>
  db.withTransactionSync(() => {
    db.runSync('delete from entries where habit_id = ?', id);
    db.runSync('delete from habits where id = ?', id);
  });

export const saveEntries = (habitId: string, entries: Entry[]) =>
  db.withTransactionSync(() => {
    for (const e of entries)
      db.runSync(
        'insert or replace into entries (habit_id, date, status, size, reason, logged_at) values (?, ?, ?, ?, ?, ?)',
        habitId, e.date, e.status, e.size, e.reason, e.loggedAt,
      );
  });

export const removeEntry = (habitId: string, date: DateKey) =>
  db.runSync('delete from entries where habit_id = ? and date = ?', habitId, date);

export const saveSettings = (s: Settings) => setValue('settings', s);

/** Swaps everything for a restored backup, or nothing at all if any part fails. */
export const replaceAll = (s: Snapshot) =>
  db.withTransactionSync(() => {
    db.execSync('delete from entries; delete from habits;');
    for (const h of s.habits) {
      saveHabit(h);
      for (const e of Object.values(s.logs[h.id] ?? {}))
        db.runSync(
          'insert or replace into entries (habit_id, date, status, size, reason, logged_at) values (?, ?, ?, ?, ?, ?)',
          h.id, e.date, e.status, e.size, e.reason, e.loggedAt,
        );
    }
    saveSettings(s.settings);
  });

/** Browsers can have the app open in two tabs. A phone can't. */
export const onOutsideChange = (_run: () => void) => {};
