import { handleAdminRequest } from '../backend/admin.mjs';

export default { fetch: (request) => handleAdminRequest(request) };
