import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

const SESSION_SECONDS = 8 * 60 * 60;
const COOKIE = 'sst_tiles';
const digest = (value) => createHash('sha256').update(value).digest('hex');
const signature = (value) => createHmac('sha256', process.env.TILE_SESSION_SECRET).update(value).digest('base64url');
const equal = (left, right) => left.length === right.length && timingSafeEqual(Buffer.from(left), Buffer.from(right));

function accounts() {
  return JSON.parse(process.env.TILE_STAFF_ACCOUNTS ?? '{}');
}

export function matchesStaff(username, passcode) {
  if (!process.env.TILE_SESSION_SECRET || typeof username !== 'string' || typeof passcode !== 'string') return false;
  const list = accounts();
  return Object.hasOwn(list, username) && /^[a-f0-9]{64}$/.test(list[username]) && equal(list[username], digest(passcode));
}

export function currentStaff(request) {
  const session = request.headers.get('cookie')?.match(/(?:^|;\s*)sst_tiles=([\w.-]+)/)?.[1];
  if (!session || !process.env.TILE_SESSION_SECRET) return null;
  const [payload, proof] = session.split('.');
  if (!proof || !equal(signature(payload), proof)) return null;
  const { username, expires, account } = JSON.parse(Buffer.from(payload, 'base64url').toString());
  const list = accounts();
  return expires > Date.now() && Object.hasOwn(list, username) && signature(list[username]) === account ? username : null;
}

export function staffCookie(request, username = null) {
  const value = username ? Buffer.from(JSON.stringify({
    username,
    expires: Date.now() + SESSION_SECONDS * 1000,
    account: signature(accounts()[username]),
  })).toString('base64url') : '';
  const signed = value ? `${value}.${signature(value)}` : '';
  const secure = new URL(request.url).protocol === 'https:' || process.env.VERCEL ? '; Secure' : '';
  return `${COOKIE}=${signed}; Max-Age=${username ? SESSION_SECONDS : 0}; Path=/api/tiles; HttpOnly; SameSite=Strict${secure}`;
}
