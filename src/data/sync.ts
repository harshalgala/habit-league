import { create } from 'zustand';
import { applyChanges, diff, merge, toDoc, type Doc } from '@/domain/sync';
import { api, LeagueError } from '@/league/api';
import { shareScores, useLeague } from '@/league/store';
import { deleteValue, getValue, setValue } from './db';
import { EMPTY, useHabits } from './habits';

/** What this device and the account last agreed on. */
type Saved = {
  user: string;
  on: boolean;
  /** The account already had habits when this device chose not to sync. */
  other: boolean;
  copy: string | null;
  seq: number;
  base: Doc;
};
const KEY = 'sync';
const AT = 'syncedAt';
/** The server takes 5000 at a time. */
const MOST = 4000;

const read = () => getValue<Saved>(KEY);
const write = (saved: Saved) => setValue(KEY, saved);
const user = () => useLeague.getState().user;
/** This device's sync record, if it is on for whoever is signed in. */
const current = () => {
  const saved = read();
  return saved?.on && saved.user === user() ? saved : null;
};

type State = {
  on: boolean;
  /** 'gone' means the copy was erased on another device. */
  state: 'idle' | 'busy' | 'waiting' | 'gone';
  /** When this device last matched the account. */
  at: number | null;
  error: string | null;
};
export const useSync = create<State>(() => ({ on: !!read()?.on, state: 'idle', at: getValue<number>(AT), error: null }));

function forget(state: State['state'] = 'idle') {
  deleteValue(KEY);
  deleteValue(AT);
  useSync.setState({ on: false, state, at: null, error: null });
}

async function run(): Promise<boolean> {
  let saved = current();
  if (!saved) return false;
  useSync.setState({ on: true, state: 'busy' });
  // Each turn either sends a change or learns of a newer one. Two busy devices settle within a few.
  for (let turn = 0; turn < 40; turn++) {
    const local = toDoc(useHabits.getState());
    const removed = new Set(getValue<string[]>('removed') ?? []);
    if (Object.keys(saved.base).some((id) => id && !local[id] && !removed.has(id))) {
      // A habit is missing that nobody deleted here, so storage lost it. Fetch everything again instead of deleting it everywhere.
      saved = { ...saved, seq: 0, base: {} };
    }
    const changes = diff(saved.base, local).slice(0, MOST);
    const reply = await api.sync(saved.copy, saved.seq, changes);
    // Turned off, or signed out, while waiting.
    if (current()?.user !== saved.user) return false;
    if ('gone' in reply) {
      forget('gone');
      return false;
    }
    let base: Doc;
    if (reply.applied) base = applyChanges(saved.base, changes);
    else {
      base = applyChanges(saved.base, reply.rows);
      // Something may have been logged while waiting, so merge what is here now.
      const now = toDoc(useHabits.getState());
      useHabits.getState().adopt(diff(now, merge(saved.base, now, base)));
    }
    saved = { ...saved, copy: reply.copy, seq: reply.seq, base };
    write(saved);
    if (reply.applied && !diff(base, toDoc(useHabits.getState())).length) {
      deleteValue('removed');
      const at = Date.now();
      setValue(AT, at);
      useSync.setState({ state: 'idle', at, error: null });
      return true;
    }
  }
  throw new LeagueError('busy');
}

let running: Promise<boolean> | null = null;
/** True once this device and the account hold the same habits. One at a time, however many ask. */
export const syncNow = () =>
  (running ??= run()
    .catch((e) => {
      // Offline is normal. The next change, the clock or opening the app tries again.
      useSync.setState({ state: 'waiting', error: e instanceof LeagueError && e.offline ? null : (e as Error).message });
      return false;
    })
    .finally(() => (running = null)));

export type AfterSignIn = { ask: 'keep' | 'combine'; habits: number } | null;

/** What to ask someone who has just signed in, or null when there is nothing to decide. */
export async function afterSignIn(): Promise<AfterSignIn> {
  const me = user();
  if (!me) return null;
  if (current()) {
    void syncNow();
    return null;
  }
  const account = await api.syncStatus();
  write({ user: me, on: false, other: !!account?.habits, copy: null, seq: 0, base: {} });
  const mine = useHabits.getState().habits.length;
  if (account?.habits && !mine) {
    await turnOnSync();
    return null;
  }
  return { ask: account?.habits ? 'combine' : 'keep', habits: account?.habits ?? 0 };
}

/** Starts by adding what is on this device to what is in the account. */
export async function turnOnSync() {
  const me = user();
  if (!me) throw new LeagueError('not_signed_in');
  write({ user: me, on: true, other: false, copy: null, seq: 0, base: {} });
  useSync.setState({ on: true });
  await syncNow();
}

/** The habits stay on this device either way. */
export async function turnOffSync(erase: boolean) {
  const me = user();
  if (erase) await api.eraseSync();
  forget();
  if (me) write({ user: me, on: false, other: !erase, copy: null, seq: 0, base: {} });
}

export async function deleteAccount() {
  await api.deleteAccount();
  forget();
  await api.signOut();
}

/** For a shared computer. False when something here hasn't reached the account, in which case nothing happens. */
export async function signOutAndClear() {
  if (!(await syncNow())) return false;
  // First, so that emptying this device can't be mistaken for deleting the habits.
  forget();
  await api.signOut();
  useHabits.getState().restore(EMPTY);
  deleteValue('removed');
  return true;
}

/** Sends the week's scores, but only from a device that has the whole picture. */
export async function share() {
  const saved = read();
  const mine = saved?.user === user() ? saved : null;
  if (mine?.on ? await syncNow() : !mine?.other && useHabits.getState().habits.length) await shareScores();
}
