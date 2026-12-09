// Admin users and sessions. Users live in the admin_users table and are added only by the
// developer (backend/users.mjs). Passwords are hashed with scrypt; the session is a signed,
// HttpOnly cookie that a password reset, disabling the user or `signout` invalidates.
import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const COOKIE = 'sst_admin';
const SESSION_SECONDS = 8 * 60 * 60;
const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const WINDOW = "interval '15 minutes'";
export const USERNAME = /^[a-z0-9][a-z0-9._-]{1,31}$/;
// Failed sign-ins allowed per 15 minutes: per username from one address, and per address.
const LIMITS = { login: 5, ip: 20 };

const equal = (left, right) => left.length === right.length && timingSafeEqual(Buffer.from(left), Buffer.from(right));

function secret() {
  const value = process.env.ADMIN_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error('ADMIN_SESSION_SECRET must be at least 32 characters');
  return value;
}
const sign = (value) => createHmac('sha256', secret()).update(value).digest('base64url');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 32, COST);
  return `scrypt$${COST.N}$${COST.r}$${COST.p}$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, N, r, p, salt, hash] = String(stored).split('$');
  if (scheme !== 'scrypt' || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const actual = await scrypt(password, Buffer.from(salt, 'base64url'), expected.length,
    { N: Number(N), r: Number(r), p: Number(p), maxmem: COST.maxmem });
  return timingSafeEqual(actual, expected);
}

/** A strong random password for the developer to hand over: 16 letters, digits, - and _. */
export const newPassword = () => randomBytes(12).toString('base64url');

// Checked against when the username does not exist, so a wrong username takes as long as a wrong password.
let decoy;
const decoyHash = () => (decoy ??= hashPassword(randomBytes(16).toString('hex')));

function clientAddress(request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}

function cookie(request, value, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' || process.env.VERCEL ? '; Secure' : '';
  return `${COOKIE}=${value}; Max-Age=${maxAge}; Path=/api; HttpOnly; SameSite=Strict${secure}`;
}

export const signOutCookie = (request) => cookie(request, '', 0);

/** The signed-in user ({ id, username, name }) or null. */
export async function currentUser(request, sql) {
  const session = request.headers.get('cookie')?.match(/(?:^|;\s*)sst_admin=([\w-]+\.[\w-]+)/)?.[1];
  if (!session) return null;
  const [payload, proof] = session.split('.');
  if (!equal(sign(payload), proof)) return null;
  const { user, version, expires } = JSON.parse(Buffer.from(payload, 'base64url').toString());
  if (!(expires > Date.now())) return null;
  const [row] = await sql(`SELECT id, username, name FROM admin_users
    WHERE id = $1::uuid AND session_version = $2::int AND NOT disabled`, [user, String(version)]);
  return row ? { id: row[0], username: row[1], name: row[2] } : null;
}

/**
 * Checks a sign-in. Returns { user, cookie } on success, or { error, status }. Too many failures
 * from one address lock that address (and that username from it) for 15 minutes.
 */
export async function signIn(request, input, sql) {
  const username = typeof input?.username === 'string' ? input.username.trim().toLowerCase() : '';
  const password = typeof input?.password === 'string' ? input.password : '';
  const ip = clientAddress(request);
  const keys = [`login:${ip}:${username}`, `ip:${ip}`];
  const recent = await sql(`SELECT key, failures FROM admin_sign_in_failures
    WHERE key IN ($1, $2) AND first_failure > now() - ${WINDOW}`, keys);
  if (recent.some(([key, failures]) => Number(failures) >= (key.startsWith('ip:') ? LIMITS.ip : LIMITS.login))) {
    return { error: 'Too many attempts. Wait 15 minutes, then try again.', status: 429 };
  }
  const [row] = USERNAME.test(username) && password.length <= 256
    ? await sql('SELECT id, username, name, password_hash, session_version, disabled FROM admin_users WHERE username = $1', [username])
    : [];
  const matches = await verifyPassword(password, row ? row[3] : await decoyHash());
  if (!row || !matches || row[5] === 't') {
    await sql(`INSERT INTO admin_sign_in_failures (key, failures, first_failure) VALUES ($1, 1, now()), ($2, 1, now())
      ON CONFLICT (key) DO UPDATE SET
        failures = CASE WHEN admin_sign_in_failures.first_failure > now() - ${WINDOW} THEN admin_sign_in_failures.failures + 1 ELSE 1 END,
        first_failure = CASE WHEN admin_sign_in_failures.first_failure > now() - ${WINDOW} THEN admin_sign_in_failures.first_failure ELSE now() END`,
    keys);
    return { error: 'Check your username and password.', status: 401 };
  }
  await sql(`DELETE FROM admin_sign_in_failures WHERE key = $1 OR first_failure < now() - interval '1 day'`, [keys[0]]);
  const payload = Buffer.from(JSON.stringify({
    user: row[0], version: Number(row[4]), expires: Date.now() + SESSION_SECONDS * 1000,
  })).toString('base64url');
  return {
    user: { id: row[0], username: row[1], name: row[2] },
    cookie: cookie(request, `${payload}.${sign(payload)}`, SESSION_SECONDS),
  };
}
