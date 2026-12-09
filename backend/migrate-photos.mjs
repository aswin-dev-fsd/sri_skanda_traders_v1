// One-time move of tile photos from the old tile_upload_photos table (image bytes in Neon) to
// S3-compatible storage. Safe to run again: photos already moved are skipped.
//   npm run db:migrate-photos              copy every photo, keep the old table
//   npm run db:migrate-photos -- --drop-old   then delete the old table, once every SKU's photos are moved
import { query } from './neon.mjs';
import { put, storageConfig } from './storage.mjs';

const config = storageConfig();
const [[exists]] = await query(`SELECT to_regclass('tile_upload_photos') IS NOT NULL`);
if (exists !== 't') {
  console.log('Nothing to move: the old photo table is already gone.');
  process.exit(0);
}

const pending = await query(`SELECT id FROM tile_upload_photos
  WHERE id NOT IN (SELECT id FROM media) ORDER BY created_at`);
console.log(`${pending.length} photo(s) to move.`);
for (const [index, [id]] of pending.entries()) {
  const [[master, display]] = await query(`SELECT encode(master, 'base64'), encode(display, 'base64')
    FROM tile_upload_photos WHERE id = $1::uuid`, [id]);
  const masterKey = `tiles/${id}/master.jpg`;
  const displayKey = `tiles/${id}/display.jpg`;
  await put(config, masterKey, Buffer.from(master, 'base64'));
  await put(config, displayKey, Buffer.from(display, 'base64'));
  await query(`INSERT INTO media (id, master_key, display_key, ready) VALUES ($1::uuid, $2, $3, true)
    ON CONFLICT (id) DO NOTHING`, [id, masterKey, displayKey]);
  console.log(`  ${index + 1}/${pending.length} ${id}`);
}

if (process.argv.includes('--drop-old')) {
  const [[missing]] = await query(`SELECT count(*) FROM (
      SELECT jsonb_array_elements_text(draft -> 'photos') AS id FROM tile_uploads
      UNION SELECT jsonb_array_elements_text(published -> 'photos') FROM tile_uploads WHERE published IS NOT NULL
    ) used WHERE id::uuid NOT IN (SELECT id FROM media WHERE ready)`);
  if (Number(missing) > 0) {
    console.error(`Kept the old table: ${missing} photo(s) used by SKUs are not in storage yet. Run this again.`);
    process.exit(1);
  }
  await query('DROP TABLE tile_upload_photos');
  console.log('Every SKU photo is in storage. The old photo table is deleted.');
} else {
  console.log('Done. Check a few SKUs in /admin/tiles, then run again with -- --drop-old to free the database space.');
}
