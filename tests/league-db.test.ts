import { beforeAll, describe, expect, it } from 'vitest';
import { openLeagueDb } from '../scripts/league-db.mjs';
import { addDays, dayOf, weekStart } from '@/domain/dates';

type Json = any;
const WEEK = weekStart(dayOf(new Date()));
let api: Json;
let asha: string, ben: string, chen: string, eve: string;
const call = (uid: string | null, name: string, args = {}): Promise<Json> => api.rpc(uid, name, args);
const league = (uid: string) => call(uid, 'my_league', { for_week: WEEK });
const names = (rows: Json[]) => rows.map((r) => r.name);

beforeAll(async () => {
  api = await openLeagueDb();
  asha = await api.addUser({ email: 'asha@example.com' });
  ben = await api.addUser({ email: 'ben@example.com', phone: '919876543210' });
  chen = await api.addUser({ email: 'chen@example.com' });
  eve = await api.addUser({ email: 'eve@example.com' });
  for (const [id, name] of [[asha, 'Asha'], [ben, 'Ben'], [chen, 'Chen'], [eve, 'Eve']])
    await call(id, 'set_profile', { display_name: name, avatar_color: 1 });
}, 60_000);

describe('who can do what', () => {
  it('turns away visitors who are not signed in', async () => {
    await expect(call(null, 'my_league', { for_week: WEEK })).rejects.toThrow(/permission denied/);
    await expect(call(null, 'delete_account')).rejects.toThrow(/permission denied/);
  });
  it('closes every table to direct access', async () => {
    const { rows } = await api.db.query(`select tablename from pg_tables where schemaname = 'public'`);
    expect(rows.length).toBe(11);
    for (const { tablename } of rows)
      await expect(api.as(asha, (tx: Json) => tx.query(`select * from public.${tablename}`)), tablename).rejects.toThrow(/permission denied/);
  });
  it('keeps the helpers private', async () => {
    await expect(api.as(asha, (tx: Json) => tx.query(`select private.befriend($1, $2)`, [asha, eve]))).rejects.toThrow(/permission denied/);
  });
  it('needs a profile first', async () => {
    const fresh = await api.addUser({ email: 'fresh@example.com' });
    expect(await league(fresh)).toEqual({ me: null });
    await expect(call(fresh, 'create_group', { group_name: 'x' })).rejects.toThrow('no_profile');
  });
  it('cleans and limits names', async () => {
    await expect(call(asha, 'set_profile', { display_name: '   ', avatar_color: 1 })).rejects.toThrow('bad_name');
    await expect(call(asha, 'set_profile', { display_name: 'x'.repeat(31), avatar_color: 1 })).rejects.toThrow('bad_name');
    expect((await call(asha, 'set_profile', { display_name: ' Asha \n', avatar_color: 1 })).name).toBe('Asha');
  });
});

describe('friends', () => {
  it('connects by email, in any letter case, once accepted', async () => {
    await call(asha, 'invite_contact', { kind: 'email', contact: ' Ben@Example.com ' });
    const { requests } = await league(ben);
    expect(requests.map((r: Json) => r.from.name)).toEqual(['Asha']);
    expect(names((await league(ben)).board)).toEqual(['Ben']);
    await call(ben, 'answer_invite', { invite: requests[0].id, accept: true });
    expect(names((await league(asha)).board).sort()).toEqual(['Asha', 'Ben']);
    expect((await league(asha)).sent).toEqual([]);
  });
  it('connects by phone, however it is typed', async () => {
    await call(chen, 'invite_contact', { kind: 'phone', contact: '+91 (98765) 432-10' });
    const { requests } = await league(ben);
    expect(requests.map((r: Json) => r.from.name)).toEqual(['Chen']);
    await call(ben, 'answer_invite', { invite: requests[0].id, accept: false });
    expect(names((await league(chen)).board)).toEqual(['Chen']);
  });
  it('only delivers to contacts that were verified', async () => {
    await call(chen, 'invite_contact', { kind: 'email', contact: 'sneaky@example.com' });
    const sneaky = await api.addUser({ email: 'sneaky@example.com', confirmed: false });
    await call(sneaky, 'set_profile', { display_name: 'Sneaky', avatar_color: 0 });
    expect((await league(sneaky)).requests).toEqual([]);
  });
  it('gives the same answer for strangers and never stores the contact', async () => {
    expect(await call(asha, 'invite_contact', { kind: 'email', contact: 'nobody@example.com' })).toEqual(
      await call(asha, 'invite_contact', { kind: 'email', contact: 'eve@example.com' }),
    );
    expect(JSON.stringify((await api.db.query('select * from public.invites')).rows)).not.toContain('nobody');
    expect((await league(asha)).sent.map((s: Json) => s.hint).sort()).toEqual(['ev•••@example.com', 'no•••@example.com']);
  });
  it('rejects bad contacts and your own', async () => {
    await expect(call(asha, 'invite_contact', { kind: 'email', contact: 'nope' })).rejects.toThrow('bad_contact');
    await expect(call(asha, 'invite_contact', { kind: 'phone', contact: '98765 43210' })).rejects.toThrow('bad_contact');
    await expect(call(asha, 'invite_contact', { kind: 'email', contact: 'asha@example.com' })).rejects.toThrow('own_contact');
  });
  it('does not let anyone answer an invite meant for someone else', async () => {
    const { rows } = await api.db.query(`select id from public.invites where hint like 'no%'`);
    await expect(call(chen, 'answer_invite', { invite: rows[0].id, accept: true })).rejects.toThrow('invite_gone');
  });
  it('connects by code, and an old code stops working', async () => {
    const code = (await league(chen)).me.code;
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);
    await call(asha, 'add_by_code', { code: `${code.slice(0, 4).toLowerCase()} ${code.slice(4)}` });
    expect(names((await league(chen)).board).sort()).toEqual(['Asha', 'Chen']);
    await call(chen, 'new_friend_code');
    await expect(call(eve, 'add_by_code', { code })).rejects.toThrow('code_not_found');
  });
  it('blocking hides both sides and stops new contact', async () => {
    const eveCode = (await league(eve)).me.code;
    const chenCode = (await league(chen)).me.code;
    await call(eve, 'add_by_code', { code: chenCode });
    await call(chen, 'block_person', { person: eve });
    expect(names((await league(eve)).board)).toEqual(['Eve']);
    expect(names((await league(chen)).blocked)).toEqual(['Eve']);
    await expect(call(eve, 'add_by_code', { code: chenCode })).rejects.toThrow('code_not_found');
    await expect(call(chen, 'add_by_code', { code: eveCode })).rejects.toThrow('code_not_found');
    await expect(call(eve, 'cheer', { person: chen })).rejects.toThrow('not_connected');
    await call(chen, 'unblock_person', { person: eve });
  });
  it('cheers once a day, friends only', async () => {
    await call(asha, 'cheer', { person: ben });
    await call(asha, 'cheer', { person: ben });
    expect(names((await league(ben)).cheers)).toEqual(['Asha']);
    expect((await league(asha)).board.find((r: Json) => r.name === 'Ben').cheered).toBe(true);
    await expect(call(asha, 'cheer', { person: eve })).rejects.toThrow('not_connected');
  });
});

describe('scores', () => {
  const week = (over = {}) => ({ for_week: WEEK, score: 80, planned: 10, done: 8, comeback: 90, streak: 4, ...over });
  it('ranks friends by score', async () => {
    await call(asha, 'submit_week', week());
    await call(ben, 'submit_week', week({ score: 95, comeback: null }));
    expect((await league(asha)).board.map((r: Json) => [r.name, r.score])).toEqual([['Ben', 95], ['Asha', 80], ['Chen', 0]]);
    await call(asha, 'submit_week', week({ score: 100 }));
    expect((await league(ben)).board[0]).toMatchObject({ name: 'Asha', score: 100, comeback: 90, streak: 4 });
  });
  it('refuses impossible scores and weeks', async () => {
    await expect(call(asha, 'submit_week', week({ score: 101 }))).rejects.toThrow(/check constraint/);
    await expect(call(asha, 'submit_week', week({ done: 11 }))).rejects.toThrow(/check constraint/);
    await expect(call(asha, 'submit_week', week({ for_week: addDays(WEEK, 14) }))).rejects.toThrow('bad_week');
    await expect(call(asha, 'submit_week', week({ for_week: addDays(WEEK, -21) }))).rejects.toThrow('bad_week');
  });
});

describe('groups', () => {
  let gid: string, code: string;
  const detail = (uid: string) => call(uid, 'group_detail', { gid, for_week: WEEK });
  it('is joined with a code and shows only to members', async () => {
    gid = await call(asha, 'create_group', { group_name: 'Morning crew' });
    code = (await detail(asha)).code;
    await expect(detail(eve)).rejects.toThrow('not_a_member');
    await call(eve, 'join_group', { code });
    await call(eve, 'join_group', { code });
    expect(names((await detail(eve)).board)).toEqual(['Asha', 'Eve']);
    expect((await league(eve)).groups).toMatchObject([{ name: 'Morning crew', members: 2, mine: false }]);
  });
  it('lets only the owner manage it', async () => {
    await expect(call(eve, 'rename_group', { gid, group_name: 'Mine' })).rejects.toThrow('not_owner');
    await expect(call(eve, 'remove_member', { gid, person: asha })).rejects.toThrow('not_owner');
    await expect(call(eve, 'new_group_code', { gid })).rejects.toThrow('not_owner');
    await call(asha, 'remove_member', { gid, person: eve });
    await expect(call(eve, 'join_group', { code })).rejects.toThrow('code_not_found');
  });
  it('passes to the next member when the owner leaves, and goes when empty', async () => {
    await call(ben, 'join_group', { code: (await detail(asha)).code });
    await call(asha, 'leave_group', { gid });
    expect((await detail(ben)).mine).toBe(true);
    await call(ben, 'leave_group', { gid });
    expect((await api.db.query('select 1 from public.groups where id = $1', [gid])).rows).toEqual([]);
  });
  it('holds 50 people', async () => {
    gid = await call(asha, 'create_group', { group_name: 'Big' });
    code = (await detail(asha)).code;
    await api.db.exec(`insert into auth.users (email) select 'm' || n || '@example.com' from generate_series(1, 49) n;
      insert into public.profiles (id, name, friend_code) select id, 'M', id::text from auth.users where email like 'm%@example.com';
      insert into public.group_members (group_id, member) select '${gid}', id from auth.users where email like 'm%@example.com';`);
    await expect(call(chen, 'join_group', { code })).rejects.toThrow('group_full');
  });
});

describe('account', () => {
  it('deletes everything about a person but keeps their groups alive', async () => {
    const gid = await call(ben, 'create_group', { group_name: 'Relay' });
    const { code } = await call(ben, 'group_detail', { gid, for_week: WEEK });
    await call(asha, 'join_group', { code });
    await call(ben, 'delete_account');
    expect((await call(asha, 'group_detail', { gid, for_week: WEEK })).mine).toBe(true);
    expect(names((await league(asha)).board)).toEqual(['Asha', 'Chen']);
    const left = await api.db.query(`select (select count(*) from auth.users where id = $1) + (select count(*) from public.weekly_scores where member = $1)
      + (select count(*) from public.cheers where receiver = $1 or sender = $1) as n`, [ben]);
    expect(Number(left.rows[0].n)).toBe(0);
  });
});

describe('sync', () => {
  const sync = (uid: string | null, copy: string | null, since: number, changes: Json[] = []) => call(uid, 'sync', { copy, since, changes });
  let member: string, copy: string;
  beforeAll(async () => {
    // No league profile: syncing works without joining the league.
    member = await api.addUser({ email: 'sync@example.com' });
  });

  it('is only for people who are signed in', async () => {
    await expect(sync(null, null, 0)).rejects.toThrow(/permission denied/);
    await expect(call(null, 'sync_status')).rejects.toThrow(/permission denied/);
    await expect(call(null, 'erase_sync')).rejects.toThrow(/permission denied/);
  });
  it('stores changes and hands them to a second device', async () => {
    expect(await call(member, 'sync_status')).toBeNull();
    const first = await sync(member, null, 0, [['h1', '', '{"name":"Read"}'], ['h1', '2026-01-02', 'dn1'], ['', '', '{}']]);
    expect(first).toMatchObject({ seq: 1, applied: true, rows: [] });
    copy = first.copy;
    expect(await call(member, 'sync_status')).toEqual({ habits: 1 });
    expect(await sync(member, null, 0)).toEqual({ copy, seq: 1, applied: false, rows: [['', '', '{}'], ['h1', '', '{"name":"Read"}'], ['h1', '2026-01-02', 'dn1']] });
  });
  it('writes nothing for a device that has not seen the latest change', async () => {
    await sync(member, copy, 1, [['h1', '2026-01-03', 'dn2']]);
    expect(await sync(member, copy, 1, [['h1', '2026-01-04', 'dn3']])).toMatchObject({ applied: false, seq: 2, rows: [['h1', '2026-01-03', 'dn2']] });
    expect((await sync(member, copy, 0)).rows.some((r: Json) => r[1] === '2026-01-04')).toBe(false);
  });
  it('tells other devices that a habit and its days are gone', async () => {
    await sync(member, copy, 2, [['h1', '', null]]);
    expect((await sync(member, copy, 2)).rows).toEqual([['h1', '', null], ['h1', '2026-01-02', null], ['h1', '2026-01-03', null]]);
    expect(await call(member, 'sync_status')).toEqual({ habits: 0 });
  });
  it('keeps members apart', async () => {
    expect(await call(eve, 'sync_status')).toBeNull();
    expect(await sync(eve, copy, 3)).toEqual({ gone: true });
    expect((await sync(eve, null, 0)).copy).not.toBe(copy);
  });
  it('refuses what the app would never send', async () => {
    await expect(sync(member, copy, 3, Array(5001).fill(['h', '', 'x']))).rejects.toThrow('bad_sync');
    await expect(call(member, 'sync', { copy, since: 3, changes: { a: 1 } })).rejects.toThrow('bad_sync');
    await expect(sync(member, copy, 3, [['h2', 'yesterday', 'dn1']])).rejects.toThrow(/check constraint/);
    await expect(sync(member, copy, 3, [['h2', '', 'x'.repeat(20_001)]])).rejects.toThrow(/check constraint/);
    expect(await sync(member, copy, 3)).toMatchObject({ seq: 3, applied: true });
  });
  it('notices an erased copy, even after a new one was started', async () => {
    await call(member, 'erase_sync');
    expect(await sync(member, copy, 3)).toEqual({ gone: true });
    await sync(member, null, 0, [['h3', '', '{}']]);
    expect(await sync(member, copy, 3)).toEqual({ gone: true });
  });
  it('goes with the account', async () => {
    await call(member, 'delete_account');
    expect((await api.db.query('select count(*)::int as n from public.sync_rows where member = $1', [member])).rows[0].n).toBe(0);
  });
});
