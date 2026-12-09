/** An API error with its HTTP status, so callers can react to 401 (signed out). */
export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/**
 * Calls `/api/<endpoint>?action=<action>`. With `data` it is a POST carrying the
 * `X-Admin-Request` header the API requires for every write.
 */
export async function apiRequest<T>(endpoint: 'admin' | 'tiles', action: string, data?: object): Promise<T> {
  const response = await fetch(`/api/${endpoint}?action=${action}`, data ? {
    method: 'POST',
    headers: { 'X-Admin-Request': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  } : {}).catch(() => {
    throw new ApiError('No connection. Check the internet and try again.', 0);
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(body.error ?? 'Try again in a moment.', response.status);
  return body as T;
}
