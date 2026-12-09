// /api/admin: who is signed in, sign in and sign out.
import { currentUser, signIn, signOutCookie } from './auth.mjs';
import { fail, failure, isAdminWrite, jsonify, readJson } from './http.mjs';
import { query } from './neon.mjs';

const publicUser = (user) => user && { username: user.username, name: user.name };

export async function handleAdminRequest(request, sql = query) {
  const action = new URL(request.url).searchParams.get('action');
  if (request.method !== 'GET' && !isAdminWrite(request)) return fail('This request is not available.', 405);
  try {
    if (request.method === 'GET' && action === 'session') {
      return jsonify({ user: publicUser(await currentUser(request, sql)) });
    }
    if (action === 'signout' && request.method === 'POST') {
      return jsonify({}, 200, { 'Set-Cookie': signOutCookie(request) });
    }
    if (action === 'signin' && request.method === 'POST') {
      const result = await signIn(request, await readJson(request), sql);
      if (result.error) return fail(result.error, result.status);
      return jsonify({ user: publicUser(result.user) }, 200, { 'Set-Cookie': result.cookie });
    }
    return fail('This request is not available.', 404);
  } catch (error) {
    return failure(error, action);
  }
}
