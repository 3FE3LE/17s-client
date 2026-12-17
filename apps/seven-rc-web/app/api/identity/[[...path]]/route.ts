import { backendProxyHandlers } from '@/lib/backend-proxy';

/** The owner's manual identity review (`/api/identity/*` on the server). */
export const { GET, POST, PUT, PATCH, DELETE } = backendProxyHandlers('identity');
