import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Change } from '@/domain/sync';
import type { DateKey } from '@/domain/types';
import { config } from './config';
import type { BoardRow, Person } from './rank';
import { session } from './session';

export type League = {
  me: (Person & { code: string }) | null;
  board: BoardRow[];
  groups: { id: string; name: string; mine: boolean; members: number }[];
  requests: { id: string; from: Person }[];
  sent: { id: string; kind: 'email' | 'phone'; hint: string }[];
  cheers: Person[];
  blocked: Person[];
};
export type Group = { id: string; name: string; code: string; mine: boolean; owner: string; board: BoardRow[] };

/** A new account has no profile, and the server then sends nothing but `me: null`. */
export const complete = (l: Partial<League> | null): League => ({
  me: null, board: [], groups: [], requests: [], sent: [], cheers: [], blocked: [], ...l,
});

export const supabase: SupabaseClient | null = config.enabled
  ? createClient(config.url, config.key, {
      auth: { storage: session, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    })
  : null;

const MESSAGES: Record<string, string> = {
  not_signed_in: 'You need to sign in again.',
  no_profile: 'Add your name first.',
  bad_name: 'That name is empty or too long.',
  bad_contact: 'Check the email or number. Phone numbers need a country code, like +91.',
  own_contact: "That's you. Enter a friend's email or number.",
  own_code: "That's your own code. Enter a friend's.",
  code_not_found: 'No match for that code. Check it with the person who sent it.',
  too_many_invites: 'You have 50 invites waiting. Cancel some first.',
  invite_gone: 'That request is no longer there.',
  group_full: 'That group is full. Groups hold 50 people.',
  too_many_groups: 'You already run 20 groups.',
  not_owner: 'Only the person who runs the group can do that.',
  not_a_member: "You're not in this group any more.",
  not_connected: "You're not connected to this person any more.",
  sync_too_big: 'Your history is too large to keep online. Save a backup file instead.',
  too_many_reports: 'You have sent many reports today. Try again tomorrow.',
  otp_expired: 'That code is wrong or has expired. Check it or send a new one.',
  over_email_send_rate_limit: 'Too many codes sent. Wait a few minutes and try again.',
  over_sms_send_rate_limit: 'Too many codes sent. Wait a few minutes and try again.',
  over_request_rate_limit: 'Too many tries. Wait a few minutes and try again.',
};

/** An error whose message can be shown as it is. */
export class LeagueError extends Error {
  constructor(readonly code: string, readonly offline = false) {
    super(offline ? "Can't reach the league. Check your connection and try again." : (MESSAGES[code] ?? 'Something went wrong. Try again.'));
  }
}

const toError = (e: { message?: string; code?: string; name?: string; status?: number }) => {
  const known = [e.code, e.message].find((c) => c && c in MESSAGES);
  if (known) return new LeagueError(known);
  const offline = e.name === 'AuthRetryableFetchError' || /network|fetch|timed? ?out/i.test(e.message ?? '');
  if (!offline) console.warn('League call failed', e.code, e.message);
  return new LeagueError(e.code ?? 'unknown', offline);
};

async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) throw new LeagueError('off');
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw toError(error);
  return data as T;
}

const contact = (kind: 'email' | 'phone', value: string) => (kind === 'email' ? { email: value } : { phone: value });

export const api = {
  async sendCode(kind: 'email' | 'phone', value: string) {
    const { error } = await supabase!.auth.signInWithOtp(contact(kind, value) as { email: string });
    if (error) throw toError(error);
  },
  async verifyCode(kind: 'email' | 'phone', value: string, token: string) {
    const { error } = await supabase!.auth.verifyOtp({ ...contact(kind, value), token, type: kind === 'email' ? 'email' : 'sms' } as { email: string; token: string; type: 'email' });
    if (error) throw toError(error);
  },
  signOut: () => supabase!.auth.signOut({ scope: 'local' }),

  league: async (week: DateKey) => complete(await rpc<Partial<League>>('my_league', { for_week: week })),
  setProfile: (name: string, color: number) => rpc<Person>('set_profile', { display_name: name, avatar_color: color }),
  newFriendCode: () => rpc<string>('new_friend_code'),
  submitWeek: (week: DateKey, s: { score: number; planned: number; done: number; comeback: number | null; streak: number }) =>
    rpc<void>('submit_week', { for_week: week, ...s }),

  invite: (kind: 'email' | 'phone', value: string) => rpc<void>('invite_contact', { kind, contact: value }),
  cancelInvite: (id: string) => rpc<void>('cancel_invite', { invite: id }),
  answerInvite: (id: string, accept: boolean) => rpc<void>('answer_invite', { invite: id, accept }),
  addByCode: (code: string) => rpc<Person>('add_by_code', { code }),
  removeFriend: (person: string) => rpc<void>('remove_friend', { person }),
  block: (person: string) => rpc<void>('block_person', { person }),
  unblock: (person: string) => rpc<void>('unblock_person', { person }),
  report: (person: string, why: string) => rpc<void>('report_person', { person, why }),
  cheer: (person: string) => rpc<void>('cheer', { person }),

  createGroup: (name: string) => rpc<string>('create_group', { group_name: name }),
  joinGroup: (code: string) => rpc<string>('join_group', { code }),
  group: (id: string, week: DateKey) => rpc<Group>('group_detail', { gid: id, for_week: week }),
  leaveGroup: (id: string) => rpc<void>('leave_group', { gid: id }),
  newGroupCode: (id: string) => rpc<string>('new_group_code', { gid: id }),
  removeMember: (id: string, person: string) => rpc<void>('remove_member', { gid: id, person }),

  /** null when the account keeps no habits yet. */
  syncStatus: () => rpc<{ habits: number } | null>('sync_status'),
  sync: (copy: string | null, since: number, changes: Change[]) =>
    rpc<{ gone: true } | { copy: string; seq: number; applied: boolean; rows: Change[] }>('sync', { copy, since, changes }),
  eraseSync: () => rpc<void>('erase_sync'),
  deleteAccount: () => rpc<void>('delete_account'),
};
