-- Habit League: friends, groups, weekly scores and optional backups.
--
-- Habits stay on the phone. Only a weekly score, a comeback score and a streak length are shared.
-- Row level security is on for every table and no policy is defined, so clients can't read or write
-- tables directly. Everything goes through the functions below, which check who is asking.

create schema if not exists private;
revoke all on schema private from public;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  color smallint not null default 0 check (color between 0 and 7),
  friend_code text not null unique,
  created_at timestamptz not null default now()
);

create table public.friendships (
  a uuid not null references public.profiles (id) on delete cascade,
  b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);
create index on public.friendships (b);

-- An email or phone number is kept only as a hash, plus a masked hint for the person who typed it.
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('email', 'phone')),
  contact_hash text not null,
  hint text not null,
  created_at timestamptz not null default now(),
  unique (sender, contact_hash)
);
create index on public.invites (contact_hash);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  join_code text not null unique,
  owner uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  member uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, member)
);
create index on public.group_members (member);

create table public.weekly_scores (
  member uuid not null references public.profiles (id) on delete cascade,
  week date not null check (extract(isodow from week) = 1),
  score smallint not null check (score between 0 and 100),
  planned smallint not null check (planned between 0 and 700),
  done smallint not null check (done between 0 and planned),
  comeback smallint check (comeback between 0 and 100),
  streak integer not null default 0 check (streak between 0 and 20000),
  updated_at timestamptz not null default now(),
  primary key (member, week)
);

create table public.cheers (
  sender uuid not null references public.profiles (id) on delete cascade,
  receiver uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (sender, receiver, day),
  check (sender <> receiver)
);
create index on public.cheers (receiver, created_at);

create table public.blocks (
  blocker uuid not null references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references public.profiles (id) on delete set null,
  reported uuid references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now()
);

create table public.backups (
  member uuid primary key references public.profiles (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.invites enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.weekly_scores enable row level security;
alter table public.cheers enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.backups enable row level security;
revoke all on public.profiles, public.friendships, public.invites, public.groups, public.group_members,
  public.weekly_scores, public.cheers, public.blocks, public.reports, public.backups from anon, authenticated;

-- Helpers -------------------------------------------------------------------------------------------

-- The signed-in user, who must have finished setting up a profile.
create function private.me() returns uuid language plpgsql stable set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from public.profiles where id = uid) then raise exception 'no_profile'; end if;
  return uid;
end $$;

-- Eight characters with no look-alikes, from the random bytes of a UUID.
create function private.new_code() returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', get_byte(r.bytes, i) % 31 + 1, 1), '')
  from (select uuid_send(gen_random_uuid()) as bytes) r, unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) as i
$$;

create function private.clean_code(code text) returns text language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(code, ''), '[^0-9A-Za-z]', '', 'g'))
$$;

create function private.clean_name(name text, longest int) returns text language plpgsql immutable set search_path = '' as $$
declare cleaned text := btrim(regexp_replace(coalesce(name, ''), '[[:cntrl:][:space:]]+', ' ', 'g'));
begin
  if char_length(cleaned) not between 1 and longest then raise exception 'bad_name'; end if;
  return cleaned;
end $$;

create function private.contact_hash(kind text, contact text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(kind || ':' || contact, 'UTF8')), 'hex')
$$;

-- Hashes of the email and phone the user has proved are theirs.
create function private.my_contacts(uid uuid) returns setof text language sql stable set search_path = '' as $$
  select private.contact_hash('email', lower(u.email)) from auth.users u
    where u.id = uid and u.email <> '' and u.email_confirmed_at is not null
  union all
  select private.contact_hash('phone', '+' || ltrim(u.phone, '+')) from auth.users u
    where u.id = uid and u.phone <> '' and u.phone_confirmed_at is not null
$$;

create function private.blocked_between(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker = x and blocked = y) or (blocker = y and blocked = x))
$$;

create function private.are_friends(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.friendships where a = least(x, y) and b = greatest(x, y))
$$;

create function private.share_group(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.group_members p join public.group_members q using (group_id)
    where p.member = x and q.member = y)
$$;

create function private.befriend(x uuid, y uuid) returns void language sql volatile set search_path = '' as $$
  insert into public.friendships (a, b) values (least(x, y), greatest(x, y)) on conflict do nothing
$$;

create function private.person(uid uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', id, 'name', name, 'color', color) from public.profiles where id = uid
$$;

-- One week's scores for a set of people, as the viewer may see them.
create function private.board(viewer uuid, people uuid[], for_week date) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'color', p.color,
      'score', coalesce(s.score, 0), 'planned', coalesce(s.planned, 0), 'done', coalesce(s.done, 0),
      'comeback', s.comeback, 'streak', coalesce(s.streak, 0),
      'cheered', exists (select 1 from public.cheers c
        where c.sender = viewer and c.receiver = p.id and c.day = (now() at time zone 'utc')::date)
    ) order by s.score desc nulls last, p.name), '[]'::jsonb)
  from public.profiles p
  left join public.weekly_scores s on s.member = p.id and s.week = for_week
  where p.id = any (people) and (p.id = viewer or not private.blocked_between(viewer, p.id))
$$;

-- Takes someone out of a group. The longest-standing member inherits it; an empty group is deleted.
create function private.leave(uid uuid, gid uuid) returns void language plpgsql volatile set search_path = '' as $$
declare heir uuid;
begin
  delete from public.group_members where group_id = gid and member = uid;
  select member into heir from public.group_members where group_id = gid order by joined_at, member limit 1;
  if heir is null then delete from public.groups where id = gid;
  else update public.groups set owner = heir where id = gid and owner = uid;
  end if;
end $$;

-- Profile -------------------------------------------------------------------------------------------

create function public.set_profile(display_name text, avatar_color int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  insert into public.profiles (id, name, color, friend_code)
  values (uid, private.clean_name(display_name, 30), avatar_color, private.new_code())
  on conflict (id) do update set name = excluded.name, color = excluded.color;
  return private.person(uid);
end $$;

create function public.new_friend_code() returns text language plpgsql security definer set search_path = '' as $$
declare code text;
begin
  update public.profiles set friend_code = private.new_code() where id = private.me() returning friend_code into code;
  return code;
end $$;

-- Everything the League tab shows, in one call.
create function public.my_league(for_week date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from public.profiles where id = uid) then return jsonb_build_object('me', null); end if;
  return jsonb_build_object(
    'me', private.person(uid) || (select jsonb_build_object('code', friend_code) from public.profiles where id = uid),
    'board', private.board(uid, array(
      select case when a = uid then b else a end from public.friendships where uid in (a, b)) || uid, for_week),
    'groups', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'mine', g.owner = uid,
        'members', (select count(*) from public.group_members n where n.group_id = g.id)) order by g.name), '[]'::jsonb)
      from public.groups g join public.group_members m on m.group_id = g.id where m.member = uid),
    'requests', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'from', private.person(i.sender))
        order by i.created_at desc), '[]'::jsonb)
      from public.invites i
      where i.contact_hash in (select private.my_contacts(uid)) and i.sender <> uid
        and i.created_at > now() - interval '60 days'
        and not private.are_friends(i.sender, uid) and not private.blocked_between(i.sender, uid)),
    'sent', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'hint', i.hint)
        order by i.created_at desc), '[]'::jsonb)
      from public.invites i where i.sender = uid and i.created_at > now() - interval '60 days'),
    'cheers', (select coalesce(jsonb_agg(private.person(c.sender) order by c.created_at desc), '[]'::jsonb)
      from public.cheers c where c.receiver = uid and c.created_at > now() - interval '24 hours'
        and not private.blocked_between(c.sender, uid)),
    'blocked', (select coalesce(jsonb_agg(private.person(b.blocked) order by b.created_at desc), '[]'::jsonb)
      from public.blocks b where b.blocker = uid)
  );
end $$;

create function public.submit_week(for_week date, score int, planned int, done int, comeback int, streak int) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.me();
begin
  -- This week and last week only, with a day either side for time zones.
  if for_week not between (now() at time zone 'utc')::date - 14 and (now() at time zone 'utc')::date + 1
    then raise exception 'bad_week'; end if;
  insert into public.weekly_scores as w (member, week, score, planned, done, comeback, streak)
  values (uid, for_week, submit_week.score, submit_week.planned, submit_week.done, submit_week.comeback, submit_week.streak)
  on conflict (member, week) do update set score = excluded.score, planned = excluded.planned, done = excluded.done,
    comeback = excluded.comeback, streak = excluded.streak, updated_at = now();
end $$;

-- Friends -------------------------------------------------------------------------------------------

-- The answer is the same whether or not the contact has an account, so this can't be used to look people up.
create function public.invite_contact(kind text, contact text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.me();
  cleaned text := lower(btrim(contact));
  masked text;
  hashed text;
begin
  delete from public.invites i where i.sender = uid and i.created_at < now() - interval '60 days';
  if kind = 'email' then
    if cleaned !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or char_length(cleaned) > 254 then raise exception 'bad_contact'; end if;
    masked := left(cleaned, 2) || '•••@' || split_part(cleaned, '@', 2);
  elsif kind = 'phone' then
    cleaned := regexp_replace(cleaned, '[[:space:]().-]', '', 'g');
    if cleaned !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'bad_contact'; end if;
    masked := left(cleaned, 3) || '•••' || right(cleaned, 3);
  else raise exception 'bad_contact';
  end if;
  hashed := private.contact_hash(kind, cleaned);
  if hashed in (select private.my_contacts(uid)) then raise exception 'own_contact'; end if;
  if (select count(*) from public.invites i where i.sender = uid) >= 50 then raise exception 'too_many_invites'; end if;
  insert into public.invites (sender, kind, contact_hash, hint) values (uid, invite_contact.kind, hashed, masked)
  on conflict (sender, contact_hash) do update set created_at = now();
end $$;

create function public.cancel_invite(invite uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.invites where id = invite and sender = private.me();
end $$;

create function public.answer_invite(invite uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.me(); other uuid;
begin
  delete from public.invites i where i.id = invite and i.contact_hash in (select private.my_contacts(uid)) returning i.sender into other;
  if other is null then raise exception 'invite_gone'; end if;
  if accept and other <> uid and not private.blocked_between(uid, other) then perform private.befriend(uid, other); end if;
end $$;

create function public.add_by_code(code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.me(); other uuid;
begin
  select id into other from public.profiles where friend_code = private.clean_code(code);
  if other = uid then raise exception 'own_code'; end if;
  if other is null or private.blocked_between(uid, other) then raise exception 'code_not_found'; end if;
  perform private.befriend(uid, other);
  return private.person(other);
end $$;

create function public.remove_friend(person uuid) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.me();
begin
  delete from public.friendships where a = least(uid, person) and b = greatest(uid, person);
end $$;

create function public.block_person(person uuid) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.me();
begin
  if not private.are_friends(uid, person) and not private.share_group(uid, person)
    and not exists (select 1 from public.invites i where i.sender = person and i.contact_hash in (select private.my_contacts(uid)))
    then raise exception 'not_connected'; end if;
  insert into public.blocks (blocker, blocked) values (uid, person) on conflict do nothing;
  delete from public.friendships where a = least(uid, person) and b = greatest(uid, person);
end $$;

create function public.unblock_person(person uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.blocks where blocker = private.me() and blocked = person;
end $$;

create function public.report_person(person uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.me();
begin
  if not private.are_friends(uid, person) and not private.share_group(uid, person) then raise exception 'not_connected'; end if;
  if (select count(*) from public.reports where reporter = uid and created_at > now() - interval '1 day') >= 20
    then raise exception 'too_many_reports'; end if;
  insert into public.reports (reporter, reported, reason) values (uid, person, why);
end $$;

create function public.cheer(person uuid) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.me();
begin
  if private.blocked_between(uid, person) or not (private.are_friends(uid, person) or private.share_group(uid, person))
    then raise exception 'not_connected'; end if;
  insert into public.cheers (sender, receiver, day) values (uid, person, (now() at time zone 'utc')::date) on conflict do nothing;
end $$;

-- Groups --------------------------------------------------------------------------------------------

create function public.create_group(group_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.me(); gid uuid;
begin
  if (select count(*) from public.groups where owner = uid) >= 20 then raise exception 'too_many_groups'; end if;
  insert into public.groups (name, join_code, owner) values (private.clean_name(group_name, 40), private.new_code(), uid) returning id into gid;
  insert into public.group_members (group_id, member) values (gid, uid);
  return gid;
end $$;

create function public.join_group(code text) returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.me(); gid uuid;
begin
  select id into gid from public.groups where join_code = private.clean_code(code) for update;
  if gid is null then raise exception 'code_not_found'; end if;
  if exists (select 1 from public.group_members where group_id = gid and member = uid) then return gid; end if;
  if (select count(*) from public.group_members where group_id = gid) >= 50 then raise exception 'group_full'; end if;
  insert into public.group_members (group_id, member) values (gid, uid);
  return gid;
end $$;

create function public.group_detail(gid uuid, for_week date) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.me();
begin
  if not exists (select 1 from public.group_members where group_id = gid and member = uid) then raise exception 'not_a_member'; end if;
  return (select jsonb_build_object('id', g.id, 'name', g.name, 'code', g.join_code, 'mine', g.owner = uid, 'owner', g.owner,
      'board', private.board(uid, array(select member from public.group_members where group_id = gid), for_week))
    from public.groups g where g.id = gid);
end $$;

create function public.leave_group(gid uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.leave(private.me(), gid);
end $$;

create function public.rename_group(gid uuid, group_name text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.groups set name = private.clean_name(group_name, 40) where id = gid and owner = private.me();
  if not found then raise exception 'not_owner'; end if;
end $$;

create function public.new_group_code(gid uuid) returns text language plpgsql security definer set search_path = '' as $$
declare code text;
begin
  update public.groups set join_code = private.new_code() where id = gid and owner = private.me() returning join_code into code;
  if code is null then raise exception 'not_owner'; end if;
  return code;
end $$;

-- Also changes the join code, so a removed member can't walk straight back in.
create function public.remove_member(gid uuid, person uuid) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.me();
begin
  if person = uid or not exists (select 1 from public.groups where id = gid and owner = uid) then raise exception 'not_owner'; end if;
  delete from public.group_members where group_id = gid and member = person;
  update public.groups set join_code = private.new_code() where id = gid;
end $$;

-- Backups and account -------------------------------------------------------------------------------

create function public.save_backup(data jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.me();
begin
  if octet_length(save_backup.data::text) > 5000000 then raise exception 'backup_too_big'; end if;
  insert into public.backups (member, data) values (uid, save_backup.data)
  on conflict (member) do update set data = excluded.data, updated_at = now();
end $$;

create function public.load_backup() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  return (select jsonb_build_object('data', b.data, 'updated_at', b.updated_at) from public.backups b where b.member = private.me());
end $$;

create function public.delete_backup() returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.backups where member = private.me();
end $$;

-- Removes the account and everything tied to it. Groups pass to another member first.
create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); gid uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  for gid in select group_id from public.group_members where member = uid loop perform private.leave(uid, gid); end loop;
  delete from auth.users where id = uid;
end $$;

-- Only signed-in users may call these. Supabase grants new functions to everyone, so take that back first.
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
    'set_profile', 'new_friend_code', 'my_league', 'submit_week', 'invite_contact', 'cancel_invite', 'answer_invite',
    'add_by_code', 'remove_friend', 'block_person', 'unblock_person', 'report_person', 'cheer', 'create_group',
    'join_group', 'group_detail', 'leave_group', 'rename_group', 'new_group_code', 'remove_member', 'save_backup',
    'load_backup', 'delete_backup', 'delete_account')
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
