import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { handleTileRequest } from './tiles.mjs';
import { query } from './neon.mjs';

const base = 'http://localhost/api/tiles';
const image = '7766f472-e08a-4bbd-9fb2-85775c4be76e';
const record = 'c27e09e0-cf57-4a6a-83dc-eb47c3c97b0c';
const post = (action, payload, cookie = '') => new Request(`${base}?action=${action}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Tile-Request': 'staff', Cookie: cookie },
  body: JSON.stringify(payload),
});

test('staff writes require a session and preserve exact variants when publishing', async () => {
  process.env.TILE_SESSION_SECRET = 'local-test-only';
  const passcode = 'local-test-passcode';
  process.env.TILE_STAFF_ACCOUNTS = JSON.stringify({ manager: createHash('sha256').update(passcode).digest('hex') });
  const draft = {
    id: record, version: 3, sku: 'sss-10', area: 'living-room', category: 'floor', photos: [image],
    cover: image, combinations: [
      { size: '600x600', finish: 'matt', photo: null },
      { size: '600x600', finish: 'glossy', photo: image },
    ],
  };
  assert.equal((await handleTileRequest(post('save', draft))).status, 401);
  const session = await handleTileRequest(post('signin', { username: 'manager', passcode }));
  assert.equal(session.status, 200);
  const cookie = session.headers.get('set-cookie').split(';')[0];
  assert.equal((await handleTileRequest(post('save', { ...draft, cover: null, publish: true }, cookie))).status, 400);
  assert.equal((await handleTileRequest(post('save', {
    ...draft, combinations: [draft.combinations[0], draft.combinations[0]], publish: true,
  }, cookie))).status, 400);
  const published = await handleTileRequest(post('save', { ...draft, publish: true }, cookie), async (sql, args) => {
    assert.match(sql, /version = \$6::int/);
    assert.match(sql, /published IS NULL OR sku = \$2/);
    assert.equal(args[1], 'SSS-10');
    assert.equal(args[3], 'true');
    assert.deepEqual(JSON.parse(args[2]).combinations, draft.combinations);
    return [[record, args[1], args[2], 't', 'f', '4']];
  });
  assert.equal(published.status, 200);
  assert.equal((await published.json()).locked, true);
  assert.equal((await handleTileRequest(post('save', draft, cookie), async () => [])).status, 409);
});

test('a private photo master requires staff while archived SKUs give a useful 404', async () => {
  const lookup = await handleTileRequest(new Request(`${base}?action=catalogue&sku=ABSENT`), async () => []);
  assert.equal(lookup.status, 404);
  const master = await handleTileRequest(new Request(`${base}?action=photo&id=${image}&master=1`));
  assert.equal(master.status, 404);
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
