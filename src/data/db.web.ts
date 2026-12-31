import { readSettings, type Snapshot } from '@/domain/backup';
import { fromDoc, packEntry, packHabit, type Doc } from '@/domain/sync';
import type { DateKey, Entry, Habit, Settings } from '@/domain/types';
import { useStorage } from './storage';

/**
 * The browser's version of db.ts. SQLite in a browser needs response headers that GitHub Pages can't send,
 * and the log is small once packed, so each habit is one item in localStorage.
 * The prefix matters: every site under the same github.io name shares this storage.
 */
const PREFIX = 'habit-league:';
const HABIT = `${PREFIX}habit:`;

// Used when the browser blocks storage, so the app still opens.
const memory = new Map<string, string>();
const store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & { keys: () => string[] } = (() => {
  try {
    const { localStorage } = window;
    localStorage.setItem(`${PREFIX}test`, '1');
    localStorage.removeItem(`${PREFIX}test`);
    return {
      getItem: (k) => localStorage.getItem(k),
      setItem: (k, v) => localStorage.setItem(k, v),
      removeItem: (k) => localStorage.removeItem(k),
      keys: () => Object.keys(localStorage),
    };
  } catch {
    useStorage.setState({ ok: false });
    return {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => void memory.set(k, v),
      removeItem: (k) => void memory.delete(k),
      keys: () => [...memory.keys()],
    };
  }
})();

const read = <T>(key: string): T | null => {
  try {
    return JSON.parse(store.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => {
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    useStorage.setState({ ok: false });
  }
};

export const getValue = <T>(key: string) => read<T>(`${PREFIX}${key}`);
export const setValue = (key: string, value: unknown) => write(`${PREFIX}${key}`, value);
export const deleteValue = (key: string) => store.removeItem(`${PREFIX}${key}`);

const habitKeys = () => store.keys().filter((k) => k.startsWith(HABIT));
const change = (id: string, edit: (days: Doc[string]) => void) => {
  const days = read<Doc[string]>(HABIT + id) ?? {};
  edit(days);
  write(HABIT + id, days);
};

export function load(): Snapshot {
  const { habits, logs } = fromDoc(Object.fromEntries(habitKeys().map((k) => [k.slice(HABIT.length), read<Doc[string]>(k) ?? {}])));
  return { habits, logs, settings: readSettings(getValue('settings')) };
}

export const saveHabit = (h: Habit) => change(h.id, (days) => void (days[''] = packHabit(h)));
export const removeHabit = (id: string) => store.removeItem(HABIT + id);
export const saveEntries = (id: string, entries: Entry[]) =>
  change(id, (days) => {
    for (const e of entries) days[e.date] = packEntry(e);
  });
export const removeEntry = (id: string, date: DateKey) => change(id, (days) => void delete days[date]);
export const saveSettings = (s: Settings) => setValue('settings', s);

export function replaceAll({ habits, logs, settings }: Snapshot) {
  for (const key of habitKeys()) store.removeItem(key);
  for (const h of habits) {
    saveHabit(h);
    saveEntries(h.id, Object.values(logs[h.id] ?? {}));
  }
  saveSettings(settings);
}

/** Calls back when another tab of this browser changed something. */
export const onOutsideChange = (run: () => void) =>
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key.startsWith(HABIT) || e.key === `${PREFIX}settings`) run();
  });
