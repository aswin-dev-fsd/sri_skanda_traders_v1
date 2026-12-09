import { readFile } from 'node:fs/promises';
import { query } from './neon.mjs';

const schema = await readFile(new URL('schema.sql', import.meta.url), 'utf8');
for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) {
  await query(statement);
}
console.log('Catalogue and admin tables are ready.');
