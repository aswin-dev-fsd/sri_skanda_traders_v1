import { randomUUID } from 'node:crypto';
import { query } from './neon.mjs';
import { currentStaff, matchesStaff, staffCookie } from './staff.mjs';

const AREAS = new Set(['living-room', 'bedroom', 'kitchen', 'bathroom', 'parking', 'elevation', 'outdoor']);
const CATEGORIES = new Set(['floor', 'wall', 'vitrified']);
const FINISHES = new Set(['glossy', 'matt', 'satin', 'polished', 'rustic']);
const SKU = /^[A-Z0-9][A-Z0-9._/-]{0,63}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const STAFF_ROW = 'id, sku, draft::text, published IS NOT NULL AS locked, archived, version';
const jsonify = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const fail = (error, status = 400) => jsonify({ error }, status);
const key = (value) => typeof value === 'string' && UUID.test(value);

function staffRow([id, sku, draft, locked, archived, version]) {
  return { id, sku, ...JSON.parse(draft), locked: locked === 't', archived: archived === 't', version: Number(version) };
}

async function json(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function saveTile(request, sql) {
  const input = await json(request);
  if (!input || typeof input.sku !== 'string') return fail('Enter a SKU ID.');
  const sku = input.sku.trim().toUpperCase();
  if (!SKU.test(sku)) return fail('Use up to 64 letters, numbers, dots, underscores, slashes or hyphens for the SKU ID.');
  const { id, version, area, category, photos, cover, combinations, publish } = input;
  if (id != null && (!key(id) || !Number.isSafeInteger(version) || version < 1)) return fail('Reload this SKU before saving.');
  if (!AREAS.has(area) || !CATEGORIES.has(category)) return fail('Choose an area and category.');
  if (!Array.isArray(photos) || photos.length > 12 || !photos.every(key) || new Set(photos).size !== photos.length) {
    return fail('Add up to 12 different photos.');
  }
  if ((cover != null && !photos.includes(cover)) || (publish === true && !cover)) {
    return fail('Choose a main photo before publishing.');
  }
  if (!Array.isArray(combinations) || combinations.length > 30) return fail('Add up to 30 size and finish combinations.');
  const parsedCombinations = [];
  const used = new Set();
  for (const combo of combinations) {
    if (!combo || typeof combo.size !== 'string' || !/^\d{2,4}x\d{2,4}$/.test(combo.size) ||
      !FINISHES.has(combo.finish) || (combo.photo != null && !photos.includes(combo.photo))) {
      return fail('Each combination needs a size in mm, a finish and an optional photo from the tray.');
    }
    const name = `${combo.size}:${combo.finish}`;
    if (used.has(name)) return fail('Each size and finish combination can only appear once.');
    used.add(name);
    parsedCombinations.push({ size: combo.size, finish: combo.finish, photo: combo.photo ?? null });
  }
  const details = JSON.stringify({ area, category, photos, cover: cover ?? null, combinations: parsedCombinations });
  const records = id
    ? await sql(`UPDATE tile_uploads SET sku = $2, draft = $3::jsonb,
        published = CASE WHEN $4::boolean THEN $3::jsonb ELSE published END,
        version = version + 1, updated_at = now()
      WHERE id = $1::uuid AND version = $6::int AND NOT archived AND (published IS NULL OR sku = $2)
        AND (SELECT count(*) FROM tile_upload_photos WHERE id IN
          (SELECT value::uuid FROM jsonb_array_elements_text($3::jsonb -> 'photos'))) = $5::int
      RETURNING ${STAFF_ROW}`, [id, sku, details, String(publish === true), String(photos.length), String(version)])
    : await sql(`INSERT INTO tile_uploads (id, sku, draft, published)
      SELECT $1::uuid, $2, $3::jsonb, CASE WHEN $4::boolean THEN $3::jsonb END
      WHERE (SELECT count(*) FROM tile_upload_photos WHERE id IN
        (SELECT value::uuid FROM jsonb_array_elements_text($3::jsonb -> 'photos'))) = $5::int
      RETURNING ${STAFF_ROW}`, [randomUUID(), sku, details, String(publish === true), String(photos.length)]);
  return records.length ? jsonify(staffRow(records[0])) : fail('This SKU changed or a photo is missing. Reload before saving again.', 409);
}

async function setArchived(request, sql) {
  const input = await json(request);
  if (!input || !key(input.id) || !Number.isSafeInteger(input.version) || typeof input.archived !== 'boolean') {
    return fail('Reload this SKU before changing its status.');
  }
  const rows = await sql(`UPDATE tile_uploads SET archived = $3::boolean, version = version + 1, updated_at = now()
    WHERE id = $1::uuid AND version = $2::int AND published IS NOT NULL
    RETURNING ${STAFF_ROW}`, [input.id, String(input.version), String(input.archived)]);
  return rows.length ? jsonify(staffRow(rows[0])) : fail('This SKU changed. Reload and try again.', 409);
}

async function jpeg(value, max) {
  if (!(value instanceof File) || value.type !== 'image/jpeg' || value.size > max || value.size < 4) return null;
  const bytes = Buffer.from(await value.arrayBuffer());
  return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 &&
    bytes.at(-2) === 255 && bytes.at(-1) === 217 ? bytes.toString('base64') : null;
}

async function uploadPhoto(request, sql) {
  let form;
  try {
    form = await request.formData();
  } catch {
    return fail('Choose a photo and try again.');
  }
  const [master, display] = await Promise.all([jpeg(form.get('master'), 1200000), jpeg(form.get('display'), 650000)]);
  if (!master || !display) return fail('This image could not be saved. Try a JPEG, PNG or WebP photo.');
  const id = randomUUID();
  await sql(`INSERT INTO tile_upload_photos (id, master, display)
    VALUES ($1::uuid, decode($2,'base64'), decode($3,'base64'))`, [id, master, display]);
  return jsonify({ id }, 201);
}

async function photo(params, staff, sql) {
  const id = params.get('id');
  const master = params.has('master');
  if (!key(id) || (master && !staff)) return fail('Photo unavailable.', 404);
  const field = master ? 'master' : 'display';
  const [row] = await sql(`SELECT encode(${field}, 'base64') FROM tile_upload_photos
    WHERE id = $1::uuid AND ($2::boolean OR EXISTS (
      SELECT 1 FROM tile_uploads WHERE published IS NOT NULL AND NOT archived AND (published -> 'photos') ? ($1::uuid)::text
    ))`, [id, String(Boolean(staff))]);
  if (!row) return fail('Photo unavailable.', 404);
  return new Response(Buffer.from(row[0], 'base64'), { headers: {
    'Cache-Control': 'private, no-store',
    'Content-Type': 'image/jpeg',
    'X-Content-Type-Options': 'nosniff',
  } });
}

async function publicTiles(params, sql) {
  const sku = params.get('sku')?.toUpperCase();
  if (sku && !SKU.test(sku)) return fail('This tile is no longer in the catalogue.', 404);
  const rows = await sql(`SELECT sku, published::text FROM tile_uploads
    WHERE published IS NOT NULL AND NOT archived AND ($1::text IS NULL OR sku = $1)
    ORDER BY sku`, [sku || null]);
  if (sku && !rows.length) return fail('This tile is no longer in the catalogue.', 404);
  return jsonify(rows.map(([code, details]) => ({ sku: code, ...JSON.parse(details) })));
}

// The same handler runs in Vercel and Astro's local dev/preview middleware.
export async function handleTileRequest(request, sql = query) {
  const params = new URL(request.url).searchParams;
  const action = params.get('action') ?? 'catalogue';
  const get = request.method === 'GET';
  if (!get && (request.method !== 'POST' || request.headers.get('x-tile-request') !== 'staff')) {
    return fail('This request is not available.', 405);
  }
  try {
    const staff = currentStaff(request);
    if (get && action === 'session') return jsonify({ staff });
    if (!get && action === 'signout') return jsonify({}, 200, { 'Set-Cookie': staffCookie(request) });
    if (!get && action === 'signin') {
      const credentials = await json(request);
      if (!matchesStaff(credentials?.username, credentials?.passcode)) return fail('Check your username and passcode.', 401);
      return jsonify({ staff: credentials.username }, 200, { 'Set-Cookie': staffCookie(request, credentials.username) });
    }
    if (get && action === 'catalogue') return await publicTiles(params, sql);
    if (get && action === 'photo') return await photo(params, staff, sql);
    if (!staff) return fail('Sign in to manage tiles.', 401);
    if (get && action === 'staff') return jsonify((await sql(`SELECT ${STAFF_ROW} FROM tile_uploads ORDER BY updated_at DESC`)).map(staffRow));
    if (!get && action === 'save') return await saveTile(request, sql);
    if (!get && action === 'archive') return await setArchived(request, sql);
    if (!get && action === 'upload') return await uploadPhoto(request, sql);
    return fail('This request is not available.', 404);
  } catch (error) {
    if (error.code === '23505') return fail('That SKU ID already exists.', 409);
    console.error('Tile catalogue request failed', { action, code: error.code ?? error.name });
    return fail('The tile catalogue is unavailable. Try again in a moment.', 503);
  }
}
