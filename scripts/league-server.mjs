// The league on your own computer: a real database in memory behind the same web addresses Supabase uses.
// For development only. It accepts the code it prints, forgets everything when it stops, and listens on this machine alone.
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { openLeagueDb } from './league-db.mjs';

const PORT = Number(process.env.PORT ?? 54321);
const CODE = '123456';
const { db, rpc, addUser } = await openLeagueDb();
const refreshTokens = new Map();

const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const newSession = async (id) => {
  const { rows: [user] } = await db.query('select id, email, phone from auth.users where id = $1', [id]);
  const now = Math.floor(Date.now() / 1000);
  const refresh_token = randomBytes(12).toString('hex');
  refreshTokens.set(refresh_token, id);
  return {
    access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: id, role: 'authenticated', exp: now + 3600 })}.local`,
    token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token,
    user: { ...user, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
  };
};
const userOf = (req) => {
  try {
    return JSON.parse(Buffer.from((req.headers.authorization ?? '').split('.')[1], 'base64url')).sub ?? null;
  } catch {
    return null;
  }
};
const findUser = async ({ email, phone }) => {
  const digits = phone?.replace(/^\+/, '') ?? null;
  const { rows } = await db.query('select id from auth.users where email = $1::text or phone = $2::text', [email ?? null, digits]);
  return rows[0]?.id ?? addUser({ email, phone: digits });
};

async function handle(req, url, body) {
  switch (url.pathname) {
    case '/auth/v1/otp':
      console.log(`Code for ${body.email ?? body.phone}: ${CODE}`);
      return [200, {}];
    case '/auth/v1/verify':
      return body.token === CODE ? [200, await newSession(await findUser(body))] : [403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' }];
    case '/auth/v1/token': {
      const id = refreshTokens.get(body.refresh_token);
      return id ? [200, await newSession(id)] : [400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }];
    }
    case '/auth/v1/logout':
      return [204, null];
  }
  const name = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/)?.[1];
  if (!name) return [404, { message: 'not found' }];
  try {
    return [200, (await rpc(userOf(req), name, body)) ?? null];
  } catch (e) {
    return [400, { code: e.code ?? 'P0001', message: e.message }];
  }
}

if (process.argv.includes('--demo')) {
  const week = (await db.query(`select date_trunc('week', now())::date::text as w`)).rows[0].w;
  const people = [['Meera Shah', 'meera', 92, 14, 13, 95, 21], ['Dev Patel', 'dev', 78, 10, 8, 100, 4], ['Sana Khan', 'sana', 61, 18, 12, 72, 2], ['Tom Reed', 'tom', 40, 2, 1, null, 1]];
  const ids = [];
  for (const [i, [name, email, score, planned, done, comeback, streak]] of people.entries()) {
    const id = await addUser({ email: `${email}@example.com` });
    ids.push(id);
    await rpc(id, 'set_profile', { display_name: name, avatar_color: i + 1 });
    await rpc(id, 'submit_week', { for_week: week, score, planned, done, comeback, streak });
    if (i < 2) await rpc(id, 'invite_contact', { kind: 'email', contact: 'you@example.com' });
  }
  const gid = await rpc(ids[2], 'create_group', { group_name: 'Morning crew' });
  const { code } = await rpc(ids[2], 'group_detail', { gid, for_week: week });
  await rpc(ids[3], 'join_group', { code });
  console.log(`Demo: sign in as you@example.com to find 2 friend requests. Group code: ${code}`);
}

createServer((req, res) => {
  // Lets the web app on this computer in, and no other website.
  const { origin = '' } = req.headers;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    res.setHeader('access-control-allow-origin', origin);
    res.setHeader('access-control-allow-headers', req.headers['access-control-request-headers'] ?? '*');
    res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  let raw = '';
  req.on('data', (chunk) => (raw += chunk));
  req.on('end', async () => {
    const url = new URL(req.url, 'http://localhost');
    let status, body;
    try {
      [status, body] = await handle(req, url, raw ? JSON.parse(raw) : {});
    } catch (e) {
      [status, body] = [500, { message: String(e.message) }];
    }
    if (process.env.VERBOSE) console.log(status, url.pathname, status >= 400 ? body.message ?? body.msg : '');
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(status === 204 ? undefined : JSON.stringify(body));
  });
}).listen(PORT, '127.0.0.1', () => console.log(`League server on http://127.0.0.1:${PORT}. Every sign-in code is ${CODE}.`));
