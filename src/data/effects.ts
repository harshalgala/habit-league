import { AppState } from 'react-native';
import { planReminders } from '@/domain/reminders';
import { supabase } from '@/league/api';
import { useLeague } from '@/league/store';
import { useHabits } from './habits';
import { setUpNotifications, syncReminders } from './notifications';
import { share, syncNow } from './sync';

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
/** Matches the account first, so the league never sees a score worked out from half the check-ins. */
const online = later(1500, () => void share());

const everything = () => {
  resyncReminders();
  online();
};

/** Keeps reminders, the league and the person's other devices in step with the habit log for as long as the app runs. */
export function startEffects() {
  const { refreshToday } = useHabits.getState();
  void setUpNotifications().catch(() => {});
  everything();
  const stopWatching = useHabits.subscribe((now, before) => {
    if (now.habits !== before.habits || now.logs !== before.logs || now.settings !== before.settings || now.today !== before.today) everything();
  });
  // Also runs once the saved session has been read, and again after signing in.
  const stopWatchingLeague = useLeague.subscribe((now, before) => {
    if (now.user !== before.user || !!now.data?.me !== !!before.data?.me) online();
  });
  const clock = setInterval(refreshToday, 30_000);
  // Picks up what was logged on another device while this one is in front of someone.
  const visit = setInterval(() => {
    if (AppState.currentState === 'active') void syncNow();
  }, 45_000);
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      refreshToday();
      everything();
      void supabase?.auth.startAutoRefresh();
      void useLeague.getState().refresh();
    } else {
      void supabase?.auth.stopAutoRefresh();
      // Whatever was just logged should be there when they pick up another device.
      void syncNow();
    }
  });
  return () => {
    stopWatching();
    stopWatchingLeague();
    clearInterval(clock);
    clearInterval(visit);
    appState.remove();
  };
}
