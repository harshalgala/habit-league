import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import type { Snapshot } from '@/domain/backup';
import { dayOf, eachDay } from '@/domain/dates';
import { applyFix, snooze, withSchedule, type Suggestion } from '@/domain/diagnosis';
import { currentSchedule, isDue } from '@/domain/periods';
import { DEFAULT_SETTINGS, type DateKey, type Entry, type Habit, type Reason, type Schedule, type Settings, type Size } from '@/domain/types';
import * as db from './db';

export type Draft = Pick<Habit, 'name' | 'icon' | 'sizes' | 'timeOfDay' | 'reminder'> & { schedule: Schedule };
export type Mark = { status: 'done'; size: Size } | { status: 'missed'; reason: Reason | null } | { status: 'off' };

type State = Snapshot & {
  today: DateKey;
  refreshToday: () => void;
  add: (draft: Draft) => string;
  edit: (id: string, draft: Draft) => void;
  archive: (id: string, archived: boolean) => void;
  remove: (id: string) => void;
  mark: (id: string, date: DateKey, mark: Mark) => void;
  clear: (id: string, date: DateKey) => void;
  accept: (suggestion: Suggestion) => void;
  dismiss: (habitId: string) => void;
  takeOff: (from: DateKey, to: DateKey) => void;
  set: (settings: Partial<Settings>) => void;
  restore: (snapshot: Snapshot) => void;
};

const saved = db.load();

export const useHabits = create<State>((set, get) => {
  const update = (id: string, change: (h: Habit) => Habit) => {
    const habits = get().habits.map((h) => (h.id === id ? change(h) : h));
    const changed = habits.find((h) => h.id === id);
    if (!changed) return;
    db.saveHabit(changed);
    set({ habits });
  };
  const put = (id: string, entries: Entry[]) => {
    if (!get().habits.some((h) => h.id === id)) return;
    db.saveEntries(id, entries);
    const log = { ...get().logs[id], ...Object.fromEntries(entries.map((e) => [e.date, e])) };
    set({ logs: { ...get().logs, [id]: log } });
  };

  return {
    ...saved,
    today: dayOf(new Date(), saved.settings.dayStartHour),

    refreshToday: () => {
      const today = dayOf(new Date(), get().settings.dayStartHour);
      if (today !== get().today) set({ today });
    },

    add: ({ schedule, ...draft }) => {
      const { habits, today, logs } = get();
      const habit: Habit = {
        ...draft,
        id: randomUUID(),
        plans: [{ from: today, schedule }],
        createdOn: today,
        archivedOn: null,
        order: Math.max(0, ...habits.map((h) => h.order)) + 1,
        easyUntil: null,
        tunedOn: null,
        snoozedUntil: null,
      };
      db.saveHabit(habit);
      set({ habits: [...habits, habit], logs: { ...logs, [habit.id]: {} } });
      return habit.id;
    },

    edit: (id, { schedule, ...draft }) =>
      update(id, (h) => {
        const next = { ...h, ...draft };
        const same = JSON.stringify(schedule) === JSON.stringify(currentSchedule(h));
        return same ? next : withSchedule(next, schedule, get().today);
      }),

    archive: (id, archived) =>
      update(id, (h) => {
        if (archived) return { ...h, archivedOn: get().today };
        // The time in the archive counts as a pause, not as misses.
        const paused = h.archivedOn ? withSchedule(h, { kind: 'paused' }, h.archivedOn) : h;
        return { ...withSchedule(paused, currentSchedule(h), get().today), archivedOn: null };
      }),

    remove: (id) => {
      db.removeHabit(id);
      const logs = { ...get().logs };
      delete logs[id];
      set({ habits: get().habits.filter((h) => h.id !== id), logs });
    },

    mark: (id, date, mark) =>
      put(id, [
        {
          date,
          status: mark.status,
          size: mark.status === 'done' ? mark.size : null,
          reason: mark.status === 'missed' ? mark.reason : null,
          loggedAt: Date.now(),
        },
      ]),

    clear: (id, date) => {
      db.removeEntry(id, date);
      const log = { ...get().logs[id] };
      delete log[date];
      set({ logs: { ...get().logs, [id]: log } });
    },

    accept: (s) => update(s.habitId, (h) => applyFix(h, s.fix, get().today)),
    dismiss: (id) => update(id, (h) => snooze(h, get().today)),

    takeOff: (from, to) => {
      for (const h of get().habits) {
        const log = get().logs[h.id] ?? {};
        const days = eachDay(from, to).filter((d) => isDue(h, d) && !log[d]);
        if (days.length)
          put(h.id, days.map((date) => ({ date, status: 'off', size: null, reason: null, loggedAt: Date.now() })));
      }
    },

    set: (change) => {
      const settings = { ...get().settings, ...change };
      db.saveSettings(settings);
      set({ settings, today: dayOf(new Date(), settings.dayStartHour) });
    },

    restore: (snapshot) => {
      db.replaceAll(snapshot);
      set({ ...snapshot, today: dayOf(new Date(), snapshot.settings.dayStartHour) });
    },
  };
});

export const EMPTY: Snapshot = { habits: [], logs: {}, settings: DEFAULT_SETTINGS };
