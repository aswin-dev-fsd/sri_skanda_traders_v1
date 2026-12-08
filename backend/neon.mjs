// Neon SQL-over-HTTP. Cast query outputs to text explicitly so no type decoder is needed.
export async function query(sql, params = []) {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is missing');
  const connection = new URL(connectionString);
  if (!['postgres:', 'postgresql:'].includes(connection.protocol) || !connection.hostname.endsWith('.neon.tech')) {
    throw new Error('DATABASE_URL must be a Neon PostgreSQL connection string');
  }
  // Neon routes SQL requests through the regional API, using the full DSN to select the database.
  const hostname = connection.hostname.replace(/^[^.]+\./, 'api.');
  const response = await fetch(`https://${hostname}/sql`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Neon-Connection-String': connectionString,
      'Neon-Raw-Text-Output': 'true',
      'Neon-Array-Mode': 'true',
    },
    body: JSON.stringify({ query: sql, params }),
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error('Neon query failed'), { code: data.code });
  return data.rows;
}
