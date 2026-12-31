/// <reference types="node" />
import { spawn, type ChildProcess } from 'node:child_process';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { Draft } from '@/data/habits';

// Two whole copies of the app's data layer, each with its own storage, talking to the real server functions.
const PORT = 54398;
let server: ChildProcess;
const start = () =>
  new Promise<void>((ready, fail) => {
    server = spawn('node', ['scripts/league-server.mjs'], { env: { ...process.env, PORT: String(PORT) } });
    server.on('exit', (code) => fail(new Error(`League server stopped with ${code}`)));
    server.stdout!.on('data', (d) => String(d).includes('League server on') && ready());
  });

class FakeStorage {
  [key: string]: unknown;
  getItem(k: string) { return (this[k] as string) ?? null; }
  setItem(k: string, v: string) { this[k] = v; }
  removeItem(k: string) { delete this[k]; }
}

const DRAFT: Draft = { name: 'Read', icon: 'book', sizes: { tiny: '1 page', normal: '20 minutes', stretch: 'A chapter' }, timeOfDay: 'evening', reminder: null, schedule: { kind: 'days', days: [0, 1, 2, 3, 4, 5, 6] } };

async function openApp(localStorage = new FakeStorage()) {
  vi.resetModules();
  vi.stubGlobal('window', { localStorage, addEventListener: () => {} });
  vi.doMock('expo-crypto', () => ({ randomUUID: () => crypto.randomUUID() }));
  vi.doMock('@/data/db', () => import('@/data/db.web'));
  vi.doMock('@/data/habits', async (original) => original());
  vi.doMock('./db', () => import('@/data/db.web'));
  vi.doMock('@/league/session', () => import('@/league/session.web'));
  const [{ api }, { useLeague }, { useHabits }, sync, db] = await Promise.all([
    import('@/league/api'), import('@/league/store'), import('@/data/habits'), import('@/data/sync'), import('@/data/db'),
  ]);
  await vi.waitFor(() => expect(useLeague.getState().signedIn).not.toBeNull());
  const names = () => useHabits.getState().habits.map((h) => h.name).sort();
  const signIn = async (email: string) => {
    await api.verifyCode('email', email, '123456');
    return sync.afterSignIn();
  };
  return { api, league: useLeague, habits: useHabits, sync, db, names, signIn, storage: localStorage };
}

beforeAll(async () => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${PORT}`;
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'local';
  await start();
}, 60_000);
afterAll(() => {
  server.removeAllListeners('exit');
  server.kill();
});
let email = '';
let n = 0;
beforeEach(() => void (email = `person${n++}@example.com`));

it('shows the same habits on the phone and on the web', async () => {
  const phone = await openApp();
  const read = phone.habits.getState().add(DRAFT);
  const { today } = phone.habits.getState();
  expect(await phone.signIn(email)).toEqual({ ask: 'keep', habits: 0 });
  await phone.sync.turnOnSync();
  expect(phone.sync.useSync.getState()).toMatchObject({ on: true, state: 'idle', error: null });

  // An empty browser fetches without asking.
  const web = await openApp();
  expect(await web.signIn(email)).toBeNull();
  expect(web.names()).toEqual(['Read']);
  web.habits.getState().mark(read, today, { status: 'done', size: 'tiny' });
  web.habits.getState().add({ ...DRAFT, name: 'Walk' });
  expect(await web.sync.syncNow()).toBe(true);

  await phone.sync.syncNow();
  expect(phone.names()).toEqual(['Read', 'Walk']);
  expect(phone.habits.getState().logs[read][today].size).toBe('tiny');

  // What was adopted is also stored, not only shown.
  const again = await openApp(phone.storage);
  expect(again.names()).toEqual(['Read', 'Walk']);
  expect(again.habits.getState().logs[read][today].size).toBe('tiny');
}, 30_000);

it('combines edits made on both while apart, and deletes everywhere', async () => {
  const phone = await openApp();
  const id = phone.habits.getState().add(DRAFT);
  const walk = phone.habits.getState().add({ ...DRAFT, name: 'Walk' });
  await phone.signIn(email);
  await phone.sync.turnOnSync();
  const web = await openApp();
  await web.signIn(email);
  const { today } = phone.habits.getState();

  phone.habits.getState().edit(id, { ...DRAFT, reminder: '21:00' });
  phone.habits.getState().remove(walk);
  web.habits.getState().edit(id, { ...DRAFT, name: 'Read more' });
  web.habits.getState().mark(walk, today, { status: 'done', size: 'normal' });
  await phone.sync.syncNow();
  await web.sync.syncNow();
  await phone.sync.syncNow();
  for (const app of [phone, web]) {
    expect(app.names()).toEqual(['Read more']);
    expect(app.habits.getState().habits[0].reminder).toBe('21:00');
  }
}, 30_000);

it('asks before mixing two histories, and mixes them without losing any', async () => {
  const phone = await openApp();
  phone.habits.getState().add(DRAFT);
  await phone.signIn(email);
  await phone.sync.turnOnSync();
  const web = await openApp();
  web.habits.getState().add({ ...DRAFT, name: 'Walk' });
  expect(await web.signIn(email)).toEqual({ ask: 'combine', habits: 1 });
  // Until they answer, nothing moves.
  await web.sync.syncNow();
  expect(web.names()).toEqual(['Walk']);
  await web.sync.turnOnSync();
  await phone.sync.syncNow();
  expect([web.names(), phone.names()]).toEqual([['Read', 'Walk'], ['Read', 'Walk']]);
}, 30_000);

it('leaves the account alone when a browser is cleared or loses a habit', async () => {
  const phone = await openApp();
  const id = phone.habits.getState().add(DRAFT);
  phone.habits.getState().add({ ...DRAFT, name: 'Walk' });
  await phone.signIn(email);
  await phone.sync.turnOnSync();

  const web = await openApp();
  await web.signIn(email);
  web.storage.removeItem(`habit-league:habit:${id}`);
  const damaged = await openApp(web.storage);
  expect(damaged.names()).toEqual(['Walk']);
  await damaged.sync.syncNow();
  expect(damaged.names()).toEqual(['Read', 'Walk']);

  expect(await damaged.sync.signOutAndClear()).toBe(true);
  expect(damaged.names()).toEqual([]);
  expect(Object.keys(damaged.storage).filter((k) => /habit:|sync/.test(k))).toEqual([]);
  await phone.sync.syncNow();
  expect(phone.names()).toEqual(['Read', 'Walk']);

  // Someone else on the same computer starts with nothing.
  expect(await damaged.signIn(`other-${email}`)).toEqual({ ask: 'keep', habits: 0 });
  expect(damaged.names()).toEqual([]);
}, 30_000);

it('never sends one person\'s habits to another account without asking', async () => {
  const web = await openApp();
  web.habits.getState().add(DRAFT);
  await web.signIn(email);
  await web.sync.turnOnSync();
  await web.api.signOut();
  web.habits.getState().add({ ...DRAFT, name: 'Private' });
  expect(await web.signIn(`other-${email}`)).toEqual({ ask: 'keep', habits: 0 });
  await web.sync.syncNow();
  expect(await web.api.syncStatus()).toBeNull();
  // Back on the first account, after saying no to the second.
  await web.api.signOut();
  expect(await web.signIn(email)).toEqual({ ask: 'combine', habits: 1 });
}, 30_000);

it('stops everywhere when the copy is erased, and keeps the habits', async () => {
  const phone = await openApp();
  phone.habits.getState().add(DRAFT);
  await phone.signIn(email);
  await phone.sync.turnOnSync();
  const web = await openApp();
  await web.signIn(email);
  await phone.sync.turnOffSync(true);
  await web.sync.syncNow();
  expect(web.sync.useSync.getState()).toMatchObject({ on: false, state: 'gone' });
  expect([phone.names(), web.names()]).toEqual([['Read'], ['Read']]);
}, 30_000);

it('only lets a device with the whole picture send scores', async () => {
  const phone = await openApp();
  const id = phone.habits.getState().add(DRAFT);
  await phone.signIn(email);
  await phone.sync.turnOnSync();
  await phone.api.setProfile('Gala', 1);
  await phone.league.getState().refresh();
  phone.habits.getState().mark(id, phone.habits.getState().today, { status: 'done', size: 'normal' });
  await phone.sync.share();
  const score = () => phone.league.getState().data!.board[0].score;
  expect(score()).toBeGreaterThan(0);

  const web = await openApp();
  web.habits.getState().add({ ...DRAFT, name: 'Something else' });
  expect((await web.signIn(email))?.ask).toBe('combine');
  await web.league.getState().refresh();
  await web.sync.share();
  await phone.league.getState().refresh();
  expect(score()).toBeGreaterThan(0);
}, 30_000);

it('keeps working offline and catches up afterwards', async () => {
  const phone = await openApp();
  phone.habits.getState().add(DRAFT);
  await phone.signIn(email);
  await phone.sync.turnOnSync();
  const real = globalThis.fetch;
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
  phone.habits.getState().add({ ...DRAFT, name: 'Walk' });
  expect(await phone.sync.syncNow()).toBe(false);
  expect(phone.sync.useSync.getState()).toMatchObject({ on: true, state: 'waiting', error: null });
  expect(await phone.sync.signOutAndClear()).toBe(false);
  expect(phone.names()).toEqual(['Read', 'Walk']);
  vi.stubGlobal('fetch', real);
  expect(await phone.sync.syncNow()).toBe(true);
  expect(await phone.api.syncStatus()).toEqual({ habits: 2 });
}, 30_000);
