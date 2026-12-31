import { create } from 'zustand';
import { deleteValue, getValue, setValue } from '@/data/db';
import { useHabits } from '@/data/habits';
import { addDays, weekStart } from '@/domain/dates';
import { activeHabits, periodsOf } from '@/domain/periods';
import { weekScore } from '@/domain/league-score';
import { comebackOf, gapsOf, streakOf } from '@/domain/stats';
import type { DateKey } from '@/domain/types';
import { api, complete, LeagueError, supabase, type League } from './api';

type State = {
  /** null while the saved session is being read. */
  signedIn: boolean | null;
  /** The account's id. */
  user: string | null;
  data: League | null;
  /** The week `data` is about. */
  week: DateKey | null;
  error: string | null;
  loading: boolean;
  refresh: (week?: DateKey) => Promise<void>;
  /** Runs a change and reloads. Throws a LeagueError the caller can show. */
  run: <T>(change: () => Promise<T>) => Promise<T>;
};

type Saved = { data: League; week: DateKey };
const saved = getValue<Saved>('league');

export const thisWeek = () => weekStart(useHabits.getState().today);

let latest = 0;
export const useLeague = create<State>((set, get) => ({
  signedIn: supabase ? null : false,
  user: null,
  data: saved ? complete(saved.data) : null,
  week: saved?.week ?? null,
  error: null,
  loading: false,

  refresh: async (week = get().week ?? thisWeek()) => {
    if (!get().signedIn) return;
    const mine = ++latest;
    set({ loading: true, error: null });
    try {
      const data = await api.league(week);
      // A slower, older answer must not replace a newer one.
      if (mine !== latest || !get().signedIn) return;
      set({ data, week, loading: false });
      if (week === thisWeek()) setValue('league', { data, week } satisfies Saved);
    } catch (e) {
      if (mine === latest) set({ loading: false, error: (e as LeagueError).message });
    }
  },

  run: async (change) => {
    const result = await change();
    await get().refresh();
    return result;
  },
}));

/** What the league sees: a score for the week, the comeback score and the longest streak still going. */
export function myWeek(week: DateKey) {
  const { habits, logs, today } = useHabits.getState();
  const periods = activeHabits(habits).map((h) => periodsOf(h, logs[h.id], today));
  return {
    ...weekScore(habits, logs, week),
    comeback: comebackOf(periods.flatMap((p) => gapsOf(p, today))),
    streak: Math.max(0, ...periods.map((p) => streakOf(p).current)),
  };
}

let sent = '';
/** Use share() in data/sync, which checks first that this device has the whole picture. Sends this week and last week, but only when something changed. Failures wait for the next change or app start. */
export async function shareScores() {
  const { signedIn, data, refresh, week } = useLeague.getState();
  if (!signedIn || !data?.me) return;
  const current = thisWeek();
  const weeks = [addDays(current, -7), current].map((w) => ({ week: w, score: myWeek(w) }));
  const key = JSON.stringify([data.me.id, weeks]);
  if (key === sent) return;
  try {
    for (const w of weeks) if (w.score.planned || w.week === current) await api.submitWeek(w.week, w.score);
    sent = key;
    await refresh(week ?? current);
  } catch {
    // Offline is normal. The score is worked out again from the log next time.
  }
}

supabase?.auth.onAuthStateChange((event, session) => {
  const signedIn = !!session;
  const was = useLeague.getState().signedIn;
  if (event === 'SIGNED_OUT') {
    sent = '';
    deleteValue('league');
    useLeague.setState({ signedIn: false, user: null, data: null, week: null, error: null, loading: false });
  } else if (was !== signedIn) {
    useLeague.setState({ signedIn, user: session?.user.id ?? null });
    // Supabase holds a lock during this callback, so calls to it have to wait for the next tick.
    if (signedIn) setTimeout(() => void useLeague.getState().refresh(thisWeek()), 0);
  }
});
