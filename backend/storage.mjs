// S3-compatible file storage: Cloudflare R2 while testing, Amazon S3 in production.
// Requests are signed with AWS Signature Version 4 query strings ("presigned URLs") using
// node:crypto only, so browsers can upload straight to the bucket and the API never handles
// the file bytes.
import { createHash, createHmac } from 'node:crypto';

const encode = (value) => encodeURIComponent(value)
  .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
const hmac = (key, value) => createHmac('sha256', key).update(value).digest();
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

/** Reads the storage settings. Throws when any is missing, so a request fails clearly. */
export function storageConfig(env = process.env) {
  const settings = {
    endpoint: env.STORAGE_ENDPOINT,
    bucket: env.STORAGE_BUCKET,
    accessKeyId: env.STORAGE_ACCESS_KEY_ID,
    secret: env.STORAGE_SECRET_ACCESS_KEY,
  };
  const missing = Object.entries(settings).filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) throw new Error(`Storage is not configured: ${missing.join(', ')}`);
  return { ...settings, endpoint: new URL(settings.endpoint), region: env.STORAGE_REGION || 'auto' };
}

/** The public address customers load a file from (the bucket's public URL or a CDN in front of it). */
export function mediaUrl(key, env = process.env) {
  if (!env.MEDIA_PUBLIC_URL) throw new Error('Storage is not configured: MEDIA_PUBLIC_URL');
  return `${env.MEDIA_PUBLIC_URL.replace(/\/+$/, '')}/${key.split('/').map(encode).join('/')}`;
}

// Amazon S3 wants the bucket in the host name ("virtual-hosted" style); R2 and other
// S3-compatible services accept it in the path, which needs no DNS per bucket.
function location(config, key) {
  const path = key.split('/').map(encode).join('/');
  const virtual = config.endpoint.hostname.endsWith('.amazonaws.com');
  const host = virtual ? `${config.bucket}.${config.endpoint.host}` : config.endpoint.host;
  return {
    host,
    pathname: virtual ? `/${path}` : `/${encode(config.bucket)}/${path}`,
    origin: `${config.endpoint.protocol}//${host}`,
  };
}

/**
 * A presigned URL for one request. `headers` are signed, so the caller must send exactly these
 * (for uploads that pins the Content-Type).
 */
export function presign(config, method, key, { expires = 600, headers = {}, now = new Date() } = {}) {
  const { host, pathname, origin } = location(config, key);
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const day = stamp.slice(0, 8);
  const scope = `${day}/${config.region}/s3/aws4_request`;
  const signed = { host };
  for (const [name, value] of Object.entries(headers)) signed[name.toLowerCase()] = String(value).trim();
  const names = Object.keys(signed).sort();
  const params = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${config.accessKeyId}/${scope}`,
    'X-Amz-Date': stamp,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': names.join(';'),
  };
  const query = Object.keys(params).sort().map((name) => `${encode(name)}=${encode(params[name])}`).join('&');
  const canonical = [
    method,
    pathname,
    query,
    names.map((name) => `${name}:${signed[name]}\n`).join(''),
    names.join(';'),
    'UNSIGNED-PAYLOAD',
  ].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', stamp, scope, sha256(canonical)].join('\n');
  const signingKey = ['s3', 'aws4_request'].reduce(hmac, hmac(hmac(`AWS4${config.secret}`, day), config.region));
  return `${origin}${pathname}?${query}&X-Amz-Signature=${createHmac('sha256', signingKey).update(toSign).digest('hex')}`;
}

/** A link the browser can PUT one JPEG to, valid for 10 minutes. */
export const uploadUrl = (config, key) => presign(config, 'PUT', key, { headers: { 'content-type': 'image/jpeg' } });

/**
 * Size, type and first bytes of a stored file, or null when it is not there. One ranged GET
 * instead of HEAD + GET: Content-Range carries the full size.
 */
export async function inspect(config, key, bytes = 3) {
  const range = `bytes=0-${bytes - 1}`;
  const response = await fetch(presign(config, 'GET', key, { expires: 60, headers: { range } }), {
    headers: { range },
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw Object.assign(new Error('Storage request failed'), { code: `storage-${response.status}` });
  const size = Number(response.headers.get('content-range')?.split('/')[1] ?? response.headers.get('content-length'));
  return { size, type: response.headers.get('content-type'), start: new Uint8Array(await response.arrayBuffer()) };
}

export async function remove(config, key) {
  const response = await fetch(presign(config, 'DELETE', key, { expires: 60 }), {
    method: 'DELETE', redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (!response.ok && response.status !== 404) {
    throw Object.assign(new Error('Storage request failed'), { code: `storage-${response.status}` });
  }
}

/** Server-side upload, used by the one-time photo migration. */
export async function put(config, key, body) {
  const response = await fetch(uploadUrl(config, key), {
    method: 'PUT', body, headers: { 'content-type': 'image/jpeg' }, redirect: 'error', signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw Object.assign(new Error('Storage upload failed'), { code: `storage-${response.status}` });
}
