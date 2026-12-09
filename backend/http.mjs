// Shared response helpers for the API handlers (web-standard Request/Response, so the same
// code runs in Vercel, Astro's dev server and, later, AWS).

export const jsonify = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

export const fail = (error, status = 400) => jsonify({ error }, status);

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/**
 * Writes must be POSTs carrying `X-Admin-Request: 1`. A cross-site form cannot set that header,
 * and a cross-site fetch that sets it needs a CORS preflight this API never answers.
 */
export const isAdminWrite = (request) => request.method === 'POST' && request.headers.get('x-admin-request') === '1';

export function failure(error, action) {
  if (error.code === '23505') return fail('That SKU ID already exists.', 409);
  console.error('API request failed', { action, code: error.code ?? error.name, message: error.message });
  return fail('The catalogue is unavailable. Try again in a moment.', 503);
}
