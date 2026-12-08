import { handleTileRequest } from '../backend/tiles.mjs';

export default { fetch: (request) => handleTileRequest(request) };
