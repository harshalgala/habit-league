import { AppState } from 'react-native';
import { toBackup } from '@/domain/backup';
import { planReminders } from '@/domain/reminders';
import { api, supabase } from '@/league/api';
import { shareScores, useLeague } from '@/league/store';
import { getValue, setValue } from './db';
import { useHabits } from './habits';
import { setUpNotifications, syncReminders } from './notifications';

const later = (ms: number, run: () => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  };
};

export const resyncReminders = later(600, () => {
  const { habits, logs, settings } = useHabits.getState();
  void syncReminders(planReminders(habits, logs, settings, new Date()));
});
const scores = later(1500, () => void shareScores());

export async function backUpNow() {
  const { habits, logs, settings } = useHabits.getState();
  await api.saveBackup(toBackup({ habits, logs, settings }, new Date()));
  setValue('backedUpAt', Date.now());
}
export const lastBackup = () => getValue<number>('backedUpAt');

const backup = later(8000, () => {
  // An empty app must never overwrite the backup of a phone that was lost.
  const { habits, settings } = useHabits.getState();
  if (settings.cloudBackup && habits.length && useLeague.getState().data?.me) backUpNow().catch(() => {});
});

const everything = () => {
  resyncReminders();
  scores();
  backup();
};

/** Keeps reminders, the league and the backup in step with the habit log for as long as the app runs. */
export function startEffects() {
  const { refreshToday } = useHabits.getState();
  void setUpNotifications().catch(() => {});
  everything();
  const stopWatching = useHabits.subscribe((now, before) => {
    if (now.habits !== before.habits || now.logs !== before.logs || now.settings !== before.settings || now.today !== before.today) everything();
  });
  const clock = setInterval(refreshToday, 30_000);
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      refreshToday();
      everything();
      void supabase?.auth.startAutoRefresh();
      void useLeague.getState().refresh();
    } else void supabase?.auth.stopAutoRefresh();
  });
  return () => {
    stopWatching();
    clearInterval(clock);
    appState.remove();
  };
}
