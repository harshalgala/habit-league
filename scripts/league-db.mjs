// A real Postgres in memory with the parts of Supabase the migrations rely on. Used by the tests and the local server.
import { PGlite } from '@electric-sql/pglite';
import { readdir, readFile } from 'node:fs/promises';

const migrations = new URL('../supabase/migrations/', import.meta.url);

const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  grant usage on schema auth, public to anon, authenticated;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text unique, phone text unique,
    email_confirmed_at timestamptz, phone_confirmed_at timestamptz
  );
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`;

export async function openLeagueDb() {
  const db = await PGlite.create();
  await db.exec(SUPABASE);
  for (const file of (await readdir(migrations)).sort()) await db.exec(await readFile(new URL(file, migrations), 'utf8'));

  /** Runs statements as a signed-in user, or as an anonymous visitor when `uid` is null. */
  const as = (uid, work) =>
    db.transaction(async (tx) => {
      await tx.query(`select set_config('request.uid', $1, true)`, [uid ?? '']);
      await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`);
      return work(tx);
    });

  /** Calls a function the way the app does, with named arguments. */
  const rpc = (uid, name, args = {}) => {
    if (!/^[a-z_]+$/.test(name) || !Object.keys(args).every((k) => /^[a-z_]+$/.test(k))) throw new Error('bad_call');
    const keys = Object.keys(args);
    const values = keys.map((k) => (typeof args[k] === 'object' && args[k] ? JSON.stringify(args[k]) : args[k]));
    return as(uid, async (tx) => {
      const { rows } = await tx.query(`select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as result`, values);
      return rows[0].result;
    });
  };

  const addUser = async ({ email = null, phone = null, confirmed = true }) => {
    const { rows } = await db.query(
      `insert into auth.users (email, phone, email_confirmed_at, phone_confirmed_at)
       values ($1::text, $2::text, case when $3::bool and $1::text is not null then now() end, case when $3::bool and $2::text is not null then now() end) returning id`,
      [email, phone, confirmed],
    );
    return rows[0].id;
  };

  return { db, as, rpc, addUser };
}
