import { readFile } from 'node:fs/promises';
import { query } from './neon.mjs';

const schema = await readFile(new URL('schema.sql', import.meta.url), 'utf8');
for (const statement of schema.split(';').map((part) => part.trim()).filter(Boolean)) {
  await query(statement);
}
console.log('Tile catalogue tables are ready.');
