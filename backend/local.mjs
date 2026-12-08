import { Readable } from 'node:stream';
import { handleTileRequest } from './tiles.mjs';

export function tileApiMiddleware() {
  async function dispatch(req, res, next) {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== '/api/tiles') return next();
    const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : Readable.toWeb(req);
    const response = await handleTileRequest(new Request(url, {
      method: req.method, headers: req.headers, body, duplex: 'half',
    }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }
  return {
    name: 'tile-api',
    configureServer(server) { server.middlewares.use(dispatch); },
    configurePreviewServer(server) { server.middlewares.use(dispatch); },
  };
}
