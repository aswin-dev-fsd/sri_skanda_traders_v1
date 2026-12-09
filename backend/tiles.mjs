// /api/tiles: the public catalogue of uploaded tile SKUs, and the admin actions that edit it.
import { randomUUID } from 'node:crypto';
import { currentUser } from './auth.mjs';
import { fail, failure, isAdminWrite, jsonify, readJson } from './http.mjs';
import { query } from './neon.mjs';
import { inspect, mediaUrl, remove, storageConfig, uploadUrl } from './storage.mjs';

const AREAS = new Set(['living-room', 'bedroom', 'kitchen', 'bathroom', 'parking', 'elevation', 'outdoor']);
const CATEGORIES = new Set(['floor', 'wall', 'vitrified']);
const FINISHES = new Set(['glossy', 'matt', 'satin', 'polished', 'rustic']);
const SKU = /^[A-Z0-9][A-Z0-9._/-]{0,63}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MASTER_MAX = 1200000;
const DISPLAY_MAX = 650000;
const key = (value) => typeof value === 'string' && UUID.test(value);
const side = (value) => Number.isSafeInteger(value) && value >= 1 && value <= 10000;
const isJpeg = (start) => start[0] === 0xff && start[1] === 0xd8 && start[2] === 0xff;

// Photo id → [display key, master key] for the photos a version of the SKU uses.
const mediaOf = (column) => `(SELECT json_object_agg(m.id, json_build_array(m.display_key, m.master_key))::text
  FROM media m WHERE m.ready AND m.id::text IN (SELECT jsonb_array_elements_text(t.${column} -> 'photos')))`;
const STAFF_COLUMNS = `t.id, t.sku, t.draft::text, t.published IS NOT NULL, t.archived, t.version, ${mediaOf('draft')}`;
const photosReady = (count) => `(SELECT count(*) FROM media WHERE ready AND id IN
  (SELECT value::uuid FROM jsonb_array_elements_text($3::jsonb -> 'photos'))) = ${count}`;

function staffRow([id, sku, draft, locked, archived, version, media]) {
  const files = Object.entries(JSON.parse(media ?? '{}'))
    .map(([photo, [display, master]]) => [photo, { display: mediaUrl(display), master: mediaUrl(master) }]);
  return {
    id, sku, ...JSON.parse(draft), media: Object.fromEntries(files),
    locked: locked === 't', archived: archived === 't', version: Number(version),
  };
}

async function saveTile(request, sql) {
  const input = await readJson(request);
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
    ? await sql(`WITH saved AS (UPDATE tile_uploads SET sku = $2, draft = $3::jsonb,
        published = CASE WHEN $4::boolean THEN $3::jsonb ELSE published END,
        version = version + 1, updated_at = now()
      WHERE id = $1::uuid AND version = $6::int AND NOT archived AND (published IS NULL OR sku = $2)
        AND ${photosReady('$5::int')}
      RETURNING *) SELECT ${STAFF_COLUMNS} FROM saved t`,
    [id, sku, details, String(publish === true), String(photos.length), String(version)])
    : await sql(`WITH saved AS (INSERT INTO tile_uploads (id, sku, draft, published)
      SELECT $1::uuid, $2, $3::jsonb, CASE WHEN $4::boolean THEN $3::jsonb END
      WHERE ${photosReady('$5::int')}
      RETURNING *) SELECT ${STAFF_COLUMNS} FROM saved t`,
    [randomUUID(), sku, details, String(publish === true), String(photos.length)]);
  return records.length ? jsonify(staffRow(records[0])) : fail('This SKU changed or a photo is missing. Reload before saving again.', 409);
}

async function setArchived(request, sql) {
  const input = await readJson(request);
  if (!input || !key(input.id) || !Number.isSafeInteger(input.version) || typeof input.archived !== 'boolean') {
    return fail('Reload this SKU before changing its status.');
  }
  const rows = await sql(`WITH saved AS (UPDATE tile_uploads SET archived = $3::boolean, version = version + 1, updated_at = now()
    WHERE id = $1::uuid AND version = $2::int AND published IS NOT NULL
    RETURNING *) SELECT ${STAFF_COLUMNS} FROM saved t`, [input.id, String(input.version), String(input.archived)]);
  return rows.length ? jsonify(staffRow(rows[0])) : fail('This SKU changed. Reload and try again.', 409);
}

/**
 * Step 1 of adding a photo: record it and hand back signed links the browser uploads to.
 * A recrop (`from`) reuses its original's master file and uploads only a new display copy.
 */
async function startPhoto(request, sql) {
  const input = await readJson(request);
  if (!input || !side(input.width) || !side(input.height) || (input.from != null && !key(input.from))) {
    return fail('This photo could not be prepared. Try again.');
  }
  const config = storageConfig();
  const id = randomUUID();
  let masterKey = `tiles/${id}/master.jpg`;
  if (input.from != null) {
    const [row] = await sql('SELECT master_key FROM media WHERE id = $1::uuid AND ready', [input.from]);
    if (!row) return fail('This photo is missing. Reload the SKU and try again.', 409);
    masterKey = row[0];
  }
  const displayKey = `tiles/${id}/display.jpg`;
  await sql(`INSERT INTO media (id, master_key, display_key, width, height)
    VALUES ($1::uuid, $2, $3, $4::int, $5::int)`, [id, masterKey, displayKey, String(input.width), String(input.height)]);
  const upload = { display: uploadUrl(config, displayKey) };
  if (input.from == null) upload.master = uploadUrl(config, masterKey);
  return jsonify({ id, upload }, 201);
}

/** Step 2: check what arrived in storage (size and JPEG signature) before the photo can be used. */
async function finishPhoto(request, sql) {
  const id = (await readJson(request))?.id;
  if (!key(id)) return fail('This photo could not be saved. Add it again.');
  const [row] = await sql('SELECT master_key, display_key FROM media WHERE id = $1::uuid AND NOT ready', [id]);
  if (!row) return fail('This photo could not be saved. Add it again.', 409);
  const [masterKey, displayKey] = row;
  const config = storageConfig();
  const checks = [[displayKey, DISPLAY_MAX]];
  if (masterKey.startsWith(`tiles/${id}/`)) checks.push([masterKey, MASTER_MAX]);
  const files = await Promise.all(checks.map(([file]) => inspect(config, file)));
  const valid = files.every((file, i) =>
    file && file.type === 'image/jpeg' && file.size >= 4 && file.size <= checks[i][1] && isJpeg(file.start));
  if (!valid) {
    await Promise.all(checks.map(([file]) => remove(config, file)));
    await sql('DELETE FROM media WHERE id = $1::uuid', [id]);
    return fail('This image could not be saved. Try a JPEG, PNG or WebP photo.');
  }
  await sql('UPDATE media SET ready = true WHERE id = $1::uuid', [id]);
  return jsonify({ id, display: mediaUrl(displayKey), master: mediaUrl(masterKey) });
}

async function publicTiles(params, sql) {
  const sku = params.get('sku')?.toUpperCase();
  if (sku && !SKU.test(sku)) return fail('This tile is no longer in the catalogue.', 404);
  const rows = await sql(`SELECT t.sku, t.published::text, (SELECT json_object_agg(m.id, m.display_key)::text
      FROM media m WHERE m.ready AND m.id::text IN (SELECT jsonb_array_elements_text(t.published -> 'photos')))
    FROM tile_uploads t
    WHERE t.published IS NOT NULL AND NOT t.archived AND ($1::text IS NULL OR t.sku = $1)
    ORDER BY t.sku`, [sku || null]);
  if (sku && !rows.length) return fail('This tile is no longer in the catalogue.', 404);
  return jsonify(rows.map(([code, details, media]) => ({
    sku: code,
    ...JSON.parse(details),
    media: Object.fromEntries(Object.entries(JSON.parse(media ?? '{}')).map(([photo, file]) => [photo, mediaUrl(file)])),
  })));
}

// The same handler runs in Vercel and Astro's local dev/preview middleware.
export async function handleTileRequest(request, sql = query) {
  const params = new URL(request.url).searchParams;
  const action = params.get('action') ?? 'catalogue';
  const get = request.method === 'GET';
  if (!get && !isAdminWrite(request)) return fail('This request is not available.', 405);
  try {
    if (get && action === 'catalogue') return await publicTiles(params, sql);
    if (!(await currentUser(request, sql))) return fail('Sign in to manage tiles.', 401);
    if (get && action === 'staff') return jsonify((await sql(`SELECT ${STAFF_COLUMNS} FROM tile_uploads t ORDER BY t.updated_at DESC`)).map(staffRow));
    if (!get && action === 'save') return await saveTile(request, sql);
    if (!get && action === 'archive') return await setArchived(request, sql);
    if (!get && action === 'photo-start') return await startPhoto(request, sql);
    if (!get && action === 'photo-finish') return await finishPhoto(request, sql);
    return fail('This request is not available.', 404);
  } catch (error) {
    return failure(error, action);
  }
}
