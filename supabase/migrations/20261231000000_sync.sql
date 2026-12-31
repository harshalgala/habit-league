-- Keeps a member's habits the same on their phone and on the web.
-- This replaces the one-way online backup from the first migration.
--
-- Each row is one small piece of text the app wrote: a habit, or one day of it. A deleted row stays as an
-- empty marker, so a device that was away learns about it. `seq` goes up by one with every change, which lets a
-- device ask for only what it has not seen. The app does the merging; the server only refuses a change made
-- without having seen the latest one.

drop function public.save_backup(jsonb);
drop function public.load_backup();
drop function public.delete_backup();
drop table public.backups;

create table public.sync_copies (
  member uuid primary key references auth.users (id) on delete cascade,
  -- Changes when the copy is erased and started again, so older devices notice.
  id uuid not null default gen_random_uuid(),
  seq bigint not null default 0,
  updated_at timestamptz not null default now()
);

create table public.sync_rows (
  member uuid not null references public.sync_copies (member) on delete cascade,
  -- Empty for the settings that belong to the person.
  habit text not null check (char_length(habit) <= 64),
  -- Empty for the habit itself.
  day text not null check (day = '' or day ~ '^\d{4}-\d{2}-\d{2}$'),
  value text check (char_length(value) <= 20000),
  seq bigint not null,
  primary key (member, habit, day)
);
create index sync_rows_seq on public.sync_rows (member, seq);

alter table public.sync_copies enable row level security;
alter table public.sync_rows enable row level security;
revoke all on public.sync_copies, public.sync_rows from anon, authenticated;

-- What a device should know before it asks about syncing: null when nothing is kept yet.
create function public.sync_status() returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  return (select jsonb_build_object('habits', (
      select count(*) from public.sync_rows r where r.member = uid and r.day = '' and r.habit <> '' and r.value is not null))
    from public.sync_copies c where c.member = uid);
end $$;

-- `changes` is a list of [habit, day, value]. They are stored only if the device has seen everything up to `since`;
-- otherwise nothing is written and the newer rows come back, for the app to merge and try again.
-- `copy` is null the first time.
create function public.sync(copy uuid, since bigint, changes jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); mine public.sync_copies;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if since is null or jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 5000 then raise exception 'bad_sync'; end if;
  if sync.copy is null then insert into public.sync_copies (member) values (uid) on conflict do nothing; end if;
  -- The lock makes two devices take turns.
  select * into mine from public.sync_copies c where c.member = uid for update;
  if not found or mine.id <> coalesce(sync.copy, mine.id) or mine.seq < since then return jsonb_build_object('gone', true); end if;

  if mine.seq > since then
    return jsonb_build_object('copy', mine.id, 'seq', mine.seq, 'applied', false, 'rows', (
      select coalesce(jsonb_agg(jsonb_build_array(r.habit, r.day, r.value) order by r.habit, r.day), '[]')
      from public.sync_rows r where r.member = uid and r.seq > since));
  end if;

  if jsonb_array_length(changes) > 0 then
    mine.seq := mine.seq + 1;
    -- A deleted habit takes its days with it.
    update public.sync_rows r set value = null, seq = mine.seq
      where r.member = uid and r.day <> '' and r.value is not null and r.habit in (
        select c ->> 0 from jsonb_array_elements(changes) c where c ->> 1 = '' and c ->> 2 is null);
    insert into public.sync_rows as r (member, habit, day, value, seq)
      select uid, c ->> 0, c ->> 1, c ->> 2, mine.seq from jsonb_array_elements(changes) c
      on conflict (member, habit, day) do update set value = excluded.value, seq = excluded.seq;
    if (select count(*) from public.sync_rows r where r.member = uid) > 200000 then raise exception 'sync_too_big'; end if;
    update public.sync_copies c set seq = mine.seq, updated_at = now() where c.member = uid;
  end if;
  return jsonb_build_object('copy', mine.id, 'seq', mine.seq, 'applied', true, 'rows', '[]'::jsonb);
end $$;

create function public.erase_sync() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from public.sync_copies where member = auth.uid();
end $$;

revoke execute on function public.sync_status(), public.sync(uuid, bigint, jsonb), public.erase_sync() from public, anon;
grant execute on function public.sync_status(), public.sync(uuid, bigint, jsonb), public.erase_sync() to authenticated;
