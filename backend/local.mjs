import { Readable } from 'node:stream';
import { handleAdminRequest } from './admin.mjs';
import { handleTileRequest } from './tiles.mjs';

const handlers = { '/api/admin': handleAdminRequest, '/api/tiles': handleTileRequest };

export function apiMiddleware() {
  async function dispatch(req, res, next) {
    const url = new URL(req.url, 'http://localhost');
    const handler = handlers[url.pathname];
    if (!handler) return next();
    const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : Readable.toWeb(req);
    const response = await handler(new Request(url, {
      method: req.method, headers: req.headers, body, duplex: 'half',
    }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }
  return {
    name: 'catalogue-api',
    configureServer(server) { server.middlewares.use(dispatch); },
    configurePreviewServer(server) { server.middlewares.use(dispatch); },
  };
}
