/// <reference types="node" />
import { spawn, type ChildProcess } from 'node:child_process';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { dayOf, weekStart } from '@/domain/dates';

const keychain = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => keychain.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void keychain.set(k, v),
  deleteItemAsync: async (k: string) => void keychain.delete(k),
}));

const PORT = 54399;
const WEEK = weekStart(dayOf(new Date()));
let server: ChildProcess;
let api: (typeof import('@/league/api'))['api'];
let groupCode = '';

beforeAll(async () => {
  server = spawn('node', ['scripts/league-server.mjs', '--demo'], { env: { ...process.env, PORT: String(PORT) } });
  await new Promise<void>((ready, fail) => {
    server.on('exit', (code) => fail(new Error(`League server stopped with ${code}`)));
    server.stderr!.on('data', (d) => console.error(String(d)));
    server.stdout!.on('data', (d) => {
      groupCode ||= /Group code: (\w{8})/.exec(String(d))?.[1] ?? '';
      if (String(d).includes('League server on')) ready();
    });
  });
  process.env.EXPO_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${PORT}`;
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'local';
  ({ api } = await import('@/league/api'));
}, 60_000);
afterAll(() => {
  server.removeAllListeners('exit');
  server.kill();
});

it('goes from sign-in to a shared board with the calls the app makes', async () => {
  await api.sendCode('email', 'you@example.com');
  await expect(api.verifyCode('email', 'you@example.com', '000000')).rejects.toThrow('That code is wrong or has expired');
  await api.verifyCode('email', 'you@example.com', '123456');
  expect([...keychain.values()].every((v) => v.length <= 1800)).toBe(true);

  expect(await api.league(WEEK)).toEqual({ me: null, board: [], groups: [], requests: [], sent: [], cheers: [], blocked: [] });
  await api.setProfile('Gala', 2);
  const before = await api.league(WEEK);
  expect(before.requests.map((r) => r.from.name).sort()).toEqual(['Dev Patel', 'Meera Shah']);

  for (const r of before.requests) await api.answerInvite(r.id, r.from.name === 'Meera Shah');
  await api.submitWeek(WEEK, { score: 70, planned: 10, done: 7, comeback: 80, streak: 3 });
  const { board, me } = await api.league(WEEK);
  expect(board.map((r) => [r.name, r.score])).toEqual([['Meera Shah', 92], ['Gala', 70]]);
  await api.cheer(board[0].id);
  expect((await api.league(WEEK)).board[0].cheered).toBe(true);

  await api.invite('phone', '+91 98765 43210');
  const { sent } = await api.league(WEEK);
  expect(sent[0].hint).toBe('+91•••210');
  await api.cancelInvite(sent[0].id);
  await expect(api.addByCode('AAAABBBB')).rejects.toThrow('No match for that code');
  await expect(api.addByCode(me!.code)).rejects.toThrow("That's your own code");
  expect(await api.newFriendCode()).not.toBe(me!.code);

  const gid = await api.joinGroup(groupCode.toLowerCase());
  const group = await api.group(gid, WEEK);
  expect(group).toMatchObject({ name: 'Morning crew', mine: false });
  expect(group.board).toHaveLength(3);
  await expect(api.newGroupCode(gid)).rejects.toThrow('Only the person who runs the group');
  await api.report(group.board[0].id, 'Offensive name');
  await api.leaveGroup(gid);

  const own = await api.createGroup('Family');
  expect((await api.group(own, WEEK)).mine).toBe(true);
  expect(await api.newGroupCode(own)).toMatch(/^\w{8}$/);

  await api.saveBackup({ app: 'habit-league', habits: [] });
  expect((await api.loadBackup())!.data).toEqual({ app: 'habit-league', habits: [] });
  await api.deleteBackup();
  expect(await api.loadBackup()).toBeNull();

  await api.block(board[0].id);
  expect((await api.league(WEEK)).blocked.map((p) => p.name)).toEqual(['Meera Shah']);
  await api.unblock(board[0].id);

  await api.deleteAccount();
  await expect(api.createGroup('Ghost')).rejects.toThrow('Add your name first');
  await api.signOut();
  expect(keychain.size).toBe(0);
}, 30_000);

it('says so plainly when there is no connection', async () => {
  server.removeAllListeners('exit');
  server.kill();
  await new Promise((r) => setTimeout(r, 300));
  await expect(api.league(WEEK)).rejects.toThrow("Can't reach the league");
}, 20_000);
