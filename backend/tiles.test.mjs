import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleAdminRequest } from './admin.mjs';
import { hashPassword } from './auth.mjs';
import { query } from './neon.mjs';
import { presign, storageConfig } from './storage.mjs';
import { handleTileRequest } from './tiles.mjs';

Object.assign(process.env, {
  ADMIN_SESSION_SECRET: 'local-test-only-secret-0123456789abcdef',
  STORAGE_ENDPOINT: 'https://account.r2.cloudflarestorage.com',
  STORAGE_BUCKET: 'tiles-test',
  STORAGE_ACCESS_KEY_ID: 'test-key',
  STORAGE_SECRET_ACCESS_KEY: 'test-secret',
  MEDIA_PUBLIC_URL: 'https://media.test/',
});

const USER = '5d1d3f39-7c1f-4d55-8b4d-1f2f3a4b5c6d';
const PHOTO = '7766f472-e08a-4bbd-9fb2-85775c4be76e';
const RECORD = 'c27e09e0-cf57-4a6a-83dc-eb47c3c97b0c';
const PASSWORD = 'local-test-password';
const hash = await hashPassword(PASSWORD);

/** A stand-in for Neon: each [pattern, reply] answers the first query it matches; every call is kept. */
function fakeSql(...handlers) {
  const calls = [];
  const sql = async (text, params = []) => {
    calls.push({ text, params });
    for (const [pattern, reply] of handlers) if (pattern.test(text)) return reply(params, text);
    return [];
  };
  return Object.assign(sql, { calls });
}

const users = [/FROM admin_users/, () => [[USER, 'manager', 'Shop Manager', hash, '1', 'f']]];
const request = (path, action, payload, cookie = '', headers = {}) => new Request(`http://localhost/api/${path}?action=${action}`,
  payload === undefined ? { headers: { cookie } } : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Request': '1', cookie, ...headers },
    body: JSON.stringify(payload),
  });

async function signedInCookie() {
  const response = await handleAdminRequest(request('admin', 'signin', { username: 'Manager ', password: PASSWORD }), fakeSql(users));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { user: { username: 'manager', name: 'Shop Manager' } });
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /^sst_admin=[\w-]+\.[\w-]+; Max-Age=28800; Path=\/api; HttpOnly; SameSite=Strict/);
  return cookie.split(';')[0];
}

test('sign-in checks the password, sets a session cookie and locks out repeated failures', async () => {
  const cookie = await signedInCookie();
  const session = await handleAdminRequest(request('admin', 'session', undefined, cookie), fakeSql(users));
  assert.deepEqual(await session.json(), { user: { username: 'manager', name: 'Shop Manager' } });

  const failures = fakeSql(users);
  const wrong = await handleAdminRequest(request('admin', 'signin', { username: 'manager', password: 'nope' }), failures);
  assert.equal(wrong.status, 401);
  assert.ok(failures.calls.some(({ text }) => /INSERT INTO admin_sign_in_failures/.test(text)));

  const unknown = await handleAdminRequest(request('admin', 'signin', { username: 'ghost', password: 'nope' }), fakeSql());
  assert.equal(unknown.status, 401);

  const locked = fakeSql([/FROM admin_sign_in_failures/, ([key]) => [[key, '5']]], users);
  const blocked = await handleAdminRequest(request('admin', 'signin', { username: 'manager', password: PASSWORD }), locked);
  assert.equal(blocked.status, 429);
  assert.ok(!locked.calls.some(({ text }) => /FROM admin_users/.test(text)), 'a locked address never checks the password');

  const signedOutUser = await handleAdminRequest(request('admin', 'session', undefined, cookie), fakeSql());
  assert.deepEqual(await signedOutUser.json(), { user: null }, 'a reset or disabled user loses the session');
  const tampered = cookie.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A'));
  assert.deepEqual(await (await handleAdminRequest(request('admin', 'session', undefined, tampered), fakeSql(users))).json(), { user: null });
});

test('writes need the admin header and a session', async () => {
  const noHeader = new Request('http://localhost/api/tiles?action=save', { method: 'POST', body: '{}' });
  assert.equal((await handleTileRequest(noHeader, fakeSql())).status, 405);
  assert.equal((await handleTileRequest(request('tiles', 'save', {}), fakeSql())).status, 401);
  assert.equal((await handleTileRequest(request('tiles', 'staff', undefined), fakeSql())).status, 401);
});

test('saving publishes with a version check and returns photo addresses', async () => {
  const cookie = await signedInCookie();
  const draft = {
    id: RECORD, version: 3, sku: 'sss-10', area: 'living-room', category: 'floor', photos: [PHOTO], cover: PHOTO,
    combinations: [{ size: '600x600', finish: 'matt', photo: null }, { size: '600x600', finish: 'glossy', photo: PHOTO }],
  };
  assert.equal((await handleTileRequest(request('tiles', 'save', { ...draft, cover: null, publish: true }, cookie), fakeSql(users))).status, 400);
  assert.equal((await handleTileRequest(request('tiles', 'save', {
    ...draft, combinations: [draft.combinations[0], draft.combinations[0]],
  }, cookie), fakeSql(users))).status, 400);

  const sql = fakeSql(users, [/UPDATE tile_uploads/, (args) => {
    assert.equal(args[1], 'SSS-10');
    assert.equal(args[3], 'true');
    assert.deepEqual(JSON.parse(args[2]).combinations, draft.combinations);
    return [[RECORD, args[1], args[2], 't', 'f', '4',
      JSON.stringify({ [PHOTO]: [`tiles/${PHOTO}/display.jpg`, `tiles/${PHOTO}/master.jpg`] })]];
  }]);
  const published = await handleTileRequest(request('tiles', 'save', { ...draft, publish: true }, cookie), sql);
  assert.equal(published.status, 200);
  const body = await published.json();
  assert.equal(body.locked, true);
  assert.deepEqual(body.media[PHOTO], {
    display: `https://media.test/tiles/${PHOTO}/display.jpg`,
    master: `https://media.test/tiles/${PHOTO}/master.jpg`,
  });
  const update = sql.calls.find(({ text }) => /UPDATE tile_uploads/.test(text)).text;
  assert.match(update, /version = \$6::int/);
  assert.match(update, /published IS NULL OR sku = \$2/);
  assert.match(update, /FROM media WHERE ready/);
  assert.equal((await handleTileRequest(request('tiles', 'save', draft, cookie), fakeSql(users))).status, 409);
});

test('photos upload through signed links and are checked before use', async (t) => {
  const cookie = await signedInCookie();
  const started = fakeSql(users);
  const start = await handleTileRequest(request('tiles', 'photo-start', { width: 1600, height: 1200 }, cookie), started);
  assert.equal(start.status, 201);
  const { id, upload } = await start.json();
  assert.match(upload.master, new RegExp(`^https://account\\.r2\\.cloudflarestorage\\.com/tiles-test/tiles/${id}/master\\.jpg\\?X-Amz-`));
  assert.match(upload.display, /X-Amz-SignedHeaders=content-type%3Bhost&X-Amz-Signature=[0-9a-f]{64}$/);
  assert.deepEqual(started.calls.at(-1).params.slice(1), [`tiles/${id}/master.jpg`, `tiles/${id}/display.jpg`, '1600', '1200']);

  const recrop = await handleTileRequest(request('tiles', 'photo-start', { width: 800, height: 600, from: PHOTO }, cookie),
    fakeSql(users, [/SELECT master_key FROM media/, () => [[`tiles/${PHOTO}/master.jpg`]]]));
  const recropped = await recrop.json();
  assert.equal(recropped.upload.master, undefined, 'a recrop reuses the original master file');
  assert.equal((await handleTileRequest(request('tiles', 'photo-start', { width: 0, height: 600 }, cookie), fakeSql(users))).status, 400);

  // Storage answers: the display copy is a real JPEG, the master is too big.
  const removed = [];
  t.mock.method(globalThis, 'fetch', async (url, options = {}) => {
    const path = new URL(url).pathname;
    if (options.method === 'DELETE') { removed.push(path); return new Response(null, { status: 204 }); }
    assert.equal(options.headers.range, 'bytes=0-2');
    const size = path.endsWith('master.jpg') ? 5000000 : 120000;
    return new Response(new Uint8Array([0xff, 0xd8, 0xff]), {
      status: 206, headers: { 'Content-Type': 'image/jpeg', 'Content-Range': `bytes 0-2/${size}` },
    });
  });
  const keys = [/SELECT master_key, display_key FROM media/, () => [[`tiles/${id}/master.jpg`, `tiles/${id}/display.jpg`]]];
  const rejected = fakeSql(users, keys);
  assert.equal((await handleTileRequest(request('tiles', 'photo-finish', { id }, cookie), rejected)).status, 400);
  assert.deepEqual(removed.sort(), [`/tiles-test/tiles/${id}/display.jpg`, `/tiles-test/tiles/${id}/master.jpg`]);
  assert.ok(rejected.calls.some(({ text }) => /DELETE FROM media/.test(text)));

  const recropKeys = [/SELECT master_key, display_key FROM media/, () => [[`tiles/${PHOTO}/master.jpg`, `tiles/${recropped.id}/display.jpg`]]];
  const accepted = fakeSql(users, recropKeys);
  const finish = await handleTileRequest(request('tiles', 'photo-finish', { id: recropped.id }, cookie), accepted);
  assert.equal(finish.status, 200, 'only the new display copy is checked for a recrop');
  assert.deepEqual(await finish.json(), {
    id: recropped.id,
    display: `https://media.test/tiles/${recropped.id}/display.jpg`,
    master: `https://media.test/tiles/${PHOTO}/master.jpg`,
  });
  assert.ok(accepted.calls.some(({ text }) => /UPDATE media SET ready = true/.test(text)));
});

test('the public catalogue lists published SKUs with their photo addresses', async () => {
  const published = JSON.stringify({ area: 'kitchen', category: 'wall', photos: [PHOTO], cover: PHOTO, combinations: [] });
  const response = await handleTileRequest(new Request('http://localhost/api/tiles?action=catalogue'),
    fakeSql([/FROM tile_uploads t/, () => [['SSS-10', published, JSON.stringify({ [PHOTO]: `tiles/${PHOTO}/display.jpg` })]]]));
  const [tile] = await response.json();
  assert.equal(tile.sku, 'SSS-10');
  assert.deepEqual(tile.media, { [PHOTO]: `https://media.test/tiles/${PHOTO}/display.jpg` });
  const absent = await handleTileRequest(new Request('http://localhost/api/tiles?action=catalogue&sku=ABSENT'), fakeSql());
  assert.equal(absent.status, 404);
});

test('storage links match the AWS Signature Version 4 example', () => {
  const config = storageConfig({
    STORAGE_ENDPOINT: 'https://s3.amazonaws.com', STORAGE_BUCKET: 'examplebucket', STORAGE_REGION: 'us-east-1',
    STORAGE_ACCESS_KEY_ID: 'AKIAIOSFODNN7EXAMPLE', STORAGE_SECRET_ACCESS_KEY: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  });
  // From the Amazon S3 documentation, "Authenticating Requests: Using Query Parameters".
  const url = presign(config, 'GET', 'test.txt', { expires: 86400, now: new Date('2013-05-24T00:00:00Z') });
  assert.equal(url, 'https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256'
    + '&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20130524T000000Z'
    + '&X-Amz-Expires=86400&X-Amz-SignedHeaders=host'
    + '&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404');
});

test('Neon requests use the regional SQL endpoint and pass parameterized values', async (t) => {
  const dsn = 'postgresql://user:pass@ep-sample-pooler.ap-south-1.aws.neon.tech/database?sslmode=require';
  process.env.DATABASE_URL = dsn;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.ap-south-1.aws.neon.tech/sql');
    assert.equal(options.headers['Neon-Connection-String'], dsn);
    assert.deepEqual(JSON.parse(options.body), { query: 'SELECT $1::text', params: ['tile'] });
    return Response.json({ rows: [['tile']] });
  });
  assert.deepEqual(await query('SELECT $1::text', ['tile']), [['tile']]);
});
